# FlexHunter Apply Helper (Chrome / Edge Extension)

A Manifest V3 browser extension that reads job application forms on the current tab, drafts answers and a tailored PDF CV from your saved facts using your own AI, fills only the fields you approve, and sends confirmed applications to your FlexHunter Tracker.

**Works on:** most job-application pages (Indeed, Wellfound, company career pages, and others).
**Blocked on:** LinkedIn and Internshala — both platforms restrict automated form tools. FlexHunter shows a clear notice instead of silently failing.

## Install (Unpacked)

1. Build the extension:
   ```bash
   cd extension
   npm install
   npm run build
   ```
2. Open `chrome://extensions` (or `edge://extensions`).
3. Enable **Developer mode**.
4. Click **Load unpacked** and select `extension/dist`.

## Setup

1. Open the extension's **Options / Setup** page.
2. Choose your AI option:
   - **Claude (your own API key)** (`claude-opus-5-5` or `claude-haiku-5-5`)
   - **Another AI service** (OpenAI-compatible HTTPS endpoint)
   - **A model on this computer** (e.g., Ollama at `http://localhost:11434/v1`)
   - **No AI for now** (copy-paste your saved details and attach your stored CV)
3. Upload your CV PDF and click **Make my fact list** (or enter your facts manually), then review and save your details.

## Privacy & Safety Guarantees

- **No auto-submit**: FlexHunter never clicks Submit or submits forms.
- **Sensitive fields excluded**: Passwords, payment/bank/card fields, government IDs, consent checkboxes, and demographic/protected-class questions are screened out (`You fill these yourself`).
- **Grounded facts**: Tailored CVs and drafted answers are checked against your saved fact list; unverified numbers/names/skills are flagged before you approve.
- **No silent tracking**: Confirmed applications are only added to FlexHunter Tracker after you click **Yes, I submitted**, and API keys stay in local browser storage (excluded from backups).

## Verification

- Unit & component tests: `cd extension && npm test`
- Real-Chrome smoke test: `cd extension && npm run build && npm run smoke`
- Manual check (not covered by headless smoke): click the toolbar icon in desktop Chrome to verify the native side panel opens beside the page and preserves drafts when switching tabs and back.
