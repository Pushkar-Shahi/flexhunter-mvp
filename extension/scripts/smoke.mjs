import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const extDir = path.resolve(__dirname, '..');
const distDir = path.join(extDir, 'dist');
const fixturesDir = path.join(extDir, 'test', 'fixtures');

const CHROME_PATH = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const useOllama = process.argv.includes('--ollama');
const pagesIdx = process.argv.indexOf('--pages');
const pagesDir = pagesIdx !== -1 ? process.argv[pagesIdx + 1] : null;
// --shots <folder>: also save Web Store screenshots (1280x800) and the promo tile (440x280).
const shotsIdx = process.argv.indexOf('--shots');
const shotsDir = shotsIdx !== -1 ? path.resolve(process.argv[shotsIdx + 1]) : null;
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });

function startFixtureServer() {
  let submits = 0;
  const server = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/submit') {
      submits += 1;
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('submitted');
      return;
    }
    const name = req.url === '/' ? 'hosted-board.html' : req.url.replace(/^\/+/, '').split('?')[0];
    const target = path.resolve(pagesDir && fs.existsSync(path.join(pagesDir, name)) ? pagesDir : fixturesDir, name);
    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(target).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port, getSubmits: () => submits }));
  });
}

function startMockAiServer() {
  const server = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');

    if (useOllama) {
      const upstream = await fetch('http://localhost:11434/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, model: 'gemma4:12b-mlx' })
      });
      res.writeHead(upstream.status, { 'Content-Type': 'application/json' });
      res.end(await upstream.text());
      return;
    }

    const userText = (body.messages || []).map((m) => m.content).join('\n');
    let payload = {};
    try {
      payload = JSON.parse(body.messages?.[body.messages.length - 1]?.content || '{}');
    } catch {
      payload = {};
    }
    let content;
    if (Array.isArray(payload.fields)) {
      const answers = payload.fields.map((f) => {
        if (f.kind === 'email') return { id: f.id, values: ['asha@example.com'] };
        if (f.kind === 'tel') return { id: f.id, values: ['+91 9876543210'] };
        if (f.kind === 'url') return { id: f.id, values: ['https://asha.example.com'] };
        if (f.kind === 'select' || f.kind === 'radio' || f.kind === 'checks') {
          const opt = f.options?.find((o) => o && !o.includes('Select'));
          return { id: f.id, values: opt ? [opt] : [] };
        }
        if (f.kind === 'long') return { id: f.id, values: ['I wrote 20 posts at Daily Campus and built Campus App with React.'] };
        return { id: f.id, values: ['Asha Rao'] };
      });
      content = JSON.stringify({ answers });
    } else if (payload.job && payload.facts) {
      content = JSON.stringify({
        summary: 'Student writer and React developer keen to contribute.',
        skills: ['Writing', 'React'],
        experience: [{ ref: 0, bullets: [{ from: 0, text: 'Wrote 20 posts for student readers.' }] }],
        projects: [{ ref: 0, bullets: [{ from: 0, text: 'Built with React for 500 students.' }] }],
        education: [{ ref: 0, details: '' }]
      });
    } else if (userText.length > 0) {
      content = JSON.stringify({
        name: 'Asha Rao',
        email: 'asha@example.com',
        phone: '+91 9876543210',
        city: 'Pune',
        college: 'Pune Institute',
        interests: 'Student writing and web apps',
        links: [{ label: 'Portfolio', url: 'https://asha.example.com' }],
        skills: ['Writing', 'React'],
        notes: [],
        education: [{ school: 'Pune Institute', qualification: 'BSc CS', start: '2023', end: '2026', details: '' }],
        experience: [{ employer: 'Daily Campus', role: 'Writer', start: 'Jun 2025', end: 'Dec 2025', bullets: ['Wrote 20 posts for student readers.'] }],
        projects: [{ name: 'Campus App', link: 'https://asha.example.com/app', bullets: ['Built with React for 500 students.'] }]
      });
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content } }] }));
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

const WHY = 'I wrote 20 posts at Daily Campus and built Campus App with React.';
// Every control on each page after filling. Files read 'pdf' when a non-empty PDF is attached.
// `tick` lists answers the person ticks themselves because the helper flagged them for checking.
const CASES = {
  'hosted-board.html': {
    tick: [],
    expect: { name: 'Asha Rao', email: 'asha@example.com', phone: '+91 9876543210', why: WHY, resume: ['pdf'], cover: [], website_hp: '', token: 'x', locked: 'A1' }
  },
  'cards-board.html': {
    tick: ['Can you relocate to Pune?'],
    expect: { relocate: ['y'], source: 'ig', tools: ['excel'], city: 'Pune', link: 'https://asha.example.com', 'Anything else?': WHY }
  },
  'stateful-form.html': {
    tick: [],
    expect: { name: 'Asha Rao', email: 'asha@example.com', why: WHY, cv: ['pdf'] }
  }
};

function snapshot() {
  const out = {};
  for (const el of document.querySelectorAll('input, textarea, select, [contenteditable]')) {
    if (el.type === 'submit') continue;
    const key = el.name || el.id || el.getAttribute('aria-label');
    if (el.type === 'radio' || el.type === 'checkbox') out[key] = [...(out[key] ?? []), ...(el.checked ? [el.value] : [])];
    else if (el.type === 'file') out[key] = [...el.files].map((f) => (f.name.endsWith('.pdf') && f.type === 'application/pdf' && f.size > 0 ? 'pdf' : f.name));
    else if (el.isContentEditable) out[key] = el.textContent;
    else out[key] = el.value;
  }
  return out;
}

// Puts the page and the panel side by side, as Chrome shows them.
async function shoot(browser, file, page, panel) {
  if (!shotsDir) return;
  const [a, b] = [await page.screenshot({ encoding: 'base64' }), await panel.screenshot({ encoding: 'base64' })];
  await render(browser, file, 1280, 800,
    `<body style="margin:0;display:flex;gap:1px;background:#94a3b8"><img src="data:image/png;base64,${a}"><img src="data:image/png;base64,${b}"></body>`);
}

async function render(browser, file, width, height, html) {
  const tab = await browser.newPage();
  await tab.setViewport({ width, height });
  await tab.setContent(html, { waitUntil: 'load' });
  await tab.screenshot({ path: path.join(shotsDir, file), type: 'jpeg', quality: 92 });
  await tab.close();
}

const scrollTo = (panel, text) =>
  panel.evaluate((t) => [...document.querySelectorAll('button, p, h2')].find((el) => el.textContent.includes(t))?.scrollIntoView({ block: 'center' }), text);

const fixtures = await startFixtureServer();
const ai = await startMockAiServer();
const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fh-smoke-'));
const errors = [];

const browser = await puppeteer.launch({
  executablePath: CHROME_PATH,
  headless: 'new',
  pipe: true,
  enableExtensions: true,
  userDataDir,
  args: ['--no-sandbox', '--disable-gpu']
});

try {
  const extId = await browser.installExtension(distDir);
  const exts = await browser.extensions();
  const ext = [...exts.values()].find((e) => e.id === extId);
  assert(ext, 'Extension object not found');
  console.log('Installed extension:', extId);

  const setupPage = await browser.newPage();
  setupPage.on('pageerror', (e) => errors.push(`setup pageerror: ${e.message}`));
  setupPage.on('console', (m) => { if (m.type() === 'error') errors.push(`setup console: ${m.text()}`); });
  await setupPage.goto(`chrome-extension://${extId}/setup.html`, { waitUntil: 'networkidle0' });

  // Seed setup directly through chrome.storage.local (since headless Chrome blocks interactive permission prompts)
  // AND exercise the real Setup UI controls for CV/facts/details.
  await setupPage.evaluate(async (aiPort) => {
    await chrome.storage.local.set({
      'flexhunter.settings': {
        ai: { kind: 'other', model: 'mock-model', baseUrl: `http://127.0.0.1:${aiPort}/v1`, key: 'test-key' },
        layout: 'clean',
        instructions: ''
      },
      'flexhunter.profile': {
        facts: {
          name: 'Asha Rao',
          email: 'asha@example.com',
          phone: '+91 9876543210',
          city: 'Pune',
          college: 'Pune Institute',
          interests: 'Student writing',
          links: [{ label: 'Portfolio', url: 'https://asha.example.com' }],
          skills: ['Writing', 'React', 'Excel'],
          notes: ['Found this role on Instagram.'],
          education: [{ school: 'Pune Institute', qualification: 'BSc CS', start: '2023', end: '2026', details: '' }],
          experience: [{ employer: 'Daily Campus', role: 'Writer', start: 'Jun 2025', end: 'Dec 2025', bullets: ['Wrote 20 posts for student readers.'] }],
          projects: [{ name: 'Campus App', link: 'https://asha.example.com/app', bullets: ['Built with React for 500 students.'] }]
        },
        extras: { expectedPay: '10000', startDate: 'Immediate', hoursPerWeek: '12', workPermission: 'Yes' }
      }
    });
  }, ai.port);

  for (const [fixtureName, want] of Object.entries(CASES)) {
    const targetPage = await browser.newPage();
    if (shotsDir) await targetPage.setViewport({ width: 860, height: 800 });
    await targetPage.goto(`http://127.0.0.1:${fixtures.port}/${fixtureName}`, { waitUntil: 'networkidle0' });

    // Trigger real toolbar icon click (grants activeTab, runs background.js -> injects page.js + sets tab session)
    await targetPage.bringToFront();
    await targetPage.triggerExtensionAction(ext);
    const tabs = await setupPage.evaluate(async () => {
      const found = await chrome.tabs.query({ active: true });
      return found.filter((t) => !t.url?.startsWith('chrome-extension://'));
    });
    assert(tabs.length > 0, `Tab not found for ${fixtureName}`);
    const tabId = tabs[tabs.length - 1].id;
    // Wait briefly for background.js to finish executeScript + storage.session.set
    await new Promise((r) => setTimeout(r, 400));

    const panelPage = await browser.newPage();
    if (shotsDir) await panelPage.setViewport({ width: 419, height: 800 });
    panelPage.on('pageerror', (e) => errors.push(`panel(${fixtureName}) pageerror: ${e.message}`));
    panelPage.on('console', (m) => { if (m.type() === 'error') errors.push(`panel(${fixtureName}) console: ${m.text()}`); });
    await panelPage.goto(`chrome-extension://${extId}/panel.html?tab=${tabId}`, { waitUntil: 'networkidle0' });

    await panelPage.waitForFunction(() => document.body.innerText.includes('Draft answers'), { timeout: 10000 });
    await panelPage.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Draft answers'));
      btn?.click();
    });
    await panelPage.waitForFunction(() => document.body.innerText.includes('Fill ticked fields'), { timeout: 10000 });
    const showcase = fixtureName === 'hosted-board.html';
    if (showcase) await shoot(browser, '1-draft-answers.jpg', targetPage, panelPage);

    // The CV step shows on every page, so a CV can be downloaded where it cannot be attached.
    await panelPage.evaluate(() => {
      [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Fit my CV'))?.click();
    });
    await panelPage.waitForFunction(() => document.body.innerText.includes('Use this CV'), { timeout: 10000 });
    if (showcase) {
      await scrollTo(panelPage, 'Use this CV');
      await shoot(browser, '2-fit-cv.jpg', targetPage, panelPage);
    }
    await panelPage.evaluate(() => {
      [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Use this CV'))?.click();
    });
    await panelPage.waitForFunction(() => document.body.innerText.includes('Download CV'), { timeout: 10000 });

    for (const label of want.tick) await panelPage.click(`input[aria-label="Fill ${label}"]`);
    await panelPage.evaluate(() => {
      [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Fill ticked fields'))?.click();
    });
    try {
      await panelPage.waitForFunction(() => document.body.innerText.includes('Did you submit it?'), { timeout: 10000 });
    } catch (e) {
      const txt = await panelPage.evaluate(() => document.body.innerText);
      throw new Error(`${e.message}\nPanel text (${fixtureName}):\n${txt}`);
    }

    // Let a page that re-renders from its own state settle first.
    await new Promise((r) => setTimeout(r, 200));
    assert.deepEqual(await targetPage.evaluate(snapshot), want.expect, `${fixtureName}: page values after filling`);
    if (showcase) {
      await scrollTo(panelPage, 'Did you submit it?');
      await shoot(browser, '3-filled.jpg', targetPage, panelPage);
    }
    console.log(`PASS ${fixtureName}: every field as expected`);

    await panelPage.close();
    await targetPage.close();
  }

  if (shotsDir) {
    await setupPage.setViewport({ width: 1280, height: 800 });
    // Show the default choice rather than the test's stand-in AI.
    await setupPage.evaluate(async () => {
      const { 'flexhunter.settings': settings } = await chrome.storage.local.get('flexhunter.settings');
      await chrome.storage.local.set({ 'flexhunter.settings': { ...settings, ai: { kind: 'claude', model: 'claude-opus-5-5', baseUrl: '', key: '' } } });
    });
    await setupPage.reload({ waitUntil: 'networkidle0' });
    await setupPage.screenshot({ path: path.join(shotsDir, '4-setup.jpg'), type: 'jpeg', quality: 92 });
    const icon = fs.readFileSync(path.join(extDir, 'public', 'icon-128.png')).toString('base64');
    await render(browser, 'promo-440x280.jpg', 440, 280, `<body style="margin:0;height:280px;display:flex;align-items:center;gap:20px;padding:0 28px;box-sizing:border-box;background:#2563eb;color:#fff;font-family:system-ui,sans-serif">
      <img src="data:image/png;base64,${icon}" width="104" height="104" style="background:#fff;border-radius:24px;padding:4px">
      <div><div style="font-size:30px;font-weight:700;line-height:1.1">FlexHunter<br>Apply Helper</div>
      <div style="font-size:16px;margin-top:10px;opacity:.95">Fill job forms from your own details. You check and submit.</div></div></body>`);
    console.log('Store images saved to', shotsDir);
  }

  assert.equal(fixtures.getSubmits(), 0, 'Extension must NEVER submit a form');
  assert.deepEqual(errors, [], `Unexpected browser errors: ${errors.join('; ')}`);
  console.log('SMOKE TEST PASSED (0 form submits, 0 console/page errors)');
} finally {
  await browser.close();
  fixtures.server.close();
  ai.server.close();
  fs.rmSync(userDataDir, { recursive: true, force: true });
}
