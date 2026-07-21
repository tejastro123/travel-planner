"""Tests for ai_service.py — mock itinerary generation (no Ollama needed)."""
import pytest
from ai_service import generate_mock_itinerary


class TestMockItinerary:
    def test_returns_correct_number_of_days(self):
        result = generate_mock_itinerary(
            destination="Bali",
            days=["2026-08-01", "2026-08-02", "2026-08-03"],
            vibe="adventure",
            activities=[],
            stays=[],
            events=[],
        )
        assert len(result.days) == 3

    def test_dates_match_input(self):
        dates = ["2026-08-01", "2026-08-02"]
        result = generate_mock_itinerary("Bali", dates, "relaxed", [], [], [])
        assert [d.date for d in result.days] == dates

    def test_checkin_only_on_first_day(self):
        result = generate_mock_itinerary("Bali", ["2026-08-01", "2026-08-02"], "adventure", [], [], [])
        day1_tags = [a.tag for a in result.days[0].activities]
        day2_tags = [a.tag for a in result.days[1].activities]
        assert "Stay" in day1_tags
        assert "Stay" not in day2_tags

    def test_dining_present_every_day(self):
        result = generate_mock_itinerary("Bali", ["2026-08-01", "2026-08-02"], "foodie", [], [], [])
        for day in result.days:
            tags = [a.tag for a in day.activities]
            assert "Dining" in tags

    def test_activities_consumed_from_pool(self):
        activities = [
            {"title": "Temple Visit", "rating": 4.5},
            {"title": "Rice Terrace Walk", "rating": 4.8},
        ]
        result = generate_mock_itinerary("Bali", ["2026-08-01"], "cultural", activities, [], [])
        titles = [a.title for a in result.days[0].activities]
        assert "Temple Visit" in titles

    def test_events_added_on_odd_days(self):
        events = [
            {"title": "Kecak Dance", "venue_name": "Uluwatu Temple"},
            {"title": "Art Market", "venue_name": "Ubud"},
        ]
        result = generate_mock_itinerary(
            "Bali", ["2026-08-01", "2026-08-02", "2026-08-03"], "adventure", [], [], events
        )
        # Events added on odd days (i=1, i=3, ...)
        day2_tags = [a.tag for a in result.days[1].activities]
        assert "Event" in day2_tags

    def test_stay_price_from_hotel(self):
        stays = [{"name": "Beach Villa", "price_per_night": 300}]
        result = generate_mock_itinerary("Bali", ["2026-08-01"], "luxury", [], stays, [])
        stay_item = [a for a in result.days[0].activities if a.tag == "Stay"][0]
        assert stay_item.cost == 300.0

    def test_stay_title_includes_hotel_name(self):
        stays = [{"name": "Beach Villa"}]
        result = generate_mock_itinerary("Bali", ["2026-08-01"], "luxury", [], stays, [])
        stay_item = [a for a in result.days[0].activities if a.tag == "Stay"][0]
        assert "Beach Villa" in stay_item.title

    def test_empty_days_returns_empty_response(self):
        result = generate_mock_itinerary("Bali", [], "adventure", [], [], [])
        assert len(result.days) == 0

    def test_each_day_has_at_least_two_activities(self):
        result = generate_mock_itinerary("Bali", ["2026-08-01"], "adventure", [], [], [])
        assert len(result.days[0].activities) >= 2

    def test_explore_item_has_nonzero_time(self):
        result = generate_mock_itinerary("Bali", ["2026-08-01"], "adventure", [], [], [])
        explore = [a for a in result.days[0].activities if a.tag == "Explore"]
        assert len(explore) >= 1
        assert explore[0].time_of_day in ("Morning", "Afternoon", "Evening")
