---
title: "feat: blurGPT Chrome Extension — Blur Chat Sidebar Titles"
type: feat
status: completed
date: 2026-04-13
origin: docs/brainstorms/2026-04-13-blur-chat-sidebar-extension-brainstorm.md
---

# feat: blurGPT Chrome Extension — Blur Chat Sidebar Titles

## Overview

A Manifest V3 Chrome extension that blurs conversation title text in the left sidebars of ChatGPT, Claude.ai, and Gemini. The sidebar remains functional and clickable — only the text is obscured via `filter: blur(8px)`. A toolbar popup provides a global on/off toggle plus individual per-site toggles. State persists via `chrome.storage.sync`.

See brainstorm: `docs/brainstorms/2026-04-13-blur-chat-sidebar-extension-brainstorm.md`

---

## File Structure

```
blurGPT/
├── manifest.json
├── content.js
├── popup.html
├── popup.js
├── popup.css
└── icons/
    ├── icon16.png    (dummy — 16×16 grey square)
    ├── icon48.png    (dummy — 48×48 grey square)
    └── icon128.png   (dummy — 128×128 grey square)
```

No build step. Plain JS/HTML/CSS — load directly as an unpacked extension.

---

## CSS Selectors (Confirmed via DevTools MCP Inspection)

| Site | Blur Target Selector | Notes |
|------|---------------------|-------|
| `chatgpt.com` | `nav[aria-label="Chat history"] a[href*="/c/"]` | Stable semantic anchor; covers GPT + custom GPT paths (`/g/*/c/`) |
| `claude.ai` | `[data-dd-action-name="sidebar-chat-item"]` | DataDog RUM attribute — very stable, applies to both chats and projects |
| `gemini.google.com` | `[data-test-id="conversation"]` | Angular `data-test-id` (not `data-testid`); on the `<a>` element |

All three sites are React/Angular SPAs with dynamically loaded sidebar content. Using an injected `<style>` tag (not inline styles) means CSS cascade handles dynamic elements automatically — no MutationObserver needed.

---

## Implementation

### `manifest.json`

```json
{
  "manifest_version": 3,
  "name": "blurGPT",
  "version": "1.0.0",
  "description": "Blur chat history titles on ChatGPT, Claude, and Gemini for screen-sharing privacy.",
  "action": {
    "default_popup": "popup.html",
    "default_icon": {
      "16": "icons/icon16.png",
      "48": "icons/icon48.png",
      "128": "icons/icon128.png"
    }
  },
  "permissions": ["storage"],
  "host_permissions": [
    "https://chatgpt.com/*",
    "https://claude.ai/*",
    "https://gemini.google.com/*"
  ],
  "content_scripts": [
    {
      "matches": [
        "https://chatgpt.com/*",
        "https://claude.ai/*",
        "https://gemini.google.com/*"
      ],
      "js": ["content.js"],
      "run_at": "document_idle"
    }
  ],
  "icons": {
    "16": "icons/icon16.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  }
}
```

**Permission notes:**
- `storage` only — no `activeTab` or `scripting` needed since content scripts are declared statically
- Only 3 host_permissions — Web Store reviewers flag over-permissioning

---

### `content.js`

```javascript
const SITE_SELECTORS = {
  'chatgpt.com': `nav[aria-label="Chat history"] a[href*="/c/"]`,
  'claude.ai': `[data-dd-action-name="sidebar-chat-item"]`,
  'gemini.google.com': `[data-test-id="conversation"]`,
};

const DEFAULT_STATE = {
  globalEnabled: true,
  sites: {
    'chatgpt.com': true,
    'claude.ai': true,
    'gemini.google.com': true,
  },
};

function getSite() {
  const h = location.hostname;
  if (h.includes('chatgpt.com')) return 'chatgpt.com';
  if (h.includes('claude.ai')) return 'claude.ai';
  if (h.includes('gemini.google.com')) return 'gemini.google.com';
  return null;
}

const site = getSite();
if (!site) throw new Error('blurGPT: unknown site');

// Inject persistent stylesheet — CSS handles dynamic elements automatically
const style = document.createElement('style');
style.id = 'blurgpt-styles';
style.textContent = `${SITE_SELECTORS[site]} { filter: blur(8px) !important; }`;
document.head.appendChild(style);

function applyState(state) {
  style.disabled = !(state.globalEnabled && state.sites[site]);
}

// Load initial state
chrome.storage.sync.get(DEFAULT_STATE, applyState);

// Listen for live updates from popup
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === 'updateState') applyState(msg.state);
});
```

**Why `<style>` tag instead of inline styles:**
React/Angular re-render their virtual DOM trees, which strips inline `element.style` changes. A `<style>` tag in `document.head` is outside React's reconciliation scope and persists across re-renders. New sidebar items that match the selector are automatically blurred by the cascade.

**`style.disabled`:** Standard DOM API on `HTMLStyleElement`. When `true`, the stylesheet is parsed but not applied. Toggling it is instant with no layout thrash.

---

### `popup.html`

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <link rel="stylesheet" href="popup.css">
</head>
<body>
  <div class="container">
    <div class="row global">
      <span class="label">Blur all</span>
      <label class="toggle">
        <input type="checkbox" id="global" />
        <span class="slider"></span>
      </label>
    </div>
    <hr>
    <div class="site-rows" id="site-rows">
      <div class="row">
        <span class="label">ChatGPT</span>
        <label class="toggle">
          <input type="checkbox" id="site-chatgpt.com" data-site="chatgpt.com" />
          <span class="slider"></span>
        </label>
      </div>
      <div class="row">
        <span class="label">Claude</span>
        <label class="toggle">
          <input type="checkbox" id="site-claude.ai" data-site="claude.ai" />
          <span class="slider"></span>
        </label>
      </div>
      <div class="row">
        <span class="label">Gemini</span>
        <label class="toggle">
          <input type="checkbox" id="site-gemini.google.com" data-site="gemini.google.com" />
          <span class="slider"></span>
        </label>
      </div>
    </div>
  </div>
  <script src="popup.js"></script>
</body>
</html>
```

---

### `popup.js`

```javascript
const SITES = ['chatgpt.com', 'claude.ai', 'gemini.google.com'];
const DEFAULT_STATE = {
  globalEnabled: true,
  sites: { 'chatgpt.com': true, 'claude.ai': true, 'gemini.google.com': true },
};

async function getState() {
  return new Promise((res) => chrome.storage.sync.get(DEFAULT_STATE, res));
}

async function saveAndBroadcast(state) {
  await chrome.storage.sync.set(state);
  const tabs = await chrome.tabs.query({
    url: SITES.map((s) => `https://${s}/*`),
  });
  for (const tab of tabs) {
    chrome.tabs.sendMessage(tab.id, { action: 'updateState', state }).catch(() => {});
  }
}

function renderState(state) {
  document.getElementById('global').checked = state.globalEnabled;
  for (const site of SITES) {
    document.getElementById(`site-${site}`).checked = state.sites[site];
  }
  document.getElementById('site-rows').style.opacity = state.globalEnabled ? '1' : '0.4';
}

// Init
getState().then(renderState);

// Global toggle
document.getElementById('global').addEventListener('change', async (e) => {
  const state = await getState();
  state.globalEnabled = e.target.checked;
  await saveAndBroadcast(state);
  renderState(state);
});

// Per-site toggles
for (const site of SITES) {
  document.getElementById(`site-${site}`).addEventListener('change', async (e) => {
    const state = await getState();
    state.sites[site] = e.target.checked;
    await saveAndBroadcast(state);
  });
}
```

**Notes:**
- `chrome.tabs.query` with `url` patterns requires `"tabs"` permission OR the host_permissions already declared — since we have `host_permissions` for all three domains, `tabs.query` works without needing `"tabs"` permission.
- `.catch(() => {})` silences the error when a tab's content script isn't injected yet (e.g., page still loading).

---

### `popup.css`

```css
* { box-sizing: border-box; margin: 0; padding: 0; }

body { font-family: system-ui, sans-serif; font-size: 14px; color: #1a1a1a; }

.container { width: 220px; padding: 12px 16px; }

.row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
}

.row.global { font-weight: 600; }

hr { border: none; border-top: 1px solid #e5e5e5; margin: 4px 0; }

/* Toggle switch */
.toggle { position: relative; display: inline-block; width: 36px; height: 20px; }
.toggle input { opacity: 0; width: 0; height: 0; }
.slider {
  position: absolute; inset: 0; cursor: pointer;
  background: #ccc; border-radius: 20px; transition: background 0.2s;
}
.slider::before {
  content: ''; position: absolute;
  height: 14px; width: 14px; left: 3px; bottom: 3px;
  background: white; border-radius: 50%; transition: transform 0.2s;
}
input:checked + .slider { background: #2563eb; }
input:checked + .slider::before { transform: translateX(16px); }
```

---

### Dummy Icons

Generate three plain grey PNG files (16×16, 48×48, 128×128). You can create them with any image editor or use a script. The icons directory must exist or Chrome will fail to load the extension.

A quick option: use a 1×1 grey PNG scaled — or run this once in a terminal:

```bash
# Requires ImageMagick
convert -size 16x16 xc:#888888 icons/icon16.png
convert -size 48x48 xc:#888888 icons/icon48.png
convert -size 128x128 xc:#888888 icons/icon128.png
```

---

## Acceptance Criteria

- [ ] Extension loads as unpacked in Chrome (chrome://extensions → Developer mode → Load unpacked)
- [ ] Chat titles in the ChatGPT sidebar are blurred — sidebar remains clickable
- [ ] Chat titles in the Claude.ai sidebar are blurred — sidebar remains clickable
- [ ] Chat titles in the Gemini sidebar are blurred — sidebar remains clickable
- [ ] New conversations added dynamically to the sidebar are also blurred (no page refresh required)
- [ ] Toolbar popup shows: global toggle + per-site toggles for ChatGPT, Claude, Gemini
- [ ] Global toggle OFF disables blur on all sites regardless of per-site toggles
- [ ] Global toggle ON + site toggle OFF → that site's sidebar is not blurred
- [ ] Per-site toggle state is preserved when global is toggled off and back on
- [ ] State persists across browser restarts (re-open Chrome, blur still applied)
- [ ] Live toggle: changing popup state applies to already-open tabs without refresh
- [ ] When global is OFF, site toggles appear dimmed (opacity 0.4)
- [ ] No console errors on any of the three sites

---

## Technical Considerations

- **`filter: blur()` on anchor elements:** Confirmed safe — the selectors target `<a>` leaf elements in all three sites, not containers with `overflow: hidden`. No stacking context issues.
- **`style.disabled` API:** Available in all modern Chrome versions. When disabled, the stylesheet remains in the DOM but is not applied. Re-enabling is instant.
- **SPA navigation:** ChatGPT and Claude use client-side routing (React Router). When the user navigates between chats, the sidebar re-renders but the injected `<style>` tag persists in `document.head` — blur continues working without re-injection.
- **Gemini infinite scroll:** `[data-test-id="conversation"]` elements are added as the user scrolls. The `<style>` tag handles these automatically since CSS targets future DOM nodes matching the selector.
- **`chrome.tabs.query` without `"tabs"` permission:** Works for URLs covered by `host_permissions`. No extra permission needed.

---

## System-Wide Impact

- **No background service worker:** All state management is in content scripts + popup. This keeps the extension lightweight and avoids MV3 service worker lifecycle complexity.
- **No cross-tab coordination beyond popup messages:** Each content script is self-contained. The popup broadcasts to all matching tabs on each toggle change.
- **Storage quota:** `chrome.storage.sync` limit is 100KB total / 8KB per key. Our state is ~100 bytes — no concerns.
- **Site selector stability:** These selectors were verified via live DOM inspection in April 2026. ChatGPT's `aria-label="Chat history"` and Claude's `data-dd-action-name` attribute are the most stable. Gemini's `data-test-id="conversation"` is stable but Angular apps occasionally rename test IDs. Plan for periodic selector maintenance.

---

## Open Questions

- **Blur intensity:** `blur(8px)` is a starting point — verify visually on each site. May need per-site tuning if text sizes differ significantly.
- **Privacy policy:** Web Store submission requires a "Data use" disclosure. Since we only store toggle preferences (no personal data), declare "no user data collected." A hosted privacy policy page is recommended but not required for this data profile.

---

## Dependencies & Risks

| Risk | Mitigation |
|------|-----------|
| Site CSS selector changes (site redesign) | Selectors use semantic/test attributes (aria-label, data-dd-action-name, data-test-id) — more stable than utility class names |
| `style.disabled` not working in an edge case | Fallback: set `style.textContent = ''` to clear rules, restore on enable |
| MV3 Web Store review delays | Extension is minimal, uses only `storage` permission, no eval/remote code — low review risk |
| Gemini Angular upgrade removes `data-test-id` | Monitor and update selector; `[data-test-id="conversation"]` has been stable across Gemini redesigns |

---

## Phase 2 (Out of Scope for This Build)

- Keyboard shortcut to toggle global blur (`chrome.commands` API)
- Real icon / branding (user to provide)
- Chrome Web Store listing preparation (screenshots, description, privacy policy page)

---

## Sources & References

### Origin
- **Brainstorm document:** [docs/brainstorms/2026-04-13-blur-chat-sidebar-extension-brainstorm.md](../brainstorms/2026-04-13-blur-chat-sidebar-extension-brainstorm.md)
  - Key decisions carried forward: blur-only (not hide), toolbar popup only, global-overrides-per-site hierarchy

### Chrome Extension Documentation
- [Manifest V3 overview](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
- [Content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts)
- [chrome.storage.sync](https://developer.chrome.com/docs/extensions/reference/api/storage)
- [Message passing](https://developer.chrome.com/docs/extensions/develop/concepts/messaging)
- [Web Store: Declare permissions](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions)

### Verified CSS Selectors (DevTools MCP, April 2026)
- ChatGPT: `nav[aria-label="Chat history"] a[href*="/c/"]`
- Claude.ai: `[data-dd-action-name="sidebar-chat-item"]`
- Gemini: `[data-test-id="conversation"]`
