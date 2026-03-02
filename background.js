/**
 * GhostPrompt 👻 — Background Service Worker
 *
 * Handles communication between popup and content scripts.
 * Finds open AI tabs and sends prompts to each one.
 */

// ============================================
// URL patterns for each AI platform
// ============================================
const PLATFORM_URLS = {
  chatgpt: "*://chatgpt.com/*",
  claude: "*://claude.ai/*",
  gemini: "*://gemini.google.com/*",
  grok: "*://grok.com/*",
};

// ============================================
// Listen for messages from popup
// ============================================
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "broadcast") {
    handleBroadcast(message.prompt)
      .then((results) => sendResponse({ results }))
      .catch((err) => sendResponse({ results: [], error: err.message }));
    // Return true for async sendResponse
    return true;
  }
});

// ============================================
// Broadcast prompt to all open AI tabs
// ============================================
async function handleBroadcast(prompt) {
  const results = [];

  for (const [platformId, urlPattern] of Object.entries(PLATFORM_URLS)) {
    try {
      const tabs = await chrome.tabs.query({ url: urlPattern });

      if (tabs.length === 0) {
        // Tab not open — skip silently (grey dot in popup)
        continue;
      }

      // Use the first matching tab for each platform
      const tab = tabs[0];
      const result = await injectIntoTab(tab.id, prompt, platformId);
      results.push(result);
    } catch (err) {
      results.push({
        platform: platformId,
        success: false,
        error: err.message,
      });
    }
  }

  return results;
}

// ============================================
// Inject prompt into a specific tab
// ============================================
async function injectIntoTab(tabId, prompt, platformId) {
  try {
    // Try sending a message to the content script first.
    // Use a timeout so we don't hang if the content script isn't responding.
    const response = await Promise.race([
      chrome.tabs.sendMessage(tabId, {
        action: "inject",
        prompt: prompt,
      }),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("sendMessage timeout")), 2000),
      ),
    ]);

    return {
      platform: platformId,
      success: response?.success ?? false,
      error: response?.error,
    };
  } catch {
    // Content script might not be loaded yet.
    // Fall back to executeScript to inject and run directly.
    try {
      const execResults = await chrome.scripting.executeScript({
        target: { tabId: tabId },
        func: executeInjection,
        args: [prompt],
      });

      const result = execResults?.[0]?.result;
      return {
        platform: platformId,
        success: result?.success ?? false,
        error: result?.error,
      };
    } catch (execErr) {
      return {
        platform: platformId,
        success: false,
        error: execErr.message,
      };
    }
  }
}

// ============================================
// Fallback injection function (runs in tab context)
// This is used when the content script hasn't loaded yet.
// It's a self-contained version of the injection logic.
// ============================================
function executeInjection(prompt) {
  const hostname = window.location.hostname;
  const pathname = window.location.pathname;

  // Determine platform config based on hostname
  let inputSelector, submitSelector, inputType;

  if (hostname.includes("chatgpt.com")) {
    inputSelector = "#prompt-textarea";
    submitSelector = 'button[data-testid="send-button"]';
    inputType = "contenteditable";
  } else if (hostname.includes("claude.ai")) {
    inputSelector = '.ProseMirror[contenteditable="true"]';
    submitSelector = 'button[aria-label="Send message"]';
    inputType = "contenteditable";
  } else if (hostname.includes("gemini.google.com")) {
    inputSelector = '.ql-editor[contenteditable="true"]';
    submitSelector = "button.send-button";
    inputType = "contenteditable";
  } else if (hostname.includes("grok.com")) {
    inputSelector = '.tiptap.ProseMirror[contenteditable="true"]';
    submitSelector = 'button[aria-label="Submit"]';
    inputType = "contenteditable";
  } else {
    return { success: false, error: "Unknown platform" };
  }

  const inputEl = document.querySelector(inputSelector);
  if (!inputEl) {
    return { success: false, error: "Input not found" };
  }

  inputEl.focus();

  if (inputType === "contenteditable") {
    inputEl.innerHTML = "";
    const p = document.createElement("p");
    p.textContent = prompt;
    inputEl.appendChild(p);
    inputEl.dispatchEvent(new Event("input", { bubbles: true }));
  } else {
    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      "value",
    ).set;
    setter.call(inputEl, prompt);
    inputEl.dispatchEvent(new Event("input", { bubbles: true }));
    inputEl.dispatchEvent(new Event("change", { bubbles: true }));
  }

  // Delay submit slightly
  setTimeout(() => {
    const submitBtn = document.querySelector(submitSelector);
    if (submitBtn && !submitBtn.disabled) {
      submitBtn.click();
    } else {
      // Fallback: simulate Enter
      inputEl.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          code: "Enter",
          keyCode: 13,
          which: 13,
          bubbles: true,
        }),
      );
    }
  }, 300);

  return { success: true };
}
