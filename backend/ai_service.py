import os
import json
import logging
import httpx
from typing import List, Dict, Any, Optional
from schemas import AIItineraryResponse, AIDayPlan, AIItineraryItem

logger = logging.getLogger(__name__)

# Configurable Ollama settings via environment
OLLAMA_BASE_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "mistral")
OLLAMA_TIMEOUT = float(os.getenv("OLLAMA_TIMEOUT", "180"))


async def generate_ai_itinerary(
    destination: str,
    days: List[str],
    vibe: str,
    activities: List[Dict[str, Any]],
    stays: List[Dict[str, Any]],
    events: List[Dict[str, Any]]
) -> AIItineraryResponse:
    """
    Generates a day-by-day itinerary using local Ollama (Mistral).
    Falls back to a mock generator if Ollama is unreachable.
    """
    prompt = f"""
You are a professional luxury travel planner.
Create a highly curated, logical day-by-day itinerary for a trip to: {destination}.
Duration: {len(days)} days (Dates: {', '.join(days)}).
Travel Vibe/Preference: {vibe}.

Here are some suggested stays:
{json.dumps(stays[:3], indent=2)}

Here are some recommended local places to explore:
{json.dumps(activities[:8], indent=2)}

Here are some events happening:
{json.dumps(events[:5], indent=2)}

Please arrange these items into a cohesive daily schedule. Group activities logically by proximity or theme. Add some realistic meals/dining recommendations as well.
For each activity, specify the title, time_of_day (Morning, Afternoon, Evening), a detailed description, tag (Explore, Stay, Dining, Transit, Event), and an estimated cost.

You MUST respond with a single, raw, valid JSON object matching the following structure:
{{
  "days": [
    {{
      "date": "YYYY-MM-DD",
      "theme": "Theme or highlight of the day",
      "activities": [
        {{
          "title": "Name of activity/stop",
          "time_of_day": "Morning",
          "description": "Engaging description of what to do, details, tips.",
          "tag": "Explore",
          "cost": 25.0
        }}
      ]
    }}
  ]
}}
"""

    url = f"{OLLAMA_BASE_URL}/api/generate"
    payload = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
        "format": "json"
    }
    try:
        async with httpx.AsyncClient(timeout=OLLAMA_TIMEOUT) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code == 200:
                result = resp.json()
                text = result.get("response", "")
                data = json.loads(text.strip())
                return AIItineraryResponse(**data)
            else:
                logger.warning("Ollama returned non-200: status=%d body=%s", resp.status_code, resp.text[:200])
    except Exception as e:
        logger.error("Ollama itinerary generation failed, using mock: %s: %s", type(e).__name__, e)

    # Fallback Mock Generator
    return generate_mock_itinerary(destination, days, vibe, activities, stays, events)


def generate_mock_itinerary(
    destination: str,
    days: List[str],
    vibe: str,
    activities: List[Dict[str, Any]],
    stays: List[Dict[str, Any]],
    events: List[Dict[str, Any]]
) -> AIItineraryResponse:
    """Generates a high-quality mock itinerary dynamically."""
    day_plans = []

    stay_name = stays[0]["name"] if stays else f"Premium Resort in {destination}"
    stay_price = stays[0].get("price_per_night", 150) if stays else 150

    act_pool = activities.copy()
    evt_pool = events.copy()

    themes = [
        f"Arrival & Settling into {destination}",
        "Local Landmarks & Hidden Gems Exploration",
        "Arts, Culture & Heritage Highlights",
        "Nature & Outdoor Adventure Escapades",
        "Culinary Discoveries & Nightlife Sensations",
        "Leisurely Shopping & Souvenir Walks",
        "Relaxation & Departure Preparation"
    ]

    for i, date in enumerate(days):
        theme = themes[i % len(themes)]
        day_activities = []

        if i == 0:
            day_activities.append(AIItineraryItem(
                title=f"Check-in at {stay_name}",
                time_of_day="Morning",
                description=f"Drop your luggage and settle into your cozy room. Unwind after your travel.",
                tag="Stay",
                cost=float(stay_price)
            ))

        explore_title = "Scenic City Walk"
        explore_desc = "Take a stroll around the city center to get your bearings, admire local architecture and take photos."
        explore_cost = 0.0

        if act_pool:
            act = act_pool.pop(0)
            explore_title = act.get("title", explore_title)
            explore_desc = f"Visit {explore_title}. Experience the local vibe and explore this highly-rated destination."
            if act.get("rating"):
                explore_desc += f" (Highly recommended with {act['rating']} ★ rating)."

        day_activities.append(AIItineraryItem(
            title=explore_title,
            time_of_day="Afternoon",
            description=explore_desc,
            tag="Explore",
            cost=explore_cost
        ))

        day_activities.append(AIItineraryItem(
            title=f"Local dinner in {destination}",
            time_of_day="Evening",
            description=f"Indulge in the authentic flavors of {destination} at a popular local tavern or market.",
            tag="Dining",
            cost=25.0
        ))

        if evt_pool and i % 2 == 1:
            evt = evt_pool.pop(0)
            day_activities.append(AIItineraryItem(
                title=evt.get("title", "Local Performance"),
                time_of_day="Evening",
                description=f"Attend the event: '{evt.get('title')}' at {evt.get('venue_name', 'local venue')}. {evt.get('description', '')}",
                tag="Event",
                cost=0.0
            ))

        day_plans.append(AIDayPlan(
            date=date,
            theme=theme,
            activities=day_activities
        ))

    return AIItineraryResponse(days=day_plans)
