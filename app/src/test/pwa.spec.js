import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it, expect } from 'vitest';

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

describe('installable app files', () => {
  it('links the manifest, icons and theme colour from the page', () => {
    const html = read('index.html');
    expect(html).toContain('rel="manifest"');
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('name="theme-color"');
    expect(html).toContain('viewport-fit=cover');
  });

  it('declares a standalone app that stays inside its own folder', () => {
    const manifest = JSON.parse(read('public/manifest.webmanifest'));
    expect(manifest).toMatchObject({
      name: 'FlexHunter',
      short_name: 'FlexHunter',
      start_url: './',
      scope: './',
      display: 'standalone'
    });
    expect(manifest.icons.map((i) => `${i.sizes} ${i.purpose || 'any'}`)).toEqual(
      expect.arrayContaining(['192x192 any', '512x512 any', '512x512 maskable'])
    );
  });

  it('ships every icon at the size it promises', () => {
    const manifest = JSON.parse(read('public/manifest.webmanifest'));
    const icons = [...manifest.icons, { src: 'apple-touch-icon.png', sizes: '180x180' }];
    for (const icon of icons) {
      const png = fs.readFileSync(path.join(root, 'public', icon.src));
      expect(png.subarray(1, 4).toString()).toBe('PNG');
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes);
    }
  });
});

const SCOPE = 'https://example.test/flexhunter-mvp/';
const PAGE = '<script type="module" crossorigin src="./assets/index-abc.js"></script>' +
  '<link rel="stylesheet" crossorigin href="./assets/index-def.css">';

function loadWorker() {
  const net = { online: true, page: PAGE, jobs: 'v1' };
  const stores = new Map();
  const handlers = {};
  const urlOf = (request) => (typeof request === 'string' ? request : request.url);

  const fetch = async (request) => {
    if (!net.online) throw new TypeError('offline');
    const url = urlOf(request);
    const isList = url.endsWith('jobs.json');
    const body = isList ? net.jobs : url === SCOPE || url.endsWith('index.html') ? net.page : url;
    const response = { ok: !(isList && net.jobs === null), body, text: async () => body, clone: () => response };
    return response;
  };
  const caches = {
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        put: async (request, response) => { store.set(urlOf(request), response); },
        addAll: async (urls) => { for (const url of urls) store.set(url, await fetch(url)); },
        match: async (request) => store.get(urlOf(request)),
        keys: async () => [...store.keys()].map((url) => ({ url })),
        delete: async (request) => store.delete(urlOf(request))
      };
    },
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name)
  };
  const self = {
    addEventListener: (type, handler) => { handlers[type] = handler; },
    registration: { scope: SCOPE },
    skipWaiting: async () => {},
    clients: { claim: async () => {} }
  };

  vm.runInNewContext(read('public/sw.js'), { self, caches, fetch, URL });

  const lifecycle = async (type) => {
    let work;
    handlers[type]({ waitUntil: (promise) => { work = promise; } });
    await work;
  };
  const request = (url, extra = {}) => {
    let reply;
    handlers.fetch({
      request: { url, method: 'GET', mode: 'no-cors', ...extra },
      respondWith: (promise) => { reply = promise; }
    });
    return reply;
  };
  const cachedUrls = () => [...stores.entries()]
    .filter(([name]) => name.startsWith('flexhunter-'))
    .flatMap(([, store]) => [...store.keys()]);

  return { net, stores, lifecycle, request, cachedUrls };
}

describe('offline service worker', () => {
  it('saves the page and its built files on install', async () => {
    const worker = loadWorker();
    await worker.lifecycle('install');
    expect(worker.cachedUrls()).toEqual(expect.arrayContaining([
      `${SCOPE}index.html`,
      `${SCOPE}manifest.webmanifest`,
      `${SCOPE}assets/index-abc.js`,
      `${SCOPE}assets/index-def.css`
    ]));
  });

  it('removes only old FlexHunter caches, never another app on the same address', async () => {
    const worker = loadWorker();
    worker.stores.set('flexhunter-v0', new Map());
    worker.stores.set('mirai-cgpa-v1', new Map());
    await worker.lifecycle('install');
    await worker.lifecycle('activate');
    expect(worker.stores.has('flexhunter-v0')).toBe(false);
    expect(worker.stores.has('mirai-cgpa-v1')).toBe(true);
  });

  it('opens the app when offline', async () => {
    const worker = loadWorker();
    await worker.lifecycle('install');
    worker.net.online = false;
    const page = await worker.request(SCOPE, { mode: 'navigate' });
    expect(page.body).toBe(PAGE);
    const script = await worker.request(`${SCOPE}assets/index-abc.js`);
    expect(script.body).toBe(`${SCOPE}assets/index-abc.js`);
  });

  it('shows the newest page when online', async () => {
    const worker = loadWorker();
    await worker.lifecycle('install');
    worker.net.page = '<p>new release</p>';
    const page = await worker.request(SCOPE, { mode: 'navigate' });
    expect(page.body).toBe('<p>new release</p>');
  });

  it('forgets built files from older releases once a newer page loads', async () => {
    const worker = loadWorker();
    await worker.lifecycle('install');
    worker.net.page = '<script src="./assets/index-new.js"></script>';
    await worker.request(SCOPE, { mode: 'navigate' });
    await worker.request(`${SCOPE}assets/index-new.js`);
    const saved = worker.cachedUrls();
    expect(saved).toContain(`${SCOPE}assets/index-new.js`);
    expect(saved).not.toContain(`${SCOPE}assets/index-abc.js`);
    expect(saved).toContain(`${SCOPE}manifest.webmanifest`);
  });

  it('has the job list offline from the first visit', async () => {
    const worker = loadWorker();
    await worker.lifecycle('install');
    worker.net.online = false;
    expect((await worker.request(`${SCOPE}jobs.json`)).body).toBe('v1');
  });

  it('takes the newest job list when online, and keeps it', async () => {
    const worker = loadWorker();
    await worker.lifecycle('install');
    worker.net.jobs = 'v2';
    expect((await worker.request(`${SCOPE}jobs.json`)).body).toBe('v2');
    worker.net.online = false;
    expect((await worker.request(`${SCOPE}jobs.json`)).body).toBe('v2');
  });

  it('installs without a job list, and never saves an error as one', async () => {
    const worker = loadWorker();
    worker.net.jobs = null;
    await worker.lifecycle('install');
    expect(worker.cachedUrls()).not.toContain(`${SCOPE}jobs.json`);
    worker.net.jobs = 'v1';
    await worker.request(`${SCOPE}jobs.json`);
    worker.net.jobs = null;
    expect((await worker.request(`${SCOPE}jobs.json`)).body).toBe('v1');
  });

  it('leaves other sites, other folders and uploads alone', async () => {
    const worker = loadWorker();
    expect(worker.request('https://fonts.googleapis.com/css2')).toBeUndefined();
    expect(worker.request('https://example.test/mirai-cgpa-calculator/app.js')).toBeUndefined();
    expect(worker.request(`${SCOPE}save`, { method: 'POST' })).toBeUndefined();
    expect(worker.request(`${SCOPE}sw.js`)).toBeUndefined();
  });
});
