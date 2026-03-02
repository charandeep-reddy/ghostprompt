# GhostPrompt 👻

Send one prompt to **Claude, ChatGPT, Gemini, and Grok** — all at once.

A Chrome/Brave/Edge extension (Manifest V3) that broadcasts your prompt to every open AI tab simultaneously.

---

## Supported Platforms

| Platform | Domain              |
| -------- | ------------------- |
| ChatGPT  | `chatgpt.com`       |
| Claude   | `claude.ai`         |
| Gemini   | `gemini.google.com` |
| Grok     | `grok.com`          |

## Installation

1. Download or clone this repo
2. Open `chrome://extensions` (or `brave://extensions`)
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked**
5. Select the `ghostprompt/` folder

## Usage

### Popup

Click the 👻 icon in your toolbar — or press **⌘+Shift+Y** (Mac) / **Ctrl+Shift+Y** (Windows/Linux).

- Type your prompt in the textarea
- Press **Enter** to send (Shift+Enter for new line)
- Or click **"Send to All 👻"**

## How It Works

1. You type a prompt in the popup
2. The background service worker finds all open AI platform tabs
3. It injects the prompt into each tab's input field
4. Auto-submits by clicking the send button (or simulating Enter)

The extension handles both `contenteditable` divs (ChatGPT, Claude, Gemini, Grok) and textareas, dispatching the correct synthetic events so each framework detects the change.

## File Structure

```
ghostprompt/
├── manifest.json     # Manifest V3 config
├── popup.html        # Popup UI
├── popup.js          # Popup logic & tab detection
├── content.js        # Platform-specific injection
├── background.js     # Service worker & tab messaging
├── styles.css        # Dark theme styles
└── icons/            # 16, 48, 128px icons
```

## Updating Selectors

AI platforms change their DOM frequently. When a selector breaks, edit the `PLATFORM_CONFIG` object near the top of `content.js`:

```js
const PLATFORM_CONFIG = {
  chatgpt: {
    inputSelector: "#prompt-textarea",
    submitSelector: 'button[data-testid="send-button"]',
    // ...
  },
  // ...
};
```

Also update the matching fallback selectors in `background.js` → `executeInjection()`.

## Tech Stack

- Vanilla JS — no frameworks, no bundler
- Manifest V3
- CSS variables for theming

## Style

- Dark background: `#0a0a0a`
- Accent: violet `#7C3AED`
- Font: `system-ui`

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

<p align="center">
  Made with 👻 by <a href="https://psydevx.app">Psydevx</a>
</p>
