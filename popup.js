function formatTimeAgo(ms) {
  if (!ms) return "No history yet";
  const diff = Date.now() - ms;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (seconds < 10) return "Just now";
  if (seconds < 60) return `${seconds}s ago`;
  if (minutes < 60) return `${minutes}m ago`;
  return `${hours}h ${minutes % 60}m ago`;
}

async function renderTabs() {
  const listBody = document.getElementById('list-body');
  if (!listBody) return;
  
  // Pull timestamps directly from local storage
  const data = await chrome.storage.local.get("tabTimestamps");
  const timestamps = data.tabTimestamps || {};

  // Pull current open tabs
  const tabs = await chrome.tabs.query({});

  // 1. Map tabs with basic info, including windowId
  const mappedTabs = tabs.map(tab => ({
    id: tab.id,
    windowId: tab.windowId, // Kept to track across multiple windows
    title: tab.title || "New Tab",
    url: tab.url || "",
    active: tab.active,
    lastActive: tab.active ? Date.now() : (timestamps[tab.id] || 0),
    isDuplicate: false
  }));

  // 2. Track URL occurrences to catch duplicates
  const urlGroups = {};
  mappedTabs.forEach(tab => {
    if (!tab.url) return;
    if (!urlGroups[tab.url]) urlGroups[tab.url] = [];
    urlGroups[tab.url].push(tab);
  });

  Object.values(urlGroups).forEach(group => {
    if (group.length > 1) {
      group.sort((a, b) => b.lastActive - a.lastActive);
      for (let i = 1; i < group.length; i++) {
        group[i].isDuplicate = true;
      }
    }
  });

  // 3. Global sort: Duplicates first, then oldest active items
  mappedTabs.sort((a, b) => {
    if (a.isDuplicate !== b.isDuplicate) {
      return b.isDuplicate - a.isDuplicate;
    }
    return a.lastActive - b.lastActive;
  });

  // 4. Render out rows with explicit datasets for click parsing
  listBody.innerHTML = mappedTabs.map(tab => `
    <tr class="${tab.active ? 'active-row' : ''}">
      <td>
        <div class="title-container">
          <a href="#" class="tab-link" data-tab-id="${tab.id}" data-window-id="${tab.windowId}" title="Click to switch to this tab">
            <span class="title-cell">${tab.title}</span>
          </a>
          ${tab.isDuplicate ? '<span class="badge-duplicate">Duplicate</span>' : ''}
        </div>
      </td>
      <td class="time-cell">${tab.active ? 'Viewing Now' : formatTimeAgo(tab.lastActive)}</td>
    </tr>
  `).join('');

  // 5. Setup event click handlers on our new links
  const links = document.querySelectorAll('.tab-link');
  links.forEach(link => {
    link.addEventListener('click', async (e) => {
      e.preventDefault(); // Stop page jumping behavior
      
      const tabId = parseInt(link.dataset.tabId, 10);
      const windowId = parseInt(link.dataset.windowId, 10);

      // Step A: Focus the parent Chrome window containing the target tab
      await chrome.windows.update(windowId, { focused: true });
      
      // Step B: Set the target tab as the active choice inside that window
      await chrome.tabs.update(tabId, { active: true });

      // Close our extension popup window smoothly once clicked
      window.close();
    });
  });
}

// Fire rendering sequence on load
document.addEventListener('DOMContentLoaded', renderTabs);