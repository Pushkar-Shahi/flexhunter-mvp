# Your checked roles

Add roles you have checked yourself to `picks.json`. It is a list; each entry looks like this:

```json
{
  "title": "Content Intern",
  "company": "Acme",
  "applyLink": "https://acme.example/apply",
  "closesOn": "2027-01-15",
  "location": "Remote (India)",
  "remote": true,
  "hoursFrom": 10,
  "hoursTo": 12,
  "meetings": [{ "day": "Tue", "start": "17:00", "end": "18:00", "name": "stand-up", "flexible": false }],
  "paid": true,
  "payText": "₹8,000 a month",
  "summary": "Two or three sentences about the work."
}
```

- Required: `title`, `company`, `applyLink` (starts with `https://`), `closesOn`, `location`, `remote`, `paid`, `summary`.
- Leave out `hoursFrom` and `hoursTo` if you do not know the hours. `hoursFrom` on its own means "at least".
- Leave out `meetings` if you do not know them. Use `[]` if there are none. Times are India time.
- A mistake stops the publish and names the entry; the live site stays as it was.
- A role disappears after `closesOn`.

This repository is public: add only what the job listing itself makes public.

## The daily publish

The site is rebuilt every morning (06:00 India time) with a fresh job list. GitHub pauses
scheduled runs in a public repository after 60 days without any change to it. To turn them
back on: open the repository's **Actions** tab, choose **Deploy FlexHunter MVP to GitHub
Pages**, and press **Enable workflow**.
