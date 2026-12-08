# FlexHunter Apply Helper (Chrome / Edge Extension)

A Manifest V3 browser extension that reads job application forms on the current tab, drafts answers and a tailored PDF CV from your saved facts using your own AI, fills only the fields you approve, and sends confirmed applications to your FlexHunter Tracker.

**Does not run on:** LinkedIn, whose rules bar extensions that automate or change the site, or Internshala, until its terms have been read. On those sites the panel says so instead of reading the page.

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

If you use Ollama, start it with `OLLAMA_ORIGINS=chrome-extension://*` so it accepts the extension; otherwise it refuses every request.

## Use it on a job form

1. Open the application page and click the FlexHunter icon. It reads only the page you clicked it on, and you click it again on each new page.
2. Click **Draft answers**. Check every answer; anything marked *check* is not backed by your setup.
3. Click **Fit my CV to this job**, review the changes, then click **Use this CV** (or click **Use my original**).
4. Tick the fields you want filled and click **Fill ticked fields**.
5. Read the form and press its Submit button yourself. Then click **Yes, I submitted** to add the job to your Tracker.

## What goes to your AI

FlexHunter has no server: each request goes from your browser straight to the AI you chose, with your key.

- **Make my fact list:** the text of your CV PDF.
- **Draft answers:** each field's label, type and options (not what is already typed in it), the job's title, company and description, your fact list including contact details, your extra answers, and your style instructions.
- **Fit my CV:** the job's title, company and description, your fact list without your name, email, phone and links, and your style instructions.

## Privacy & Safety Guarantees

- **No auto-submit**: FlexHunter never clicks Submit or submits forms.
- **Sensitive fields excluded**: Passwords, payment/bank/card fields, government IDs, consent checkboxes, and demographic/protected-class questions are screened out (`You fill these yourself`).
- **Grounded facts**: Drafted answers are checked for numbers, names, contact details and chosen options your setup does not give; tailored CVs are checked for numbers, names and skills outside your fact list. Anything unbacked is flagged before you approve it.
- **No silent tracking**: Confirmed applications are only added to FlexHunter Tracker after you click **Yes, I submitted**, and API keys stay in local browser storage (excluded from backups).

## Privacy and the Chrome Web Store

- Privacy policy: https://pushkar-shahi.github.io/flexhunter-mvp/privacy.html (source: `app/public/privacy.html`)
- Store listing text, permission reasons and images: `store/LISTING.md` and `store/`
- Upload file: `npm run package` makes `flexhunter-apply-helper.zip`

## Verification

- Unit & component tests: `cd extension && npm test`
- Real-Chrome smoke test: `cd extension && npm run build && npm run smoke`
- Manual check (not covered by headless smoke): click the toolbar icon in desktop Chrome to verify the native side panel opens beside the page and preserves drafts when switching tabs and back.
