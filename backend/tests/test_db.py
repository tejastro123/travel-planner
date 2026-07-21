"""Tests for db.py — cache, trips, alerts persistence."""
import time
import json
import db


class TestCacheHelpers:
    def test_cache_and_retrieve(self):
        params = {"engine": "google_flights", "q": "MAA to DPS"}
        response = {"best_flights": [{"price": 100}]}
        db.cache_response(params, response)
        result = db.get_cached_response(params)
        assert result == response

    def test_cache_miss_expired(self):
        params = {"engine": "google", "q": "test"}
        db.cache_response(params, {"data": "old"})
        result = db.get_cached_response(params, max_age_seconds=0)
        assert result is None

    def test_cache_different_keys(self):
        db.cache_response({"q": "aaa"}, {"result": "a"})
        db.cache_response({"q": "bbb"}, {"result": "b"})
        assert db.get_cached_response({"q": "aaa"}) == {"result": "a"}
        assert db.get_cached_response({"q": "bbb"}) == {"result": "b"}

    def test_cache_overwrite_same_key(self):
        db.cache_response({"q": "dup"}, {"v": 1})
        db.cache_response({"q": "dup"}, {"v": 2})
        assert db.get_cached_response({"q": "dup"}) == {"v": 2}

    def test_cache_miss_empty(self):
        assert db.get_cached_response({"q": "nonexistent"}) is None

    def test_cache_json_roundtrip(self):
        params = {"key": "special"}
        response = {"nested": {"list": [1, 2, 3]}, "unicode": "café"}
        db.cache_response(params, response)
        assert db.get_cached_response(params) == response


class TestSharedTrips:
    def test_save_and_get(self):
        trip_data = {"itinerary": {"2026-08-01": []}, "trip": {"destName": "Bali"}}
        assert db.save_shared_trip("trip_1", "My Bali Trip", trip_data) is True
        result = db.get_shared_trip("trip_1")
        assert result["name"] == "My Bali Trip"
        assert result["trip_data"]["trip"]["destName"] == "Bali"

    def test_get_nonexistent_returns_none(self):
        assert db.get_shared_trip("no_such_id") is None

    def test_overwrite_existing_trip(self):
        db.save_shared_trip("t1", "V1", {"a": 1})
        db.save_shared_trip("t1", "V2", {"a": 2})
        result = db.get_shared_trip("t1")
        assert result["name"] == "V2"
        assert result["trip_data"]["a"] == 2


class TestPriceAlerts:
    def test_create_and_get_active(self):
        db.create_price_alert(
            alert_id="al1", from_code="MAA", to_code="DPS",
            depart_date="2026-08-01", return_date="2026-08-05",
            created_price=500, target_price=400, email="test@example.com"
        )
        alerts = db.get_active_alerts()
        assert len(alerts) == 1
        assert alerts[0]["from_code"] == "MAA"
        assert alerts[0]["email"] == "test@example.com"
        assert alerts[0]["status"] == "active"

    def test_code_uppercased(self):
        db.create_price_alert(
            alert_id="al2", from_code="sin", to_code="dps",
            depart_date="2026-08-01", return_date=None,
            created_price=300, target_price=250, email="a@b.com"
        )
        alerts = db.get_active_alerts()
        assert alerts[0]["from_code"] == "SIN"
        assert alerts[0]["to_code"] == "DPS"

    def test_update_status(self):
        db.create_price_alert(
            alert_id="al3", from_code="MAA", to_code="DPS",
            depart_date="2026-08-01", return_date=None,
            created_price=500, target_price=400, email="x@y.com"
        )
        db.update_alert_status("al3", "triggered")
        alerts = db.get_active_alerts()
        assert len(alerts) == 0

    def test_multiple_alerts(self):
        for i in range(3):
            db.create_price_alert(
                alert_id=f"al{i}", from_code="A", to_code="B",
                depart_date="2026-08-01", return_date=None,
                created_price=100, target_price=80, email=f"u{i}@t.com"
            )
        assert len(db.get_active_alerts()) == 3
        db.update_alert_status("al1", "triggered")
        assert len(db.get_active_alerts()) == 2

    def test_return_date_optional(self):
        db.create_price_alert(
            alert_id="al_oneway", from_code="MAA", to_code="SIN",
            depart_date="2026-08-01", return_date=None,
            created_price=200, target_price=150, email="o@o.com"
        )
        alerts = db.get_active_alerts()
        assert alerts[0]["return_date"] is None
