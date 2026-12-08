import { fakeChrome } from './fakeChrome';
import { startHandoff } from '../src/site/handoff';
import { addSent, loadAll } from '../src/lib/store';

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('site handoff content script', () => {
  it('posts pending items on start and on ready, removes them on received, and ignores foreign origins', async () => {
    const api = fakeChrome();
    globalThis.chrome = api;

    await addSent({
      id: 'item-1',
      company: 'Acme',
      title: 'Intern',
      applyLink: 'https://acme.test/apply',
      confirmedAt: '2026-12-05T12:00:00.000Z'
    });

    const posted = [];
    const listeners = new Set();
    const win = {
      location: { origin: 'https://pushkar-shahi.github.io' },
      postMessage: (msg, origin) => posted.push({ msg, origin }),
      addEventListener: (_type, fn) => listeners.add(fn),
      removeEventListener: (_type, fn) => listeners.delete(fn)
    };

    const stop = startHandoff(win, api);
    await flush();

    expect(posted).toHaveLength(1);
    expect(posted[0]).toEqual({
      origin: 'https://pushkar-shahi.github.io',
      msg: {
        source: 'flexhunter-helper',
        type: 'sent',
        items: [expect.objectContaining({ id: 'item-1', company: 'Acme', title: 'Intern' })]
      }
    });

    // Foreign origin / foreign window must be ignored
    for (const fn of listeners) {
      await fn({ source: win, origin: 'https://evil.example', data: { source: 'flexhunter-app', type: 'received', ids: ['item-1'] } });
      await fn({ source: {}, origin: 'https://pushkar-shahi.github.io', data: { source: 'flexhunter-app', type: 'received', ids: ['item-1'] } });
    }
    expect((await loadAll()).sent).toHaveLength(1);

    // Ready triggers re-post
    for (const fn of listeners) {
      await fn({ source: win, origin: 'https://pushkar-shahi.github.io', data: { source: 'flexhunter-app', type: 'ready' } });
    }
    expect(posted).toHaveLength(2);

    // Received removes acknowledged item
    for (const fn of listeners) {
      await fn({ source: win, origin: 'https://pushkar-shahi.github.io', data: { source: 'flexhunter-app', type: 'received', ids: ['item-1'] } });
    }
    expect((await loadAll()).sent).toEqual([]);
    stop();
  });

  it('reads only the confirmed applications, never the key, facts or CV', async () => {
    const api = fakeChrome();
    globalThis.chrome = api;
    await addSent({ id: 'item-1', company: 'Acme', title: 'Intern', applyLink: '', confirmedAt: '' });
    const listeners = new Set();
    const win = {
      location: { origin: 'https://pushkar-shahi.github.io' },
      postMessage: () => {},
      addEventListener: (_type, fn) => listeners.add(fn),
      removeEventListener: () => {}
    };
    // The website script runs without any global chrome of its own in these tests.
    delete globalThis.chrome;
    api.storage.local.get.mockClear();
    startHandoff(win, api);
    await flush();
    for (const fn of listeners) {
      await fn({ source: win, origin: win.location.origin, data: { source: 'flexhunter-app', type: 'received', ids: ['item-1'] } });
    }
    const asked = api.storage.local.get.mock.calls.flatMap(([keys]) => [keys].flat());
    expect(asked.length).toBeGreaterThan(0);
    expect(new Set(asked)).toEqual(new Set(['flexhunter.sent']));
    expect((await api.storage.local.get('flexhunter.sent'))['flexhunter.sent']).toEqual([]);
  });

  it('posts nothing when there are no pending items', async () => {
    const api = fakeChrome();
    globalThis.chrome = api;
    const posted = [];
    const win = {
      location: { origin: 'https://pushkar-shahi.github.io' },
      postMessage: (msg, origin) => posted.push({ msg, origin }),
      addEventListener: () => {},
      removeEventListener: () => {}
    };

    startHandoff(win, api);
    await flush();
    expect(posted).toEqual([]);
  });
});
