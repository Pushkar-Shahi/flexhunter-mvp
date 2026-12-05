// Per-tab session state so reopening the side panel on the same page keeps drafts.
const session = () => globalThis.chrome.storage.session;
export const tabKey = (tabId) => `tab:${tabId}`;
export const draftKey = (tabId) => `draft:${tabId}`;

export async function loadTabState(tabId) {
  const keys = [tabKey(tabId), draftKey(tabId)];
  const data = await session().get(keys);
  return { record: data[keys[0]] ?? null, saved: data[keys[1]] ?? null };
}

export const saveDraftSession = (tabId, data) => session().set({ [draftKey(tabId)]: data });
export const clearDraftSession = (tabId) => session().remove(draftKey(tabId));
