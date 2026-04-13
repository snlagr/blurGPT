const SITES = ['chatgpt.com', 'claude.ai', 'gemini.google.com'];
const DEFAULT_STATE = {
  globalEnabled: true,
  sites: { 'chatgpt.com': true, 'claude.ai': true, 'gemini.google.com': true },
};

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-global-blur') return;

  const state = await chrome.storage.sync.get(DEFAULT_STATE);
  const newGlobal = !state.globalEnabled;
  const newState = {
    globalEnabled: newGlobal,
    sites: {
      'chatgpt.com': newGlobal,
      'claude.ai': newGlobal,
      'gemini.google.com': newGlobal,
    },
  };

  await chrome.storage.sync.set(newState);

  const tabs = await chrome.tabs.query({ url: SITES.map((s) => `https://${s}/*`) });
  for (const tab of tabs) {
    chrome.tabs.sendMessage(tab.id, { action: 'updateState', state: newState }).catch(() => {});
  }
});
