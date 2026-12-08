import { addSent, clearAll, defaultSettings, loadAll, makeBackup, removeSent, restoreBackup, saveCv, saveProfile, saveSettings } from '../src/lib/store';
import { fakeChrome } from './fakeChrome';

beforeEach(() => {
  globalThis.chrome = fakeChrome();
});
afterEach(() => {
  delete globalThis.chrome;
});

const settings = (ai = {}) => ({
  ...defaultSettings(),
  layout: 'compact',
  instructions: 'short answers',
  ai: { ...defaultSettings().ai, kind: 'claude', key: 'test-key-123', ...ai }
});

describe('saved setup', () => {
  it('starts empty, with no AI and the Clean layout', async () => {
    const all = await loadAll();
    expect(all.settings).toMatchObject({ layout: 'clean', ai: { kind: 'none', model: 'claude-opus-5-5', key: '' } });
    expect(all).toMatchObject({ cv: null, sent: [] });
    expect(all.profile.facts.experience).toEqual([]);
  });

  it('keeps one confirmed application per id until it is removed', async () => {
    await addSent({ id: 'a', title: 'T' });
    await addSent({ id: 'a', title: 'T' });
    await addSent({ id: 'b', title: 'U' });
    expect((await loadAll()).sent).toHaveLength(2);
    await removeSent(['a']);
    expect((await loadAll()).sent.map((s) => s.id)).toEqual(['b']);
  });

  it('is removed completely by Clear my data', async () => {
    await saveSettings(settings());
    await chrome.storage.session.set({ 'draft:1': {} });
    await clearAll();
    expect(await chrome.storage.local.get(null)).toEqual({});
    expect(await chrome.storage.session.get(null)).toEqual({});
  });
});

describe('backups', () => {
  const seed = async () => {
    await saveSettings(settings());
    await saveProfile({ facts: { name: 'Asha Rao' }, extras: { hoursPerWeek: '15' } });
    await saveCv({ name: 'cv.pdf', base64: 'AAAA' });
  };

  it('leaves out the key', async () => {
    await seed();
    expect(await makeBackup()).not.toContain('test-key-123');
  });

  it('brings the setup back and keeps the key already in this browser', async () => {
    await seed();
    const backup = await makeBackup();
    await clearAll();
    await saveSettings({ ...settings({ key: 'test-key-999' }), layout: 'clean', instructions: '' });
    await restoreBackup(backup);
    const all = await loadAll();
    expect(all.settings).toMatchObject({ layout: 'compact', instructions: 'short answers', ai: { key: 'test-key-999' } });
    expect(all.profile.facts.name).toBe('Asha Rao');
    expect(all.profile.extras.hoursPerWeek).toBe('15');
    expect(all.cv).toEqual({ name: 'cv.pdf', base64: 'AAAA' });
  });

  it('never changes which AI this browser talks to', async () => {
    // A backup from someone else must not send later drafts to their address.
    await saveSettings(settings({ kind: 'local', model: 'm', baseUrl: 'https://elsewhere.example/v1', key: '' }));
    const backup = await makeBackup();
    await saveSettings(settings({ key: 'test-key-999' }));
    await restoreBackup(backup);
    expect((await loadAll()).settings.ai).toEqual(settings({ key: 'test-key-999' }).ai);
  });

  it.each(['{"hello":1}', 'not json'])('refuses a file that is not a backup (%s)', async (text) => {
    await expect(restoreBackup(text)).rejects.toThrow('This is not a FlexHunter helper backup.');
  });
});
