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

export function openOnTab(tab, api = chrome) {
  // Chrome only opens a side panel inside the click, so nothing is awaited before these two calls.
  api.sidePanel.setOptions({ tabId: tab.id, path: `panel.html?tab=${tab.id}`, enabled: true });
  const opened = api.sidePanel.open({ tabId: tab.id });
  return load(tab, api)
    .then((record) => api.storage.session.set({ [`tab:${tab.id}`]: { ...record, at: Date.now() } }))
    .then(() => opened);
}

globalThis.chrome?.action?.onClicked.addListener((tab) => openOnTab(tab));
