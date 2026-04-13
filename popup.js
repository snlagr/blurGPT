const SITES = ['chatgpt.com', 'claude.ai', 'gemini.google.com'];
const DEFAULT_STATE = {
  globalEnabled: true,
  sites: { 'chatgpt.com': true, 'claude.ai': true, 'gemini.google.com': true },
};

function getState() {
  return new Promise((res) => chrome.storage.sync.get(DEFAULT_STATE, res));
}

async function saveAndBroadcast(state) {
  await chrome.storage.sync.set(state);
  // Broadcast to all open tabs on the three sites so blur toggles live
  // without requiring a page refresh. host_permissions covers tab URL matching.
  const tabs = await chrome.tabs.query({ url: SITES.map((s) => `https://${s}/*`) });
  for (const tab of tabs) {
    chrome.tabs.sendMessage(tab.id, { action: 'updateState', state }).catch(() => {});
  }
}

function renderState(state) {
  document.getElementById('global').checked = state.globalEnabled;
  for (const site of SITES) {
    document.getElementById(`site-${site}`).checked = state.sites[site];
  }
  // Dim per-site toggles when global is OFF to signal they're overridden
  document.getElementById('site-rows').style.opacity = state.globalEnabled ? '1' : '0.4';
}

// Initialise popup with stored state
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
