/**
 * GhostPrompt 👻 — Content Script
 *
 * Injected into AI platform pages.
 * Detects which platform we're on and injects prompts into the correct input.
 *
 * IMPORTANT: AI platform DOMs change frequently.
 * Each selector is commented so it's easy to update when sites change.
 */

// ============================================
// Platform detection & selector config
// ============================================

/**
 * Selectors per platform.
 * When a site updates its DOM, just update the selectors here.
 *
 * inputSelector   — the text input / contenteditable element
 * submitSelector   — the submit/send button
 * inputType        — "contenteditable" or "textarea"
 */
const PLATFORM_CONFIG = {
  chatgpt: {
    hostMatch: "chatgpt.com",
    // ChatGPT uses a contenteditable div with id="prompt-textarea"
    inputSelector: "#prompt-textarea",
    // The send button has data-testid="send-button"
    submitSelector: 'button[data-testid="send-button"]',
    inputType: "contenteditable",
  },
  claude: {
    hostMatch: "claude.ai",
    // Claude uses ProseMirror, a contenteditable div
    inputSelector: '.ProseMirror[contenteditable="true"]',
    // Send button is labeled "Send message"
    submitSelector: 'button[aria-label="Send message"]',
    inputType: "contenteditable",
  },
  gemini: {
    hostMatch: "gemini.google.com",
    // Gemini uses Quill editor, a contenteditable div
    inputSelector: '.ql-editor[contenteditable="true"]',
    // Send button has class "send-button"
    submitSelector: "button.send-button",
    inputType: "contenteditable",
  },
  grok: {
    hostMatch: "grok.com",
    // Grok uses TipTap/ProseMirror, a contenteditable div
    inputSelector: '.tiptap.ProseMirror[contenteditable="true"]',
    // Send button is labeled "Submit"
    submitSelector: 'button[aria-label="Submit"]',
    inputType: "contenteditable",
  },
};

// ============================================
// Detect current platform
// ============================================
function detectPlatform() {
  const hostname = window.location.hostname;
  const pathname = window.location.pathname;

  for (const [id, config] of Object.entries(PLATFORM_CONFIG)) {
    if (hostname.includes(config.hostMatch)) {
      return { id, ...config };
    }
  }
  return null;
}

// ============================================
// Inject prompt into the current platform
// ============================================

/**
 * Main injection function.
 * @param {string} prompt — The text to inject
 * @returns {{ success: boolean, platform: string, error?: string }}
 */
async function injectPrompt(prompt) {
  const platform = detectPlatform();
  if (!platform) {
    return {
      success: false,
      platform: "unknown",
      error: "Not on a supported AI platform",
    };
  }

  try {
    const inputEl = document.querySelector(platform.inputSelector);
    if (!inputEl) {
      return {
        success: false,
        platform: platform.id,
        error: "Input element not found",
      };
    }

    // Focus the input
    inputEl.focus();

    if (platform.inputType === "contenteditable") {
      await injectContentEditable(inputEl, prompt);
    } else {
      await injectTextarea(inputEl, prompt);
    }

    // Wait for framework to process the input events
    await delay(300);

    // Try to click the submit button
    const submitBtn = document.querySelector(platform.submitSelector);
    if (submitBtn && !submitBtn.disabled) {
      submitBtn.click();
    } else {
      // Fallback: simulate Enter keypress
      simulateEnter(inputEl);
    }

    return { success: true, platform: platform.id };
  } catch (err) {
    return { success: false, platform: platform.id, error: err.message };
  }
}

// ============================================
// Injection helpers
// ============================================

/**
 * Inject into a contenteditable div (ChatGPT, Claude, Gemini).
 * Sets innerHTML and dispatches events so React/ProseMirror/Quill detect the change.
 */
async function injectContentEditable(el, prompt) {
  // Clear existing content
  el.innerHTML = "";

  // Set new content as a paragraph
  const p = document.createElement("p");
  p.textContent = prompt;
  el.appendChild(p);

  // Dispatch input event so frameworks detect the change
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));

  // Some frameworks also listen for keyup/keydown
  el.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true }));
  el.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
}

/**
 * Inject into a textarea (Grok).
 * Uses the React native value setter trick to ensure React detects the change.
 */
async function injectTextarea(el, prompt) {
  // Clear and focus
  el.value = "";
  el.focus();

  // Use the native setter to bypass React's synthetic event system.
  // Without this, React won't detect the value change.
  const nativeSetter = Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype,
    "value",
  ).set;
  nativeSetter.call(el, prompt);

  // Dispatch events that React listens for
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));

  // Also fire a React-compatible input event
  el.dispatchEvent(
    new InputEvent("input", {
      bubbles: true,
      data: prompt,
      inputType: "insertText",
    }),
  );
}

/**
 * Simulate pressing Enter to submit.
 * Used as fallback when the submit button is not found or is disabled.
 */
function simulateEnter(el) {
  const enterDown = new KeyboardEvent("keydown", {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    which: 13,
    bubbles: true,
  });
  const enterUp = new KeyboardEvent("keyup", {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    which: 13,
    bubbles: true,
  });
  el.dispatchEvent(enterDown);
  el.dispatchEvent(enterUp);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ============================================
// Listen for messages from background.js
// ============================================
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "inject") {
    injectPrompt(message.prompt).then((result) => {
      sendResponse(result);
    });
    // Return true to indicate async response
    return true;
  }
});

// Expose globally so floating.js can call it
window.__ghostPromptInject = injectPrompt;
