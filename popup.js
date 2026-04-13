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
  const tabs = await chrome.tabs.query({ url: SITES.map((s) => `https://${s}/*`) });
  for (const tab of tabs) {
    chrome.tabs.sendMessage(tab.id, { action: 'updateState', state }).catch(() => {});
  }
}

function renderState(state) {
  document.getElementById('global').checked = state.globalEnabled;
  // When global is ON: individual toggles are frozen (disabled) at the ON state.
  // When global is OFF: individual toggles are free to control each site.
  const frozen = state.globalEnabled;
  for (const site of SITES) {
    const input = document.getElementById(`site-${site}`);
    input.checked = state.sites[site];
    input.disabled = frozen;
  }
}

// Initialise popup with stored state
getState().then(renderState);

// Global toggle
document.getElementById('global').addEventListener('change', async (e) => {
  const newGlobal = e.target.checked;
  const state = await getState();
  state.globalEnabled = newGlobal;
  // Turning global ON → set all sites ON (and freeze them in the UI).
  // Turning global OFF → reset all sites to OFF so individual control starts clean.
  for (const site of SITES) state.sites[site] = newGlobal;
  await saveAndBroadcast(state);
  renderState(state);
});

// Per-site toggles — only reachable when global is OFF (inputs are disabled otherwise)
for (const site of SITES) {
  document.getElementById(`site-${site}`).addEventListener('change', async (e) => {
    const state = await getState();
    state.sites[site] = e.target.checked;
    await saveAndBroadcast(state);
  });
}
