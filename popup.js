/**
 * GhostPrompt 👻 — Popup Script
 *
 * Handles the extension popup UI:
 * - Detects which AI tabs are open (shows green/grey dots)
 * - Sends prompt to background.js for broadcast to all AI tabs
 * - Updates status dots based on injection results
 */

// ============================================
// Platform URL patterns for tab detection
// ============================================
const PLATFORMS = {
  chatgpt: { pattern: "*://chatgpt.com/*", label: "ChatGPT" },
  claude: { pattern: "*://claude.ai/*", label: "Claude" },
  gemini: { pattern: "*://gemini.google.com/*", label: "Gemini" },
  grok: { pattern: "*://grok.com/*", label: "Grok" },
};

const promptInput = document.getElementById("prompt-input");
const sendBtn = document.getElementById("send-btn");

// ============================================
// On popup open: detect which AI tabs are open
// ============================================
async function detectOpenTabs() {
  for (const [id, platform] of Object.entries(PLATFORMS)) {
    const dot = document.getElementById(`dot-${id}`);
    try {
      const tabs = await chrome.tabs.query({ url: platform.pattern });
      if (tabs.length > 0) {
        dot.classList.add("open");
      } else {
        dot.classList.remove("open", "error", "sending");
      }
    } catch {
      dot.classList.remove("open", "error", "sending");
    }
  }
}

// ============================================
// Enable/disable send button based on input
// ============================================
promptInput.addEventListener("input", () => {
  sendBtn.disabled = promptInput.value.trim().length === 0;
});

// ============================================
// Handle Enter to submit, Shift+Enter for newline
// ============================================
promptInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    if (!sendBtn.disabled) {
      broadcastPrompt();
    }
  }
});

sendBtn.addEventListener("click", broadcastPrompt);

// ============================================
// Broadcast prompt to all AI tabs via background
// ============================================
async function broadcastPrompt() {
  const prompt = promptInput.value.trim();
  if (!prompt) return;

  // Disable controls while sending
  sendBtn.disabled = true;
  sendBtn.textContent = "Sending…";
  promptInput.disabled = true;

  // Set all open dots to "sending" state
  for (const id of Object.keys(PLATFORMS)) {
    const dot = document.getElementById(`dot-${id}`);
    if (dot.classList.contains("open")) {
      dot.classList.remove("open");
      dot.classList.add("sending");
    }
  }

  try {
    // Send message to background service worker
    const response = await chrome.runtime.sendMessage({
      action: "broadcast",
      prompt: prompt,
    });

    // Update dots based on results
    if (response && response.results) {
      for (const result of response.results) {
        const dot = document.getElementById(`dot-${result.platform}`);
        if (!dot) continue;
        dot.classList.remove("sending", "open", "error");
        if (result.success) {
          dot.classList.add("open");
        } else {
          dot.classList.add("error");
        }
      }
    }

    // Mark platforms that weren't in results as grey (not open)
    for (const id of Object.keys(PLATFORMS)) {
      const dot = document.getElementById(`dot-${id}`);
      if (dot.classList.contains("sending")) {
        dot.classList.remove("sending");
      }
    }
  } catch (err) {
    console.error("GhostPrompt broadcast error:", err);
  }

  // Re-enable controls
  sendBtn.disabled = false;
  sendBtn.textContent = "Send to All 👻";
  promptInput.disabled = false;
  promptInput.value = "";
  promptInput.focus();
}

// ============================================
// Init
// ============================================
detectOpenTabs();
promptInput.focus();
