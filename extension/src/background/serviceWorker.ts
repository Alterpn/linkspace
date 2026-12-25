import { getPreferences, setPendingContextAction } from '../storage/chromeStorage';
import { syncNow } from '../services/syncEngine';

const MENU_IDS = {
  SAVE_PAGE: 'linkspace-save-page',
  SAVE_LINK: 'linkspace-save-link',
  SAVE_SELECTION: 'linkspace-save-selection',
  OPEN_DASHBOARD: 'linkspace-open-dashboard',
} as const;

function registerContextMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_IDS.SAVE_PAGE,
      title: 'Save This Page to LINKSPACE',
      contexts: ['page'],
    });
    chrome.contextMenus.create({
      id: MENU_IDS.SAVE_LINK,
      title: 'Save Link to LINKSPACE',
      contexts: ['link'],
    });
    chrome.contextMenus.create({
      id: MENU_IDS.SAVE_SELECTION,
      title: 'Save Selected Text as Note',
      contexts: ['selection'],
    });
    chrome.contextMenus.create({
      id: MENU_IDS.OPEN_DASHBOARD,
      title: 'Open LINKSPACE Dashboard',
      contexts: ['page', 'action'],
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  registerContextMenus();
});

chrome.runtime.onStartup.addListener(() => {
  registerContextMenus();
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === MENU_IDS.OPEN_DASHBOARD) {
    const prefs = await getPreferences();
    chrome.tabs.create({ url: prefs.dashboardUrl || 'https://alterpn.github.io/linkspace/' });
    return;
  }

  let url = tab?.url || '';
  let title = tab?.title || '';
  let description = '';

  if (info.menuItemId === MENU_IDS.SAVE_LINK && info.linkUrl) {
    url = info.linkUrl;
    title = info.selectionText || info.linkUrl;
  } else if (info.menuItemId === MENU_IDS.SAVE_SELECTION && info.selectionText) {
    description = info.selectionText;
  }

  if (!url) return;

  await setPendingContextAction({ url, title, description });

  try {
    await chrome.action.openPopup();
  } catch {
    chrome.tabs.create({ url: chrome.runtime.getURL('popup.html') });
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'SYNC_NOW') {
    syncNow()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ status: 'error', pushed: 0, pulled: 0, failed: 1, message: String(err) }));
    return true;
  }
  return false;
});
