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
  
  // Pull current open tabs natively from the Stable API
  const tabs = await chrome.tabs.query({});

  // 1. Map tabs checking the built-in tab.discarded parameter
  const mappedTabs = tabs.map(tab => ({
    id: tab.id,
    windowId: tab.windowId,
    title: tab.title || "New Tab",
    url: tab.url || "",
    active: tab.active,
    lastActive: tab.active ? Date.now() : (timestamps[tab.id] || 0),
    isAsleep: tab.discarded, // TRUE if Chrome has frozen this tab out of RAM
    isDuplicate: false
  }));

  // 2. Flag Duplicates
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

  // 3. Global sort: Prioritize items that are Duplicates AND Awake first!
  mappedTabs.sort((a, b) => {
    if (a.isDuplicate !== b.isDuplicate) {
      return b.isDuplicate - a.isDuplicate;
    }
    // If both are duplicates, push the Awake ones above the Sleeping ones
    if (a.isAsleep !== b.isAsleep) {
      return a.isAsleep - b.isAsleep; 
    }
    return a.lastActive - b.lastActive;
  });

  // 4. Render out the rows with Status Badges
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
      <td style="text-align: center;">
        ${tab.active 
          ? '<span class="status-badge status-awake">Active</span>' 
          : (tab.isAsleep 
              ? '<span class="status-badge status-sleep">Sleeping</span>' 
              : '<span class="status-badge status-awake">Awake</span>')}
      </td>
      <td class="time-cell">${tab.active ? 'Viewing Now' : formatTimeAgo(tab.lastActive)}</td>
      <td class="action-cell">
        <button class="close-btn" data-tab-id="${tab.id}" title="Close Tab">&times;</button>
      </td>
    </tr>
  `).join('');

  // --- INTERACTION HANDLERS ---

  // Row link navigation clicks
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

  // Close button actions
  const closeButtons = document.querySelectorAll('.close-btn');
  closeButtons.forEach(button => {
    button.addEventListener('click', async (e) => {
      e.stopPropagation();
      const tabId = parseInt(button.dataset.tabId, 10);
      await chrome.tabs.remove(tabId);
      
      const targetedRow = document.getElementById(`row-${tabId}`);
      if (targetedRow) targetedRow.remove();

      if (document.querySelectorAll('#list-body tr').length === 0) {
        window.close();
      }
    });
  });
}

document.addEventListener('DOMContentLoaded', renderTabs);