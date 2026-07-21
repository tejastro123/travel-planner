"""Shared fixtures — every test gets a fresh temp DB so nothing leaks."""
import os
import sys
import tempfile
import pytest

# Ensure backend/ is on sys.path so imports like `import db` resolve
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

# Override DB_PATH to a temp file before anything imports db
import db as _db_module


@pytest.fixture(autouse=True)
def _temp_db(tmp_path):
    """Point every test at a throwaway SQLite database."""
    tmp_db = str(tmp_path / "test_travel.db")
    original = _db_module.DB_PATH
    _db_module.DB_PATH = tmp_db
    _db_module.init_db()
    yield tmp_db
    _db_module.DB_PATH = original


@pytest.fixture()
def sample_flight_raw():
    """Raw SerpApi-style response with best + other flights."""
    return {
        "best_flights": [
            {
                "flight_token": "tok_1",
                "price": 450,
                "total_duration": 720,
                "carbon_emissions": {"this_flight": 250000},
                "flights": [
                    {
                        "departure_airport": {"id": "MAA", "time": "2026-08-01 08:00"},
                        "arrival_airport": {"id": "SIN", "time": "2026-08-01 12:00"},
                        "duration": 360,
                        "airline": "Singapore Airlines",
                        "travel_class": "Economy",
                    },
                    {
                        "departure_airport": {"id": "SIN", "time": "2026-08-01 14:00"},
                        "arrival_airport": {"id": "DPS", "time": "2026-08-01 17:00"},
                        "duration": 180,
                        "airline": "Singapore Airlines",
                        "travel_class": "Economy",
                    },
                ],
            }
        ],
        "other_flights": [
            {
                "flight_token": "tok_2",
                "price": 320,
                "total_duration": 900,
                "flights": [
                    {
                        "departure_airport": {"id": "MAA", "time": "2026-08-01 23:00"},
                        "arrival_airport": {"id": "KUL", "time": "2026-08-02 04:00"},
                        "duration": 300,
                        "airline": "AirAsia",
                        "travel_class": "Economy",
                    },
                    {
                        "departure_airport": {"id": "KUL", "time": "2026-08-02 07:00"},
                        "arrival_airport": {"id": "DPS", "time": "2026-08-02 10:00"},
                        "duration": 300,
                        "airline": "AirAsia",
                        "travel_class": "Economy",
                    },
                ],
            }
        ],
    }


@pytest.fixture()
def sample_hotel_raw():
    """Raw SerpApi-style hotel response."""
    return {
        "properties": [
            {
                "property_token": "ht_1",
                "name": "Bali Beach Resort",
                "type": "Hotel",
                "overall_rating": 4.5,
                "reviews": 1200,
                "rate_per_night": {"lowest": "$120", "extracted_lowest": 120.0},
                "gps_coordinates": {"latitude": -8.65, "longitude": 115.21},
                "amenities": ["Pool", "Spa", "Gym", "WiFi", "Restaurant", "Bar", "Parking"],
                "hotel_class": "4",
            },
            {
                "property_token": "ht_2",
                "name": "Ubud Jungle Villa",
                "type": "Villa",
                "overall_rating": 4.8,
                "reviews": 340,
                "total_rate": {"lowest": "$200", "extracted_lowest": 200.0},
                "gps_coordinates": {"latitude": -8.50, "longitude": 115.26},
                "amenities": ["Pool", "WiFi", "Breakfast"],
                "hotel_class": "5",
            },
        ]
    }


@pytest.fixture()
def sample_explore_raw():
    """Raw SerpApi-style local results."""
    return {
        "local_results": [
            {
                "place_id": "pl_1",
                "title": "Tanah Lot Temple",
                "type": "Temple",
                "rating": 4.7,
                "reviews": 8500,
                "address": "Tanah Lot, Bali",
                "hours": "Open 7AM-7PM",
                "price": "$",
                "gps_coordinates": {"latitude": -8.62, "longitude": 115.08},
            }
        ]
    }


@pytest.fixture()
def sample_events_raw():
    """Raw SerpApi-style events response."""
    return {
        "events_results": [
            {
                "title": "Bali Arts Festival",
                "date": {"when": "Jun 12 – Jul 10, 2026", "start_date": "2026-06-12"},
                "venue": {"name": "Art Center Bali"},
                "address": ["Jl. Nusa Indah", "Denpasar, Bali"],
                "description": "Annual arts festival featuring local and international performances.",
                "link": "https://example.com/bali-arts",
            }
        ]
    }


@pytest.fixture()
def sample_directions_raw():
    """Raw SerpApi-style directions response."""
    return {
        "directions": [
            {
                "travel_mode": "driving",
                "formatted_duration": "45 mins",
                "formatted_distance": "28 km",
                "via": "Jl. Raya Seminyak",
            }
        ]
    }


@pytest.fixture()
def sample_trip_data():
    """Full trip state dict matching frontend shape."""
    return {
        "trip": {
            "destName": "Bali",
            "fromCode": "MAA",
            "toCode": "DPS",
            "departDate": "2026-08-01",
            "returnDate": "2026-08-05",
            "travelers": 2,
            "vibe": "adventure",
        },
        "selectedFlight": {"title": "Singapore Airlines", "price": 450},
        "selectedHotel": {"title": "Bali Beach Resort", "pricePerNight": 120},
        "itinerary": {
            "2026-08-01": [
                {"timeSlot": "Morning", "title": "Arrive in Bali", "cost": 0},
                {"timeSlot": "Afternoon", "title": "Beach Walk", "cost": 0},
            ],
            "2026-08-02": [
                {"timeSlot": "Morning", "title": "Temple Visit", "cost": 15},
                {"timeSlot": "Evening", "title": "Dinner at Local Tavern", "cost": 25},
            ],
        },
        "baseFlightPrice": 450,
        "friends": ["Alice", "Bob"],
        "packingList": [
            {"item": "Passport", "checked": True},
            {"item": "Sunscreen", "checked": False},
        ],
    }
