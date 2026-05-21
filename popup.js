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

function getDisplayDomain(urlString) {
  if (!urlString) return "";
  try {
    const url = new URL(urlString);
    if (url.protocol === 'chrome:') return 'chrome://';
    if (url.protocol === 'edge:') return 'edge://';
    return url.hostname.replace(/^www\./, '');
  } catch (e) {
    return "";
  }
}

async function renderTabs() {
  const listBody = document.getElementById('list-body');
  const toggleCheckbox = document.getElementById('toggle-domains');
  if (!listBody || !toggleCheckbox) return;
  
  // 1. Load active data along with saved domain view configuration state
  const data = await chrome.storage.local.get(["tabTimestamps", "showDomainsSetting"]);
  const timestamps = data.tabTimestamps || {};
  
  // Set checkbox to match saved setting (default to true if never set)
  const showDomains = data.showDomainsSetting !== false;
  toggleCheckbox.checked = showDomains;
  
  if (!showDomains) {
    document.body.classList.add('hide-domains');
  } else {
    document.body.classList.remove('hide-domains');
  }

  const tabs = await chrome.tabs.query({});

  // 2. Map structural components (Preserving multi-window active flags)
  const mappedTabs = tabs.map(tab => ({
    id: tab.id,
    windowId: tab.windowId,
    title: tab.title || "New Tab",
    url: tab.url || "",
    displayDomain: getDisplayDomain(tab.url),
    active: tab.active, 
    lastActive: tab.active ? Date.now() : (timestamps[tab.id] || 0),
    isAsleep: tab.discarded,
    isDuplicate: false
  }));

  // 3. Flag Duplicates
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

  // 4. Global sort: Prioritize items that are Duplicates AND Awake first
  mappedTabs.sort((a, b) => {
    if (a.isDuplicate !== b.isDuplicate) {
      return b.isDuplicate - a.isDuplicate;
    }
    if (a.isAsleep !== b.isAsleep) {
      return a.isAsleep - b.isAsleep; 
    }
    return b.lastActive - a.lastActive;
  });

  // 5. Generate row string structures
  listBody.innerHTML = mappedTabs.map(tab => `
    <tr id="row-${tab.id}" class="${tab.active ? 'active-row' : ''}">
      <td>
        <div class="title-container">
          <div class="text-stack">
            <a href="#" class="tab-link" data-tab-id="${tab.id}" data-window-id="${tab.windowId}">
              <span class="title-cell" title="${tab.title}">${tab.title}</span>
            </a>
            ${tab.displayDomain ? `<span class="domain-cell">${tab.displayDomain}</span>` : ''}
          </div>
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

  // --- ACTIONS & INTERACTION HANDLERS ---

  // Handle live toggle checkbox clicks
  toggleCheckbox.addEventListener('change', async () => {
    const isChecked = toggleCheckbox.checked;
    await chrome.storage.local.set({ showDomainsSetting: isChecked });
    if (isChecked) {
      document.body.classList.remove('hide-domains');
    } else {
      document.body.classList.add('hide-domains');
    }
  });

  // Jump tab click connections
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

  // Hot close click connection rows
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