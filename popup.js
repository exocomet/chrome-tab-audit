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

  // Map tabs with data
  const mappedTabs = tabs.map(tab => ({
    title: tab.title || "New Tab",
    active: tab.active,
    lastActive: tab.active ? Date.now() : (timestamps[tab.id] || null)
  }));

  // Sort: Oldest activity appears at the very top
  mappedTabs.sort((a, b) => (a.lastActive || 0) - (b.lastActive || 0));

  listBody.innerHTML = mappedTabs.map(tab => `
    <tr class="${tab.active ? 'active-row' : ''}">
      <td class="title-cell">${tab.title}</td>
      <td class="time-cell">${tab.active ? 'Viewing Now' : formatTimeAgo(tab.lastActive)}</td>
    </tr>
  `).join('');
}

// Fire the rendering sequence once the window finishes loading
document.addEventListener('DOMContentLoaded', renderTabs);
