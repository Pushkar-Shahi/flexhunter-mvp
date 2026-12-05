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
