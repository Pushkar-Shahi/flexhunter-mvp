import { localDay, shortDate } from './saved';

const safeLink = (raw) => {
  if (typeof raw !== 'string') return '';
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
};

const confirmedDay = (iso) => {
  if (typeof iso === 'string') {
    const parsed = new Date(iso);
    if (!Number.isNaN(parsed.getTime())) return localDay(parsed);
  }
  return localDay();
};

/**
 * Merges confirmed extension applications into the tracker list without duplicates.
 * Promotes matching `saved` entries to `applied` while leaving `interview`+ stages untouched.
 */
export function mergeSent(applications, items) {
  if (!Array.isArray(items) || items.length === 0) return applications;

  let next = [...applications];
  for (const item of items) {
    if (!item || !item.id || !item.title || !item.company) continue;

    const extId = `app-ext-${item.id}`;
    const applyLink = safeLink(item.applyLink);
    const dateMeta = `Applied ${shortDate(confirmedDay(item.confirmedAt))}`;

    if (next.some((entry) => entry.id === extId)) continue;

    const matchingByLink = applyLink ? next.find((entry) => entry.applyLink && entry.applyLink === applyLink) : null;
    if (matchingByLink) {
      if (matchingByLink.status === 'saved') {
        next = next.map((entry) =>
          entry === matchingByLink
            ? { ...entry, status: 'applied', dateMeta, pill: '', pillType: 'neutral' }
            : entry
        );
      }
      continue;
    }

    next = [
      {
        id: extId,
        title: String(item.title),
        company: String(item.company),
        applyLink,
        stipend: '',
        status: 'applied',
        dateMeta,
        pill: '',
        pillType: 'neutral'
      },
      ...next
    ];
  }

  return next;
}
