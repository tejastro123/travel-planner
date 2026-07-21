"""Tests for serpapi_client.py — search wrapper, cache expiry, error handling."""
import os
import pytest
from unittest.mock import patch, AsyncMock, MagicMock
from serpapi_client import serp_search, get_cache_expiry, SerpApiError


class TestGetCacheExpiry:
    def test_flights_one_day(self):
        assert get_cache_expiry("google_flights") == 86400

    def test_finance_one_hour(self):
        assert get_cache_expiry("google_finance") == 3600

    def test_hotels_local_events_seven_days(self):
        for eng in ("google_hotels", "google_local", "google_events"):
            assert get_cache_expiry(eng) == 604800

    def test_directions_maps_trends_30_days(self):
        for eng in ("google_maps_directions", "google_maps", "google_trends"):
            assert get_cache_expiry(eng) == 2592000

    def test_unknown_engine_defaults_to_one_day(self):
        assert get_cache_expiry("unknown_engine") == 86400


class TestSerpSearch:
    @pytest.mark.asyncio
    async def test_raises_without_api_key(self):
        with patch.dict(os.environ, {"SERPAPI_KEY": ""}, clear=False):
            with pytest.raises(SerpApiError, match="SERPAPI_KEY is not set"):
                await serp_search({"engine": "google"})

    @pytest.mark.asyncio
    async def test_returns_cached_response(self):
        cached = {"organic_results": [{"title": "cached"}]}
        with patch("serpapi_client.get_cached_response", return_value=cached):
            result = await serp_search({"engine": "google", "q": "test"})
        assert result == cached

    @pytest.mark.asyncio
    async def test_calls_api_on_cache_miss(self):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {"organic_results": [{"title": "live"}]}

        mock_client = AsyncMock()
        mock_client.get = AsyncMock(return_value=mock_resp)

        with patch("serpapi_client.get_cached_response", return_value=None), \
             patch("serpapi_client.cache_response"), \
             patch("os.getenv", return_value="fake_key"), \
             patch("serpapi_client.get_client", return_value=mock_client):
            result = await serp_search({"engine": "google", "q": "test"})
        assert result["organic_results"][0]["title"] == "live"

    @pytest.mark.asyncio
    async def test_api_error_raises_serpapi_error(self):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {"error": "Invalid API key"}

        mock_client = AsyncMock()
        mock_client.get = AsyncMock(return_value=mock_resp)

        with patch("serpapi_client.get_cached_response", return_value=None), \
             patch("os.getenv", return_value="fake_key"), \
             patch("serpapi_client.get_client", return_value=mock_client):
            with pytest.raises(SerpApiError, match="Invalid API key"):
                await serp_search({"engine": "google", "q": "test"})

    @pytest.mark.asyncio
    async def test_non_200_raises_serpapi_error(self):
        mock_resp = MagicMock()
        mock_resp.status_code = 429
        mock_resp.json.return_value = {}

        mock_client = AsyncMock()
        mock_client.get = AsyncMock(return_value=mock_resp)

        with patch("serpapi_client.get_cached_response", return_value=None), \
             patch("os.getenv", return_value="fake_key"), \
             patch("serpapi_client.get_client", return_value=mock_client):
            with pytest.raises(SerpApiError, match="429"):
                await serp_search({"engine": "google", "q": "test"})

    @pytest.mark.asyncio
    async def test_strips_none_values_from_query(self):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {"ok": True}

        mock_client = AsyncMock()
        mock_client.get = AsyncMock(return_value=mock_resp)

        with patch("serpapi_client.get_cached_response", return_value=None), \
             patch("serpapi_client.cache_response"), \
             patch("os.getenv", return_value="fake_key"), \
             patch("serpapi_client.get_client", return_value=mock_client):
            await serp_search({"engine": "google", "q": "test", "extra": None})
            call_kwargs = mock_client.get.call_args
            sent_params = call_kwargs.kwargs.get("params", call_kwargs[1].get("params", {}))
            assert "extra" not in sent_params

    @pytest.mark.asyncio
    async def test_strips_api_key_before_caching(self):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {"data": 123}

        mock_client = AsyncMock()
        mock_client.get = AsyncMock(return_value=mock_resp)

        with patch("serpapi_client.get_cached_response", return_value=None), \
             patch("serpapi_client.cache_response") as mock_cache, \
             patch("os.getenv", return_value="secret_key"), \
             patch("serpapi_client.get_client", return_value=mock_client):
            await serp_search({"engine": "google", "q": "test"})
            cached_params = mock_cache.call_args[0][0]
            assert "api_key" not in cached_params
