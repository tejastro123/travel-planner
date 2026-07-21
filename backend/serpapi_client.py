"""
Thin async wrapper around SerpApi's /search.json endpoint.
Keeps the API key server-side only — never send it to the browser.
Uses a persistent httpx.AsyncClient for connection pooling.
"""
import os
import logging
import httpx
from db import get_cached_response, cache_response

logger = logging.getLogger(__name__)

SERPAPI_URL = "https://serpapi.com/search.json"

# Module-level persistent client for connection pooling
_client: httpx.AsyncClient | None = None


async def get_client() -> httpx.AsyncClient:
    """Return a shared AsyncClient, creating it on first call."""
    global _client
    if _client is None or _client.is_closed:
        _client = httpx.AsyncClient(
            timeout=httpx.Timeout(40.0, connect=10.0),
            limits=httpx.Limits(
                max_connections=20,
                max_keepalive_connections=10,
                keepalive_expiry=300,
            ),
        )
    return _client


class SerpApiError(Exception):
    pass


def get_cache_expiry(engine: str) -> int:
    """Determine cache duration in seconds based on engine type."""
    if engine == "google_flights":
        return 86400  # 1 day
    elif engine == "google_finance":
        return 3600  # 1 hour
    elif engine in ("google_hotels", "google_local", "google_events"):
        return 604800  # 7 days
    elif engine in ("google_maps_directions", "google_maps", "google_trends"):
        return 2592000  # 30 days
    return 86400  # Default 1 day


async def serp_search(params: dict) -> dict:
    api_key = os.getenv("SERPAPI_KEY")
    if not api_key:
        raise SerpApiError(
            "SERPAPI_KEY is not set. Copy backend/.env.example to backend/.env "
            "and paste in your key from https://serpapi.com/manage-api-key"
        )

    # drop empty/None values so we don't send junk query params
    query = {k: v for k, v in params.items() if v not in (None, "", [])}

    engine = query.get("engine", "google")
    max_age = get_cache_expiry(engine)

    # Check cache
    cached = get_cached_response(query, max_age_seconds=max_age)
    if cached:
        return cached

    query["api_key"] = api_key

    client = await get_client()
    try:
        resp = await client.get(SERPAPI_URL, params=query)
    except httpx.RequestError as exc:
        raise SerpApiError(f"Could not reach SerpApi: {exc}") from exc

    try:
        data = resp.json()
    except ValueError as exc:
        raise SerpApiError(f"SerpApi returned a non-JSON response ({resp.status_code})") from exc

    if resp.status_code != 200 or data.get("error"):
        raise SerpApiError(data.get("error", f"SerpApi request failed ({resp.status_code})"))

    # Cache the successful response (removing the api_key before caching for security)
    cache_query = {k: v for k, v in query.items() if k != "api_key"}
    cache_response(cache_query, data)

    return data
