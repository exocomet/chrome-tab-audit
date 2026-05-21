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

  // 1. First, map tabs with their basic information and timestamps
  const mappedTabs = tabs.map(tab => ({
    id: tab.id,
    title: tab.title || "New Tab",
    url: tab.url || "",
    active: tab.active,
    lastActive: tab.active ? Date.now() : (timestamps[tab.id] || 0),
    isDuplicate: false // Default flag
  }));

  // 2. Track URL occurrences to catch duplicates
  // We want to keep the single *most recently active* tab clean, and flag the rest.
  const urlGroups = {};
  
  mappedTabs.forEach(tab => {
    if (!tab.url) return; // Skip empty/system tabs
    if (!urlGroups[tab.url]) {
      urlGroups[tab.url] = [];
    }
    urlGroups[tab.url].push(tab);
  });

  // Loop through our URL groups to flag duplicates
  Object.values(urlGroups).forEach(group => {
    if (group.length > 1) {
      // Sort this specific group so the most recently used tab is index 0
      group.sort((a, b) => b.lastActive - a.lastActive);
      
      // Keep index 0 clean; flag everything from index 1 onwards as a duplicate
      for (let i = 1; i < group.length; i++) {
        group[i].isDuplicate = true;
      }
    }
  });

  // 3. Global sort for the final UI list: Oldest active tabs (and duplicates) rise to the top
  mappedTabs.sort((a, b) => {
    // Prioritize showing duplicates at the top, then sort by oldest timestamp
    if (a.isDuplicate !== b.isDuplicate) {
      return b.isDuplicate - a.isDuplicate;
    }
    return a.lastActive - b.lastActive;
  });

  // 4. Render out rows to the table layout
  listBody.innerHTML = mappedTabs.map(tab => `
    <tr class="${tab.active ? 'active-row' : ''}">
      <td>
        <div class="title-container">
          <span class="title-cell" title="${tab.title}">${tab.title}</span>
          ${tab.isDuplicate ? '<span class="badge-duplicate">Duplicate</span>' : ''}
        </div>
      </td>
      <td class="time-cell">${tab.active ? 'Viewing Now' : formatTimeAgo(tab.lastActive)}</td>
    </tr>
  `).join('');
}

// Fire rendering sequence on load
document.addEventListener('DOMContentLoaded', renderTabs);