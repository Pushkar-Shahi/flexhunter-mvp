# Daily Job Feed Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Real internships and part-time roles open to India arrive every day, with the owner's checked picks, and replace everything pretend in the app.

**Architecture:** Pure rule modules read the Himalayas feed and `data/picks.json`; a Node script writes `app/public/jobs.json` during each publish. The app loads that file, labels each role with the existing fit rules, and ties saved entries to a role id. A scheduled GitHub Actions run republishes daily.

**Tech Stack:** React 18, Vite 6, Tailwind 3, plain JavaScript, Vitest 5, Node 24, GitHub Actions and Pages. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-04-daily-job-feed-design.md`

## Global Constraints

- No server, database, API key or new package. `app/public/jobs.json` is generated and never committed.
- Every apply action on a feed role uses its `applicationLink` unchanged; "Jobs from Himalayas" links to `https://himalayas.app`.
- Links: `https:` only, with `target="_blank" rel="noopener noreferrer"`. Feed text is plain text.
- Never show a number or date that came from neither the listing nor the student; never claim something was applied for or sent.
- Saved data is never removed unless the student asks. Existing browsers keep their entries.
- Work on `main` (the owner's choice). Commit per task. **Never push without the owner's OK:** a push publishes.
- Commands run from the repository root. Stage files by name; `usability-testing/` is never committed.
- Tests use Vitest globals and `userEvent.setup()` per test.

## Review Focus

1. A browser that stored the old default portfolio link: it never appears in a draft (Task 9).
2. Markup or script in a feed title or summary: shown as plain text (Task 1).
3. Applying to a role already saved: the entry moves; no duplicate (Task 5).
4. A saved role that has left the feed: its tracker entry and link survive (Task 8).
5. No classes added yet, and a pick with fixed meetings: never "Fits your week" (Task 4).

## The job object (all tasks)

```js
{ id, source: 'feed'|'pick', title, company, location, isRemote,
  postedAt: ISO|null, expiresAt: ISO, applyLink, summary, categories: [],
  paid: true|false|null, payText,
  hoursFrom: number|null, hoursTo: number|null,      // from set and to null = "at least"
  meetings: [{ day, start, end, label, flexible }] | null }   // null = not stated, [] = none
```

`jobs.json` is `{ "fetchedAt": ISO|null, "jobs": [job] }`; `fetchedAt` is when the feed was last read.

---

### Task 1: Feed rules

**Files:** Create `app/src/lib/feedRules.js`; test `app/src/test/feed-rules.spec.js`; create `app/src/test/feedSample.js`

**Interfaces (Produces):**
`readHours(text) -> { hoursFrom, hoursTo }` · `readPay(role) -> { paid, payText }` · `isKept(role, nowSeconds) -> boolean` · `toJob(role) -> job` · `newestPerCompany(jobs, limit = 5) -> job[]` (newest first). `feedSample.js` exports `role(overrides)`, a raw feed role.

- [ ] **Step 1: Write the failing test**

```js
// feedSample.js
export const role = (over) => ({
  guid: 'https://himalayas.app/companies/acme/jobs/content-intern-1', companySlug: 'acme', companyName: 'Acme',
  title: 'Content Intern', employmentType: 'Intern', seniority: ['Entry-level'], categories: ['Content-Writing'],
  locationRestrictions: ['India'], timezoneRestrictions: [], pubDate: 1796300000, expiryDate: 1801500000,
  applicationLink: 'https://himalayas.app/companies/acme/jobs/content-intern-1?utm_source=api',
  excerpt: 'Write posts.', description: '<p>About 10 hours per week.</p>',
  minSalary: null, maxSalary: null, currency: null, salaryPeriod: null, ...over });

// feed-rules.spec.js
const NOW = 1796400000;
it.each([['10 hours per week', 10, 10], ['10-15 hrs/week', 10, 15], ['20 to 25 hours a week', 20, 25],
  ['20+ hours/week', 20, null], ['40 hours of video', null, null], ['90 hours per week', null, null],
  ['10 hours per week, later 20 hours per week', null, null], ['15 hours a week. Again: 15 hours a week', 15, 15],
])('reads "%s"', (text, hoursFrom, hoursTo) => expect(readHours(text)).toEqual({ hoursFrom, hoursTo }));
it.each([
  [{ minSalary: 500, maxSalary: 800, currency: 'USD', salaryPeriod: 'monthly' }, true, 'USD 500–800 a month'],
  [{ description: 'This is an unpaid role.' }, false, 'Unpaid'],
  [{}, null, 'Pay not stated'],
])('reads pay %o', (over, paid, payText) => expect(readPay(role(over))).toEqual({ paid, payText }));
it.each([[{}, true], [{ employmentType: 'Part Time' }, true],
  [{ employmentType: 'Part Time', seniority: ['Mid-level'] }, false], [{ employmentType: 'Full Time' }, false],
  [{ expiryDate: NOW - 1 }, false], [{ timezoneRestrictions: [-5] }, false], [{ timezoneRestrictions: [5.5] }, true],
  [{ applicationLink: 'http://x.example' }, false],
])('keeps %o: %s', (over, kept) => expect(isKept(role(over), NOW)).toBe(kept));
it('turns a feed role into a job', () => expect(toJob(role())).toEqual({
  id: 'feed-acme-content-intern-1', source: 'feed', title: 'Content Intern', company: 'Acme',
  location: 'Remote (India)', isRemote: true, postedAt: new Date(1796300000000).toISOString(),
  expiresAt: new Date(1801500000000).toISOString(), applyLink: role().applicationLink, summary: 'Write posts.',
  categories: ['Content Writing'], paid: null, payText: 'Pay not stated', hoursFrom: 10, hoursTo: 10, meetings: null }));
it.each([[[], 'Remote (worldwide)'], [['India', 'Brazil', 'France'], 'Remote (India and 2 more)']])(
  'names where applicants may live %o', (locationRestrictions, location) =>
    expect(toJob(role({ locationRestrictions })).location).toBe(location));
it('keeps markup out of text', () => {
  const job = toJob(role({ title: '<b>Intern</b> &amp; more', excerpt: '<img src=x onerror=alert(1)>Hi' }));
  expect([job.title, job.summary]).toEqual(['Intern & more', 'Hi']);
});
it('keeps the five newest per company', () => {
  const jobs = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: `${n}`, company: 'A', postedAt: `2026-12-0${n}T00:00:00.000Z` }));
  expect(newestPerCompany(jobs).map((j) => j.id)).toEqual(['7', '6', '5', '4', '3']);
});
```

- [ ] **Step 2:** `cd app && npx vitest run src/test/feed-rules.spec.js`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement. Hours come from `excerpt` plus tag-stripped `description`: only figures followed by `hours|hrs` and `per|a|each|/` `week|wk`; exactly one distinct figure or range within 1–60, else both null. `summary` is at most 300 characters. `categories` replace `-` with spaces.
- [ ] **Step 4:** Rerun. Expected: PASS.
- [ ] **Step 5:** Commit these files and both 2026-12-04 documents under `docs/superpowers/`: `feat(feed): read roles from the job feed`.

### Task 2: Picks

**Files:** Create `app/src/lib/picks.js`, `data/picks.json` (content `[]`), `data/README.md` (the spec's example and required fields); test `app/src/test/picks.spec.js`

**Interfaces (Produces):** `parsePicks(text, today) -> job[]` (`today` is `YYYY-MM-DD`; throws `Error`) · `mergeJobs(feedJobs, pickJobs) -> job[]` (picks first).

Required: `title, company, applyLink, closesOn, location, remote, paid, summary`. A missing `payText` becomes `Paid` or `Unpaid`. Error text: `Pick {n} ({company}: {title}): {field} {problem}`. `expiresAt` is `closesOn` as `{closesOn}T23:59:59+05:30`. `id` is `pick-` plus slugged company and title. Pick `meetings[].name` becomes `label`.

- [ ] **Step 1: Write the failing test**

```js
const pick = (over) => ({ title: 'Content Intern', company: 'Acme', applyLink: 'https://acme.example/apply',
  closesOn: '2027-01-15', location: 'Remote (India)', remote: true, paid: true, payText: '₹8,000 a month',
  summary: 'Write posts.', ...over });
const read = (over, today = '2026-12-04') => parsePicks(JSON.stringify([pick(over)]), today);

it('turns a pick into a checked role', () => expect(read({ hoursFrom: 10, hoursTo: 12,
  meetings: [{ day: 'Tue', start: '17:00', end: '18:00', name: 'stand-up', flexible: false }] })[0]).toMatchObject({
  id: 'pick-acme-content-intern', source: 'pick', isRemote: true, hoursFrom: 10, hoursTo: 12,
  meetings: [{ day: 'Tue', start: '17:00', end: '18:00', label: 'stand-up', flexible: false }] }));
it('tells missing meetings from none', () => {
  expect(read({})[0]).toMatchObject({ hoursFrom: null, hoursTo: null, meetings: null });
  expect(read({ meetings: [] })[0].meetings).toEqual([]);
});
it('hides a pick after its closing date', () => {
  expect(read({ closesOn: '2026-12-03' })).toEqual([]);
  expect(read({ closesOn: '2026-12-04' })).toHaveLength(1);
});
it.each([[{ applyLink: 'http://x.example' }, 'applyLink'], [{ closesOn: 'soon' }, 'closesOn'],
  [{ paid: undefined }, 'paid'], [{ summary: '' }, 'summary'], [{ hoursFrom: 12, hoursTo: 8 }, 'hours'],
  [{ meetings: [{ day: 'Xyz', start: '10:00', end: '11:00', name: 'x' }] }, 'meetings'],
])('names what is wrong with %o', (over, field) =>
  expect(() => read(over)).toThrow(new RegExp(`^Pick 1 \\(Acme: Content Intern\\): ${field}`)));
it('rejects a file that is not a list', () => expect(() => parsePicks('{}', '2026-12-04')).toThrow(/list/));
it('lets a pick replace the same feed role', () => {
  const feed = [{ id: 'f', applyLink: 'https://acme.example/apply?utm_source=api' }, { id: 'g', applyLink: 'https://b.example' }];
  expect(mergeJobs(feed, read({})).map((j) => j.id)).toEqual(['pick-acme-content-intern', 'g']);
});
```

- [ ] **Step 2:** `cd app && npx vitest run src/test/picks.spec.js`. Expected: FAIL.
- [ ] **Step 3:** Implement. Links are compared without query or fragment.
- [ ] **Step 4:** Rerun. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(feed): add checked picks`.

### Task 3: Build the job list

**Files:** Create `app/scripts/build-jobs.mjs`; modify `app/package.json` (script `jobs`), `.gitignore` (add `app/public/jobs.json`); test `app/src/test/build-jobs.spec.js`

**Interfaces:** Consumes Tasks 1–2. Produces `buildJobList({ fetchImpl, picksText, liveUrl, now }) -> Promise<{ list, warnings }>` (`now` is a `Date`). Run directly, the script reads `data/picks.json`, writes `app/public/jobs.json`, prints each warning as `::warning::…`, and exits 1 on a broken pick.

Requests: `https://himalayas.app/jobs/api/search?country=IN&employment_type={Intern|Part Time}&sort=recent&page={n}` from page 1 until a page has no jobs, at most 30 pages per type. Then: dedupe by `guid`, `isKept`, `toJob`, `newestPerCompany`, `mergeJobs` with the picks. A request error, non-OK reply or zero roles in total means the feed failed: reuse the `source: 'feed'` jobs and `fetchedAt` from `liveUrl`, dropping expired ones; if that fails too, `fetchedAt: null` and picks only. "Today" for picks is the India date of `now`.

- [ ] **Step 1: Write the failing test**

```js
const NOW = new Date('2026-12-04T00:30:00Z');
const reply = (body) => ({ ok: true, json: async () => body });
const LIVE = { fetchedAt: '2026-12-03T00:30:00.000Z', jobs: [
  { id: 'old', source: 'feed', applyLink: 'https://a.example', company: 'A', expiresAt: '2027-01-01T00:00:00.000Z' },
  { id: 'gone', source: 'feed', applyLink: 'https://b.example', company: 'B', expiresAt: '2026-12-01T00:00:00.000Z' }] };
const server = ({ feedDown = false, liveDown = false } = {}) => async (url) => {
  const u = new URL(url);
  if (u.hostname !== 'himalayas.app') { if (liveDown) throw new Error('down'); return reply(LIVE); }
  if (feedDown) throw new Error('down');
  const first = u.searchParams.get('employment_type') === 'Intern' && u.searchParams.get('page') === '1';
  return reply({ jobs: first ? [role()] : [] });
};
const build = (opts, picksText = '[]') => buildJobList({ fetchImpl: server(opts), picksText,
  liveUrl: 'https://site.example/jobs.json', now: NOW });

it('builds from the feed', async () => {
  const { list, warnings } = await build();
  expect(list.fetchedAt).toBe(NOW.toISOString());
  expect(list.jobs.map((j) => j.id)).toEqual(['feed-acme-content-intern-1']);
  expect(warnings).toEqual([]);
});
it('reuses the live list and its date when the feed fails', async () => {
  const { list, warnings } = await build({ feedDown: true });
  expect([list.fetchedAt, list.jobs.map((j) => j.id)]).toEqual([LIVE.fetchedAt, ['old']]);
  expect(warnings).toHaveLength(1);
});
it('publishes picks only when nothing can be read', async () =>
  expect((await build({ feedDown: true, liveDown: true })).list).toEqual({ fetchedAt: null, jobs: [] }));
it('stops on a broken pick', async () => expect(build({}, '[{}]')).rejects.toThrow(/^Pick 1/));
```

- [ ] **Step 2:** `cd app && npx vitest run src/test/build-jobs.spec.js`. Expected: FAIL.
- [ ] **Step 3:** Implement the script using global `fetch` and the Task 1–2 functions.
- [ ] **Step 4:** Rerun (Expected: PASS), then `cd app && npm run jobs`. Expected: `app/public/jobs.json` with more than 100 jobs and a non-null `fetchedAt`; `git status` does not list it.
- [ ] **Step 5:** Commit: `feat(feed): build the daily job list`.

### Task 4: Fit labels for unstated details

**Files:** Modify `app/src/lib/fit.js`, `app/src/test/fit.spec.js`; create `app/src/test/fixtures.js` (move the four sample roles and the sample timetable that `fit.spec.js` uses out of `data/mockData.js`).

**Interfaces:** `getFit(job, prefs)` unchanged. `weekCells` accepts `meetings: null`.

| Situation | status, label | note text |
|---|---|---|
| `hoursFrom` null | check, `Hours not stated` | `Weekly hours are not stated.` |
| `hoursFrom` over limit, `hoursTo` null | no, `Over your {n} hr limit` | |
| `meetings` null | check, `Ask about meetings` | `Meeting times are not stated. Ask before applying.` |
| fixed meetings, no classes added | check, `Add your classes` | `Add your classes in My week to check these meetings.` |
| `paid` null and pay required | check, `Pay not stated` | `Pay is not stated. Ask what it pays.` |

Label priority is unchanged for "no". Among "check": possible meeting clash, then hours, then unstated meetings, then pay.

- [ ] **Step 1: Write the failing test** (add to `fit.spec.js`)

```js
const week = { 'Tue-10 AM': { blocked: true } };
const standup = [{ day: 'Tue', start: '17:00', end: '18:00', label: 'stand-up' }];
it.each([
  [{ hoursFrom: null, hoursTo: null }, {}, 'check', 'Hours not stated'],
  [{ meetings: null }, {}, 'check', 'Ask about meetings'],
  [{ hoursFrom: null, hoursTo: null, meetings: null }, {}, 'check', 'Hours not stated'],
  [{ hoursFrom: 20, hoursTo: null }, {}, 'no', 'Over your 15 hr limit'],
  [{ hoursFrom: 10, hoursTo: null }, {}, 'check', 'Hours vary'],
  [{ paid: null }, { stipendRequired: true }, 'check', 'Pay not stated'],
  [{ paid: null }, {}, 'fits', 'Fits your week'],
  [{ meetings: standup }, { schedule: {} }, 'check', 'Add your classes'],
])('unstated details %o %o', (job, over, status, label) =>
  expect(fit(job, { schedule: week, ...over })).toMatchObject({ status, label }));
it('draws classes only when meetings are unstated', () =>
  expect(weekCells({ meetings: null }, week).flatMap((r) => r.cells).filter((c) => c.kind !== 'free')).toHaveLength(1));
```

- [ ] **Step 2:** `cd app && npx vitest run src/test/fit.spec.js`. Expected: new cases FAIL.
- [ ] **Step 3:** Implement the table.
- [ ] **Step 4:** `cd app && npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(feed): label details a listing leaves out`.

### Task 5: Saved entries tied to a role

**Files:** Create `app/src/lib/saved.js`; test `app/src/test/saved.spec.js`

**Interfaces (Produces):** `entryFor(applications, job) -> entry|undefined` · `toggleSaved(applications, job, today) -> applications` · `markApplied(applications, job, today) -> applications` · `saveLabel(entry) -> 'Save to Board'|'Saved'|'Applied'|'Interview'|'Offer'|'Closed'`.

A new entry is `{ id: 'app-{job.id}', jobId, title, company, applyLink, stipend: job.payText, status, dateMeta: 'Saved 4 Dec'|'Applied 4 Dec', pill: '', pillType: 'neutral' }`; `today` is a local `YYYY-MM-DD`. Existing stage ids stay `saved|applied|interview|offers|rejected`.

- [ ] **Step 1: Write the failing test**

```js
const job = { id: 'feed-a', title: 'Writer', company: 'Acme', applyLink: 'https://x.example', payText: 'Pay not stated' };
const TODAY = '2026-12-04';
const old = { id: 'app-custom-1', title: 'Writer', company: 'Acme', status: 'applied' };

it('saves a role under its id, beside a same-named entry', () => {
  const after = toggleSaved([old], job, TODAY);
  expect(after).toHaveLength(2);
  expect(entryFor(after, job)).toMatchObject({ jobId: 'feed-a', status: 'saved', dateMeta: 'Saved 4 Dec', pill: '', applyLink: job.applyLink });
});
it('removes only that entry while still saved', () =>
  expect(toggleSaved(toggleSaved([old], job, TODAY), job, TODAY)).toEqual([old]));
it('never removes an entry that has moved on', () => {
  const applied = markApplied([], job, TODAY);
  expect(toggleSaved(applied, job, TODAY)).toEqual(applied);
  expect(saveLabel(applied[0])).toBe('Applied');
});
it('moves a saved role to Applied without adding another', () => {
  const after = markApplied(toggleSaved([], job, '2026-12-01'), job, TODAY);
  expect(after).toHaveLength(1);
  expect(after[0]).toMatchObject({ status: 'applied', dateMeta: 'Applied 4 Dec' });
});
it('leaves later stages alone when applying again', () => {
  const interview = [{ ...markApplied([], job, TODAY)[0], status: 'interview' }];
  expect(markApplied(interview, job, TODAY)).toEqual(interview);
});
it.each([[undefined, 'Save to Board'], [{ status: 'saved' }, 'Saved'], [{ status: 'offers' }, 'Offer'], [{ status: 'rejected' }, 'Closed']])(
  'labels %o', (entry, label) => expect(saveLabel(entry)).toBe(label));
```

- [ ] **Step 2:** `cd app && npx vitest run src/test/saved.spec.js`. Expected: FAIL.
- [ ] **Step 3:** Implement; all functions return new arrays or the same array when nothing changes.
- [ ] **Step 4:** Rerun. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(feed): tie saved entries to a role`.

### Task 6: Load the list

**Files:** Create `app/src/hooks/useJobs.js`, `app/src/lib/freshness.js`; test `app/src/test/use-jobs.spec.jsx`

**Interfaces (Produces):** `useJobs() -> { status: 'loading'|'ready'|'error', jobs, fetchedAt, reload() }` (fetches `./jobs.json` with `cache: 'no-cache'`) · `isNew(job, previousVisit) -> boolean` · `updatedLabel(fetchedAt, now) -> string` (calendar days, local).

- [ ] **Step 1: Write the failing test**

```jsx
const ok = (body) => ({ ok: true, json: async () => body });
it('loads the list', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ fetchedAt: 'x', jobs: [{ id: 'a' }] })));
  const { result } = renderHook(() => useJobs());
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(result.current.jobs).toHaveLength(1);
});
it.each([[{ ok: false }], [ok({ nope: 1 })]])('reports %o as an error, then retries', async (bad) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(bad).mockResolvedValue(ok({ fetchedAt: null, jobs: [] })));
  const { result } = renderHook(() => useJobs());
  await waitFor(() => expect(result.current.status).toBe('error'));
  act(() => result.current.reload());
  await waitFor(() => expect(result.current.status).toBe('ready'));
});
it('marks only roles posted since the last visit', () => {
  const job = { postedAt: '2026-12-04T05:00:00.000Z' };
  expect([isNew(job, null), isNew(job, '2026-12-03T00:00:00.000Z'), isNew(job, '2026-12-05T00:00:00.000Z'),
    isNew({ postedAt: null }, '2026-12-03T00:00:00.000Z')]).toEqual([false, true, false, false]);
});
it.each([[0, 'Updated today'], [1, 'Updated yesterday'], [3, 'Updated 3 days ago'], [4, 'Last updated 4 days ago']])(
  '%i days old', (days, label) => expect(updatedLabel(new Date(2026, 11, 10 - days, 9).toISOString(), new Date(2026, 11, 10, 18))).toBe(label));
it('says when there is no feed yet', () => expect(updatedLabel(null, new Date())).toBe('Feed not available yet'));
```

- [ ] **Step 2:** `cd app && npx vitest run src/test/use-jobs.spec.jsx`. Expected: FAIL.
- [ ] **Step 3:** Implement both files.
- [ ] **Step 4:** Rerun. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(feed): load the job list`.

### Task 7: The feed screen

**Files:** Create `app/src/components/FeedView.jsx`, `WeekStrip.jsx` (moved from `MatchFeedView.jsx`); test `app/src/test/feed-view.spec.jsx`. Keep the current card, pill, note and chip styling.

**Interfaces:** Consumes Tasks 4–6. Produces `<FeedView feed prefs previousVisit applications onToggleSave(job) onApplied(job) searchQuery />`, where `feed` is the `useJobs()` result.

UI: `h1` `Roles for your week`; `updatedLabel` and link `Jobs from Himalayas`; chips `Up to {n} hours` (only `hoursTo !== null && hoursTo <= n`), `Paid` (only `paid === true`), `Checked by us`. Order: fit, then newest; picks have no posted date and come first within a fit group. Card: fit label, `New` and `Checked` marks, title, `{company} · {payText} · {hours}` with hours `Hours not stated`, `20+ hrs a week`, `10 hrs a week` or `10–12 hrs a week`. Search covers title, company, categories. 30 cards, then `Show more`. Detail: facts `Pay`, `Weekly hours`, `Where`; week strip; notes; summary; save button labelled by `saveLabel`; link `Apply` (feed roles also say `on Himalayas`) to `applyLink`, which reveals `Did you apply?` with `Yes, I applied` and `Not yet`. Loading: `Loading roles…`. Error: `Couldn't load the job list.` and `Try again`.

- [ ] **Step 1: Write the failing test.** `job(over)` builds a job object; `show(over)` renders with `feed = { status: 'ready', jobs: [job()], fetchedAt: new Date().toISOString(), reload: vi.fn() }`, empty week, limit 15, `applications = []`, spies for callbacks; `over.previousVisit` goes to its prop and other keys into `feed`. It returns the spies.

```jsx
it('shows label, marks and source', () => {
  show({ jobs: [job({ source: 'pick', hoursFrom: null, hoursTo: null })], previousVisit: '2000-01-01T00:00:00.000Z' });
  const card = screen.getByRole('button', { name: /Writer/ });
  for (const text of ['Hours not stated', 'New', 'Checked']) expect(card).toHaveTextContent(text);
  expect(screen.getByRole('link', { name: 'Jobs from Himalayas' })).toHaveAttribute('href', 'https://himalayas.app');
});
it('filters to roles that state hours within the limit', async () => {
  show({ jobs: [job({ id: 'a', title: 'Known' }), job({ id: 'b', title: 'Unknown', hoursFrom: null, hoursTo: null })] });
  await user.click(screen.getByRole('button', { name: 'Up to 15 hours' }));
  expect(screen.queryByRole('button', { name: /Unknown/ })).toBeNull();
});
it('shows 30 at a time', async () => {
  show({ jobs: Array.from({ length: 35 }, (_, n) => job({ id: `j${n}`, title: `Role ${n}` })) });
  expect(screen.getAllByRole('button', { name: /Role \d+/ })).toHaveLength(30);
  await user.click(screen.getByRole('button', { name: 'Show more' }));
  expect(screen.getAllByRole('button', { name: /Role \d+/ })).toHaveLength(35);
});
it('opens the real listing and records an application only on yes', async () => {
  const { onApplied } = show();
  const link = screen.getByRole('link', { name: /^Apply/ });
  expect(link).toHaveAttribute('href', job().applyLink);
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await user.click(link);
  await user.click(screen.getByRole('button', { name: 'Not yet' }));
  expect(onApplied).not.toHaveBeenCalled();
  await user.click(link);
  await user.click(screen.getByRole('button', { name: 'Yes, I applied' }));
  expect(onApplied).toHaveBeenCalledWith(expect.objectContaining({ id: job().id }));
});
it('offers a retry when the list cannot load', async () => {
  const { reload } = show({ status: 'error' });
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(reload).toHaveBeenCalled();
});
```

- [ ] **Step 2:** `cd app && npx vitest run src/test/feed-view.spec.jsx`. Expected: FAIL.
- [ ] **Step 3:** Implement. Changing role hides an open "Did you apply?".
- [ ] **Step 4:** Rerun. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(feed): add the real job feed screen`.

### Task 8: Wire the feed and remove the pretend extension

**Files:** Modify `app/src/App.jsx`, `components/{ApplicationTrackerView,SavedJobsView,TopBar,AddApplicationModal}.jsx`; delete `components/{MatchFeedView,ExtensionSimulationView}.jsx`, `test/{app-state-verification,mbt-crm,properties}.spec.js*`; test `app/src/test/app-feed.spec.jsx`

**Interfaces:** Consumes Tasks 5–7. `App` stores `flexhunter_last_visit` once the list is ready, passing the previous value to `FeedView`.

Changes: saved-stage cards and the Saved screen show an `Open listing` link when the entry has `applyLink`; the stage menu shows on every card (today it needs a pill), labelled `Stage for {title} at {company}`; added applications start with an empty pill; the extension button and simulation are gone.

- [ ] **Step 1: Write the failing test.** `fetch` is stubbed with jobs `a` (Writer) and `b` (Designer); `nav(name)` clicks the sidebar; `stored()` parses `flexhunter_exact_apps`; start with `flexhunter_exact_apps = '[]'`.

```jsx
it('saves exactly the chosen role, with its link', async () => {
  render(<App />); await nav('Match feed');
  await user.click(await screen.findByRole('button', { name: /Designer/ }));
  await user.click(screen.getByRole('button', { name: 'Save to Board' }));
  expect(stored().map((e) => e.jobId)).toEqual(['b']);
  await nav('Tracker');
  expect(screen.getByRole('link', { name: 'Open listing' })).toHaveAttribute('href', 'https://b.example');
});
it('keeps a saved role that has left the feed, and moves its stage', async () => {
  localStorage.setItem('flexhunter_exact_apps', JSON.stringify([{ id: 'app-z', jobId: 'z', title: 'Gone', company: 'Old', applyLink: 'https://z.example', status: 'saved', pill: '' }]));
  render(<App />); await nav('Tracker');
  expect(screen.getByRole('link', { name: 'Open listing' })).toHaveAttribute('href', 'https://z.example');
  await user.selectOptions(screen.getByLabelText('Stage for Gone at Old'), 'applied');
  expect(stored()[0].status).toBe('applied');
});
it('adds an application and a note without a countdown', async () => {
  render(<App />); await nav('Tracker');
  await user.click(screen.getByRole('button', { name: /Add Application/ }));
  await user.type(screen.getByPlaceholderText(/e\.g\. Swiggy/), 'Beta');
  await user.type(screen.getByPlaceholderText(/e\.g\. UI\/UX Intern/), 'Intern');
  await user.click(screen.getByRole('button', { name: /Create Application/ }));
  await user.click(screen.getByText('+ Add Note'));
  await user.type(screen.getByPlaceholderText(/Write a new note/), 'Call Friday');
  expect(screen.queryByText(/Follow-up due/)).toBeNull();
});
it('has no pretend extension', () => {
  render(<App />);
  expect(screen.queryByRole('button', { name: /Extension/ })).toBeNull();
});
```

- [ ] **Step 2:** `cd app && npx vitest run src/test/app-feed.spec.jsx`. Expected: FAIL.
- [ ] **Step 3:** Implement, then delete the listed files.
- [ ] **Step 4:** `cd app && npm test`. Expected: only tests that depend on Resume Studio, skills or the sample persona fail (`full-app-features`, `data-reset`); Task 9 replaces them.
- [ ] **Step 5:** Commit: `feat!: show real roles and drop the pretend extension`.

### Task 9: Remove the rest of the pretend content

**Files:** Modify `App.jsx`, `components/{Sidebar,BottomNav,TopBar,ProfileAvailabilityView,EmailDraftModal}.jsx`, `lib/fit.js` callers of `weekendsOnly`; delete `components/ResumeStudioView.jsx`, `data/mockData.js`, `test/full-app-features.spec.jsx`; create `lib/drafts.js`; modify `test/{data-reset.spec.jsx,mobile-nav.spec.jsx}`; test `app/src/test/clean-start.spec.jsx`

**Interfaces (Produces):** `buildDraft(application, { name, portfolio }) -> { subject, body }`; storage keys `flexhunter_name`, `flexhunter_portfolio_link` (the old default `https://behance.net/tanmay-portfolio` reads as empty).

Behaviour: four screens (`feed`, `tracker`, `settings`, `saved`); new visitors get no entries and an empty timetable; My week has `Your name` and `Portfolio link (optional)` and no skills, resume upload or Weekends switch; the avatar is a generic icon; `Reset Demo Data` becomes `Clear my data` with confirm `Delete your FlexHunter data from this browser?`; backups carry name and portfolio, not skills or resume; `Copied` shows only after the clipboard write succeeds.

Drafts are `Dear {company} team,`, the paragraph, `Regards,` and the name or `[Your name]`, then the portfolio if set:
- applied, saved, rejected — `Following up: {title} application — {name}` — `I applied for the {title} role and wanted to follow up. I am still very interested.`
- interview — `Thank you: {title} interview — {name}` — `Thank you for speaking with me about the {title} role. Please let me know if you need anything else from me.`
- offers — `Re: {title} offer — {name}` — `Thank you for offering me the {title} role. Before I confirm, could you share the weekly hours, meeting times, pay, start date and duration in writing?`

- [ ] **Step 1: Write the failing test**

```jsx
const applied = [{ id: 'app-1', title: 'Writer', company: 'Acme', status: 'applied', pill: '' }];
it('starts a new visitor empty', async () => {
  render(<App />);
  expect(screen.queryAllByRole('button', { pressed: true, name: /AM|PM/ })).toHaveLength(0);
  expect(JSON.parse(localStorage.getItem('flexhunter_exact_apps'))).toEqual([]);
  expect(document.body.textContent).not.toMatch(/Tanmay|MSOT|resume_2026|Resume/);
});
it('keeps what a returning browser has', () => {
  localStorage.setItem('flexhunter_exact_apps', JSON.stringify(applied));
  render(<App />);
  expect(JSON.parse(localStorage.getItem('flexhunter_exact_apps'))).toEqual(applied);
});
it.each(['applied', 'interview', 'offers'])('drafts %s with only what was entered', (status) => {
  const { body } = buildDraft({ ...applied[0], status }, { name: '', portfolio: '' });
  expect(body.endsWith('Regards,\n[Your name]')).toBe(true);
  expect(body).not.toMatch(/\d|Tanmay|MSOT|behance|afternoon|attached|accept/i);
});
it('never uses the old built-in portfolio', async () => {
  localStorage.setItem('flexhunter_portfolio_link', 'https://behance.net/tanmay-portfolio');
  localStorage.setItem('flexhunter_exact_apps', JSON.stringify(applied));
  render(<App />); await nav('Tracker');
  await user.click(screen.getByRole('button', { name: 'Draft Follow-Up Email' }));
  expect(document.body.textContent).not.toMatch(/behance/);
});
it('signs with the entered name', async () => {
  localStorage.setItem('flexhunter_exact_apps', JSON.stringify(applied));
  render(<App />);
  await user.type(screen.getByLabelText('Your name'), 'Asha');
  await nav('Tracker');
  await user.click(screen.getByRole('button', { name: 'Draft Follow-Up Email' }));
  expect(document.body.textContent).toContain('Regards,\nAsha');
});
```

In `data-reset.spec.jsx`, replace the skill steps with typing `Asha` into `Your name` and use the button `Clear my data`; expect the name empty afterwards. In `mobile-nav.spec.jsx`, remove `Resume` and expect four tabs.

- [ ] **Step 2:** `cd app && npx vitest run src/test/clean-start.spec.jsx`. Expected: FAIL.
- [ ] **Step 3:** Implement, then delete the listed files.
- [ ] **Step 4:** `cd app && npm test && npm run build`. Expected: all pass. `grep -rnE "Tanmay|MSOT|mockData" app/src --exclude-dir=test --exclude=DiscoveryFeedView.jsx` prints only the old-portfolio constant.
- [ ] **Step 5:** Commit: `feat!: start empty and remove the demo persona`.

### Task 10: Offline list and daily publish

**Files:** Modify `app/public/sw.js`, `app/src/test/pwa.spec.js`, `.github/workflows/deploy.yml`, `data/README.md` (how to turn the daily run back on after GitHub's 60-day pause: Actions tab, the workflow, "Enable workflow")

Worker: cache name `flexhunter-v2`; `jobs.json` is network first with the saved copy when offline; install also saves it when it can be fetched (a missing file does not fail install).

Workflow: add `schedule: - cron: '30 0 * * *'` (06:00 India); `node-version: 24`; in `build`, after install: `Run Tests` (`cd app && npm test`), then `Build job list` (`cd app && npm run jobs`, env `LIVE_JOBS_URL: https://pushkar-shahi.github.io/flexhunter-mvp/jobs.json`), then the existing build. The script uses `LIVE_JOBS_URL` as `liveUrl`.

- [ ] **Step 1: Write the failing test** (in `pwa.spec.js`; the fake `fetch` returns `net.jobs` for URLs ending `jobs.json`, starting as `'v1'`)

```js
it('has the job list offline from the first visit', async () => {
  const worker = loadWorker(); await worker.lifecycle('install');
  worker.net.online = false;
  expect((await worker.request(`${SCOPE}jobs.json`)).body).toBe('v1');
});
it('takes the newest job list when online', async () => {
  const worker = loadWorker(); await worker.lifecycle('install');
  worker.net.jobs = 'v2';
  expect((await worker.request(`${SCOPE}jobs.json`)).body).toBe('v2');
});
```

- [ ] **Step 2:** `cd app && npx vitest run src/test/pwa.spec.js`. Expected: new tests FAIL.
- [ ] **Step 3:** Implement the worker and workflow changes.
- [ ] **Step 4:** `cd app && npm test` (PASS) and `ruby -ryaml -e 'p YAML.load_file(".github/workflows/deploy.yml")["jobs"].keys'` prints `["build", "deploy"]`.
- [ ] **Step 5:** Commit: `feat(feed): publish a fresh list every day`.

### Task 11: Check and publish

- [ ] **Step 1:** `cd app && npm run jobs && npm test && npm run build`, then preview the build in the browser pane at 375 and 1280 px: real roles, no sideways scroll, save, apply prompt, tracker link, offline reload, no console errors. Fix and commit failures.
- [ ] **Step 2 (needs your OK):** `git push origin main`. Expected: both jobs succeed; the live feed shows today's date and an `Apply` link opens Himalayas.
- [ ] **Step 3:** On three following days, confirm a scheduled run published by itself.
- [ ] **Step 4 (you):** Five students, unaided, each find a role and save it. Note where they get stuck.
