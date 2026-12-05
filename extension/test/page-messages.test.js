import { createPageHandler } from '../src/page/handler';
import { fakeChrome } from './fakeChrome';
import { loadFixture } from './loadFixture';

const nameField = (reply) => reply.page.fields.find((f) => f.label === 'Full name');

describe('messages to the page script', () => {
  let handle;
  beforeEach(() => {
    handle = createPageHandler(loadFixture('hosted-board'));
  });

  it('answers a read with the form and a key for this page', () => {
    const reply = handle({ type: 'fh:read' });
    expect(reply).toMatchObject({ ok: true, url: document.location.href });
    expect(reply.pageKey).toEqual(expect.any(String));
    expect(Object.keys(reply.page).sort()).toEqual(['fields', 'frames', 'job', 'skipped', 'uploads']);
    expect(JSON.parse(JSON.stringify(reply))).toEqual(reply);
  });

  it('fills with the key of this page only', () => {
    const reply = handle({ type: 'fh:read' });
    const writes = [{ id: nameField(reply).id, values: ['Asha Rao'] }];
    expect(handle({ type: 'fh:fill', pageKey: 'another', writes })).toEqual({ ok: false, reason: 'newpage' });
    expect(handle({ type: 'fh:attach', pageKey: 'another', id: 'f1', file: {} })).toEqual({ ok: false, reason: 'newpage' });
    expect(document.getElementById('name').value).toBe('');
    expect(handle({ type: 'fh:fill', pageKey: reply.pageKey, writes }).results[0].ok).toBe(true);
    expect(document.getElementById('name').value).toBe('Asha Rao');
  });

  it('names this page when pinged, without reading it', () => {
    const reply = handle({ type: 'fh:read' });
    expect(handle({ type: 'fh:ping' })).toEqual({ ok: true, pageKey: reply.pageKey });
  });

  it('never reuses a field id, so answers from an older read land nowhere', () => {
    const first = handle({ type: 'fh:read' });
    const second = handle({ type: 'fh:read' });
    expect(nameField(second).id).not.toBe(nameField(first).id);
    const reply = handle({ type: 'fh:fill', pageKey: second.pageKey, writes: [{ id: nameField(first).id, values: ['x'] }] });
    expect(reply.results[0].reason).toBe('gone');
  });

  it('gives every page its own key', () => {
    const other = createPageHandler(document);
    expect(other({ type: 'fh:read' }).pageKey).not.toBe(handle({ type: 'fh:read' }).pageKey);
  });

  it('ignores messages it does not know', () => {
    expect(handle({ type: 'something' })).toBeUndefined();
  });
});

describe('injection', () => {
  afterEach(() => {
    delete globalThis.chrome;
    delete globalThis.__flexhunter;
  });

  it('listens once however many times the icon is clicked', async () => {
    globalThis.chrome = fakeChrome();
    await import('../src/page/main');
    vi.resetModules();
    await import('../src/page/main');
    expect(globalThis.chrome.runtime.onMessage.addListener).toHaveBeenCalledTimes(1);
  });
});
