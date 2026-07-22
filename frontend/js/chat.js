/* ═══════════════════════════════════════════════════════════════════
   AI TRAVEL ASSISTANT — Chat Panel
   Advanced chatbot with tool calling, voice input, and action buttons
   ═══════════════════════════════════════════════════════════════════ */

import { state, saveState, $, $all, el, api, showToast, escapeHtml } from "./app.js";

let chatHistory = [];
let isListening = false;
let recognition = null;

/* ── Chat Panel HTML ── */
/**
 * Get the HTML template for the chat panel.
 * @returns {string} - Chat panel HTML string
 */
export function getChatHTML() {
  return `
    <div class="chat-fab" id="chatFab" title="AI Travel Assistant">
      <span class="chat-fab-icon">🤖</span>
      <span class="chat-fab-pulse"></span>
    </div>

    <div class="chat-panel hidden" id="chatPanel">
      <div class="chat-header">
        <div class="chat-header-left">
          <span class="chat-avatar">🤖</span>
          <div>
            <div class="chat-title">GetReady Assistant</div>
            <div class="chat-status" id="chatStatus">Ready to help</div>
          </div>
        </div>
        <div class="chat-header-actions">
          <button class="chat-header-btn" id="chatClearBtn" title="Clear chat">🗑️</button>
          <button class="chat-header-btn" id="chatMinimizeBtn" title="Minimize">✕</button>
        </div>
      </div>

      <div class="chat-messages" id="chatMessages">
        <div class="chat-welcome">
          <div class="chat-welcome-icon">✈️</div>
          <h4>Hi! I'm your AI Travel Assistant</h4>
          <p>Ask me anything about your trip — itinerary, budget, weather, directions, or local recommendations.</p>
          <div class="chat-quick-actions">
            <button class="chat-quick-btn" data-msg="What's the weather at my destination?">🌤️ Weather</button>
            <button class="chat-quick-btn" data-msg="What's my total trip cost?">💰 Budget</button>
            <button class="chat-quick-btn" data-msg="Suggest something fun to do">🎯 Suggest</button>
            <button class="chat-quick-btn" data-msg="Help me with local phrases">🌍 Translate</button>
          </div>
        </div>
      </div>

      <div class="chat-input-area">
        <div class="chat-suggestions" id="chatSuggestions"></div>
        <div class="chat-input-row">
          <button class="chat-voice-btn" id="chatVoiceBtn" title="Voice input">🎤</button>
          <input class="chat-input" id="chatInput" type="text" placeholder="Ask about your trip..." />
          <button class="chat-send-btn" id="chatSendBtn" title="Send">
            <span class="chat-send-icon">↑</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

/* ── Chat Panel CSS ── */
/**
 * Get the CSS styles for the chat panel.
 * @returns {string} - Chat panel CSS string
 */
export function getChatCSS() {
  return `
    .chat-fab {
      position: fixed;
      bottom: 28px;
      right: 28px;
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: var(--burnt-sienna);
      border: 2px solid var(--burnt-sienna-dim);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      z-index: 9990;
      box-shadow: var(--shadow-md);
      transition: all var(--transition-base);
    }
    .chat-fab:hover {
      transform: scale(1.08);
      box-shadow: var(--shadow-lg);
    }
    .chat-fab-icon { font-size: 24px; position: relative; z-index: 2; }
    .chat-fab-pulse {
      position: absolute;
      width: 100%;
      height: 100%;
      border-radius: 50%;
      border: 2px solid var(--burnt-sienna);
      animation: chatPulse 2s infinite;
      opacity: 0;
    }
    @keyframes chatPulse {
      0% { transform: scale(1); opacity: 0.6; }
      100% { transform: scale(1.6); opacity: 0; }
    }

    .chat-panel {
      position: fixed;
      bottom: 28px;
      right: 28px;
      width: 400px;
      height: 560px;
      border-radius: var(--radius-xl);
      border: 1.5px solid var(--border-strong);
      background: var(--bg-primary);
      display: flex;
      flex-direction: column;
      z-index: 9991;
      box-shadow: var(--shadow-xl);
      overflow: hidden;
      transition: all 0.3s var(--ease-out-expo);
    }
    .chat-panel.hidden {
      opacity: 0;
      pointer-events: none;
      transform: translateY(20px) scale(0.95);
    }

    .chat-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 14px 16px;
      background: var(--brown-dark);
      border-bottom: 1.5px solid var(--border);
      background-image: var(--grain);
      background-repeat: repeat;
      background-size: 256px 256px;
    }
    .chat-header-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .chat-avatar {
      font-size: 24px;
      width: 36px;
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      background: var(--burnt-sienna);
      border: 1.5px solid var(--burnt-sienna-dim);
    }
    .chat-title {
      font-family: var(--font-display);
      font-size: 14px;
      color: var(--burnt-sienna-light);
    }
    .chat-status {
      font-family: var(--font-sans);
      font-size: 11px;
      color: var(--text-muted);
    }
    .chat-header-actions {
      display: flex;
      gap: 4px;
    }
    .chat-header-btn {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: 1.5px solid transparent;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      transition: all var(--transition-fast);
    }
    .chat-header-btn:hover {
      border-color: var(--border);
      background: rgba(255,255,255,0.05);
    }

    .chat-messages {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      scroll-behavior: smooth;
    }
    .chat-messages::-webkit-scrollbar { width: 4px; }
    .chat-messages::-webkit-scrollbar-track { background: transparent; }
    .chat-messages::-webkit-scrollbar-thumb { background: var(--border); border-radius: 4px; }

    .chat-welcome {
      text-align: center;
      padding: 32px 16px;
      color: var(--text-secondary);
    }
    .chat-welcome-icon { font-size: 40px; margin-bottom: 12px; }
    .chat-welcome h4 {
      font-family: var(--font-display);
      font-size: 16px;
      color: var(--burnt-sienna-light);
      margin-bottom: 8px;
    }
    .chat-welcome p {
      font-family: var(--font-sans);
      font-size: 13px;
      line-height: 1.5;
      max-width: 280px;
      margin: 0 auto;
    }
    .chat-quick-actions {
      display: flex;
      gap: 6px;
      justify-content: center;
      flex-wrap: wrap;
      margin-top: 16px;
    }
    .chat-quick-btn {
      padding: 6px 12px;
      border-radius: var(--radius-pill);
      border: 1.5px solid var(--border);
      font-family: var(--font-sans);
      font-size: 11px;
      font-weight: 500;
      color: var(--text-secondary);
      transition: all var(--transition-fast);
    }
    .chat-quick-btn:hover {
      border-color: var(--burnt-sienna);
      color: var(--burnt-sienna-light);
      background: rgba(204, 85, 0, 0.06);
    }

    .chat-msg {
      display: flex;
      gap: 8px;
      max-width: 85%;
      animation: msgIn 0.25s var(--ease-out-expo) forwards;
    }
    .chat-msg.user {
      align-self: flex-end;
      flex-direction: row-reverse;
    }
    .chat-msg.assistant { align-self: flex-start; }

    .chat-msg-avatar {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      flex-shrink: 0;
    }
    .chat-msg.user .chat-msg-avatar {
      background: var(--olive);
      border: 1.5px solid var(--olive-dim);
    }
    .chat-msg.assistant .chat-msg-avatar {
      background: var(--burnt-sienna);
      border: 1.5px solid var(--burnt-sienna-dim);
    }

    .chat-msg-bubble {
      padding: 10px 14px;
      border-radius: var(--radius-lg);
      font-family: var(--font-sans);
      font-size: 13px;
      line-height: 1.55;
      position: relative;
    }
    .chat-msg.user .chat-msg-bubble {
      background: var(--burnt-sienna);
      color: var(--cream);
      border-bottom-right-radius: 4px;
    }
    .chat-msg.assistant .chat-msg-bubble {
      background: var(--bg-card);
      color: var(--text-primary);
      border: 1px solid var(--border);
      border-bottom-left-radius: 4px;
    }

    .chat-msg-bubble strong { color: var(--burnt-sienna-light); }
    .chat-msg.user .chat-msg-bubble strong { color: var(--cream); }

    .chat-msg-actions {
      display: flex;
      gap: 6px;
      margin-top: 8px;
      flex-wrap: wrap;
    }
    .chat-action-btn {
      padding: 4px 10px;
      border-radius: var(--radius-pill);
      border: 1.5px solid var(--border);
      font-family: var(--font-sans);
      font-size: 11px;
      font-weight: 500;
      color: var(--text-secondary);
      background: var(--bg-secondary);
      transition: all var(--transition-fast);
    }
    .chat-action-btn:hover {
      border-color: var(--burnt-sienna);
      color: var(--burnt-sienna-light);
      background: rgba(204, 85, 0, 0.08);
    }
    .chat-action-btn.primary {
      background: var(--burnt-sienna);
      border-color: var(--burnt-sienna-dim);
      color: var(--cream);
    }

    .chat-typing {
      display: flex;
      gap: 4px;
      padding: 12px 14px;
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
      border-bottom-left-radius: 4px;
      width: fit-content;
    }
    .chat-typing-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--text-muted);
      animation: typingBounce 1.2s infinite;
    }
    .chat-typing-dot:nth-child(2) { animation-delay: 0.15s; }
    .chat-typing-dot:nth-child(3) { animation-delay: 0.3s; }
    @keyframes typingBounce {
      0%, 60%, 100% { transform: translateY(0); }
      30% { transform: translateY(-4px); }
    }

    .chat-input-area {
      padding: 12px 16px 16px;
      border-top: 1px solid var(--border);
      background: var(--bg-secondary);
    }
    .chat-suggestions {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-bottom: 8px;
    }
    .chat-suggestions:empty { margin-bottom: 0; }

    .chat-input-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .chat-voice-btn {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      border: 1.5px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
      flex-shrink: 0;
      transition: all var(--transition-fast);
    }
    .chat-voice-btn:hover {
      border-color: var(--burnt-sienna);
      background: rgba(204, 85, 0, 0.08);
    }
    .chat-voice-btn.listening {
      border-color: var(--rust);
      background: rgba(183, 65, 14, 0.15);
      animation: voicePulse 1s infinite;
    }
    @keyframes voicePulse {
      0%, 100% { box-shadow: 0 0 0 0 rgba(183, 65, 14, 0.3); }
      50% { box-shadow: 0 0 0 6px rgba(183, 65, 14, 0); }
    }

    .chat-input {
      flex: 1;
      padding: 10px 14px;
      background: var(--bg-input);
      border: 1.5px solid var(--border);
      border-radius: var(--radius-pill);
      font-family: var(--font-sans);
      font-size: 13px;
      color: var(--text-primary);
      outline: none;
      transition: all var(--transition-fast);
    }
    .chat-input:focus {
      border-color: var(--burnt-sienna);
      box-shadow: 0 0 0 2px rgba(204, 85, 0, 0.15);
    }
    .chat-input::placeholder { color: var(--text-muted); }

    .chat-send-btn {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--burnt-sienna);
      border: 1.5px solid var(--burnt-sienna-dim);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: all var(--transition-fast);
    }
    .chat-send-btn:hover {
      background: var(--burnt-sienna-light);
    }
    .chat-send-icon {
      color: var(--cream);
      font-size: 16px;
      font-weight: bold;
    }

    @keyframes msgIn {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }

    @media (max-width: 480px) {
      .chat-panel {
        width: calc(100vw - 16px);
        height: calc(100vh - 80px);
        bottom: 8px;
        right: 8px;
        border-radius: var(--radius-lg);
      }
      .chat-fab { bottom: 16px; right: 16px; }
    }
  `;
}

/* ── Chat Logic ── */
/**
 * Initialize the AI travel assistant chat panel.
 * @param {Element} container - Container element to attach the chat to (typically body)
 */
export function initChat(container) {
  // Inject CSS
  if (!document.getElementById("chatStyles")) {
    const style = document.createElement("style");
    style.id = "chatStyles";
    style.textContent = getChatCSS();
    document.head.appendChild(style);
  }

  // Inject HTML into container (typically body)
  const wrapper = el(`<div id="chatWrapper">${getChatHTML()}</div>`);
  container.appendChild(wrapper);

  // Load chat history from localStorage
  const saved = localStorage.getItem("getready-chat-history");
  if (saved) {
    try {
      chatHistory = JSON.parse(saved);
      renderChatHistory();
    } catch {}
  }

  // Bind events
  bindChatEvents();
}

/**
 * Bind all chat panel DOM events.
 */
function bindChatEvents() {
  const fab = $("#chatFab");
  const panel = $("#chatPanel");
  const minimize = $("#chatMinimizeBtn");
  const clear = $("#chatClearBtn");
  const send = $("#chatSendBtn");
  const input = $("#chatInput");
  const voice = $("#chatVoiceBtn");

  if (fab) {
    fab.addEventListener("click", () => {
      fab.classList.add("hidden");
      panel.classList.remove("hidden");
      input?.focus();
    });
  }

  if (minimize) {
    minimize.addEventListener("click", () => {
      panel.classList.add("hidden");
      fab.classList.remove("hidden");
    });
  }

  if (clear) {
    clear.addEventListener("click", () => {
      chatHistory = [];
      localStorage.removeItem("getready-chat-history");
      const messages = $("#chatMessages");
      if (messages) {
        messages.innerHTML = `
          <div class="chat-welcome">
            <div class="chat-welcome-icon">✈️</div>
            <h4>Hi! I'm your AI Travel Assistant</h4>
            <p>Ask me anything about your trip — itinerary, budget, weather, directions, or local recommendations.</p>
            <div class="chat-quick-actions">
              <button class="chat-quick-btn" data-msg="What's the weather at my destination?">🌤️ Weather</button>
              <button class="chat-quick-btn" data-msg="What's my total trip cost?">💰 Budget</button>
              <button class="chat-quick-btn" data-msg="Suggest something fun to do">🎯 Suggest</button>
              <button class="chat-quick-btn" data-msg="Help me with local phrases">🌍 Translate</button>
            </div>
          </div>
        `;
        bindQuickActions();
      }
      showToast("Chat cleared", "info");
    });
  }

  if (send) {
    send.addEventListener("click", () => sendMessage());
  }

  if (input) {
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });
  }

  if (voice) {
    voice.addEventListener("click", () => toggleVoiceInput());
  }

  bindQuickActions();
}

/**
 * Bind click events to quick action buttons in the chat welcome.
 */
function bindQuickActions() {
  $all(".chat-quick-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const msg = btn.dataset.msg;
      if (msg) {
        const input = $("#chatInput");
        if (input) input.value = msg;
        sendMessage();
      }
    });
  });
}

/**
 * Render saved chat history from localStorage.
 */
function renderChatHistory() {
  const messages = $("#chatMessages");
  if (!messages || !chatHistory.length) return;

  // Clear welcome
  const welcome = messages.querySelector(".chat-welcome");
  if (welcome) welcome.remove();

  chatHistory.forEach(msg => {
    appendMessage(msg.role, msg.content, false);
  });

  scrollToBottom();
}

/**
 * Append a message bubble to the chat.
 * @param {string} role - Message role (user|assistant)
 * @param {string} content - Message text content
 * @param {boolean} [animate=true] - Whether to animate the message in
 * @returns {Element} - The message element
 */
function appendMessage(role, content, animate = true) {
  const messages = $("#chatMessages");
  if (!messages) return;

  // Remove welcome if present
  const welcome = messages.querySelector(".chat-welcome");
  if (welcome) welcome.remove();

  const isUser = role === "user";
  const avatar = isUser ? "👤" : "🤖";
  const formattedContent = formatMarkdown(content);

  const msgEl = el(`
    <div class="chat-msg ${role}" ${!animate ? 'style="animation:none"' : ''}>
      <div class="chat-msg-avatar">${avatar}</div>
      <div class="chat-msg-bubble">${formattedContent}</div>
    </div>
  `);

  messages.appendChild(msgEl);
  scrollToBottom();
  return msgEl;
}

/**
 * Append a tool call result summary to the chat.
 * @param {string} toolName - Name of the tool called
 * @param {Object} result - Tool result data
 */
function appendToolResult(toolName, result) {
  const messages = $("#chatMessages");
  if (!messages) return;

  let summary = "";
  if (toolName === "get_weather" && result.temp) {
    summary = `🌤️ Weather: ${result.temp}${result.unit} — ${result.weather}`;
  } else if (toolName === "calculate_budget" && result.total !== undefined) {
    summary = `💰 Total: $${result.total} ($${result.per_person}/person)`;
  } else if (toolName === "add_to_itinerary" && result.action === "add") {
    summary = `📋 Added to ${result.day}: ${result.title}`;
  } else if (toolName === "remove_from_itinerary" && result.action === "remove") {
    summary = `🗑️ Removed: ${result.title}`;
  } else if (toolName === "get_directions" && result.duration) {
    summary = `🗺️ ${result.duration} (${result.distance})`;
  } else if (toolName === "search_local" && result.results?.length) {
    summary = `🔍 Found ${result.results.length} places`;
  } else if (toolName === "get_flight_status") {
    summary = `✈️ ${result.flight}: ${result.status}`;
  } else if (toolName === "translate_phrase" && result.translation) {
    summary = `🌍 ${result.translation}`;
  }

  if (summary) {
    const toolEl = el(`
      <div class="chat-msg assistant" style="animation:none">
        <div class="chat-msg-avatar">🔧</div>
        <div class="chat-msg-bubble" style="font-size:12px;color:var(--text-muted);border-style:dashed;">${summary}</div>
      </div>
    `);
    messages.appendChild(toolEl);
    scrollToBottom();
  }
}

/**
 * Append contextual action buttons below the last assistant message.
 * @param {Array<{label: string, primary?: boolean, callback: Function}>} actions - Action button configs
 */
function appendActionButtons(actions) {
  const messages = $("#chatMessages");
  if (!messages || !actions.length) return;

  const lastMsg = messages.querySelector(".chat-msg:last-child .chat-msg-bubble");
  if (!lastMsg) return;

  const actionsEl = el(`<div class="chat-msg-actions"></div>`);
  actions.forEach(action => {
    const btn = el(`<button class="chat-action-btn ${action.primary ? 'primary' : ''}">${action.label}</button>`);
    btn.addEventListener("click", () => {
      if (action.callback) action.callback();
      // Remove buttons after click
      actionsEl.remove();
    });
    actionsEl.appendChild(btn);
  });

  lastMsg.appendChild(actionsEl);
}

/**
 * Show the typing indicator in the chat.
 */
function showTypingIndicator() {
  const messages = $("#chatMessages");
  if (!messages) return;

  const typingEl = el(`
    <div class="chat-msg assistant" id="chatTyping">
      <div class="chat-msg-avatar">🤖</div>
      <div class="chat-typing">
        <div class="chat-typing-dot"></div>
        <div class="chat-typing-dot"></div>
        <div class="chat-typing-dot"></div>
      </div>
    </div>
  `);
  messages.appendChild(typingEl);
  scrollToBottom();
}

/**
 * Remove the typing indicator from the chat.
 */
function removeTypingIndicator() {
  const typing = $("#chatTyping");
  if (typing) typing.remove();
}

/**
 * Scroll the chat messages container to the bottom.
 */
function scrollToBottom() {
  const messages = $("#chatMessages");
  if (messages) {
    messages.scrollTop = messages.scrollHeight;
  }
}

/**
 * Set the chat status text.
 * @param {string} text - Status message
 */
function setStatus(text) {
  const status = $("#chatStatus");
  if (status) status.textContent = text;
}

/* ── Send Message ── */
/**
 * Send a chat message to the AI assistant API.
 * @returns {Promise<void>}
 */
async function sendMessage() {
  const input = $("#chatInput");
  if (!input) return;

  const text = input.value.trim();
  if (!text) return;

  input.value = "";
  input.focus();

  // Add user message
  chatHistory.push({ role: "user", content: text });
  appendMessage("user", text);
  saveChatHistory();

  // Show typing
  showTypingIndicator();
  setStatus("Thinking...");

  try {
    const result = await api("/api/ai/chat", null, "POST", {
      messages: chatHistory,
      trip_data: state
    });

    removeTypingIndicator();

    // Show tool results
    if (result.tool_results && result.tool_results.length > 0) {
      result.tool_results.forEach(tr => {
        appendToolResult(tr.tool, tr.result);
      });

      // Handle itinerary modifications on frontend
      result.tool_results.forEach(tr => {
        if (tr.tool === "add_to_itinerary" && tr.result.action === "add" && !tr.result.needs_day_selection) {
          handleItineraryAdd(tr.result);
        } else if (tr.tool === "remove_from_itinerary" && tr.result.action === "remove") {
          handleItineraryRemove(tr.result);
        }
      });
    }

    // Add assistant response
    if (result.response) {
      chatHistory.push({ role: "assistant", content: result.response });
      appendMessage("assistant", result.response);
      saveChatHistory();

      // Add contextual action buttons
      const actions = getContextualActions(result.response, text);
      if (actions.length > 0) {
        appendActionButtons(actions);
      }
    }

    setStatus("Ready to help");

  } catch (err) {
    removeTypingIndicator();
    appendMessage("assistant", "Sorry, I encountered an error. Please try again or check if the AI service is running.");
    setStatus("Error — try again");
    console.error("Chat error:", err);
  }
}

/* ── Itinerary Modifications ── */
/**
 * Handle adding an item to the itinerary from a chat tool call.
 * @param {Object} result - Tool result with day, title, tag, cost, time_of_day
 */
function handleItineraryAdd(result) {
  const day = result.day;
  if (!state.itinerary[day]) {
    state.itinerary[day] = [];
  }

  state.itinerary[day].push({
    id: crypto.randomUUID(),
    tag: result.tag || "Activity",
    title: result.title,
    cost: result.cost || 0,
    timeSlot: result.time_of_day || "Afternoon",
    notes: result.notes || "",
    duration: null
  });

  saveState();
  showToast(`Added "${result.title}" to ${day}`, "success");
}

/**
 * Handle removing an item from the itinerary from a chat tool call.
 * @param {Object} result - Tool result with day and title
 */
function handleItineraryRemove(result) {
  const day = result.day;
  if (state.itinerary[day]) {
    state.itinerary[day] = state.itinerary[day].filter(
      item => !item.title.toLowerCase().includes(result.title.toLowerCase())
    );
    saveState();
    showToast(`Removed "${result.title}" from ${day}`, "info");
  }
}

/* ── Contextual Actions ── */
/**
 * Generate contextual action buttons based on chat response content.
 * @param {string} response - Assistant response text
 * @param {string} userMsg - User message text
 * @returns {Array<{label: string, primary?: boolean, callback: Function}>}
 */
function getContextualActions(response, userMsg) {
  const actions = [];
  const lower = (response + " " + userMsg).toLowerCase();

  if (lower.includes("add") && lower.includes("itinerary")) {
    actions.push({ label: "📋 View Itinerary", primary: true, callback: () => window.location.hash = "#/itinerary" });
  }

  if (lower.includes("budget") || lower.includes("cost") || lower.includes("total")) {
    actions.push({ label: "💰 View Budget", primary: true, callback: () => window.location.hash = "#/budget" });
  }

  if (lower.includes("weather")) {
    actions.push({ label: "🌤️ Check Weather", callback: () => {
      const input = $("#chatInput");
      if (input) { input.value = "What's the weather at my destination?"; sendMessage(); }
    }});
  }

  if (lower.includes("direction") || lower.includes("how to get")) {
    actions.push({ label: "🗺️ Get Directions", callback: () => window.location.hash = "#/more" });
  }

  if (lower.includes("restaurant") || lower.includes("food") || lower.includes("eat")) {
    actions.push({ label: "🔍 Search Places", callback: () => window.location.hash = "#/explore" });
  }

  return actions;
}

/* ── Voice Input ── */
/**
 * Toggle voice input on/off using the Web Speech API.
 */
function toggleVoiceInput() {
  if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
    showToast("Voice input is not supported in this browser", "error");
    return;
  }

  const voiceBtn = $("#chatVoiceBtn");
  if (!voiceBtn) return;

  if (isListening) {
    stopVoiceInput();
    return;
  }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = "en-US";

  recognition.onstart = () => {
    isListening = true;
    voiceBtn.classList.add("listening");
    setStatus("Listening...");
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    const input = $("#chatInput");
    if (input) {
      input.value = transcript;
      // Auto-send after voice input
      setTimeout(() => sendMessage(), 300);
    }
  };

  recognition.onerror = (event) => {
    console.error("Speech recognition error:", event.error);
    showToast("Voice recognition error. Please try again.", "error");
    stopVoiceInput();
  };

  recognition.onend = () => {
    stopVoiceInput();
  };

  recognition.start();
}

/**
 * Stop voice input and clean up the speech recognition instance.
 */
function stopVoiceInput() {
  isListening = false;
  const voiceBtn = $("#chatVoiceBtn");
  if (voiceBtn) voiceBtn.classList.remove("listening");
  setStatus("Ready to help");
  if (recognition) {
    recognition.abort();
    recognition = null;
  }
}

/* ── Helpers ── */
/**
 * Persist chat history to localStorage (last 50 messages).
 */
function saveChatHistory() {
  // Keep last 50 messages to avoid localStorage bloat
  const toSave = chatHistory.slice(-50);
  localStorage.setItem("getready-chat-history", JSON.stringify(toSave));
}

/**
 * Format text with basic Markdown (bold, italic, code, newlines).
 * @param {string} text - Raw text input
 * @returns {string} - HTML-formatted text
 */
function formatMarkdown(text) {
  if (!text) return "";
  // First escape HTML to prevent injection
  text = escapeHtml(text);
  // Bold
  text = text.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
  // Italic
  text = text.replace(/\*(.*?)\*/g, "<em>$1</em>");
  // Code
  text = text.replace(/`(.*?)`/g, "<code style='background:rgba(255,255,255,0.1);padding:1px 4px;border-radius:3px;font-family:var(--font-mono);font-size:12px;'>$1</code>");
  // Line breaks
  text = text.replace(/\n/g, "<br>");
  return text;
}
