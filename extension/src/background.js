// The only way the helper reaches a page: the person clicks its icon there.
import { blockedSite } from './lib/sites';

async function load(tab, api) {
  const site = blockedSite(tab.url);
  if (site) return { state: 'blocked', site, url: tab.url };
  try {
    await api.scripting.executeScript({ target: { tabId: tab.id }, files: ['page.js'] });
    return { state: 'ready', url: tab.url };
  } catch {
    return { state: 'cannot', url: tab.url };
  }
}

async function remember(api, tabId, record) {
  const entry = { [`tab:${tabId}`]: record };
  try {
    await api.storage.session.set(entry);
  } catch {
    // The session store is full: other tabs' drafts are the only thing worth giving up.
    const keys = Object.keys(await api.storage.session.get(null)).filter((key) => key.startsWith('draft:'));
    await api.storage.session.remove(keys);
    await api.storage.session.set(entry);
  }
}

export function openOnTab(tab, api = chrome) {
  // Chrome only opens a side panel inside the click, so nothing is awaited before these two calls.
  api.sidePanel.setOptions({ tabId: tab.id, path: `panel.html?tab=${tab.id}`, enabled: true });
  const opened = api.sidePanel.open({ tabId: tab.id });
  return load(tab, api)
    .then((record) => remember(api, tab.id, { ...record, at: Date.now() }))
    .then(() => opened);
}

export const forgetTab = (tabId, api = chrome) => api.storage.session.remove([`tab:${tabId}`, `draft:${tabId}`]);

globalThis.chrome?.action?.onClicked.addListener((tab) => openOnTab(tab));
globalThis.chrome?.tabs?.onRemoved.addListener((tabId) => forgetTab(tabId));
