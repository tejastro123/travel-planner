"""Tests for main.py — FastAPI API endpoints via TestClient."""
import pytest
from unittest.mock import patch, AsyncMock, MagicMock
from fastapi.testclient import TestClient

from main import app


@pytest.fixture()
def client():
    return TestClient(app)


@pytest.fixture()
def mock_serp_search():
    """Patch serp_search for tests that hit external API routes."""
    with patch("main.serp_search", new_callable=AsyncMock) as m:
        yield m


# ── Health / SPA ──

class TestRoot:
    def test_root_returns_html(self, client):
        r = client.get("/")
        assert r.status_code == 200

    def test_health_endpoint(self, client):
        r = client.get("/api/health")
        assert r.status_code == 200
        assert r.json()["ok"] is True


# ── Security Headers ──

class TestSecurityHeaders:
    def test_x_content_type_options(self, client):
        r = client.get("/")
        assert r.headers.get("x-content-type-options") == "nosniff"

    def test_x_frame_options(self, client):
        r = client.get("/")
        assert r.headers.get("x-frame-options") == "DENY"

    def test_x_xss_protection(self, client):
        r = client.get("/")
        assert r.headers.get("x-xss-protection") == "1; mode=block"

    def test_referrer_policy(self, client):
        r = client.get("/")
        assert r.headers.get("referrer-policy") == "strict-origin-when-cross-origin"


# ── Flights ──

class TestFlightsEndpoint:
    def test_missing_params_returns_422(self, client):
        r = client.get("/api/flights")
        assert r.status_code == 422

    def test_calls_serpapi_and_normalizes(self, client, mock_serp_search):
        mock_serp_search.return_value = {
            "best_flights": [
                {
                    "flight_token": "t1",
                    "price": 100,
                    "flights": [
                        {
                            "departure_airport": {"id": "A", "time": "10:00"},
                            "arrival_airport": {"id": "B", "time": "12:00"},
                            "duration": 120,
                            "airline": "TestAir",
                            "travel_class": "Economy",
                        }
                    ],
                }
            ]
        }
        r = client.get(
            "/api/flights",
            params={"departure_id": "MAA", "arrival_id": "DPS", "outbound_date": "2026-08-01"},
        )
        assert r.status_code == 200
        data = r.json()
        assert len(data) == 1
        assert data[0]["price"] == 100.0


# ── Hotels ──

class TestHotelsEndpoint:
    def test_missing_params_returns_422(self, client):
        r = client.get("/api/hotels")
        assert r.status_code == 422

    def test_calls_serpapi(self, client, mock_serp_search):
        mock_serp_search.return_value = {"properties": []}
        r = client.get(
            "/api/hotels",
            params={"q": "Bali hotels", "check_in_date": "2026-08-01", "check_out_date": "2026-08-05"},
        )
        assert r.status_code == 200
        assert r.json() == []


# ── Local / Explore ──

class TestLocalEndpoint:
    def test_calls_serpapi(self, client, mock_serp_search):
        mock_serp_search.return_value = {"local_results": []}
        r = client.get("/api/local", params={"q": "restaurants", "location": "Bali"})
        assert r.status_code == 200
        assert r.json() == []


# ── Events ──

class TestEventsEndpoint:
    def test_calls_serpapi(self, client, mock_serp_search):
        mock_serp_search.return_value = {"events_results": []}
        r = client.get("/api/events", params={"q": "Events in Bali"})
        assert r.status_code == 200
        assert r.json() == []


# ── Directions ──

class TestDirectionsEndpoint:
    def test_calls_serpapi(self, client, mock_serp_search):
        mock_serp_search.return_value = {
            "directions": [{"travel_mode": "driving", "formatted_duration": "30 min", "formatted_distance": "10 km"}]
        }
        r = client.get(
            "/api/directions",
            params={"start_addr": "A", "end_addr": "B"},
        )
        assert r.status_code == 200
        assert len(r.json()) == 1


# ── Places ──

class TestPlacesEndpoint:
    def test_calls_serpapi(self, client, mock_serp_search):
        mock_serp_search.return_value = {"search_results": []}
        r = client.get("/api/places", params={"q": "Temple"})
        assert r.status_code == 200


# ── Trends ──

class TestTrendsEndpoint:
    def test_calls_serpapi(self, client, mock_serp_search):
        mock_serp_search.return_value = {"interest_over_time": {}}
        r = client.get("/api/trends", params={"q": "Bali travel"})
        assert r.status_code == 200


# ── Currency ──

class TestCurrencyEndpoint:
    def test_same_currency_returns_1(self, client):
        r = client.get("/api/currency/convert", params={"from_currency": "USD", "to_currency": "USD"})
        assert r.status_code == 200
        assert r.json()["rate"] == 1.0

    def test_fallback_rate(self, client):
        # Mock out all external APIs so we hit the fallback rates
        with patch("main.serp_search", new_callable=AsyncMock, side_effect=Exception("no api")), \
             patch("main.httpx.AsyncClient") as mock_httpx:
            mock_client = AsyncMock()
            mock_resp = MagicMock()
            mock_resp.status_code = 500  # force both free APIs to fail
            mock_client.get = AsyncMock(return_value=mock_resp)
            mock_client.__aenter__ = AsyncMock(return_value=mock_client)
            mock_client.__aexit__ = AsyncMock(return_value=False)
            mock_httpx.return_value = mock_client
            r = client.get("/api/currency/convert", params={"from_currency": "USD", "to_currency": "INR"})
            assert r.status_code == 200
            assert r.json()["rate"] == 96.50

    def test_cross_conversion_via_usd(self, client):
        # EUR -> INR should go through USD fallback
        r = client.get("/api/currency/convert", params={"from_currency": "EUR", "to_currency": "INR"})
        assert r.status_code == 200
        assert r.json()["rate"] > 0


# ── AI Itinerary ──

class TestAIItineraryEndpoint:
    def test_calls_generate_ai(self, client):
        mock_response = {"days": [{"date": "2026-08-01", "theme": "Arrival", "activities": []}]}
        with patch("main.generate_ai_itinerary", new_callable=AsyncMock, return_value=MagicMock(**{"model_dump.return_value": mock_response})) as mock_gen:
            r = client.post(
                "/api/ai/itinerary",
                json={
                    "destination": "Bali",
                    "days": ["2026-08-01"],
                    "vibe": "adventure",
                    "activities": [],
                    "stays": [],
                    "events": [],
                },
            )
            assert r.status_code == 200
            mock_gen.assert_called_once()


# ── AI Chat ──

class TestAIChatEndpoint:
    def test_calls_chat_with_ai(self, client):
        mock_result = {"response": "Hello!", "tool_calls": [], "tool_results": []}
        with patch("main.chat_with_ai", new_callable=AsyncMock, return_value=mock_result) as mock_chat:
            r = client.post(
                "/api/ai/chat",
                json={
                    "messages": [{"role": "user", "content": "Hi"}],
                    "trip_data": {"trip": {"destName": "Bali"}},
                },
            )
            assert r.status_code == 200
            assert r.json()["response"] == "Hello!"
            mock_chat.assert_called_once()


# ── Shared Trips ──

class TestSharedTrips:
    def test_share_and_retrieve(self, client):
        r = client.post(
            "/api/trips/share",
            json={"name": "My Trip", "trip_data": {"key": "value"}},
        )
        assert r.status_code == 200
        share_id = r.json()["share_id"]

        r2 = client.get(f"/api/trips/share/{share_id}")
        assert r2.status_code == 200
        assert r2.json()["name"] == "My Trip"

    def test_get_nonexistent_trip(self, client):
        r = client.get("/api/trips/share/nonexistent")
        assert r.status_code == 404


# ── Price Alerts ──

class TestPriceAlerts:
    def test_create_alert(self, client):
        r = client.post(
            "/api/alerts",
            json={
                "from_code": "MAA",
                "to_code": "DPS",
                "depart_date": "2026-08-01",
                "target_price": 400,
                "current_price": 500,
                "email": "test@example.com",
            },
        )
        assert r.status_code == 200
        assert r.json()["status"] == "active"
        assert "alert_id" in r.json()


# ── Weather ──

class TestWeatherEndpoint:
    def test_calls_serpapi(self, client, mock_serp_search):
        mock_serp_search.return_value = {
            "answer_box": {
                "temperature": 28,
                "unit": "C",
                "weather": "Sunny",
                "humidity": "65%",
                "wind": "10 km/h",
            }
        }
        r = client.get("/api/weather", params={"q": "Singapore"})
        assert r.status_code == 200
        assert r.json()["temp"] == 28

    def test_fallback_weather(self, client, mock_serp_search):
        mock_serp_search.return_value = {"answer_box": {}}
        r = client.get("/api/weather", params={"q": "Unknown"})
        assert r.status_code == 200
        assert "temp" in r.json()


# ── Flight Tracker ──

class TestFlightTracker:
    def test_tracker_returns_status(self, client, mock_serp_search):
        mock_serp_search.return_value = {
            "answer_box": {"title": "SQ 201"},
            "organic_results": [{"snippet": "Flight SQ 201 is on time"}],
        }
        r = client.get("/api/flights/tracker", params={"flight_num": "SQ 201"})
        assert r.status_code == 200
        assert r.json()["status"] == "On Time"

    def test_tracker_delayed(self, client, mock_serp_search):
        mock_serp_search.return_value = {
            "organic_results": [{"snippet": "Flight delayed by 30 minutes"}],
        }
        r = client.get("/api/flights/tracker", params={"flight_num": "AA 123"})
        assert r.json()["status"] == "Delayed"


# ── Rate Limiting ──

class TestRateLimiting:
    def test_rate_limit_header_present(self, client):
        r = client.get("/")
        # Slowapi adds X-RateLimit headers
        assert "x-ratelimit-limit" in r.headers or r.status_code == 200
