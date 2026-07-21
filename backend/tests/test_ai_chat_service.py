"""Tests for ai_chat_service.py — context gathering, system prompt, tool execution, fallback chat."""
import pytest
from unittest.mock import patch, AsyncMock
from ai_chat_service import (
    gather_trip_context,
    build_system_prompt,
    execute_tool,
    fallback_chat,
    TOOLS,
)


class TestGatherTripContext:
    def test_empty_data(self):
        ctx = gather_trip_context({})
        assert "No trip data available" in ctx

    def test_destination(self, sample_trip_data):
        ctx = gather_trip_context(sample_trip_data)
        assert "DESTINATION: Bali" in ctx

    def test_route(self, sample_trip_data):
        ctx = gather_trip_context(sample_trip_data)
        assert "ROUTE: MAA → DPS" in ctx

    def test_dates(self, sample_trip_data):
        ctx = gather_trip_context(sample_trip_data)
        assert "DEPART: 2026-08-01" in ctx
        assert "RETURN: 2026-08-05" in ctx

    def test_travelers(self, sample_trip_data):
        ctx = gather_trip_context(sample_trip_data)
        assert "TRAVELERS: 2" in ctx

    def test_vibe(self, sample_trip_data):
        ctx = gather_trip_context(sample_trip_data)
        assert "VIBE: adventure" in ctx

    def test_selected_flight(self, sample_trip_data):
        ctx = gather_trip_context(sample_trip_data)
        assert "Singapore Airlines" in ctx
        assert "$450" in ctx

    def test_selected_hotel(self, sample_trip_data):
        ctx = gather_trip_context(sample_trip_data)
        assert "Bali Beach Resort" in ctx
        assert "$120/night" in ctx

    def test_itinerary(self, sample_trip_data):
        ctx = gather_trip_context(sample_trip_data)
        assert "ITINERARY:" in ctx
        assert "Arrive in Bali" in ctx

    def test_budget(self, sample_trip_data):
        ctx = gather_trip_context(sample_trip_data)
        assert "BASE FLIGHT BUDGET: $450" in ctx

    def test_friends(self, sample_trip_data):
        ctx = gather_trip_context(sample_trip_data)
        assert "Alice, Bob" in ctx

    def test_packing(self, sample_trip_data):
        ctx = gather_trip_context(sample_trip_data)
        assert "PACKING: 1/2 items packed" in ctx

    def test_partial_data(self):
        data = {"trip": {"destName": "Paris"}}
        ctx = gather_trip_context(data)
        assert "DESTINATION: Paris" in ctx
        assert "No trip data available" not in ctx


class TestBuildSystemPrompt:
    def test_contains_context(self):
        prompt = build_system_prompt("DESTINATION: Bali")
        assert "DESTINATION: Bali" in prompt

    def test_contains_role(self):
        prompt = build_system_prompt("")
        assert "GetReady" in prompt
        assert "travel assistant" in prompt.lower()

    def test_contains_capabilities(self):
        prompt = build_system_prompt("")
        assert "TOOL USAGE" in prompt


class TestTools:
    def test_tools_is_list(self):
        assert isinstance(TOOLS, list)
        assert len(TOOLS) >= 7

    def test_each_tool_has_function(self):
        for tool in TOOLS:
            assert "function" in tool
            assert "name" in tool["function"]
            assert "parameters" in tool["function"]


class TestExecuteTool:
    @pytest.mark.asyncio
    async def test_calculate_budget(self, sample_trip_data):
        result = await execute_tool(
            "calculate_budget",
            {"items": [{"name": "Flight", "cost": 400}, {"name": "Hotel", "cost": 200}]},
            sample_trip_data,
        )
        assert result["total"] == 600
        assert len(result["breakdown"]) == 2

    @pytest.mark.asyncio
    async def test_calculate_budget_empty(self, sample_trip_data):
        result = await execute_tool("calculate_budget", {"items": []}, sample_trip_data)
        assert result["total"] == 0

    @pytest.mark.asyncio
    async def test_calculate_budget_per_person(self, sample_trip_data):
        result = await execute_tool(
            "calculate_budget",
            {"items": [{"name": "X", "cost": 200}]},
            sample_trip_data,
        )
        # travelers=2 → per_person=100
        assert result["per_person"] == 100.0

    @pytest.mark.asyncio
    async def test_add_to_itinerary(self, sample_trip_data):
        result = await execute_tool(
            "add_to_itinerary",
            {"day": "2026-08-03", "title": "Surf Lesson", "time_of_day": "Morning", "tag": "Activity"},
            sample_trip_data,
        )
        assert result["action"] == "add"
        assert result["title"] == "Surf Lesson"

    @pytest.mark.asyncio
    async def test_add_to_itinerary_next_available(self, sample_trip_data):
        result = await execute_tool(
            "add_to_itinerary",
            {"day": "next available", "title": "Spa", "time_of_day": "Afternoon", "tag": "Activity"},
            sample_trip_data,
        )
        assert result["needs_day_selection"] is True
        assert "available_days" in result

    @pytest.mark.asyncio
    async def test_remove_from_itinerary_found(self, sample_trip_data):
        result = await execute_tool(
            "remove_from_itinerary",
            {"day": "2026-08-01", "title": "Beach Walk"},
            sample_trip_data,
        )
        assert result["action"] == "remove"
        assert "Beach Walk" in result["title"]

    @pytest.mark.asyncio
    async def test_remove_from_itinerary_not_found(self, sample_trip_data):
        result = await execute_tool(
            "remove_from_itinerary",
            {"day": "2026-08-01", "title": "Skydiving"},
            sample_trip_data,
        )
        assert result.get("found") is False

    @pytest.mark.asyncio
    async def test_unknown_tool(self, sample_trip_data):
        result = await execute_tool("fake_tool", {}, sample_trip_data)
        assert "error" in result


class TestFallbackChat:
    @pytest.mark.asyncio
    async def test_weather_keyword(self, sample_trip_data):
        messages = [{"role": "user", "content": "What's the weather like?"}]
        result = await fallback_chat(messages, sample_trip_data)
        assert "weather" in result["response"].lower()
        assert result["tool_calls"] == []

    @pytest.mark.asyncio
    async def test_budget_keyword(self, sample_trip_data):
        messages = [{"role": "user", "content": "What's my total budget?"}]
        result = await fallback_chat(messages, sample_trip_data)
        assert "$" in result["response"]

    @pytest.mark.asyncio
    async def test_add_keyword(self, sample_trip_data):
        messages = [{"role": "user", "content": "Add a new activity"}]
        result = await fallback_chat(messages, sample_trip_data)
        assert "add" in result["response"].lower()

    @pytest.mark.asyncio
    async def test_remove_keyword(self, sample_trip_data):
        messages = [{"role": "user", "content": "Remove that item"}]
        result = await fallback_chat(messages, sample_trip_data)
        assert "remove" in result["response"].lower()

    @pytest.mark.asyncio
    async def test_directions_keyword(self, sample_trip_data):
        messages = [{"role": "user", "content": "How do I get there?"}]
        result = await fallback_chat(messages, sample_trip_data)
        assert "direction" in result["response"].lower() or "google maps" in result["response"].lower()

    @pytest.mark.asyncio
    async def test_translate_keyword(self, sample_trip_data):
        messages = [{"role": "user", "content": "Translate hello to Indonesian"}]
        result = await fallback_chat(messages, sample_trip_data)
        assert "translat" in result["response"].lower()

    @pytest.mark.asyncio
    async def test_restaurant_keyword(self, sample_trip_data):
        messages = [{"role": "user", "content": "Find me a good restaurant"}]
        result = await fallback_chat(messages, sample_trip_data)
        assert "restaurant" in result["response"].lower() or "dining" in result["response"].lower()

    @pytest.mark.asyncio
    async def test_flight_keyword(self, sample_trip_data):
        messages = [{"role": "user", "content": "Check my flight status"}]
        result = await fallback_chat(messages, sample_trip_data)
        assert "flight" in result["response"].lower()

    @pytest.mark.asyncio
    async def test_greeting_keyword(self, sample_trip_data):
        messages = [{"role": "user", "content": "Hello!"}]
        result = await fallback_chat(messages, sample_trip_data)
        assert "hello" in result["response"].lower() or "welcome" in result["response"].lower()

    @pytest.mark.asyncio
    async def test_help_keyword(self, sample_trip_data):
        messages = [{"role": "user", "content": "What can you do?"}]
        result = await fallback_chat(messages, sample_trip_data)
        assert "itinerary" in result["response"].lower()

    @pytest.mark.asyncio
    async def test_default_response(self, sample_trip_data):
        messages = [{"role": "user", "content": "tell me about quantum physics"}]
        result = await fallback_chat(messages, sample_trip_data)
        assert result["response"]  # non-empty

    @pytest.mark.asyncio
    async def test_empty_messages(self, sample_trip_data):
        result = await fallback_chat([], sample_trip_data)
        assert result["response"]  # non-empty

    @pytest.mark.asyncio
    async def test_dest_in_response(self, sample_trip_data):
        messages = [{"role": "user", "content": "hello"}]
        result = await fallback_chat(messages, sample_trip_data)
        assert "Bali" in result["response"]
