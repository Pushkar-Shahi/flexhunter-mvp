import { forgetTab, openOnTab } from '../src/background';
import { blockedSite } from '../src/lib/sites';
import { fakeChrome } from './fakeChrome';

const stored = async (api) => (await api.storage.session.get('tab:7'))['tab:7'];

describe('clicking the icon', () => {
  it('opens the panel for the tab, then injects', async () => {
    const api = fakeChrome();
    const done = openOnTab({ id: 7, url: 'https://jobs.example.com/a' }, api);
    expect(api.sidePanel.setOptions).toHaveBeenCalledWith({ tabId: 7, path: 'panel.html?tab=7', enabled: true });
    expect(api.sidePanel.open).toHaveBeenCalledWith({ tabId: 7 });
    await done;
    expect(api.scripting.executeScript).toHaveBeenCalledWith({ target: { tabId: 7 }, files: ['page.js'] });
    expect(await stored(api)).toMatchObject({ state: 'ready', url: 'https://jobs.example.com/a' });
  });

  it('never injects on LinkedIn', async () => {
    const api = fakeChrome();
    await openOnTab({ id: 7, url: 'https://www.linkedin.com/jobs/view/1' }, api);
    expect(api.scripting.executeScript).not.toHaveBeenCalled();
    expect(await stored(api)).toMatchObject({ state: 'blocked', site: 'LinkedIn' });
  });

  it('says so when the page cannot be read', async () => {
    const api = fakeChrome();
    api.scripting.executeScript.mockRejectedValue(new Error('Cannot access contents of the page.'));
    await openOnTab({ id: 7, url: 'chrome://extensions' }, api);
    expect(await stored(api)).toMatchObject({ state: 'cannot' });
  });
});

describe('what the helper keeps about tabs', () => {
  it('still opens when other tabs\' drafts fill the session store', async () => {
    const api = fakeChrome({ sessionQuota: 2000 });
    await api.storage.session.set({ 'draft:1': 'x'.repeat(950), 'draft:2': 'x'.repeat(950) });
    await openOnTab({ id: 7, url: 'https://jobs.example.com/a' }, api);
    expect(await stored(api)).toMatchObject({ state: 'ready' });
  });

  it('forgets a tab once it is closed', async () => {
    const api = fakeChrome();
    await api.storage.session.set({ 'tab:7': { state: 'ready' }, 'draft:7': { pageKey: 'k' }, 'tab:8': { state: 'ready' } });
    await forgetTab(7, api);
    expect(Object.keys(await api.storage.session.get(null))).toEqual(['tab:8']);
  });
});

describe('sites the helper stays off', () => {
  it.each([
    ['https://www.linkedin.com/jobs/view/1', 'LinkedIn'],
    ['https://in.linkedin.com/x', 'LinkedIn'],
    ['https://internshala.com/', 'Internshala'],
    ['https://notlinkedin.com/', null],
    ['not a url', null]
  ])('%s', (url, site) => expect(blockedSite(url)).toBe(site));
});
