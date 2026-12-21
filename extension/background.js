const DEFAULT_APP_URL = 'https://ais-pre-wcktr3hh6sttkcigevwatw-531079413786.asia-northeast1.run.app';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'veritas-verify-selection',
    title: 'Verify with Veritas Truth Lab',
    contexts: ['selection'],
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'veritas-verify-selection') return;
  const selected = String(info.selectionText || '').trim().slice(0, 1000);
  if (!selected) return;
  await chrome.storage.local.set({ pendingClaim: selected, pendingAt: Date.now() });
  if (tab && typeof tab.windowId === 'number' && chrome.sidePanel && chrome.sidePanel.open) {
    try {
      await chrome.sidePanel.open({ windowId: tab.windowId });
    } catch {
      const { appUrl } = await chrome.storage.local.get({ appUrl: DEFAULT_APP_URL });
      chrome.tabs.create({ url: `${appUrl}/?claim=${encodeURIComponent(selected)}#verify` });
    }
  }
});

chrome.action.onClicked.addListener(async (tab) => {
  if (tab && typeof tab.windowId === 'number' && chrome.sidePanel && chrome.sidePanel.open) {
    try {
      await chrome.sidePanel.open({ windowId: tab.windowId });
      return;
    } catch {
      // Fallback to new tab
    }
  }
  const { appUrl } = await chrome.storage.local.get({ appUrl: DEFAULT_APP_URL });
  chrome.tabs.create({ url: `${appUrl}/#verify` });
});
