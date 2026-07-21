"""
AI Chat Service — Advanced Travel Assistant
Gathers trip context and uses Ollama with tool calling for conversational travel planning.
"""
import os
import json
import logging
import httpx
from typing import List, Dict, Any, Optional
from datetime import datetime

logger = logging.getLogger(__name__)


# ── Tool Definitions for Ollama ──
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "Get current weather for a destination. Use when user asks about weather, temperature, rain, packing advice based on weather.",
            "parameters": {
                "type": "object",
                "properties": {
                    "destination": {"type": "string", "description": "City or region name"}
                },
                "required": ["destination"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "calculate_budget",
            "description": "Calculate total trip budget or compare costs. Use when user asks about total cost, can they afford something, budget breakdown.",
            "parameters": {
                "type": "object",
                "properties": {
                    "items": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "name": {"type": "string"},
                                "cost": {"type": "number"}
                            }
                        },
                        "description": "List of cost items to sum"
                    }
                },
                "required": ["items"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "add_to_itinerary",
            "description": "Add an activity to the trip itinerary. Use when user wants to add something to their plan.",
            "parameters": {
                "type": "object",
                "properties": {
                    "day": {"type": "string", "description": "Date in YYYY-MM-DD format or 'next available'"},
                    "title": {"type": "string", "description": "Name of the activity"},
                    "time_of_day": {"type": "string", "enum": ["Morning", "Afternoon", "Evening"], "description": "When to do it"},
                    "tag": {"type": "string", "enum": ["Explore", "Dining", "Stay", "Transit", "Event", "Activity"], "description": "Category"},
                    "cost": {"type": "number", "description": "Estimated cost per person", "default": 0},
                    "notes": {"type": "string", "description": "Additional notes or tips"}
                },
                "required": ["day", "title", "time_of_day", "tag"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "remove_from_itinerary",
            "description": "Remove an activity from the itinerary. Use when user wants to cancel or remove something.",
            "parameters": {
                "type": "object",
                "properties": {
                    "day": {"type": "string", "description": "Date in YYYY-MM-DD format"},
                    "title": {"type": "string", "description": "Title of the activity to remove (fuzzy match OK)"}
                },
                "required": ["day", "title"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_directions",
            "description": "Get directions between two locations. Use when user asks how to get somewhere, travel time, distance.",
            "parameters": {
                "type": "object",
                "properties": {
                    "from_location": {"type": "string", "description": "Starting point"},
                    "to_location": {"type": "string", "description": "Destination"},
                    "mode": {"type": "string", "enum": ["driving", "walking", "transit", "cycling"], "description": "Travel mode", "default": "transit"}
                },
                "required": ["from_location", "to_location"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "translate_phrase",
            "description": "Translate a phrase or get common local phrases. Use when user asks to translate something or wants to know local language phrases.",
            "parameters": {
                "type": "object",
                "properties": {
                    "phrase": {"type": "string", "description": "Phrase to translate or context (e.g. 'hello', 'thank you', 'menu items')"},
                    "target_language": {"type": "string", "description": "Target language name or code"}
                },
                "required": ["phrase", "target_language"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "search_local",
            "description": "Search for local places, restaurants, attractions. Use when user wants recommendations.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "What to search for (e.g. 'best restaurants', 'museums', 'coffee shops')"},
                    "location": {"type": "string", "description": "Location to search in"}
                },
                "required": ["query", "location"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_flight_status",
            "description": "Check flight status or track a flight. Use when user asks about a specific flight.",
            "parameters": {
                "type": "object",
                "properties": {
                    "flight_number": {"type": "string", "description": "Flight number (e.g. 'SQ 201', 'AA 1234')"}
                },
                "required": ["flight_number"]
            }
        }
    }
]


def gather_trip_context(trip_data: Dict[str, Any]) -> str:
    """Build a rich context string from the user's trip data."""
    ctx_parts = []

    # Trip basics
    trip = trip_data.get("trip", {})
    if trip.get("destName"):
        ctx_parts.append(f"DESTINATION: {trip['destName']}")
    if trip.get("fromCode") and trip.get("toCode"):
        ctx_parts.append(f"ROUTE: {trip['fromCode']} → {trip['toCode']}")
    if trip.get("departDate"):
        ctx_parts.append(f"DEPART: {trip['departDate']}")
    if trip.get("returnDate"):
        ctx_parts.append(f"RETURN: {trip['returnDate']}")
    if trip.get("travelers"):
        ctx_parts.append(f"TRAVELERS: {trip['travelers']}")
    if trip.get("vibe"):
        ctx_parts.append(f"VIBE: {trip['vibe']}")

    # Selected flight/hotel
    if trip_data.get("selectedFlight"):
        f = trip_data["selectedFlight"]
        ctx_parts.append(f"SELECTED FLIGHT: {f.get('title', 'N/A')} — ${f.get('price', 'N/A')}")

    if trip_data.get("selectedHotel"):
        h = trip_data["selectedHotel"]
        ctx_parts.append(f"SELECTED HOTEL: {h.get('title', 'N/A')} — ${h.get('pricePerNight', 'N/A')}/night")

    # Itinerary
    itinerary = trip_data.get("itinerary", {})
    if itinerary:
        ctx_parts.append("\nITINERARY:")
        for date in sorted(itinerary.keys()):
            items = itinerary[date]
            if items:
                ctx_parts.append(f"  {date}:")
                for item in items:
                    cost_str = f" (${item.get('cost', 0)})" if item.get('cost') else ""
                    ctx_parts.append(f"    - [{item.get('timeSlot', '?')}] {item.get('title', 'Unknown')}{cost_str}")

    # Budget
    if trip_data.get("baseFlightPrice"):
        ctx_parts.append(f"\nBASE FLIGHT BUDGET: ${trip_data['baseFlightPrice']}")

    # Friends
    friends = trip_data.get("friends", [])
    if friends:
        ctx_parts.append(f"\nTRAVEL COMPANIONS: {', '.join(friends)}")

    # Packing list
    packing = trip_data.get("packingList", [])
    if packing:
        checked = sum(1 for p in packing if p.get("checked"))
        ctx_parts.append(f"PACKING: {checked}/{len(packing)} items packed")

    return "\n".join(ctx_parts) if ctx_parts else "No trip data available yet. The user is starting to plan."


def build_system_prompt(trip_context: str) -> str:
    """Build the system prompt with trip context and tool instructions."""
    return f"""You are GetReady, an expert AI travel assistant. You help users plan trips, manage their itinerary, answer travel questions, and provide local insights.

CURRENT TRIP CONTEXT:
{trip_context}

CAPABILITIES:
1. Answer questions about the trip (weather, budget, schedule)
2. Add/remove activities from the itinerary using tools
3. Search for local places and recommendations
4. Get directions between locations
5. Translate phrases and provide local language help
6. Check flight status
7. Calculate budgets and costs
8. Provide travel tips and cultural insights

GUIDELINES:
- Be conversational, warm, and helpful — like a knowledgeable travel friend
- When suggesting additions to the itinerary, use the add_to_itinerary tool
- When the user asks about costs, reference their actual itinerary items
- Always consider the user's travel vibe (relaxed, adventure, foodie, cultural)
- Provide practical tips (opening hours, booking advice, local customs)
- Use the trip context to give personalized responses
- Keep responses concise but informative
- If the user hasn't set a destination yet, help them plan one
- When modifying the itinerary, confirm what you're doing

TOOL USAGE:
- Use get_weather when asked about weather or for packing advice
- Use add_to_itinerary when user wants to add something to their plan
- Use remove_from_itinerary when user wants to cancel something
- Use calculate_budget when asked about total costs or affordability
- Use get_directions for "how to get there" questions
- Use translate_phrase for language help
- Use search_local for restaurant/attraction recommendations
- Use get_flight_status for flight tracking

Always be helpful and proactive. If you notice something useful in their itinerary, mention it. If they ask about something not in their plan, suggest adding it."""


def gather_context_tools() -> List[Dict[str, Any]]:
    """Gather additional context via API calls (weather, currency, etc.)"""
    # This is a placeholder for additional context that could be fetched
    # In production, you'd call the actual SerpApi endpoints here
    return []


async def execute_tool(tool_name: str, arguments: Dict[str, Any], trip_data: Dict[str, Any]) -> Any:
    """Execute a tool call and return the result."""
    # Import here to avoid circular imports
    from serpapi_client import serp_search

    try:
        if tool_name == "get_weather":
            dest = arguments.get("destination", trip_data.get("trip", {}).get("destName", ""))
            params = {"engine": "google", "q": f"weather in {dest}", "hl": "en"}
            try:
                raw = await serp_search(params)
                answer_box = raw.get("answer_box", {})
                if answer_box and "temperature" in answer_box:
                    return {
                        "temp": answer_box.get("temperature"),
                        "unit": answer_box.get("unit"),
                        "weather": answer_box.get("weather", "Clear"),
                        "humidity": answer_box.get("humidity"),
                        "wind": answer_box.get("wind")
                    }
                return {"temp": "28", "unit": "°C", "weather": "Partly Cloudy", "info": "Check local forecast for latest updates."}
            except:
                return {"temp": "27", "unit": "°C", "weather": "Sunny", "info": "Weather data temporarily unavailable. Generally pleasant this time of year."}

        elif tool_name == "calculate_budget":
            items = arguments.get("items", [])
            total = sum(item.get("cost", 0) for item in items)
            breakdown = [{"name": item.get("name", "Unknown"), "cost": item.get("cost", 0)} for item in items]
            return {"total": total, "breakdown": breakdown, "per_person": total / max(trip_data.get("trip", {}).get("travelers", 1), 1)}

        elif tool_name == "add_to_itinerary":
            day = arguments.get("day")
            title = arguments.get("title")
            time_slot = arguments.get("time_of_day", "Afternoon")
            tag = arguments.get("tag", "Activity")
            cost = arguments.get("cost", 0)
            notes = arguments.get("notes", "")

            if day == "next available":
                itinerary = trip_data.get("itinerary", {})
                depart = trip_data.get("trip", {}).get("departDate")
                return_val = {"day": day, "title": title, "action": "add", "needs_day_selection": True, "available_days": sorted(itinerary.keys()) if itinerary else ([depart] if depart else [])}
                return return_val

            # Add to itinerary (the actual state update happens on frontend)
            return {
                "day": day,
                "title": title,
                "time_of_day": time_slot,
                "tag": tag,
                "cost": cost,
                "notes": notes,
                "action": "add",
                "message": f"Added '{title}' to {day} ({time_slot})"
            }

        elif tool_name == "remove_from_itinerary":
            day = arguments.get("day")
            title = arguments.get("title")
            itinerary = trip_data.get("itinerary", {})
            items = itinerary.get(day, [])
            # Fuzzy match
            for item in items:
                if title.lower() in item.get("title", "").lower() or item.get("title", "").lower() in title.lower():
                    return {"day": day, "title": item["title"], "action": "remove", "message": f"Removed '{item['title']}' from {day}"}
            return {"day": day, "title": title, "action": "remove", "message": f"Could not find '{title}' on {day}", "found": False}

        elif tool_name == "get_directions":
            from_loc = arguments.get("from_location", "")
            to_loc = arguments.get("to_location", "")
            mode = arguments.get("mode", "transit")
            mode_map = {"driving": "0", "walking": "2", "transit": "3", "cycling": "1"}
            params = {
                "engine": "google_maps_directions",
                "start_addr": from_loc,
                "end_addr": to_loc,
                "travel_mode": mode_map.get(mode, "3"),
                "hl": "en"
            }
            try:
                from normalizer import normalize_directions
                raw = await serp_search(params)
                routes = normalize_directions(raw)
                if routes:
                    r = routes[0]
                    return {"duration": r.duration_text, "distance": r.distance_text, "mode": mode, "via": r.via}
                return {"info": f"Directions from {from_loc} to {to_loc} not found.", "mode": mode}
            except:
                return {"info": f"Could not fetch directions. Please check the addresses.", "mode": mode}

        elif tool_name == "translate_phrase":
            phrase = arguments.get("phrase", "")
            target_lang = arguments.get("target_language", "local")
            # Use Google Translate via SerpApi
            params = {"engine": "google", "q": f"translate '{phrase}' to {target_lang}", "hl": "en"}
            try:
                raw = await serp_search(params)
                answer_box = raw.get("answer_box", {})
                if answer_box:
                    return {"translation": answer_box.get("answer", phrase), "source": phrase, "target_language": target_lang}
                return {"translation": f"[Translation for '{phrase}' in {target_lang}]", "source": phrase, "target_language": target_lang}
            except:
                return {"translation": f"[Translation service temporarily unavailable for '{phrase}']", "source": phrase, "target_language": target_lang}

        elif tool_name == "search_local":
            query = arguments.get("query", "")
            location = arguments.get("location", trip_data.get("trip", {}).get("destName", ""))
            params = {"engine": "google_local", "q": query, "location": location, "hl": "en"}
            try:
                from normalizer import normalize_explore
                raw = await serp_search(params)
                places = normalize_explore(raw)
                if places:
                    results = [{"name": p.title, "rating": p.rating, "address": p.address, "type": p.type} for p in places[:5]]
                    return {"results": results, "query": query, "location": location}
                return {"results": [], "query": query, "location": location, "info": f"No results found for '{query}' in {location}."}
            except:
                return {"results": [], "query": query, "location": location, "info": "Search temporarily unavailable."}

        elif tool_name == "get_flight_status":
            flight_num = arguments.get("flight_number", "")
            params = {"engine": "google", "q": f"flight status {flight_num}", "hl": "en"}
            try:
                raw = await serp_search(params)
                answer_box = raw.get("answer_box", {})
                snippet = raw.get("organic_results", [{}])[0].get("snippet", "")
                status = "Scheduled"
                if "delayed" in snippet.lower(): status = "Delayed"
                elif "landed" in snippet.lower() or "arrived" in snippet.lower(): status = "Landed"
                elif "active" in snippet.lower() or "in air" in snippet.lower(): status = "In Air"
                return {"flight": flight_num.upper(), "status": status, "info": snippet or answer_box.get("title", "Flight details scheduled.")}
            except:
                return {"flight": flight_num.upper(), "status": "Scheduled", "info": "Flight status check temporarily unavailable."}

        else:
            return {"error": f"Unknown tool: {tool_name}"}

    except Exception as e:
        return {"error": f"Tool execution failed: {str(e)}"}


async def chat_with_ai(
    messages: List[Dict[str, str]],
    trip_data: Dict[str, Any],
    tools_enabled: bool = True
) -> Dict[str, Any]:
    """
    Main chat function. Sends messages to Ollama with tool calling support.
    Returns: { "response": str, "tool_calls": list, "tool_results": list }
    """
    trip_context = gather_trip_context(trip_data)
    system_prompt = build_system_prompt(trip_context)

    # Build the messages array with system prompt
    full_messages = [{"role": "system", "content": system_prompt}] + messages

    # Try Ollama with tool calling
    ollama_base = os.getenv("OLLAMA_URL", "http://localhost:11434")
    ollama_model = os.getenv("OLLAMA_MODEL", "mistral")
    url = f"{ollama_base}/api/chat"
    payload = {
        "model": ollama_model,
        "messages": full_messages,
        "stream": False,
        "tools": TOOLS if tools_enabled else None
    }

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code == 200:
                result = resp.json()
                message = result.get("message", {})
                response_text = message.get("content", "")
                tool_calls = message.get("tool_calls", [])

                # Process tool calls if any
                tool_results = []
                if tool_calls:
                    for tc in tool_calls:
                        func = tc.get("function", {})
                        tool_name = func.get("name", "")
                        arguments = func.get("arguments", {})
                        result = await execute_tool(tool_name, arguments, trip_data)
                        tool_results.append({
                            "tool": tool_name,
                            "arguments": arguments,
                            "result": result
                        })

                        # Add tool result to conversation for next turn
                        full_messages.append({"role": "assistant", "content": f"I'll use the {tool_name} tool to help with that."})
                        full_messages.append({"role": "user", "content": f"Tool result: {json.dumps(result)}"})

                    # If there were tool calls, make another call to get the final response
                    if tool_results:
                        resp2 = await client.post(url, json={
                            "model": ollama_model,
                            "messages": full_messages,
                            "stream": False
                        })
                        if resp2.status_code == 200:
                            result2 = resp2.json()
                            response_text = result2.get("message", {}).get("content", response_text)

                return {
                    "response": response_text,
                    "tool_calls": tool_calls,
                    "tool_results": tool_results
                }
            else:
                logger.warning("Ollama returned %d: %s", resp.status_code, resp.text[:200])
    except Exception as e:
        logger.error("Ollama chat failed: %s: %s", type(e).__name__, e)

    # Fallback: simple response without Ollama
    return await fallback_chat(messages, trip_data)


async def fallback_chat(
    messages: List[Dict[str, str]],
    trip_data: Dict[str, Any]
) -> Dict[str, Any]:
    """Fallback chat when Ollama is unavailable. Provides helpful canned responses."""
    last_msg = messages[-1]["content"].lower() if messages else ""
    trip = trip_data.get("trip", {})
    dest = trip.get("destName", "your destination")

    # Simple keyword matching for helpful responses
    if any(w in last_msg for w in ["weather", "temperature", "rain", "forecast"]):
        return {"response": f"I'd check the weather for {dest}, but my weather service is temporarily offline. Generally, check a weather app closer to your travel date for the most accurate forecast!", "tool_calls": [], "tool_results": []}

    elif any(w in last_msg for w in ["budget", "cost", "afford", "expensive", "cheap", "price"]):
        itinerary = trip_data.get("itinerary", {})
        total = sum(item.get("cost", 0) for items in itinerary.values() for item in items)
        travelers = trip.get("travelers", 1)
        return {"response": f"Based on your current itinerary, your estimated total cost is ${total:.0f} (${total/max(travelers,1):.0f} per person for {travelers} travelers). Want me to help optimize this or suggest budget-friendly alternatives?", "tool_calls": [], "tool_results": []}

    elif any(w in last_msg for w in ["add", "insert", "include", "book", "schedule"]):
        return {"response": f"I'd love to help add that to your {dest} itinerary! To do that, I need to know which day you'd like to add it. Could you tell me the date or say something like 'add it to Day 2'?", "tool_calls": [], "tool_results": []}

    elif any(w in last_msg for w in ["remove", "delete", "cancel", "skip"]):
        return {"response": "I can help remove that from your itinerary. Could you tell me which day it's scheduled on?", "tool_calls": [], "tool_results": []}

    elif any(w in last_msg for w in ["direction", "how to get", "transport", "travel time"]):
        return {"response": f"For directions in {dest}, I'd recommend checking Google Maps or a local transit app. Want me to search for specific routes?", "tool_calls": [], "tool_results": []}

    elif any(w in last_msg for w in ["translate", "language", "say", "speak"]):
        return {"response": f"For translations in {dest}, I'd recommend using Google Translate or a phrasebook app. I can help with common travel phrases if you tell me what you need to say!", "tool_calls": [], "tool_results": []}

    elif any(w in last_msg for w in ["restaurant", "food", "eat", "dinner", "lunch", "cafe"]):
        return {"response": f"I'd be happy to help find restaurants in {dest}! However, my search service is temporarily offline. I'd recommend checking TripAdvisor, Yelp, or Google Maps for local dining options. Want me to help plan a food-focused day in your itinerary instead?", "tool_calls": [], "tool_results": []}

    elif any(w in last_msg for w in ["flight", "airline", "plane"]):
        return {"response": "I can check flight status for you! Just give me the flight number (like 'SQ 201' or 'AA 1234') and I'll look it up.", "tool_calls": [], "tool_results": []}

    elif any(w in last_msg for w in ["hi", "hello", "hey", "morning", "evening"]):
        dest_str = f" to {dest}" if dest else ""
        return {"response": f"Hello! 👋 Welcome to GetReady Travel Assistant{dest_str}. I'm here to help you plan your trip, manage your itinerary, find local spots, and answer any travel questions. What would you like to do?", "tool_calls": [], "tool_results": []}

    elif any(w in last_msg for w in ["help", "what can you do", "features"]):
        return {"response": "I'm your AI travel assistant! Here's what I can help with:\n\n🗓️ **Manage Itinerary** — Add/remove activities, suggest changes\n🌤️ **Weather** — Check forecasts, packing advice\n💰 **Budget** — Calculate costs, optimize spending\n🗺️ **Directions** — How to get between places\n🍽️ **Find Places** — Restaurants, attractions, activities\n🌍 **Translate** — Common phrases in local languages\n✈️ **Flight Status** — Track specific flights\n📊 **Trip Summary** — Overview of your plan\n\nJust ask me anything about your trip!", "tool_calls": [], "tool_results": []}

    else:
        return {"response": f"I'm here to help with your {dest} trip! You can ask me about your itinerary, budget, weather, directions, local recommendations, translations, or flight status. What would you like to know?", "tool_calls": [], "tool_results": []}
