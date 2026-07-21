import uuid
from typing import List, Dict, Any, Optional


def _safe_float(val, default=None):
    """Safely cast a value to float, returning default on failure."""
    if val is None:
        return default
    try:
        return float(val)
    except (ValueError, TypeError):
        return default


from schemas import (
    FlightOption, FlightLeg, HotelOption,
    ExploreOption, EventOption, RouteOption
)

def normalize_flights(raw_data: Dict[str, Any]) -> List[FlightOption]:
    normalized = []
    
    # Combine best and other flights
    raw_list = raw_data.get("best_flights", []) + raw_data.get("other_flights", [])
    
    for item in raw_list:
        legs = []
        raw_legs = item.get("flights", [])
        for leg in raw_legs:
            legs.append(FlightLeg(
                departure_airport_id=leg.get("departure_airport", {}).get("id", "UNKNOWN"),
                departure_time=leg.get("departure_airport", {}).get("time", ""),
                arrival_airport_id=leg.get("arrival_airport", {}).get("id", "UNKNOWN"),
                arrival_time=leg.get("arrival_airport", {}).get("time", ""),
                duration_mins=leg.get("duration", 0),
                airline=leg.get("airline", "Unknown"),
                travel_class=leg.get("travel_class", "Economy")
            ))
        
        # Calculate stops
        stops = len(legs) - 1 if len(legs) > 0 else 0
        
        # Determine main airline
        airline_names = list(set([leg.airline for leg in legs]))
        main_airline = ", ".join(airline_names) if airline_names else "Unknown"
        
        # Carbon emissions in kg
        carbon = item.get("carbon_emissions", {}).get("this_flight")
        carbon_kg = (_safe_float(carbon) / 1000) if carbon else None
        
        total_dur = item.get("total_duration") or sum(leg.duration_mins for leg in legs)
        
        normalized.append(FlightOption(
            id=item.get("flight_token") or str(uuid.uuid4()),
            price=_safe_float(item.get("price"), 0.0),
            airline=main_airline,
            duration_mins=total_dur,
            stops=stops,
            legs=legs,
            carbon_emissions_kg=carbon_kg
        ))
        
    return normalized

def normalize_hotels(raw_data: Dict[str, Any]) -> List[HotelOption]:
    normalized = []
    properties = raw_data.get("properties", [])
    
    for item in properties:
        rate = item.get("rate_per_night", {}) or item.get("total_rate", {})
        price = rate.get("extracted_lowest") or rate.get("lowest")
        if isinstance(price, str):
            try:
                price = float(''.join(c for c in price if c.isdigit() or c == '.'))
            except (ValueError, TypeError):
                price = None
            
        gps = item.get("gps_coordinates", {})
        lat = gps.get("latitude") or item.get("latitude")
        lng = gps.get("longitude") or item.get("longitude")
        
        normalized.append(HotelOption(
            id=item.get("property_token") or item.get("hotel_id") or str(uuid.uuid4()),
            name=item.get("name", "Unnamed Property"),
            type=item.get("type", "Hotel"),
            rating=item.get("overall_rating"),
            reviews_count=item.get("reviews"),
            price_per_night=_safe_float(price),
            amenities=item.get("amenities", [])[:6], # limit to 6 key amenities
            latitude=_safe_float(lat),
            longitude=_safe_float(lng),
            hotel_class=item.get("hotel_class")
        ))
    return normalized

def normalize_explore(raw_data: Dict[str, Any]) -> List[ExploreOption]:
    normalized = []
    results = raw_data.get("local_results", [])
    
    # Check if inside local_results or similar fields
    for item in results:
        gps = item.get("gps_coordinates", {})
        lat = gps.get("latitude")
        lng = gps.get("longitude")
        
        normalized.append(ExploreOption(
            id=item.get("place_id") or item.get("title", "") + str(lat or ""),
            title=item.get("title", "Unnamed Place"),
            type=item.get("type"),
            rating=item.get("rating"),
            reviews_count=item.get("reviews"),
            address=item.get("address"),
            hours=item.get("hours"),
            price_level=item.get("price"),
            latitude=_safe_float(lat),
            longitude=_safe_float(lng)
        ))
    return normalized

def normalize_events(raw_data: Dict[str, Any]) -> List[EventOption]:
    normalized = []
    results = raw_data.get("events_results", [])
    
    for item in results:
        addr = item.get("address")
        if isinstance(addr, list):
            addr = ", ".join(addr)
            
        date_info = item.get("date", {})
        date_str = date_info.get("when") or date_info.get("start_date")
        
        normalized.append(EventOption(
            id=str(uuid.uuid4()),
            title=item.get("title", "Unnamed Event"),
            date_string=date_str,
            venue_name=item.get("venue", {}).get("name"),
            address=addr,
            description=item.get("description"),
            link=item.get("link")
        ))
    return normalized

def normalize_directions(raw_data: Dict[str, Any]) -> List[RouteOption]:
    normalized = []
    routes = raw_data.get("directions", [])
    
    for item in routes:
        normalized.append(RouteOption(
            travel_mode=item.get("travel_mode", "driving"),
            duration_text=item.get("formatted_duration", "0 min"),
            distance_text=item.get("formatted_distance", "0 km"),
            via=item.get("via")
        ))
    return normalized
