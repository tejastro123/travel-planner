"""
Database layer — SQLite with connection management, cache eviction, and migration support.
"""
import sqlite3
import json
import time
import os
import logging
import shutil
from hashlib import sha256
from typing import Optional, List, Dict, Any
from contextlib import contextmanager

logger = logging.getLogger(__name__)

DB_PATH = os.path.join(os.path.dirname(__file__), "travel_planner.db")

# Cache eviction settings
CACHE_MAX_ENTRIES = 5000
CACHE_MAX_AGE_DEFAULT = 86400 * 7  # 7 days hard cap for any cached item

# Schema version for migrations
SCHEMA_VERSION = 5

# ── Connection management ──

def _get_connection() -> sqlite3.Connection:
    """Get a connection with WAL mode and proper settings."""
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA busy_timeout=5000")
    conn.execute("PRAGMA foreign_keys=ON")
    conn.row_factory = sqlite3.Row
    return conn


@contextmanager
def get_db():
    """Context manager for database connections. Auto-commits or rolls back."""
    conn = _get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db():
    """Create tables if they don't exist. Idempotent — safe to call multiple times."""
    with get_db() as conn:
        cursor = conn.cursor()

        # 1. Cache Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS cache (
                key TEXT PRIMARY KEY,
                params TEXT,
                response TEXT,
                timestamp REAL
            )
        """)

        # 2. Shared/Saved Trips Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS trips (
                id TEXT PRIMARY KEY,
                name TEXT,
                trip_data TEXT,
                timestamp REAL
            )
        """)

        # 3. Price Alerts Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS alerts (
                id TEXT PRIMARY KEY,
                from_code TEXT,
                to_code TEXT,
                depart_date TEXT,
                return_date TEXT,
                created_price REAL,
                target_price REAL,
                email TEXT,
                status TEXT DEFAULT 'active',
                timestamp REAL
            )
        """)

        # 5. Users table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT UNIQUE,
                password TEXT,
                name TEXT,
                created_at REAL
            )
        """)

        # 4. Schema version tracking
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS schema_meta (
                key TEXT PRIMARY KEY,
                value TEXT
            )
        """)

        cursor.execute(
            "INSERT OR IGNORE INTO schema_meta (key, value) VALUES ('version', '0')"
        )

    logger.info("Database initialized at %s", DB_PATH)


# ── Migration runner ──

def run_migrations():
    """Run pending schema migrations. Called once at startup."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT value FROM schema_meta WHERE key = 'version'")
        row = cursor.fetchone()
        current_version = int(row["value"]) if row else 0

    if current_version >= SCHEMA_VERSION:
        logger.info("Database schema up to date (v%d)", current_version)
        return

    logger.info("Running migrations: v%d -> v%d", current_version, SCHEMA_VERSION)

    if current_version < 2:
        _migrate_v1_to_v2()
    if current_version < 3:
        _migrate_v2_to_v3()
    if current_version < 4:
        _migrate_v3_to_v4()
    if current_version < 5:
        _migrate_v4_to_v5()

    logger.info("Migrations complete. Schema now at v%d", SCHEMA_VERSION)


def _migrate_v1_to_v2():
    """Add indexes on cache.timestamp and alerts.status for eviction/perf."""
    with get_db() as conn:
        conn.execute("CREATE INDEX IF NOT EXISTS idx_cache_timestamp ON cache(timestamp)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status)")
    logger.info("Migration v1 -> v2: added indexes on cache.timestamp, alerts.status")


def _migrate_v2_to_v3():
    """Add users table for authentication."""
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT UNIQUE,
                password TEXT,
                name TEXT,
                created_at REAL
            )
        """)
        conn.execute(
            "INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('version', '3')"
        )
    logger.info("Migration v2 -> v3: added users table")


def _migrate_v3_to_v4():
    """Add user_trips table for per-user trip persistence."""
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS user_trips (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                name TEXT,
                trip_data TEXT,
                created_at REAL,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )
        """)
        conn.execute("CREATE INDEX IF NOT EXISTS idx_user_trips_user ON user_trips(user_id)")
        conn.execute(
            "INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('version', '4')"
        )
    logger.info("Migration v3 -> v4: added user_trips table")


def _migrate_v4_to_v5():
    """Add password_reset_tokens table."""
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS password_reset_tokens (
                email TEXT NOT NULL,
                token TEXT NOT NULL,
                expires_at REAL NOT NULL,
                used INTEGER DEFAULT 0
            )
        """)
        conn.execute("CREATE INDEX IF NOT EXISTS idx_reset_token ON password_reset_tokens(token)")
        conn.execute(
            "INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('version', '5')"
        )
    logger.info("Migration v4 -> v5: added password_reset_tokens table")


# ── Cache eviction ──

def evict_cache(max_entries: int = CACHE_MAX_ENTRIES, max_age: float = CACHE_MAX_AGE_DEFAULT):
    """
    Evict old/expired cache entries.
    1. Remove entries older than max_age (hard cap).
    2. If still over max_entries, remove oldest entries first (LRU).
    """
    with get_db() as conn:
        cursor = conn.cursor()

        # 1. Hard age cap
        cutoff = time.time() - max_age
        cursor.execute("DELETE FROM cache WHERE timestamp < ?", (cutoff,))
        deleted_age = cursor.rowcount

        # 2. LRU eviction if over limit
        cursor.execute("SELECT COUNT(*) as cnt FROM cache")
        count = cursor.fetchone()["cnt"]
        if count > max_entries:
            to_delete = count - max_entries
            cursor.execute(
                "DELETE FROM cache WHERE key IN "
                "(SELECT key FROM cache ORDER BY timestamp ASC LIMIT ?)",
                (to_delete,)
            )
            deleted_lru = cursor.rowcount
        else:
            deleted_lru = 0

        if deleted_age or deleted_lru:
            logger.info("Cache evicted: %d by age, %d by LRU (remaining: %d)",
                        deleted_age, deleted_lru, count - deleted_age - deleted_lru)


# ── Cache Helpers ──

def get_cached_response(params: dict, max_age_seconds: float = 86400) -> Optional[dict]:
    serialized = json.dumps(params, sort_keys=True)
    key = sha256(serialized.encode("utf-8")).hexdigest()

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT response, timestamp FROM cache WHERE key = ?", (key,))
        row = cursor.fetchone()

    if row:
        response_str, timestamp = row["response"], row["timestamp"]
        if time.time() - timestamp < max_age_seconds:
            try:
                return json.loads(response_str)
            except json.JSONDecodeError:
                return None
    return None


def cache_response(params: dict, response: dict):
    serialized = json.dumps(params, sort_keys=True)
    key = sha256(serialized.encode("utf-8")).hexdigest()

    with get_db() as conn:
        conn.execute(
            "INSERT OR REPLACE INTO cache (key, params, response, timestamp) VALUES (?, ?, ?, ?)",
            (key, serialized, json.dumps(response), time.time())
        )


# ── Trips Helpers ──

def save_shared_trip(trip_id: str, name: str, trip_data: dict) -> bool:
    try:
        with get_db() as conn:
            conn.execute(
                "INSERT OR REPLACE INTO trips (id, name, trip_data, timestamp) VALUES (?, ?, ?, ?)",
                (trip_id, name, json.dumps(trip_data), time.time())
            )
        return True
    except Exception as e:
        logger.error("Error saving shared trip: %s", e)
        return False


def get_shared_trip(trip_id: str) -> Optional[dict]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT name, trip_data FROM trips WHERE id = ?", (trip_id,))
        row = cursor.fetchone()
    if row:
        return {"name": row["name"], "trip_data": json.loads(row["trip_data"])}
    return None


# ── Price Alerts Helpers ──

def create_price_alert(
    alert_id: str, from_code: str, to_code: str, depart_date: str,
    return_date: Optional[str], created_price: float, target_price: float, email: str
) -> bool:
    try:
        with get_db() as conn:
            conn.execute(
                "INSERT INTO alerts (id, from_code, to_code, depart_date, return_date, "
                "created_price, target_price, email, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (alert_id, from_code.upper(), to_code.upper(), depart_date,
                 return_date, created_price, target_price, email, time.time())
            )
        return True
    except Exception as e:
        logger.error("Error creating price alert: %s", e)
        return False


def get_active_alerts() -> List[Dict[str, Any]]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM alerts WHERE status = 'active'")
        rows = cursor.fetchall()
    return [dict(r) for r in rows]


def update_alert_status(alert_id: str, status: str):
    with get_db() as conn:
        conn.execute("UPDATE alerts SET status = ? WHERE id = ?", (status, alert_id))


# ── Database backup ──

def backup_database(backup_dir: str = None) -> Optional[str]:
    """
    Create a snapshot of the current SQLite database.
    Returns the backup file path, or None on failure.
    """
    if backup_dir is None:
        backup_dir = os.path.join(os.path.dirname(DB_PATH), "backups")
    os.makedirs(backup_dir, exist_ok=True)

    timestamp = time.strftime("%Y%m%d-%H%M%S")
    backup_path = os.path.join(backup_dir, f"travel_planner_{timestamp}.db")

    try:
        # Use SQLite's online backup API for consistency
        src = _get_connection()
        dst = sqlite3.connect(backup_path, timeout=10)
        try:
            src.backup(dst, pages=1000)
            logger.info("Database backed up to %s (%d bytes)", backup_path, os.path.getsize(backup_path))
        finally:
            dst.close()
            src.close()
        # Clean old backups: keep last 7
        _prune_backups(backup_dir, keep=7)
        return backup_path
    except Exception as e:
        logger.error("Database backup failed: %s", e)
        return None


def _prune_backups(backup_dir: str, keep: int = 7):
    """Remove oldest backup files beyond the keep count."""
    try:
        backups = sorted(
            [f for f in os.listdir(backup_dir) if f.startswith("travel_planner_") and f.endswith(".db")],
            reverse=True
        )
        for old in backups[keep:]:
            os.remove(os.path.join(backup_dir, old))
            logger.info("Removed old backup: %s", old)
    except Exception as e:
        logger.warning("Backup pruning failed: %s", e)
