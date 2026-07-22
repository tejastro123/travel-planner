from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any

class FlightLeg(BaseModel):
    departure_airport_id: str
    departure_time: str
    arrival_airport_id: str
    arrival_time: str
    duration_mins: int
    airline: str
    travel_class: str

class FlightOption(BaseModel):
    id: str
    price: float
    airline: str
    duration_mins: int
    stops: int
    legs: List[FlightLeg]
    carbon_emissions_kg: Optional[float] = None

class HotelOption(BaseModel):
    id: str
    name: str
    type: Optional[str] = None
    rating: Optional[float] = None
    reviews_count: Optional[int] = None
    price_per_night: Optional[float] = None
    amenities: List[str] = Field(default_factory=list)
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    hotel_class: Optional[str] = None

class ExploreOption(BaseModel):
    id: str
    title: str
    type: Optional[str] = None
    rating: Optional[float] = None
    reviews_count: Optional[int] = None
    address: Optional[str] = None
    hours: Optional[str] = None
    price_level: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    source: str = "google_local"  # could be local, tripadvisor, etc.

class EventOption(BaseModel):
    id: str
    title: str
    date_string: Optional[str] = None
    venue_name: Optional[str] = None
    address: Optional[str] = None
    description: Optional[str] = None
    link: Optional[str] = None

class RouteOption(BaseModel):
    travel_mode: str
    duration_text: str
    distance_text: str
    via: Optional[str] = None

class CurrencyResponse(BaseModel):
    rate: float
    from_currency: str
    to_currency: str

class AIItineraryItem(BaseModel):
    title: str
    time_of_day: str  # e.g., "Morning", "Afternoon", "Evening"
    description: str
    tag: str  # e.g., "Explore", "Stay", "Dining", "Transit", "Event"
    cost: float = 0.0

class AIDayPlan(BaseModel):
    date: str
    theme: str
    activities: List[AIItineraryItem]

class AIItineraryResponse(BaseModel):
    days: List[AIDayPlan]

class ForgotPasswordRequest(BaseModel):
    email: str

class ResetPasswordRequest(BaseModel):
    token: str
    password: str
