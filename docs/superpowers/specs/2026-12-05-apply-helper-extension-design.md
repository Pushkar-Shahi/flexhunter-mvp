# FlexHunter: Apply helper (browser extension) — design

Date: 2026-12-05 · Status: **approved 2026-12-05**

This is the next project. Job search and matching on the website comes after it, as its own design.

## Why

People looking for jobs and internships type the same details into form after form and send the same CV everywhere. They should set up once, then fill each application and fit their CV to it with their own AI, in minutes. You want a finished product, not a demo.

## What the person does

**Set up once**

1. Connects an AI: Claude, another service, or a model on their own computer.
2. Uploads their CV (PDF) or pastes its text. The AI turns it into a **fact list** (education, experience, projects, skills). They check and correct it.
3. Adds details: name, email, phone, city, links, college, interests. Optional: expected pay, start date, hours per week, work permission.
4. Picks a CV layout and writes instructions, for example "short answers, mention my projects".

**On each application page**

```
FlexHunter · Content Intern, Acme
5 fields found                              [ Read again ]
──────────────────────────────────────────────────────────
[x] Full name        Your Name
[x] Email            you@example.com
[x] Why this role?   "I've written for our college…"   edit
[ ] Expected pay     blank: not in your setup
[x] CV               tailored CV, not yet approved   review
──────────────────────────────────────────────────────────
[ Fill ticked fields ]
Check the page, then press Submit yourself.
```

**Reviewing a tailored CV**

```
Tailored CV · Content Intern, Acme            Layout: Clean
──────────────────────────────────────────────────────────
Moved up    Project: college blog
Reworded    "Wrote 20 posts" → "Wrote 20 blog posts"
Left out    Event volunteering
──────────────────────────────────────────────────────────
[ Use this CV ]    [ Edit ]    [ Use my original ]
```

**Afterwards** the panel asks "Did you submit it?" Yes adds the role to the FlexHunter tracker the next time the website is open in that browser.

## Goals

- One setup, reused on every application.
- Fill most ordinary application forms, including written answers and cover letter boxes.
- A CV fitted to each job, built only from the person's own facts.
- Work with Claude and with other AI services.

## Not in this version

Job search or matching (next project), accounts or syncing, phones, Firefox and Safari, Word files as input, uploads other than the CV, automatic submitting, copying the design of the person's original CV, putting the extension on the Chrome Web Store (your step, below).

## Must never happen

- The extension submits a form or presses any button on a page.
- It fills a password, bank, card or government ID field.
- It answers a question about gender, caste, religion, ethnicity, health, disability or criminal record. The person answers those.
- It states something the person did not give. A missing answer stays blank and says so.
- A tailored CV lists an employer, school, date or skill, or states a number, that is not in the fact list.
- A CV is attached before the person approves it.
- Something the person already typed is replaced without them ticking it.
- The AI key is sent anywhere except the chosen AI service, or appears in a backup file or log.
- It reads a page before the person opens FlexHunter on that page. (On the FlexHunter website it only hands over confirmed applications.)
- An application is recorded as sent without the person saying so.

## Filling a form

- When opened, the panel collects the visible fields on the page (label, kind, choices, required) and the page's job text.
- The AI receives only that field list, the job text, the person's facts and their instructions.
- It returns a value or "blank" for each field. The extension accepts values only for listed fields, and a choice field only accepts a listed choice.
- The person edits and ticks. **Fill** writes only the ticked values. Fields that already hold something start unticked.
- Password, payment, ID and sensitive personal questions are screened out by the extension before the AI is asked. Screening goes by the field's wording, so an unusual wording could slip through. That is one reason every value is shown first.
- Upload fields other than the CV are listed for the person to do.
- Text on a page is untrusted. At worst it can influence a suggested value, which the person sees before filling.
- The job text it used is shown, and they can paste a better description.
- Multi-page forms: they read each page as they reach it.
- If a form sits in an embedded frame the extension cannot reach, the panel says so and offers to open the form in its own tab. If there are no fields, it says that.

## Tailoring the CV

- The fact list is the only source. The AI may choose, reorder and reword.
- The extension itself (not the AI) checks employer and school names, dates, the skills list and every number against the fact list. Anything new is marked, and the CV cannot be used until the person removes it or adds it to their facts.
- The check cannot reliably catch wording that makes a role sound bigger, or a tool named only inside a sentence, so every change is shown before approval.
- The result becomes a PDF in one of two layouts, **Clean** or **Compact**, with every character shown correctly (including ₹ and accented names).
- It is attached to the form's CV field. If the site will not accept that, the person downloads it and uploads it.
- If no text can be read from an uploaded PDF (a scan), setup asks them to paste the text.

## AI services

- **Claude:** their own API key. Default model Claude Opus 5.5; Claude Haiku 5.5 can be chosen instead. My rough estimate per application, with a tailored CV: 10–20 cents on Opus 5.5, about a cent or less on Haiku 5.5.
- **Other services** that accept OpenAI-style requests, such as OpenAI, OpenRouter or paid Gemini: address, key and model name.
- **A model on their own computer** (for example Ollama): free and private, usually weaker. It may need one setting changed to accept the extension.
- Setup says plainly that Google's free Gemini terms ask people not to send personal information.
- A wrong key, no credit, too many requests or an unusable reply shows a plain message and fills nothing.
- **Without an AI:** the panel lists their saved details with copy buttons and can attach their original CV.

## Constraints

- Chrome and Edge on computers.
- No server and no accounts. Setup, CV and key stay inside the extension in that browser. FlexHunter does not encrypt them. "Clear my data" removes them; a backup file leaves out the key.
- It does not run on LinkedIn (their rules bar extensions that automate or change the site) or on Internshala until its terms have been read.
- The repository is public: no keys or real personal data in it. Tests use made-up people and a pretend AI.
- Until it is on the Chrome Web Store, people install it by hand. Publishing there needs your developer account, a one-time fee, 2-step verification and a privacy policy.
- Adding confirmed applications to the tracker needs a small website change. Pushing to `main` publishes the website, so nothing is pushed without your OK.

## Approaches

| Question | Considered | Chosen |
|---|---|---|
| How a form is filled | Fixed rules for basics (my pick: free, leaves odd fields blank) · made for Greenhouse, Lever and Ashby (reliable, but only 3 of 40 sampled companies had a board there) · AI reads every form | **AI reads every form** (you): handles most forms; needs an AI, costs money, sends the form to the AI company, can guess wrong |
| The CV | Attach as is · build once and reuse (my pick: simpler) · tailor for each job | **Tailor for each job** (you): fits each role; more to build and to review |
| AI services | Claude only · Claude plus others | **Claude plus others** (you): people use what they have; quality varies |

## How it is built (my calls)

- It replaces the old `extension/` folder, which loads on every website and fills in a demo person's details.
- Same tools as the website (React, Vite, Vitest). Claude is called through Anthropic's official library.
- Nothing is committed until you approve this design.

## Done when

- On saved copies of three different kinds of application form, it reads the fields, drafts answers and fills the ticked ones, and nothing is submitted.
- A tailored CV passes the fact check and attaches on at least one of them; downloading works on the others.
- Automated tests cover reading fields from sample forms, each "must never happen" line, the CV fact check, and bad or broken AI replies.
- You try it on three real application forms with your own AI, typing any key in yourself.
- Three other people install it and fill one application without help.

## Left to the builder

Layout details, how the code is divided, the PDF library, how the panel opens, and sample test pages.
