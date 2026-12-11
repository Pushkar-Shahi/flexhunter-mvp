# Sign-in and Sync Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Optional Google sign-in that keeps one student's FlexHunter data the same on every device.

**Architecture:** The browser stays the working copy. A pure module decides what to do with the one `student_data` row; a hook runs that decision against Supabase; a Settings card shows sign-in state.

**Tech Stack:** React 18, Vite, Vitest, `@supabase/supabase-js` v2.

**Spec:** `docs/superpowers/specs/2026-12-11-sign-in-sync-design.md`

## Global Constraints
- Signed out, offline or unconfigured, the app behaves exactly as today. With no `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY`, no account UI appears.
- Synced fields only: `applications`, `schedule`, `maxHours`, `stipendRequired`, `name`, `portfolio`. Never API keys, theme or the job feed.
- Demo entries and the demo week are never uploaded.
- Only the public anon key is used, never the service key.
- No passwords or other providers. No changes in `extension/`.
- Work on branch `feat/sign-in-sync`. Do not push `main`: it deploys the live site.
- Commands run from `app/`.

## Review Focus
1. The database returns `jsonb` keys in a different order: this must not count as a change (Task 1).
2. Account data deleted on device A: device B must unlink, not upload it again (Task 1).
3. A session expires and a different account signs in: it must not inherit the first account's data (Task 1).
4. The student edits while a load is in flight: the edit must not be overwritten (Task 3).
5. "Delete my data" while offline: nothing is deleted and the app says why (Task 4).

---

### Task 1: Sync rules

**Files:** Create `app/src/lib/sync.js`; test `app/src/test/sync.spec.js`.

**Interfaces — produces:**
- `studentData(state): Data` where `Data = {applications, schedule, maxHours, stipendRequired, name, portfolio}`; drops `isDemoEntry` entries and sends `{}` for `isDemoWeek` (from `./demoData`).
- `stable(value): string` — JSON with object keys sorted at every depth.
- `mergeFirstSignIn(local: Data, remote: Data): Data` — applications unioned by `id`, `remote` wins; every other field from `remote`.
- `decide({meta, userId, data, row}): 'push'|'pull'|'merge'|'none'|'unlink'|'blocked'` where `meta = null | {userId, synced, seen, changedAt}`, `row = null | {data, updated_at}`.

Rules, in order: another `meta.userId` → `blocked`; no `meta` → `merge` with a row, else `push`; no `row` → `unlink` if `meta.synced`, else `push`; `stable(data) === stable(row.data)` → `none`; `stable(data) !== meta.synced` and `Date.parse(meta.changedAt) > Date.parse(row.updated_at)` → `push`; otherwise `pull`.

- [ ] **Step 1: Write the failing tests**

```js
const base = { applications: [], schedule: {}, maxHours: 15, stipendRequired: false, name: 'A', portfolio: '' };
const linked = (data, changedAt) => ({ userId: 'u1', synced: stable(data), seen: stable(data), changedAt });
const row = (data, updated_at) => ({ data, updated_at });
const old = '2026-12-01T00:00:00Z', recent = '2026-12-10T00:00:00Z';

it('ignores key order', () => expect(stable({ a: 1, b: { c: 2, d: 3 } })).toBe(stable({ b: { d: 3, c: 2 }, a: 1 })));
it('never uploads demo data', () => {
  const demo = { id: 'app-saved-1', company: 'Brightside Co.', title: 'Content Writing Intern' };
  expect(studentData({ ...base, applications: [demo] }).applications).toEqual([]);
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
  ['newer local change', { meta: linked(base, recent), data: { ...base, name: 'B' }, row: row(base, old) }, 'push'],
  ['older local change', { meta: linked(base, old), data: { ...base, name: 'B' }, row: row({ ...base, name: 'C' }, recent) }, 'pull'],
  ['remote changed only', { meta: linked(base, old), data: base, row: row({ ...base, name: 'C' }, recent) }, 'pull'],
  ['same data', { meta: linked(base, old), data: base, row: row(base, recent) }, 'none'],
  ['deleted elsewhere', { meta: linked(base, old), data: base, row: null }, 'unlink'],
  ['another account', { meta: { ...linked(base, old), userId: 'u2' }, data: base, row: null }, 'blocked'],
])('%s', (_, input, expected) => expect(decide({ userId: 'u1', ...input })).toBe(expected));
```

- [ ] **Step 2:** `npx vitest run src/test/sync.spec.js` — FAIL, module not found.
- [ ] **Step 3:** Implement the four functions.
- [ ] **Step 4:** Same command — PASS.
- [ ] **Step 5:** Commit `feat: add sync rules`.

### Task 2: Supabase client, table and build settings

**Files:** Create `app/src/lib/supabase.js`, `supabase/schema.sql`, `app/.env.example`; modify `app/package.json`, `.gitignore` (add `.env*`, `!.env.example`), `.github/workflows/deploy.yml`.

**Interfaces — produces:** `cloud: null | Cloud`, where `Cloud` is
`{ onUser(cb: (user: {id, email} | null) => void): () => void, signIn(): Promise<void>, signOut(): Promise<void>, load(userId): Promise<row | null>, save(userId, data, updatedAt): Promise<void>, remove(userId): Promise<void> }`.
Every promise rejects on a Supabase `error`.

- [ ] **Step 1:** `npm install @supabase/supabase-js@^2`.
- [ ] **Step 2:** Write the schema:

```sql
create table public.student_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null
);
alter table public.student_data enable row level security;
create policy "own row" on public.student_data for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
```

- [ ] **Step 3:** Implement `cloud`: PKCE flow, Google provider, `redirectTo: location.origin + location.pathname`, `signOut({ scope: 'local' })`, `load` with `maybeSingle()`, `save` with `upsert`. `null` when either variable is missing.
- [ ] **Step 4:** Add both `VITE_` names to `.env.example` with empty values, and pass `${{ vars.VITE_SUPABASE_URL }}` and `${{ vars.VITE_SUPABASE_ANON_KEY }}` to the "Build Production Web App" step.
- [ ] **Step 5:** `npm test && npm run build` — all pass.
- [ ] **Step 6:** Commit `feat: add Supabase client and table`.

### Task 3: Sync hook

**Files:** Create `app/src/hooks/useSync.js`; test `app/src/test/use-sync.spec.jsx`.

**Interfaces**
- Consumes: Task 1 functions, `Cloud` from Task 2.
- Produces: `useSync({cloud, state, apply}) => {user, status: 'idle'|'syncing'|'error'|'blocked', unsynced: boolean, signIn(), signOut(), removeAccountData()}`. `apply(data: Data)` writes pulled data into app state. `signOut` and `removeAccountData` reject on failure.

Behaviour: metadata lives in `localStorage.flexhunter_sync`. When `stable(studentData(state))` differs from `meta.seen`, update `seen` and `changedAt`. Run one sync at a time on sign-in, 1500 ms after a change, on `visibilitychange` to visible and on `online`. Read the current state **after** `load` resolves. `merge` applies and saves the merged data. `unlink` removes the metadata and signs out, keeping local data. `blocked` signs out and sets status `blocked`.

- [ ] **Step 1: Write the failing tests** with a fake `cloud` (in-memory row, `vi.fn` methods, controllable `load` promise):
  - `pushes local data on first sign-in` — `save` called with `'u1'` and the local data.
  - `applies the account data on a clean device` — `apply` called with the row's data; `save` not given anything different.
  - `keeps an edit made while loading` — change `state.name` to `'new'` before resolving `load` with an older row; `save` receives `name: 'new'`, `apply` not called.
  - `keeps local data when save fails` — status `'error'`, `apply` not called, `unsynced` true.
  - `does nothing without a cloud` — `user` null, no throw.
- [ ] **Step 2:** `npx vitest run src/test/use-sync.spec.jsx` — FAIL.
- [ ] **Step 3:** Implement `useSync`.
- [ ] **Step 4:** Same command — PASS.
- [ ] **Step 5:** Commit `feat: sync student data`.

### Task 4: Account card, sign out and delete

**Files:** Create `app/src/components/AccountCard.jsx`; modify `app/src/App.jsx` (`handleResetData`, settings view), `DEPLOYMENT_GUIDE.md`; test `app/src/test/account.spec.jsx`.

**Interfaces**
- Consumes: `useSync` from Task 3, `cloud` from Task 2.
- Produces: `<App cloud={...} />`, defaulting to the real `cloud`. `<AccountCard sync={...} onSignOut={...} />`, rendered under `ProfileAvailabilityView` only when `cloud` is set.

Copy: button `Sign in with Google`; signed in shows the email and `Sign out`; error `Couldn't sync. Your data is still saved here.`; blocked `This browser has another account's data. Delete it before signing in.`; sign-out confirm `Sign out and remove FlexHunter data from this browser?`, adding ` Some changes haven't synced yet and will be lost.` when `unsynced`; delete confirm when signed in `Delete your FlexHunter data from your account and this browser?`; delete failure toast `Couldn't delete your account data. Nothing was removed.`

Move the clearing body of `handleResetData` into `clearBrowserData()`, used by both paths. Signed in, delete runs `removeAccountData()` first and stops if it rejects.

- [ ] **Step 1: Write the failing tests:**
  - `shows no account card when not configured`
  - `sign out clears this browser and keeps the account row`
  - `delete removes the account row, then local data`
  - `delete while offline removes nothing and says why`
  - `cancelling sign out keeps everything`
- [ ] **Step 2:** `npx vitest run src/test/account.spec.jsx` — FAIL.
- [ ] **Step 3:** Implement the card and wiring.
- [ ] **Step 4:** `npm test && npm run build` — all pass.
- [ ] **Step 5:** Add setup steps to `DEPLOYMENT_GUIDE.md`: create the project, run `schema.sql`, enable Google with the Supabase callback URL, allow the live and `http://localhost:5173` redirect URLs, set the two repository variables.
- [ ] **Step 6:** Commit `feat: add account card, sign out and delete`.

### After the tasks (needs your Supabase project)
- A change on one browser appears in a second one signed into the same account.
- A second account cannot read the first account's row.
