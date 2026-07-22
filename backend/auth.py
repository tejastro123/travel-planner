"""
Authentication module — user registration, login, JWT token management.
"""
import os
import json
import time
import hashlib
import logging
from typing import Optional
from datetime import datetime, timedelta

from jose import JWTError, jwt
import bcrypt
from fastapi import HTTPException, Header
from pydantic import BaseModel

from db import get_db

logger = logging.getLogger(__name__)

SECRET_KEY = os.getenv("JWT_SECRET", "change-me-in-production-32-chars-min!!")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 30


class UserRegister(BaseModel):
    email: str
    password: str
    name: str


class UserLogin(BaseModel):
    email: str
    password: str


class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    created_at: float


def hash_password(password: str) -> str:
    pre = hashlib.sha256(password.encode()).digest()
    return bcrypt.hashpw(pre, bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: str) -> bool:
    pre = hashlib.sha256(plain.encode()).digest()
    return bcrypt.checkpw(pre, hashed.encode())


def create_access_token(user_id: str) -> str:
    expire = time.time() + ACCESS_TOKEN_EXPIRE_DAYS * 86400
    payload = {"sub": user_id, "exp": expire, "iat": time.time()}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def decode_token(token: str) -> Optional[str]:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload.get("sub")
    except JWTError:
        return None


def register_user(email: str, password: str, name: str) -> dict:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM users WHERE email = ?", (email.lower().strip(),))
        if cursor.fetchone():
            raise HTTPException(status_code=409, detail="Email already registered")
        import uuid
        user_id = str(uuid.uuid4())
        hashed = hash_password(password)
        cursor.execute(
            "INSERT INTO users (id, email, password, name, created_at) VALUES (?, ?, ?, ?, ?)",
            (user_id, email.lower().strip(), hashed, name.strip(), time.time())
        )
    return {"id": user_id, "email": email.lower().strip(), "name": name.strip()}


def login_user(email: str, password: str) -> dict:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT id, email, password, name FROM users WHERE email = ?", (email.lower().strip(),))
        row = cursor.fetchone()
    if not row:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not verify_password(password, row["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(row["id"])
    return {"token": token, "user": {"id": row["id"], "email": row["email"], "name": row["name"]}}
