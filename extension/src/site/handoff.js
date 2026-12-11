// Runs only on the FlexHunter website and hands confirmed applications over to the tracker.
import { loadSent, removeSent } from '../lib/store';

export const HELPER_SOURCE = 'flexhunter-helper';
export const APP_SOURCE = 'flexhunter-app';

/**
 * Starts the same-origin window message bridge between the extension content script and FlexHunter app.
 * @param {Window} win
 * @param {typeof chrome} api
 */
export function startHandoff(win, api = globalThis.chrome) {
  const postPending = async () => {
    const sent = await loadSent(api);
    if (sent.length > 0) win.postMessage({ source: HELPER_SOURCE, type: 'sent', items: sent }, win.location.origin);
  };

  const onMessage = async (event) => {
    if (event.source !== win || event.origin !== win.location.origin) return;
    const data = event.data;
    if (!data || data.source !== APP_SOURCE) return;
    if (data.type === 'ready') await postPending();
    if (data.type === 'received' && Array.isArray(data.ids) && data.ids.length > 0) await removeSent(data.ids, api);
  };

  win.addEventListener('message', onMessage);
  void postPending();
  return () => win.removeEventListener('message', onMessage);
}

if (typeof window !== 'undefined' && globalThis.chrome?.storage?.local) {
  startHandoff(window, globalThis.chrome);
}
