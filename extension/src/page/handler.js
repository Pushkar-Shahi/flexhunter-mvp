// Answers the side panel. One handler lives in each page the icon was clicked on.
import { attachFile, fillFields, viaDataTransfer } from './fill';
import { readPage } from './read';

// getRandomValues also exists on plain http pages, unlike randomUUID.
const randomKey = () => [...crypto.getRandomValues(new Uint32Array(3))].map((n) => n.toString(36)).join('-');

export function createPageHandler(doc, putFile = viaDataTransfer) {
  const pageKey = randomKey();
  let registry = new Map();
  let firstId = 1;
  return (message) => {
    if (message?.type === 'fh:ping') return { ok: true, pageKey };
    if (message?.type === 'fh:read') {
      const { registry: found, nextId, ...page } = readPage(doc, { firstId });
      registry = found;
      firstId = nextId;
      return { ok: true, pageKey, url: doc.location.href, page };
    }
    if (message?.type !== 'fh:fill' && message?.type !== 'fh:attach') return undefined;
    // Answers drafted for another page are never written into this one.
    if (message.pageKey !== pageKey) return { ok: false, reason: 'newpage' };
    if (message.type === 'fh:fill') return { ok: true, results: fillFields(registry, message.writes) };
    return attachFile(registry, message.id, message.file, putFile);
  };
}
