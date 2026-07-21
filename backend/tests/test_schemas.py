"""Tests for schemas.py — Pydantic model validation."""
from schemas import (
    FlightLeg, FlightOption, HotelOption, ExploreOption,
    EventOption, RouteOption, CurrencyResponse,
    AIItineraryItem, AIDayPlan, AIItineraryResponse,
)


class TestFlightSchemas:
    def test_flight_leg_construction(self):
        leg = FlightLeg(
            departure_airport_id="MAA",
            departure_time="10:00",
            arrival_airport_id="SIN",
            arrival_time="14:00",
            duration_mins=240,
            airline="SQ",
            travel_class="Economy",
        )
        assert leg.departure_airport_id == "MAA"

    def test_flight_option_construction(self):
        opt = FlightOption(
            id="tok1", price=450.0, airline="SQ",
            duration_mins=720, stops=1, legs=[]
        )
        assert opt.carbon_emissions_kg is None

    def test_flight_option_with_carbon(self):
        opt = FlightOption(
            id="tok1", price=450.0, airline="SQ",
            duration_mins=720, stops=0, legs=[],
            carbon_emissions_kg=250.0,
        )
        assert opt.carbon_emissions_kg == 250.0


class TestHotelOption:
    def test_defaults(self):
        h = HotelOption(id="h1", name="Test Hotel")
        assert h.type is None
        assert h.rating is None
        assert h.amenities == []

    def test_full_construction(self):
        h = HotelOption(
            id="h1", name="Resort", type="Resort",
            rating=4.5, reviews_count=500, price_per_night=200.0,
            amenities=["Pool", "Spa"], latitude=-8.5, longitude=115.0,
        )
        assert h.rating == 4.5


class TestExploreOption:
    def test_source_default(self):
        e = ExploreOption(id="e1", title="Temple")
        assert e.source == "google_local"

    def test_all_fields(self):
        e = ExploreOption(
            id="e1", title="Temple", type="Place of Worship",
            rating=4.7, reviews_count=1000, address="Jl. Raya",
            hours="9-5", price_level="$$", latitude=-8.0, longitude=115.0,
        )
        assert e.price_level == "$$"


class TestEventOption:
    def test_construction(self):
        ev = EventOption(id="ev1", title="Festival", date_string="Jun 12")
        assert ev.venue_name is None
        assert ev.link is None


class TestRouteOption:
    def test_construction(self):
        r = RouteOption(
            travel_mode="driving", duration_text="45 min",
            distance_text="28 km", via="Highway 1",
        )
        assert r.via == "Highway 1"

    def test_optional_via(self):
        r = RouteOption(
            travel_mode="walking", duration_text="10 min",
            distance_text="1 km",
        )
        assert r.via is None


class TestCurrencyResponse:
    def test_construction(self):
        c = CurrencyResponse(rate=1.14, from_currency="EUR", to_currency="USD")
        assert c.rate == 1.14


class TestAISchemas:
    def test_itinerary_item(self):
        item = AIItineraryItem(
            title="Beach Walk", time_of_day="Morning",
            description="Enjoy the sunrise", tag="Explore", cost=0.0,
        )
        assert item.cost == 0.0

    def test_itinerary_item_default_cost(self):
        item = AIItineraryItem(
            title="Walk", time_of_day="Morning",
            description="Stroll", tag="Explore",
        )
        assert item.cost == 0.0

    def test_day_plan(self):
        plan = AIDayPlan(
            date="2026-08-01", theme="Arrival",
            activities=[],
        )
        assert plan.activities == []

    def test_itinerary_response(self):
        resp = AIItineraryResponse(days=[])
        assert resp.days == []
