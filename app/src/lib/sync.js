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

export const decide = ({ meta, userId, data, row }) => {
  if (meta && meta.userId !== userId) return 'blocked';
  if (!meta) return row ? 'merge' : 'push';
  if (!row) return meta.synced ? 'unlink' : 'push';
  const local = stable(data);
  if (local === stable(row.data)) return 'none';
  return local !== meta.synced && Date.parse(meta.changedAt) > Date.parse(row.updated_at) ? 'push' : 'pull';
};
