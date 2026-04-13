const SITE_SELECTORS = {
  'chatgpt.com': `nav[aria-label="Chat history"] a[href*="/c/"] .truncate`,
  'claude.ai': `[data-dd-action-name="sidebar-chat-item"] span.truncate`,
  'gemini.google.com': `[data-test-id="conversation"] .conversation-title`,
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

// Inject persistent stylesheet into document.head.
// Using a <style> tag (not inline element.style) means the CSS cascade
// automatically applies blur to dynamically added sidebar items without
// needing a MutationObserver. React/Angular re-renders don't strip it.
const style = document.createElement('style');
style.id = 'blurgpt-styles';
style.textContent = `${SITE_SELECTORS[site]} { filter: blur(4px) !important; }`;
document.head.appendChild(style);

function applyState(state) {
  // Blur when global is ON, or when global is OFF but this site is individually enabled
  style.disabled = !state.globalEnabled && !state.sites[site];
}

// Load initial state from storage (defaults to all enabled)
chrome.storage.sync.get(DEFAULT_STATE, applyState);

// Listen for live updates broadcast from the popup
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === 'updateState') applyState(msg.state);
});
