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
  
  const data = await chrome.storage.local.get("tabTimestamps");
  const timestamps = data.tabTimestamps || {};
  const tabs = await chrome.tabs.query({});

  const mappedTabs = tabs.map(tab => ({
    id: tab.id,
    windowId: tab.windowId,
    title: tab.title || "New Tab",
    url: tab.url || "",
    active: tab.active,
    lastActive: tab.active ? Date.now() : (timestamps[tab.id] || 0),
    isDuplicate: false
  }));

  // Track URL occurrences to catch duplicates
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

  // Global sort: Duplicates first, then oldest active items
  mappedTabs.sort((a, b) => {
    if (a.isDuplicate !== b.isDuplicate) {
      return b.isDuplicate - a.isDuplicate;
    }
    return a.lastActive - b.lastActive;
  });

  // Render out rows with Title, Timestamp, and Close Action structure
  listBody.innerHTML = mappedTabs.map(tab => `
    <tr id="row-${tab.id}" class="${tab.active ? 'active-row' : ''}">
      <td>
        <div class="title-container">
          <a href="#" class="tab-link" data-tab-id="${tab.id}" data-window-id="${tab.windowId}">
            <span class="title-cell" title="${tab.title}">${tab.title}</span>
          </a>
          ${tab.isDuplicate ? '<span class="badge-duplicate">Duplicate</span>' : ''}
        </div>
      </td>
      <td class="time-cell">${tab.active ? 'Viewing Now' : formatTimeAgo(tab.lastActive)}</td>
      <td class="action-cell">
        <button class="close-btn" data-tab-id="${tab.id}" title="Close Tab">&times;</button>
      </td>
    </tr>
  `).join('');

  // --- INTERACTION EVENT LISTENERS ---

  // Handler 1: Row link clicks to hop between tabs/windows
  const links = document.querySelectorAll('.tab-link');
  links.forEach(link => {
    link.addEventListener('click', async (e) => {
      e.preventDefault();
      const tabId = parseInt(link.dataset.tabId, 10);
      const windowId = parseInt(link.dataset.windowId, 10);

      await chrome.windows.update(windowId, { focused: true });
      await chrome.tabs.update(tabId, { active: true });
      window.close();
    });
  });

  // Handler 2: Action button clicks to close individual tabs instantly
  const closeButtons = document.querySelectorAll('.close-btn');
  closeButtons.forEach(button => {
    button.addEventListener('click', async (e) => {
      e.stopPropagation(); // Prevents triggering the parent row link click behavior
      
      const tabId = parseInt(button.dataset.tabId, 10);
      
      // Remove the tab natively inside Chrome
      await chrome.tabs.remove(tabId);
      
      // Pull down and erase the corresponding UI row directly
      const targetedRow = document.getElementById(`row-${tabId}`);
      if (targetedRow) {
        targetedRow.remove();
      }

      // Optional clean reset: If you close the last remaining tab in the popup list, exit out.
      const remainingRows = document.querySelectorAll('#list-body tr');
      if (remainingRows.length === 0) {
        window.close();
      }
    });
  });
}

document.addEventListener('DOMContentLoaded', renderTabs);