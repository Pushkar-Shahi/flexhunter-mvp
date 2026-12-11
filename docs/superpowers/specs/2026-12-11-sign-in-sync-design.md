# FlexHunter: sign-in and sync

## Why
A student's saved jobs, tracker, schedule and profile should match on phone and laptop.

## Goals
- Optional "Sign in with Google" in Settings.
- Signed in, one student's data is the same on every device.
- Signed out or offline, the app works exactly as today.

## Not included
- Passwords, email links, other sign-in providers.
- Syncing API keys, theme, or the job feed.
- Item-by-item merging of offline edits, or live updates between open devices.
- Changes to the Chrome extension.

## Approaches
| Approach | Trade-off | Decision |
|---|---|---|
| One record per student, latest change wins | Small; older offline edits on a second device can be lost | Chosen |
| Separate tables, merged item by item | Safer offline; much more code, including deletions | Rejected |

## How it works
- Supabase: Google auth and one table, `student_data` (`user_id` primary key, `data` jsonb, `updated_at`). Row-level security lets a student read, write and delete only their own row.
- `data` holds applications, schedule, max hours, stipend requirement, name and portfolio link.
- The browser stays the working copy. Changes are pushed shortly after they happen.
- On open, on returning to the app and on reconnecting: if this device has unpushed changes made after the stored row, push; otherwise pull.
- Demo entries and the demo week are never uploaded.

## Proposed behaviour (check these)
- **First sign-in on a device with data, and the account already has data:** keep all applications from both (matched by id, account wins on conflicts); the account's schedule and profile win.
- **Sign out:** clears FlexHunter data from this browser, after confirmation, so the next person on a shared computer cannot see or inherit it. The account copy stays. If changes are not yet pushed, the confirmation says so.
- **Delete my data while signed in:** deletes the account row and this browser's data.
- If sync fails, the app says so and keeps the local copy.

## Setup you do
Create a free Supabase project and a Google OAuth client, then give the build the project URL and the public anon key. Never the service key.

## Done when
- Unit tests cover push or pull, first-sign-in merge, demo exclusion, sign out and delete.
- Existing tests and the build pass.
- A change on one browser appears in a second one signed into the same account.
- A second account cannot read the first account's row.
