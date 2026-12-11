import { isDemoEntry, isDemoWeek } from './demoData';

export const studentData = ({ applications, schedule, maxHours, stipendRequired, name, portfolio }) => ({
  applications: applications.filter((entry) => !isDemoEntry(entry)),
  schedule: isDemoWeek(schedule) ? {} : schedule,
  maxHours,
  stipendRequired,
  name,
  portfolio
});

const sortKeys = (_, value) =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, value[key]]))
    : value;

export const stable = (value) => JSON.stringify(value, sortKeys);

export const mergeFirstSignIn = (local, remote) => ({
  ...remote,
  applications: [...new Map([...local.applications, ...remote.applications].map((entry) => [entry.id, entry])).values()]
});

// meta is shared by this browser's tabs; meta.seen is the latest data any of them holds.
export const decide = ({ meta, userId, data, row }) => {
  if (meta && meta.userId !== userId) return 'blocked';
  const local = stable(data);
  // Another tab holds newer data: take it once it is in the account, never upload over it.
  if (meta && local !== meta.seen) {
    if (!row) return meta.synced ? 'unlink' : 'wait';
    return stable(row.data) === meta.seen ? 'pull' : 'wait';
  }
  if (!meta?.synced) return row ? 'merge' : 'push';
  if (!row) return 'unlink';
  if (local === stable(row.data)) return 'none';
  return local !== meta.synced && Date.parse(meta.changedAt) > Date.parse(row.updated_at) ? 'push' : 'pull';
};
