# FlexHunter: Daily job feed (design)

Date: 2026-12-04 · Status: **waiting for your approval**

This is the first of three projects toward a full application: **job feed**, then accounts and profile, then reminders. It comes before the paused job-checker plan.

## Why

Students see six sample roles written into the code, and nothing new arrives. They need current roles open to people in India, refreshed daily and compared with their week.

## What the student sees

```
Roles for your week                      Updated today · 12 new
[ Up to 15 hours ]  [ Paid ]  [ Checked by us ]

Fits your week      CHECKED   Content Intern · Acme
                              ₹8,000 a month · 10 hrs
Hours not stated    NEW       Growth Intern · Atlys
                              Pay not stated · via Himalayas
```

- Roles from the free Himalayas feed, fetched every morning, plus roles you have checked yourself ("Checked").
- A fit label on every role. Where a listing leaves something out, the label says so.
- **Apply** opens the real listing. The app then asks whether you applied.

## What the feed holds (measured 4 December 2026)

231 open student-level roles after the filters below, 67 of them posted in the last week. Across the unfiltered 298 roles, about 13% state weekly hours and 19% a salary. Most feed roles will therefore carry a "not stated" label.

## Not in this version

Accounts or syncing, notifications, new reminders, resume tools, other job sources, an admin screen, changes to the Chrome extension folders.

## Must never happen

- A number, score or date appears that came from neither the listing nor the student.
- The app says something was applied for or sent when it was not.
- Saving or applying changes or removes a different entry.
- A failed fetch empties the feed.
- Feed data is committed to the repository or offered to other sites.

## Daily fetch

- Runs in GitHub Actions every day at 06:00 India time, on every push to `main`, and on demand.
- Asks for internships and part-time roles open to India, newest first (about 18 requests).
- Keeps internships and entry-level part-time roles that are still open and whose time zones include India.
- Keeps at most the 5 newest roles per company (one company currently has 30).
- For each role it keeps: title, company, where applicants may live, posted and closing dates, the feed's apply link, a short plain-text summary, categories, and:
  - **Pay:** the stated salary; "unpaid" if the listing says so; otherwise not stated.
  - **Weekly hours:** only when the description gives exactly one figure or range from 1 to 60 per week ("20+" means at least 20); otherwise not stated.
  - **Meetings:** not stated.
- The result is built into the published site and never committed.
- If the feed cannot be read, the run reuses the list already on the live site, keeps that list's date and shows a warning. With no earlier list, only your picks are published.

## Your picks

You edit one file, `data/picks.json`, on GitHub:

```json
{ "title": "Content Intern", "company": "Acme", "applyLink": "https://acme.example/apply",
  "closesOn": "2027-01-15", "location": "Remote (India)", "remote": true,
  "hoursFrom": 10, "hoursTo": 12,
  "meetings": [{ "day": "Tue", "start": "17:00", "end": "18:00", "name": "stand-up", "flexible": false }],
  "paid": true, "payText": "₹8,000 a month", "summary": "Two or three sentences." }
```

- Title, company, apply link (`https`), closing date, location, remote, paid and summary are required. Hours and meetings may be left out, which means not stated; an empty meetings list means none. Times are India time.
- An invalid pick stops publishing with a message naming it; the live site stays as it was.
- A pick disappears after its closing date, and replaces a feed role with the same link.

## Changes to the app

**Feed**
- Real roles replace the six samples. "Jobs from Himalayas" links to the source, and every feed role links to its listing there.
- Order: best fit, then newest. 30 at a time with "Show more". Search covers title, company and category.
- Filters: "Up to N hours" (only roles that state hours), "Paid" (only roles known to be paid), "Checked by us". "Remote only" stays in My week; every feed role is remote.
- Unknown details give "Hours not stated", "Ask about meetings" or (when you require pay) "Pay not stated". Known details follow today's rules.
- "New" marks roles posted since the previous visit; nothing is marked on a first visit.
- Shows loading, a retry button if the list cannot load, and "Last updated N days ago" once it is over 3 days old.

**Saving and applying**
- Each saved entry is tied to one role, and keeps its details after the role leaves the feed.
- The button shows "Saved"; pressing it again removes that entry only while it is still in Saved. Later stages show the stage name and are not removed from the feed.
- "Apply" opens the listing in a new tab and shows "Did you apply?". Yes moves the saved entry to Applied, or adds one, with today's date; Not yet changes nothing.
- Tracker cards link back to the listing. New entries show the date saved or applied, with no countdown until the reminders project.

**Removing what is pretend** (my calls)
- The simulated extension panel and its buttons.
- Resume Studio, until it can do something real.
- The built-in Tanmay Shahi profile. My week gets a name field, and email drafts use it or "[Your name]", with no claims the student did not enter.
- Sample applications for new visitors. Browsers that already have entries keep them. "Reset Demo Data" becomes "Clear my data".
- The "Weekends" filter and setting, since the feed has nothing to support them.

**Offline:** the last job list opens offline with its date. The offline worker must fetch the list from the network first; today it would keep the first copy forever.

## Constraints

- Free GitHub Pages; no server, database or keys. Publishing moves to Node 24 and runs the tests first.
- Feed terms (read 4 December): every apply action uses the supplied apply link; the source is credited with a visible link; jobs appear only on our own site and are not passed to others, including as a feed or job-search markup; results are cached, request limits respected, expired roles removed.
- GitHub switches off scheduled runs in a public repository after 60 days without activity. One click turns them on again.
- You chose to work on the current branch, `main`. A push there publishes, so nothing is pushed without your OK, and publishing changes what testers see.
- The CGPA calculator on the same web address can clear FlexHunter's offline copy.

## Approaches

**How jobs arrive:** feed plus picks (**chosen**); capture with an extension (desktop only, and some sites' terms bar it); typed in by hand (nothing arrives by itself).

**How it is built:** daily fetch in GitHub (**chosen**: nothing new to set up); a Supabase database (comes with the accounts project); each visitor's browser calling the feed (dropped: about 18 requests per visit and nowhere for picks).

## Done when

- Every feed role is from the latest run, credited, with a working apply link.
- Picks show correct labels, and a broken pick stops publishing and is named.
- With the feed unreachable, the site keeps the last list and its date.
- Tests cover filtering, reading hours, checking picks, fit labels and saving, and publishing runs them.
- The scheduled run has published by itself on three days in a row.
- Five students, unaided, each find a role and save it.

## Left to the builder

Layout details, how the code is divided, and test data.
