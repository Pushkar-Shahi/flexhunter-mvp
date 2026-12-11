import { decide, mergeFirstSignIn, stable, studentData } from '../lib/sync';

const base = { applications: [], schedule: {}, maxHours: 15, stipendRequired: false, name: 'A', portfolio: '' };
const linked = (data, changedAt) => ({ userId: 'u1', synced: stable(data), seen: stable(data), changedAt });
// This tab edited `data` after syncing `from`.
const edited = (from, data, changedAt) => ({ ...linked(from, old), seen: stable(data), changedAt });
const row = (data, updated_at) => ({ data, updated_at });
const old = '2026-12-01T00:00:00Z', recent = '2026-12-10T00:00:00Z';

it('ignores key order', () => expect(stable({ a: 1, b: { c: 2, d: 3 } })).toBe(stable({ b: { d: 3, c: 2 }, a: 1 })));

it('never uploads demo data', () => {
  const demo = { id: 'app-saved-1', company: 'Brightside Co.', title: 'Content Writing Intern' };
  expect(studentData({ ...base, applications: [demo] }).applications).toEqual([]);
});

it('never uploads the demo week', () => {
  const classes = {
    'Mon-9 AM': 'Calculus', 'Mon-10 AM': '', 'Mon-2 PM': 'Statistics', 'Mon-3 PM': '', 'Tue-10 AM': 'Economics', 'Tue-11 AM': '',
    'Wed-9 AM': 'Calculus', 'Wed-10 AM': '', 'Wed-2 PM': 'Statistics', 'Wed-3 PM': '', 'Thu-10 AM': 'Economics', 'Thu-11 AM': '',
    'Fri-9 AM': 'Physics Lab', 'Fri-10 AM': '', 'Fri-1 PM': 'Seminar', 'Fri-2 PM': ''
  };
  const schedule = Object.fromEntries(Object.entries(classes).map(([key, label]) => [key, { blocked: true, label }]));
  expect(studentData({ ...base, schedule }).schedule).toEqual({});
});

it('syncs only the six student fields', () => {
  expect(studentData({ ...base, darkMode: true })).toEqual(base);
});

it('first sign-in keeps both lists, account wins', () => {
  const local = { ...base, name: 'Local', applications: [{ id: '1', status: 'saved' }, { id: '2' }] };
  const remote = { ...base, name: 'Account', applications: [{ id: '1', status: 'applied' }] };
  const merged = mergeFirstSignIn(local, remote);
  expect(merged.name).toBe('Account');
  expect(merged.applications).toEqual([{ id: '1', status: 'applied' }, { id: '2' }]);
});

it.each([
  ['first sign-in, empty account', { meta: null, data: base, row: null }, 'push'],
  ['first sign-in, account has data', { meta: null, data: base, row: row(base, old) }, 'merge'],
  ['newer local change', { meta: edited(base, { ...base, name: 'B' }, recent), data: { ...base, name: 'B' }, row: row(base, old) }, 'push'],
  ['older local change', { meta: edited(base, { ...base, name: 'B' }, old), data: { ...base, name: 'B' }, row: row({ ...base, name: 'C' }, recent) }, 'pull'],
  ['other tab edited, uploaded', { meta: edited(base, { ...base, name: 'B' }, recent), data: base, row: row({ ...base, name: 'B' }, recent) }, 'pull'],
  ['other tab edited, not uploaded', { meta: edited(base, { ...base, name: 'B' }, recent), data: base, row: row(base, old) }, 'wait'],
  ['other tab signing in', { meta: { ...edited(base, base, recent), synced: null }, data: { ...base, name: 'B' }, row: null }, 'wait'],
  ['first upload failed', { meta: { ...edited(base, base, recent), synced: null }, data: base, row: null }, 'push'],
  ['first merge upload failed', { meta: { ...edited(base, base, recent), synced: null }, data: base, row: row({ ...base, name: 'C' }, old) }, 'merge'],
  ['remote changed only', { meta: linked(base, old), data: base, row: row({ ...base, name: 'C' }, recent) }, 'pull'],
  ['same data', { meta: linked(base, old), data: base, row: row(base, recent) }, 'none'],
  ['deleted elsewhere', { meta: linked(base, old), data: base, row: null }, 'unlink'],
  ['another account', { meta: { ...linked(base, old), userId: 'u2' }, data: base, row: null }, 'blocked'],
])('%s', (_, input, expected) => expect(decide({ userId: 'u1', ...input })).toBe(expected));
