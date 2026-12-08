# Chrome Web Store listing

Everything the Developer Dashboard asks for, ready to paste. Images are in this folder; make them again with `npm run build && node scripts/smoke.mjs --shots store`.

## Before you start (owner only)

1. Register at <https://chrome.google.com/webstore/devconsole> with the Google account that will own the listing, and pay the one-time US$5 fee.
2. Verify the contact email the dashboard asks for. It is shown to Google, not on the listing.
3. Build the upload file: `cd extension && npm run package` → `extension/flexhunter-apply-helper.zip`.
4. **Add new item** → upload the zip, then fill the tabs below and press **Submit for review**. Review usually takes a few days, longer for a first item.

## Package

Upload `flexhunter-apply-helper.zip`. Name, summary and icon come from its manifest.

## Store listing tab

**Description**

```
FlexHunter Apply Helper fills in job and internship application forms from your own details, using your own AI. You check every answer and press Submit yourself.

How it works
• Set up once: upload your CV and the helper makes a fact list you review and correct.
• On an application page, click the FlexHunter icon. The helper reads that page only.
• Draft answers: your AI suggests answers from your fact list. Anything your facts do not back is marked "check" and left unticked.
• Fit my CV to this job: your AI reorders and rewords your CV for the role. Every change is shown, and new names, numbers or skills must be removed or added to your facts before you can use it.
• Tick what you want, press Fill ticked fields, read the form, and submit it yourself.
• Say "Yes, I submitted" and the job goes into your FlexHunter Tracker.

What it never does
• Never presses Submit or any other button.
• Never fills passwords, bank, card or ID fields, or questions about gender, caste, religion, ethnicity, health, disability or criminal record.
• Never states anything you did not give it.
• Never replaces what you typed on a page unless you tick it.

Your AI, your key
Choose Claude with your own Anthropic API key, any OpenAI-style service, a model on your own computer (such as Ollama), or no AI at all. Requests go straight from your browser to the service you chose. FlexHunter has no server and never sees your data.

The helper does not run on LinkedIn, whose rules bar extensions that automate the site, or on Internshala.
```

- **Category:** Productivity (Workflow & Planning, if offered)
- **Language:** English
- **Screenshots (1280×800):** `1-draft-answers.jpg`, `2-fit-cv.jpg`, `3-filled.jpg`, `4-setup.jpg`
- **Small promo tile (440×280):** `promo-440x280.jpg`
- **Homepage URL:** https://pushkar-shahi.github.io/flexhunter-mvp/
- **Support URL:** https://github.com/Pushkar-Shahi/flexhunter-mvp/issues

## Privacy practices tab

**Single purpose**

```
Helps a person fill in job and internship application forms from details they saved, which they check before submitting the form themselves.
```

**Permission justifications**

| Permission | Justification to paste |
|---|---|
| activeTab | Reads the application form only on the tab where the person clicks the extension's icon, and only after that click. |
| scripting | After the click, runs the extension's own page script in that tab to read the form's field labels and to fill the fields the person ticks. |
| storage | Keeps the person's fact list, CV, settings and AI key on their device, and each tab's drafts until the tab is closed. |
| sidePanel | Shows the helper beside the form so the person can check answers while they look at the page. |
| Host permission (api.anthropic.com) | Sends the person's requests to Claude when they choose Claude and enter their own API key. |
| Optional host permissions (https://\*/\*, localhost) | Asked for at the moment the person saves another AI service or a local model, and only for the one address they typed. |
| Content script (pushkar-shahi.github.io/flexhunter-mvp) | On the FlexHunter website only, hands the applications the person confirmed they submitted to the website's tracker. |

**Remote code:** No, I am not using remote code. (All code ships in the package; the PDF reader's worker is bundled.)

**Data usage: tick these**

- Personally identifiable information (name, email, phone, education and work history from the CV)
- Location (the city the person enters)
- Authentication information (the AI service key the person enters)
- Website content (form field labels and the job description on the page the person clicked)

Leave the others unticked: health, financial and payment, personal communications, web history, user activity.

**Certify all three:** data is not sold to third parties, not used or transferred for purposes unrelated to the item's single purpose, and not used to determine creditworthiness or for lending.

**Privacy policy URL:** https://pushkar-shahi.github.io/flexhunter-mvp/privacy.html

## Distribution tab

- **Visibility:** *Unlisted* lets you send the link to testers before anyone can find it in search; switch to *Public* when ready.
- **Regions:** all, or India only for the first round.
- **Price:** free.

## When you update

Raise `version` in `public/manifest.json` (and `package.json`), run `npm run package`, and upload the new zip on the item's **Package** tab.
