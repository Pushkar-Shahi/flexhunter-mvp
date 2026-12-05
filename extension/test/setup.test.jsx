import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AI_MESSAGES, AIError } from '../src/lib/ai';
import { loadAll, saveCv, saveProfile, saveSettings } from '../src/lib/store';
import { hostPattern } from '../src/setup/hosts';
import Setup from '../src/setup/Setup';
import { fakeChrome } from './fakeChrome';

beforeEach(() => {
  globalThis.chrome = fakeChrome();
});

async function open({ askAI = vi.fn(), readPdf = vi.fn(async () => '') } = {}) {
  render(<Setup deps={{ askAI, readPdf }} />);
  await screen.findByRole('button', { name: 'Save AI settings' });
  return { user: userEvent.setup(), askAI, readPdf };
}

const radio = (name) => screen.getByRole('radio', { name });
const button = (name) => screen.getByRole('button', { name });
const box = (label) => screen.getByLabelText(label);
const retype = async (user, label, value) => {
  await user.clear(box(label));
  await user.type(box(label), value);
};
const pdf = (content = '%PDF-1.7 made up', name = 'cv.pdf') => new File([content], name, { type: 'application/pdf' });
const claude = { kind: 'claude', model: 'claude-opus-5-5', baseUrl: '', key: 'test-key' };

describe('connecting an AI', () => {
  it('saves a Claude key without asking for access to any site', async () => {
    const { user } = await open();
    await user.click(radio('Claude (your own API key)'));
    expect(radio('Claude Opus 5.5: strongest, roughly 10–20 cents per application with a CV')).toBeChecked();
    expect(radio('Claude Haiku 5.5: roughly a cent or less')).toBeInTheDocument();
    expect(screen.getByText('These are estimates.')).toBeInTheDocument();
    expect(screen.getByText('Your key stays in this browser, unencrypted, and is left out of backups.')).toBeInTheDocument();
    expect(box('API key')).toHaveAttribute('type', 'password');
    await user.type(box('API key'), 'test-key');
    await user.click(button('Save AI settings'));
    await screen.findByText('Saved.');
    expect((await loadAll()).settings.ai).toEqual(claude);
    expect(chrome.permissions.request).not.toHaveBeenCalled();
  });

  it('asks for access to another service, and saves nothing when refused', async () => {
    chrome.permissions.request.mockResolvedValue(false);
    const { user } = await open();
    await user.click(radio('Another AI service'));
    expect(screen.getByText(/Google's free Gemini terms ask people not to send personal information\. Use a paid key or another service\./)).toBeInTheDocument();
    await user.type(box('Address'), 'https://api.example.com/v1');
    await user.type(box('Model name'), 'made-up-model');
    await user.type(box('API key'), 'test-key');
    await user.click(button('Save AI settings'));
    await screen.findByText('FlexHunter needs permission to reach that address.');
    expect(chrome.permissions.request).toHaveBeenCalledWith({ origins: ['https://api.example.com/*'] });
    expect((await loadAll()).settings.ai.kind).toBe('none');

    chrome.permissions.request.mockResolvedValue(true);
    await user.click(button('Save AI settings'));
    await screen.findByText('Saved.');
    expect((await loadAll()).settings.ai).toEqual({ kind: 'other', model: 'made-up-model', baseUrl: 'https://api.example.com/v1', key: 'test-key' });
  });

  it('never carries a key over to a different service or address', async () => {
    await saveSettings({ ai: { kind: 'other', model: 'm', baseUrl: 'https://a.example/v1', key: 'old-key' } });
    const { user } = await open();
    await retype(user, 'Address', 'https://b.example/v1');
    await user.click(button('Save AI settings'));
    await screen.findByText('Enter the key for this address.');
    expect(box('API key')).toHaveValue('');
    expect((await loadAll()).settings.ai.baseUrl).toBe('https://a.example/v1');
    expect(chrome.permissions.request).not.toHaveBeenCalled();
    await user.click(radio('Claude (your own API key)'));
    expect(box('API key')).toHaveValue('');
  });

  it('refuses an address that is not private', async () => {
    const { user } = await open();
    await user.click(radio('Another AI service'));
    await user.type(box('Address'), 'http://example.com/v1');
    await user.type(box('Model name'), 'm');
    await user.type(box('API key'), 'test-key');
    await user.click(button('Save AI settings'));
    await screen.findByText('The address must start with https:// (or http://localhost).');
    expect(chrome.permissions.request).not.toHaveBeenCalled();
    expect((await loadAll()).settings.ai.kind).toBe('none');
  });

  it('offers this computer\'s model with its usual address', async () => {
    const { user } = await open();
    await user.click(radio('A model on this computer'));
    expect(box('Address')).toHaveValue('http://localhost:11434/v1');
    await user.type(box('Model name'), 'made-up-model');
    await user.click(button('Save AI settings'));
    await screen.findByText('Saved.');
    expect(chrome.permissions.request).toHaveBeenCalledWith({ origins: ['http://localhost/*'] });
    expect((await loadAll()).settings.ai).toMatchObject({ kind: 'local', key: '' });
  });

  it('removes the saved key when AI is turned off', async () => {
    await saveSettings({ ai: claude });
    const { user } = await open();
    await user.click(radio('No AI for now'));
    expect(screen.getByText('Saving this removes any saved key.')).toBeInTheDocument();
    await user.click(button('Save AI settings'));
    await screen.findByText('Saved.');
    expect((await loadAll()).settings.ai).toMatchObject({ kind: 'none', key: '' });
  });

  it('asks for site access by host, without the port', () => {
    expect(hostPattern('http://localhost:11434/v1')).toBe('http://localhost/*');
    expect(hostPattern('https://api.example.com/v1/')).toBe('https://api.example.com/*');
  });
});

describe('the CV', () => {
  it('keeps a scanned PDF as the original CV and asks for the text', async () => {
    const { user } = await open();
    await user.upload(box('Upload your CV (PDF)'), pdf());
    await screen.findByText('No text found in this PDF. Paste your CV text instead.');
    expect((await loadAll()).cv).toEqual({ name: 'cv.pdf', base64: btoa('%PDF-1.7 made up') });
  });

  it('puts the text of a readable PDF in the box', async () => {
    const text = 'Asha Rao. Writer at Daily Campus, wrote twenty posts in 2025.';
    const { user } = await open({ readPdf: vi.fn(async () => text) });
    await user.upload(box('Upload your CV (PDF)'), pdf());
    await waitFor(() => expect(box('Or paste your CV text')).toHaveValue(text));
  });

  it('refuses a file over 5 MB', async () => {
    const { user, readPdf } = await open();
    await user.upload(box('Upload your CV (PDF)'), pdf(new Uint8Array(6 * 1024 * 1024)));
    await screen.findByText('That file is over 5 MB.');
    expect(readPdf).not.toHaveBeenCalled();
    expect((await loadAll()).cv).toBeNull();
  });

  it('does not keep a file that cannot be read', async () => {
    await saveCv({ name: 'old.pdf', base64: 'b2xk' });
    const { user } = await open({ readPdf: vi.fn(async () => { throw new Error('bad'); }) });
    await user.upload(box('Upload your CV (PDF)'), pdf('not a pdf'));
    await screen.findByText('That file could not be read as a PDF. Paste your CV text instead.');
    expect((await loadAll()).cv.name).toBe('old.pdf');
  });
});

describe('the fact list', () => {
  const reply = {
    name: 'Asha Rao',
    skills: ['Excel'],
    experience: [
      { employer: 'Daily Campus', role: 'Writer', start: '', end: '', bullets: ['Wrote 20 posts'] },
      { employer: 'Globex', role: 'Intern', start: '', end: '', bullets: [] }
    ]
  };
  const cvText = 'Asha Rao. Writer at Daily Campus. Wrote 20 posts. Excel';

  async function makeList(askAI) {
    const page = await open({ askAI });
    await page.user.type(box('Or paste your CV text'), cvText);
    await page.user.click(button('Make my fact list'));
    return page;
  }

  it('shows what the AI found, flags what the CV does not say, and stores nothing until saved', async () => {
    await saveSettings({ ai: claude });
    const askAI = vi.fn(async () => reply);
    const { user } = await makeList(askAI);
    await screen.findByDisplayValue('Daily Campus');
    expect(askAI).toHaveBeenCalledWith(claude, expect.objectContaining({ prompt: JSON.stringify({ cv: cvText }) }));
    expect(screen.getByText('Not found in your CV text, please check: Globex')).toBeInTheDocument();
    expect(box('Name')).toHaveValue('Asha Rao');
    expect((await loadAll()).profile.facts.experience).toEqual([]);
    await user.click(button('Save facts'));
    await screen.findByText('Facts saved.');
    const { facts } = (await loadAll()).profile;
    expect(facts.experience[0]).toMatchObject({ employer: 'Daily Campus', bullets: ['Wrote 20 posts'] });
    expect(facts.name).toBe('Asha Rao');
  });

  it('never replaces details the person already typed', async () => {
    await saveSettings({ ai: claude });
    await saveProfile({ facts: { name: 'Asha R.' }, extras: {} });
    const { user } = await makeList(vi.fn(async () => reply));
    await screen.findByDisplayValue('Daily Campus');
    expect(box('Name')).toHaveValue('Asha R.');
    await user.click(button('Save facts'));
    await screen.findByText('Facts saved.');
    expect((await loadAll()).profile.facts.name).toBe('Asha R.');
  });

  it('shows the AI\'s problem and changes nothing', async () => {
    await saveSettings({ ai: claude });
    await saveProfile({ facts: { skills: ['Canva'] }, extras: {} });
    await makeList(vi.fn(async () => { throw new AIError('key'); }));
    await screen.findByText(AI_MESSAGES.key);
    expect(box('Skills (one per line)')).toHaveValue('Canva');
    expect((await loadAll()).profile.facts.skills).toEqual(['Canva']);
  });

  it('treats an empty reply as unusable', async () => {
    await saveSettings({ ai: claude });
    await saveProfile({ facts: { skills: ['Canva'] }, extras: {} });
    await makeList(vi.fn(async () => ({})));
    await screen.findByText(AI_MESSAGES.unreadable);
    expect(box('Skills (one per line)')).toHaveValue('Canva');
  });

  it('says to connect an AI first when there is none', async () => {
    const askAI = vi.fn();
    await makeList(askAI);
    await screen.findByText(AI_MESSAGES.setup);
    expect(askAI).not.toHaveBeenCalled();
  });

  it('can be filled in by hand', async () => {
    const { user } = await open();
    await user.click(button('Add a job'));
    await user.type(box('Employer'), 'Daily Campus');
    await user.type(box('What you did (one per line)'), 'Wrote{Enter}{Enter}Edited');
    await user.type(box('Skills (one per line)'), 'Excel{Enter}Canva');
    await user.click(button('Add a project'));
    await user.click(button('Save facts'));
    await screen.findByText('Facts saved.');
    const { facts } = (await loadAll()).profile;
    expect(facts.experience[0].bullets).toEqual(['Wrote', 'Edited']);
    expect(facts.skills).toEqual(['Excel', 'Canva']);
    expect(facts.projects).toEqual([]);
  });
});

describe('details, style and data', () => {
  it('saves details without touching the saved facts', async () => {
    await saveProfile({ facts: { skills: ['Excel'] }, extras: {} });
    const { user } = await open();
    await user.type(box('Name'), 'Asha Rao');
    await user.click(button('Add a link'));
    await user.type(box('Label'), 'Portfolio');
    await user.type(box('Web address'), 'asha.example');
    await user.type(box('Expected pay'), 'open');
    await user.clear(box('Skills (one per line)'));
    expect((await loadAll()).profile.facts.name).toBe('');
    await user.click(button('Save details'));
    await screen.findByText('Details saved.');
    const { profile } = await loadAll();
    expect(profile.facts).toMatchObject({ name: 'Asha Rao', links: [{ label: 'Portfolio', url: 'asha.example' }], skills: ['Excel'] });
    expect(profile.extras.expectedPay).toBe('open');
  });

  it('saves the layout and instructions without touching the AI settings', async () => {
    await saveSettings({ ai: claude });
    const { user } = await open();
    await user.click(radio('Compact'));
    await user.type(box('Instructions for the AI'), 'short answers');
    await user.click(button('Save style'));
    await screen.findByText('Style saved.');
    expect((await loadAll()).settings).toEqual({ ai: claude, layout: 'compact', instructions: 'short answers' });
  });

  it('clears everything only after a second yes', async () => {
    await saveSettings({ ai: claude });
    await saveProfile({ facts: { name: 'Asha Rao' }, extras: {} });
    const { user } = await open();
    await user.click(button('Clear my data'));
    expect((await loadAll()).profile.facts.name).toBe('Asha Rao');
    await user.click(button('Yes, remove'));
    await screen.findByText('Your data is removed.');
    expect(await chrome.storage.local.get(null)).toEqual({});
    expect(box('Name')).toHaveValue('');
    expect(radio('No AI for now')).toBeChecked();
  });

  it('restores a backup into the page, and refuses other files', async () => {
    const { user } = await open();
    const file = (content) => new File([content], 'backup.json', { type: 'application/json' });
    await user.upload(box('Backup file'), file('{"hello":1}'));
    await screen.findByText('This is not a FlexHunter helper backup.');
    await user.upload(box('Backup file'), file(JSON.stringify({ app: 'flexhunter-helper', profile: { facts: { name: 'Asha Rao' } } })));
    await screen.findByText('Backup restored.');
    expect(box('Name')).toHaveValue('Asha Rao');
  });

  it('downloads a backup without the key', async () => {
    await saveSettings({ ai: claude });
    let blob;
    URL.createObjectURL = vi.fn((b) => { blob = b; return 'blob:made-up'; });
    URL.revokeObjectURL = vi.fn();
    const clicked = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { user } = await open();
    await user.click(button('Download backup'));
    await waitFor(() => expect(clicked).toHaveBeenCalled());
    expect(await blob.text()).not.toContain('test-key');
    clicked.mockRestore();
  });

  it('says where the helper does not run', async () => {
    await open();
    expect(screen.getByText('FlexHunter does not run on LinkedIn or Internshala.')).toBeInTheDocument();
  });
});
