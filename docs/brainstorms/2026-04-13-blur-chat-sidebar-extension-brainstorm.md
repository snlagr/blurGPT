---
date: 2026-04-13
topic: blur-chat-sidebar-extension
---

# blurGPT — Chrome Extension to Blur Chat Sidebar Titles

## What We're Building

A Chrome extension (Manifest V3) that blurs the conversation title/name text within the sidebars of ChatGPT, Claude.ai, and Gemini — without hiding or disabling the sidebar itself. The sidebar remains fully clickable and functional; only the text content is blurred using a CSS filter. Intended for screen-sharing and over-the-shoulder privacy.

Controls live in the toolbar popup: a global on/off toggle at the top, and individual per-site toggles below it. State persists across browser sessions via `chrome.storage.sync`.

## Why This Approach

Three viable approaches were considered:

**A. Content script + CSS injection (chosen):** Each site gets a content script that applies `filter: blur(6px)` to matched elements. Simple, reliable, no background page complexity. Selectors are determined via Chrome DevTools MCP inspection.

**B. Declarative CSS injection via `chrome.scripting.insertCSS`:** Slightly simpler but gives less control for per-element blur (vs. whole-panel). Also harder to toggle dynamically without re-injecting.

**C. Floating on-page toggle button:** More accessible but intrusive — injects UI into third-party pages, higher chance of conflicts with site updates. Rejected in favor of the standard toolbar popup pattern.

Approach A is chosen: minimal footprint, standard MV3 patterns, easy to maintain per-site.

## Key Decisions

- **Blur target:** Individual chat title `<a>` or `<span>` elements in the sidebar — NOT the whole sidebar container. Sidebar stays functional and clickable.
- **Blur intensity:** `filter: blur(6px)` as default. Enough to obscure text at a glance without destroying the layout.
- **Toggle UI:** Toolbar popup only (no floating button). Global toggle + three per-site toggles (ChatGPT, Claude, Gemini).
- **State:** `chrome.storage.sync` — persists across restarts, syncs across devices on same Chrome profile.
- **Selector discovery:** Chrome DevTools MCP used to inspect each site and find stable selectors for sidebar chat title elements.
- **Manifest version:** MV3 (required for Chrome Web Store submissions post-2023).
- **Icon:** Dummy icon for development; real icon to be provided by user before publishing.
- **Keyboard shortcut:** Deferred to Phase 2.
- **Additional sites:** Not in scope for v1 (YAGNI).

## Open Questions

- What blur intensity looks best in practice? (6px is a starting point — adjust during testing)
- Do we want an "auto-enable on screen share" trigger, or always-manual? (likely out of scope v1)

## Resolved Questions

- Visual effect: blur only (not hide) ✓
- Sidebar still clickable: yes ✓
- Toggle location: toolbar popup ✓
- Selector discovery: browser MCP ✓
- Toggle hierarchy: global OFF overrides all per-site settings; individual toggles apply when global is ON ✓

## Phases

**Phase 1 (this build):**
- MV3 extension scaffolding
- Content scripts for ChatGPT, Claude.ai, Gemini
- CSS selectors found via DevTools MCP inspection
- Toolbar popup with global + per-site toggles
- `chrome.storage.sync` state persistence
- Dummy icon

**Phase 2 (future):**
- Keyboard shortcut to toggle global blur
- Real icon / branding
- Chrome Web Store listing preparation

## Next Steps

→ `/workflows:plan` for implementation details
