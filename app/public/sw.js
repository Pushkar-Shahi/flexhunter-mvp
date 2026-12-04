// Offline support. Bump the version when the manifest or an icon changes.
const PREFIX = 'flexhunter-';
const CACHE = `${PREFIX}v2`;
const FILES = ['./manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png'];

const inScope = (path) => new URL(path, self.registration.scope).href;
// Preview and CDN servers add Vary headers that would otherwise hide saved files.
const MATCH = { ignoreVary: true };

// The hashed script and style files a page asks for.
const builtFiles = (html) =>
  [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((found) => inScope(found[1]));

async function install() {
  const cache = await caches.open(CACHE);
  const page = await fetch(inScope('./index.html'), { cache: 'reload' });
  if (!page.ok) throw new Error('Could not load the app page');
  const html = await page.clone().text();
  await cache.addAll([...FILES.map(inScope), ...builtFiles(html)]);
  await cache.put(inScope('./index.html'), page);
  // So the roles can be read offline after a single visit. A missing list is not a failed install.
  await openList(inScope('./jobs.json')).catch(() => {});
  await self.skipWaiting();
}

// The job list changes daily: take the newest when it can be had, the saved copy otherwise.
async function openList(request) {
  const cache = await caches.open(CACHE);
  const key = inScope('./jobs.json');
  try {
    const fresh = await fetch(request, { cache: 'no-cache' });
    if (fresh.ok) {
      await cache.put(key, fresh.clone());
      return fresh;
    }
    return (await cache.match(key, MATCH)) || fresh;
  } catch (error) {
    const saved = await cache.match(key, MATCH);
    if (saved) return saved;
    throw error;
  }
}

// Caches are shared by every site on this address, so only touch our own.
async function activate() {
  const names = await caches.keys();
  await Promise.all(
    names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name))
  );
  await self.clients.claim();
}

// Each release has new file names, so drop the ones the newest page no longer uses.
async function forgetOldBuilds(cache, html) {
  const current = new Set(builtFiles(html));
  for (const saved of await cache.keys()) {
    if (saved.url.startsWith(inScope('./assets/')) && !current.has(saved.url)) await cache.delete(saved);
  }
}

// Newest page when online, saved page when offline.
async function openPage(request) {
  const cache = await caches.open(CACHE);
  try {
    const fresh = await fetch(request);
    if (fresh.ok) {
      await cache.put(inScope('./index.html'), fresh.clone());
      await forgetOldBuilds(cache, await fresh.clone().text());
    }
    return fresh;
  } catch (error) {
    const saved = await cache.match(inScope('./index.html'), MATCH);
    if (saved) return saved;
    throw error;
  }
}

async function openFile(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request, MATCH);
  if (saved) return saved;
  const fresh = await fetch(request);
  if (fresh.ok) await cache.put(request, fresh.clone());
  return fresh;
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(activate()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const address = request.url.split(/[?#]/)[0];
  if (address === inScope('./sw.js')) return; // browsers must always see the newest worker
  if (address === inScope('./jobs.json')) {
    event.respondWith(openList(request));
    return;
  }
  const isPage = request.mode === 'navigate' &&
    (address === self.registration.scope || address === inScope('./index.html'));
  event.respondWith(isPage ? openPage(request) : openFile(request));
});
