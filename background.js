// Helper function to update a single tab's timestamp in local storage
async function updateTabTime(tabId) {
  if (!tabId) return;
  const data = await chrome.storage.local.get("tabTimestamps");
  const timestamps = data.tabTimestamps || {};
  timestamps[tabId] = Date.now();
  await chrome.storage.local.set({ tabTimestamps: timestamps });
}

// Record timestamp when a tab becomes active
chrome.tabs.onActivated.addListener((activeInfo) => {
  updateTabTime(activeInfo.tabId);
});

// Record timestamp when a tab finishes loading or updating
chrome.tabs.onUpdated.addListener((tabId) => {
  updateTabTime(tabId);
});

// Clean up database records when a tab is closed
chrome.tabs.onRemoved.addListener(async (tabId) => {
  const data = await chrome.storage.local.get("tabTimestamps");
  const timestamps = data.tabTimestamps || {};
  delete timestamps[tabId];
  await chrome.storage.local.set({ tabTimestamps: timestamps });
});
