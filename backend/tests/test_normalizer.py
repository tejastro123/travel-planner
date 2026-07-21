"""Tests for normalizer.py — pure transformation functions, no I/O."""
from normalizer import (
    normalize_flights,
    normalize_hotels,
    normalize_explore,
    normalize_events,
    normalize_directions,
)
from schemas import FlightOption, HotelOption, ExploreOption, EventOption, RouteOption


class TestNormalizeFlights:
    def test_returns_list_of_flight_options(self, sample_flight_raw):
        result = normalize_flights(sample_flight_raw)
        assert len(result) == 2
        assert all(isinstance(f, FlightOption) for f in result)

    def test_best_flights_appear_first(self, sample_flight_raw):
        result = normalize_flights(sample_flight_raw)
        assert result[0].id == "tok_1"
        assert result[1].id == "tok_2"

    def test_price_parsed_correctly(self, sample_flight_raw):
        result = normalize_flights(sample_flight_raw)
        assert result[0].price == 450.0
        assert result[1].price == 320.0

    def test_stops_counted(self, sample_flight_raw):
        result = normalize_flights(sample_flight_raw)
        # 2 legs → 1 stop
        assert result[0].stops == 1

    def test_direct_flight_zero_stops(self):
        raw = {
            "best_flights": [
                {
                    "flight_token": "direct",
                    "price": 200,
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
        result = normalize_flights(raw)
        assert result[0].stops == 0
        assert len(result[0].legs) == 1

    def test_carbon_emissions_converted_to_kg(self, sample_flight_raw):
        result = normalize_flights(sample_flight_raw)
        assert result[0].carbon_emissions_kg == 250.0  # 250000 / 1000

    def test_missing_carbon_returns_none(self):
        raw = {"best_flights": [{"flights": [], "price": 100}]}
        result = normalize_flights(raw)
        assert result[0].carbon_emissions_kg is None

    def test_empty_input_returns_empty_list(self):
        assert normalize_flights({}) == []
        assert normalize_flights({"best_flights": [], "other_flights": []}) == []

    def test_airline_deduplication(self):
        raw = {
            "best_flights": [
                {
                    "flights": [
                        {"airline": "A", "travel_class": "Economy"},
                        {"airline": "A", "travel_class": "Economy"},
                    ]
                }
            ]
        }
        result = normalize_flights(raw)
        assert result[0].airline == "A"  # deduplicated

    def test_total_duration_from_field(self):
        raw = {
            "best_flights": [
                {
                    "total_duration": 500,
                    "flights": [
                        {"duration": 200},
                        {"duration": 200},
                    ],
                }
            ]
        }
        result = normalize_flights(raw)
        assert result[0].duration_mins == 500  # uses total_duration, not sum

    def test_fallback_duration_from_legs(self):
        raw = {
            "best_flights": [
                {
                    "flights": [
                        {"duration": 200},
                        {"duration": 200},
                    ],
                }
            ]
        }
        result = normalize_flights(raw)
        assert result[0].duration_mins == 400


class TestNormalizeHotels:
    def test_returns_hotel_options(self, sample_hotel_raw):
        result = normalize_hotels(sample_hotel_raw)
        assert len(result) == 2
        assert all(isinstance(h, HotelOption) for h in result)

    def test_price_parsed_from_rate(self, sample_hotel_raw):
        result = normalize_hotels(sample_hotel_raw)
        assert result[0].price_per_night == 120.0

    def test_price_parsed_from_total_rate(self, sample_hotel_raw):
        result = normalize_hotels(sample_hotel_raw)
        assert result[1].price_per_night == 200.0

    def test_amenities_limited_to_6(self, sample_hotel_raw):
        result = normalize_hotels(sample_hotel_raw)
        assert len(result[0].amenities) == 6

    def test_gps_coordinates_extracted(self, sample_hotel_raw):
        result = normalize_hotels(sample_hotel_raw)
        assert result[0].latitude == -8.65
        assert result[0].longitude == 115.21

    def test_empty_properties_returns_empty_list(self):
        assert normalize_hotels({}) == []

    def test_missing_price_returns_none(self):
        raw = {"properties": [{"name": "No Price Hotel"}]}
        result = normalize_hotels(raw)
        assert result[0].price_per_night is None


class TestNormalizeExplore:
    def test_returns_explore_options(self, sample_explore_raw):
        result = normalize_explore(sample_explore_raw)
        assert len(result) == 1
        assert isinstance(result[0], ExploreOption)

    def test_title_and_rating(self, sample_explore_raw):
        result = normalize_explore(sample_explore_raw)
        assert result[0].title == "Tanah Lot Temple"
        assert result[0].rating == 4.7

    def test_source_default_is_google_local(self, sample_explore_raw):
        result = normalize_explore(sample_explore_raw)
        assert result[0].source == "google_local"

    def test_empty_results(self):
        assert normalize_explore({}) == []


class TestNormalizeEvents:
    def test_returns_event_options(self, sample_events_raw):
        result = normalize_events(sample_events_raw)
        assert len(result) == 1
        assert isinstance(result[0], EventOption)

    def test_address_list_joined(self, sample_events_raw):
        result = normalize_events(sample_events_raw)
        assert result[0].address == "Jl. Nusa Indah, Denpasar, Bali"

    def test_date_string_from_when(self, sample_events_raw):
        result = normalize_events(sample_events_raw)
        assert result[0].date_string == "Jun 12 – Jul 10, 2026"

    def test_id_is_generated_uuid(self, sample_events_raw):
        result = normalize_events(sample_events_raw)
        assert result[0].id  # non-empty

    def test_empty_events(self):
        assert normalize_events({}) == []


class TestNormalizeDirections:
    def test_returns_route_options(self, sample_directions_raw):
        result = normalize_directions(sample_directions_raw)
        assert len(result) == 1
        assert isinstance(result[0], RouteOption)

    def test_fields(self, sample_directions_raw):
        r = normalize_directions(sample_directions_raw)[0]
        assert r.travel_mode == "driving"
        assert r.duration_text == "45 mins"
        assert r.distance_text == "28 km"
        assert r.via == "Jl. Raya Seminyak"

    def test_empty_directions(self):
        assert normalize_directions({}) == []
