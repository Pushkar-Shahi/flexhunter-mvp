import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AI_MESSAGES, AIError } from '../src/lib/ai';
import { MissingGlyphError } from '../src/lib/cvPdf';
import { loadAll, saveCv, saveProfile, saveSettings } from '../src/lib/store';
import Panel from '../src/panel/Panel';
import { fakeChrome } from './fakeChrome';

const CHANGED = 'This page changed. Click the FlexHunter icon to read it again.';
const URL_ = 'https://jobs.example/apply';
const field = (id, label, extra = {}) => ({ id, label, kind: 'text', options: [], required: false, current: [], maxLength: null, ...extra });
const claude = { kind: 'claude', model: 'claude-opus-5-5', baseUrl: '', key: 'test-key' };
const facts = {
  name: 'Asha Rao', email: 'asha@mail.example', city: 'Pune', skills: ['Excel'],
  experience: [{ employer: 'Daily Campus', role: 'Writer', start: '2025', end: '2025', bullets: ['Wrote 20 posts'] }]
};
const answers = {
  answers: [
    { id: 'f1', values: ['Asha Rao'] },
    { id: 'f2', values: ['Pune'] },
    { id: 'f4', values: ['yes'] }
  ]
};
const cvReply = (over = {}) => ({
  summary: 'Writer.', skills: ['Excel'], projects: [], education: [],
  experience: [{ ref: 0, bullets: [{ from: 0, text: 'Wrote 20 posts' }] }],
  ...over
});

let site;
beforeEach(() => {
  globalThis.chrome = fakeChrome();
  site = {
    pageKey: 'k1',
    page: {
      fields: [
        field('f1', 'Full name', { required: true }),
        field('f2', 'City', { current: ['Mumbai'] }),
        field('f3', 'Expected pay'),
        field('f4', 'Remote?', { kind: 'radio', options: ['Yes', 'No'] })
      ],
      skipped: [{ label: 'Gender', reason: 'personal' }],
      uploads: [
        { id: 'u1', label: 'Resume', isCv: true, accept: '.pdf', current: '' },
        { id: 'u2', label: 'Cover letter', isCv: false, accept: '', current: '' }
      ],
      frames: [],
      job: { title: 'Content Intern', company: 'Acme', text: 'Write posts.' }
    },
    fill: (writes) => ({ ok: true, results: writes.map((w) => ({ id: w.id, ok: true })) }),
    attach: () => ({ ok: true })
  };
  chrome.tabs.sendMessage.mockImplementation(async (tabId, message) => {
    if (message.type === 'fh:ping') return { ok: true, pageKey: site.pageKey };
    if (message.type === 'fh:read') return { ok: true, pageKey: site.pageKey, url: URL_, page: structuredClone(site.page) };
    if (message.type === 'fh:fill') return site.fill(message.writes);
    return site.attach(message);
  });
});

const click = (state = 'ready', extra = {}) => chrome.storage.session.set({ 'tab:7': { state, url: URL_, at: Math.random(), ...extra } });

async function open({ state = 'ready', record = {}, ai = claude, cv = null, saved = facts, askAI, renderCv } = {}) {
  await saveProfile({ facts: saved, extras: {} });
  await saveSettings({ ai });
  if (cv) await saveCv(cv);
  if (state) await click(state, record);
  const deps = {
    askAI: askAI ?? vi.fn(async (_, request) => (request.schema.properties.answers ? answers : cvReply())),
    renderCv: renderCv ?? vi.fn(async () => new TextEncoder().encode('%PDF')),
    loadFonts: vi.fn(async () => ({}))
  };
  const user = userEvent.setup();
  const view = render(<Panel tabId={7} deps={deps} />);
  return { user, deps, view };
}

const sent = (type) => chrome.tabs.sendMessage.mock.calls.map((call) => call[1]).filter((m) => m.type === type);
const button = (name) => screen.getByRole('button', { name });
const press = async (user, name) => user.click(await screen.findByRole('button', { name }));
const tick = (name) => screen.getByRole('checkbox', { name });
const textbox = (name) => screen.queryByRole('textbox', { name });
const draft = async (user) => {
  await press(user, 'Draft answers');
  await screen.findByRole('textbox', { name: 'Full name' });
};
const fit = async (user) => {
  await press(user, 'Fit my CV to this job');
  await screen.findByRole('button', { name: 'Use this CV' });
};
const approve = async (user) => {
  await press(user, 'Use this CV');
  await screen.findByText('tailored CV, approved');
};

describe('before a page can be read', () => {
  it('asks for the icon to be clicked', async () => {
    await open({ state: null });
    await screen.findByText('Click the FlexHunter icon on the page you want to fill.');
  });

  it.each(['LinkedIn', 'Internshala'])('stays off %s', async (name) => {
    await open({ state: 'blocked', record: { site: name } });
    await screen.findByText(`FlexHunter does not run on ${name}.`);
    expect(screen.queryByText(/terms restrict|Indeed|Wellfound/)).toBeNull();
    expect(chrome.tabs.sendMessage).not.toHaveBeenCalled();
  });

  it('says when a page cannot be read', async () => {
    await open({ state: 'cannot' });
    await screen.findByText('FlexHunter cannot read this page.');
  });

  it('asks for setup first', async () => {
    const { user } = await open({ saved: {} });
    await screen.findByText('Set up FlexHunter first');
    await user.click(button('Open setup'));
    expect(chrome.runtime.openOptionsPage).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Draft answers' })).toBeNull();
  });
});

describe('reading and drafting', () => {
  it('reads once and asks the AI only when told to', async () => {
    const { deps } = await open();
    await screen.findByText('Full name *');
    expect(screen.getByText('FlexHunter · Content Intern, Acme')).toBeInTheDocument();
    expect(screen.getByText('4 fields found')).toBeInTheDocument();
    expect(screen.getByText('Check the page, then press Submit yourself.')).toBeInTheDocument();
    expect(sent('fh:read')).toHaveLength(1);
    expect(deps.askAI).not.toHaveBeenCalled();
  });

  it('ticks good answers, but not filled-in or unanswered fields', async () => {
    const { user } = await open();
    await draft(user);
    expect(tick('Fill Full name')).toBeChecked();
    expect(tick('Fill City')).not.toBeChecked();
    expect(screen.getByText('On the page now: Mumbai')).toBeInTheDocument();
    expect(tick('Fill Expected pay')).not.toBeChecked();
    expect(screen.getByText('blank: not in your setup')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Remote?' })).toHaveValue('Yes');
    // A bare "Yes" is never backed by the setup, so the person ticks it themselves.
    expect(tick('Fill Remote?')).not.toBeChecked();
  });

  it('fills only the ticked rows, with the person\'s edits', async () => {
    const { user } = await open();
    await draft(user);
    await user.clear(textbox('Full name'));
    await user.type(textbox('Full name'), 'Asha R.');
    await user.type(textbox('City'), ' West');
    await user.type(textbox('Expected pay'), 'open');
    await user.click(tick('Fill Expected pay'));
    await user.click(tick('Fill Remote?'));
    await user.click(tick('Attach CV to Resume'));
    await user.click(button('Fill ticked fields'));
    await waitFor(() => expect(sent('fh:fill')).toHaveLength(1));
    expect(sent('fh:fill')[0]).toEqual({
      type: 'fh:fill', pageKey: 'k1',
      writes: [{ id: 'f1', values: ['Asha R.'] }, { id: 'f4', values: ['Yes'] }]
    });
    expect(await screen.findAllByText('Filled')).toHaveLength(2);
    expect(sent('fh:attach')).toHaveLength(0);
  });

  it('says why a field was not filled', async () => {
    site.fill = () => ({ ok: true, results: [{ id: 'f1', ok: false, reason: 'changed' }, { id: 'f4', ok: false, reason: 'nochoice' }] });
    const { user } = await open();
    await draft(user);
    await user.click(button('Fill ticked fields'));
    await screen.findByText('You changed this on the page, so it was left alone.');
    expect(screen.getByText('That choice is not offered.')).toBeInTheDocument();
  });

  it('sends the job text the person pasted', async () => {
    const { user, deps } = await open();
    await screen.findByText('Full name *');
    await user.clear(textbox('Job text'));
    await user.type(textbox('Job text'), 'A better description');
    await draft(user);
    expect(JSON.parse(deps.askAI.mock.calls[0][1].prompt).job.text).toBe('A better description');
  });

  it('shows the AI\'s problem and fills nothing', async () => {
    const { user } = await open({ askAI: vi.fn(async () => { throw new AIError('credit'); }) });
    await press(user, 'Draft answers');
    await screen.findByText(AI_MESSAGES.credit);
    expect(sent('fh:fill')).toHaveLength(0);
  });

  it('throws away a reply that arrives after the page was read again', async () => {
    let reply;
    const askAI = vi.fn(() => new Promise((resolve) => { reply = resolve; }));
    const { user } = await open({ askAI });
    await press(user, 'Draft answers');
    await user.click(button('Read again'));
    await waitFor(() => expect(sent('fh:read')).toHaveLength(2));
    await act(async () => reply(answers));
    expect(textbox('Full name')).toBeNull();
    expect(button('Draft answers')).toBeEnabled();
  });

  it('keeps the drafts when the panel is opened again on the same page', async () => {
    const { user, deps, view } = await open();
    await draft(user);
    view.unmount();
    render(<Panel tabId={7} deps={deps} />);
    expect(await screen.findByRole('textbox', { name: 'Full name' })).toHaveValue('Asha Rao');
    await act(() => click());
    expect(textbox('Full name')).toHaveValue('Asha Rao');
    expect(deps.askAI).toHaveBeenCalledTimes(1);
    expect(sent('fh:read')).toHaveLength(1);
  });

  it('reads afresh after a click on a new page', async () => {
    const { user } = await open();
    await draft(user);
    await fit(user);
    await approve(user);
    site.pageKey = 'k2';
    site.page.job = { title: 'Designer', company: 'Globex', text: 'Draw.' };
    await act(() => click());
    await screen.findByText('FlexHunter · Designer, Globex');
    expect(textbox('Full name')).toBeNull();
    // A CV fitted to one job is not carried to another.
    expect(screen.getByText('no CV chosen yet')).toBeInTheDocument();
  });

  it.each([
    ['says it is a new page', () => ({ ok: false, reason: 'newpage' })],
    ['has gone', () => { throw new Error('no receiver'); }]
  ])('asks for another click when the page %s', async (_, fill) => {
    site.fill = fill;
    const { user } = await open();
    await draft(user);
    await user.click(button('Fill ticked fields'));
    await screen.findByText(CHANGED);
    expect(screen.queryByRole('button', { name: 'Fill ticked fields' })).toBeNull();
  });
});

describe('what is left to the person', () => {
  it('lists screened questions and other uploads', async () => {
    await open();
    const list = (await screen.findByText('You fill these yourself')).parentElement;
    expect(within(list).getByText('Gender (personal question)')).toBeInTheDocument();
    expect(within(list).getByText('Cover letter (upload)')).toBeInTheDocument();
  });

  it('offers to open a form it cannot reach in its own tab', async () => {
    site.page = { ...site.page, fields: [], uploads: [], skipped: [], frames: ['https://forms.example/embed'] };
    const { user } = await open();
    await screen.findByText('The form is inside a frame FlexHunter cannot reach.');
    await user.click(button('Open the form in its own tab'));
    expect(chrome.tabs.create).toHaveBeenCalledWith({ url: 'https://forms.example/embed' });
  });

  it('offers the framed form even when the page has a search box of its own', async () => {
    site.page = { ...site.page, fields: [field('f9', 'Search jobs')], uploads: [], skipped: [], frames: ['https://forms.example/embed'] };
    const { user } = await open();
    await screen.findByText('The form is inside a frame FlexHunter cannot reach.');
    await user.click(button('Open the form in its own tab'));
    expect(chrome.tabs.create).toHaveBeenCalledWith({ url: 'https://forms.example/embed' });
  });

  it('says when there are no fields', async () => {
    site.page = { ...site.page, fields: [], uploads: [], skipped: [] };
    await open();
    await screen.findByText('No form fields found on this page.');
  });
});

describe('the CV', () => {
  it('is not attached until it is approved', async () => {
    const { user, deps } = await open();
    await screen.findByText('Full name *');
    expect(tick('Attach CV to Resume')).toBeChecked();
    await user.click(button('Fill ticked fields'));
    await screen.findByText('Approve the CV before it can be attached.');
    await fit(user);
    expect(screen.getByText('tailored CV, not yet approved')).toBeInTheDocument();
    await user.click(button('Fill ticked fields'));
    expect(sent('fh:attach')).toHaveLength(0);
    await approve(user);
    expect(deps.renderCv).toHaveBeenCalledWith(expect.objectContaining({ layout: 'clean' }));
    await user.click(button('Fill ticked fields'));
    await waitFor(() => expect(sent('fh:attach')).toHaveLength(1));
    expect(sent('fh:attach')[0]).toEqual({
      type: 'fh:attach', pageKey: 'k1', id: 'u1', file: { name: 'Asha Rao - CV - Acme.pdf', base64: btoa('%PDF') }
    });
  });

  it('leaves alone a file the person already attached on the page', async () => {
    site.page.uploads[0].current = 'MyResume.pdf';
    const original = { name: 'my.pdf', base64: btoa('original') };
    const { user } = await open({ cv: original });
    await screen.findByText('On the page now: MyResume.pdf');
    expect(tick('Attach CV to Resume')).not.toBeChecked();
    await press(user, 'Use my original');
    await user.click(button('Fill ticked fields'));
    expect(sent('fh:attach')).toHaveLength(0);
  });

  it('lists the changes and cannot be used while it claims something new', async () => {
    const askAI = vi.fn(async () => cvReply({ skills: ['Excel', 'Kubernetes'] }));
    const { user } = await open({ askAI });
    await fit(user);
    expect(screen.getByText(/“Kubernetes” is not one of your skills/)).toBeInTheDocument();
    expect(button('Use this CV')).toBeDisabled();
    await user.click(button('Remove'));
    expect(button('Use this CV')).toBeEnabled();
  });

  it('can have a claim added to the facts instead', async () => {
    const askAI = vi.fn(async () => cvReply({ skills: ['Excel', 'Kubernetes'] }));
    const { user } = await open({ askAI });
    await fit(user);
    await user.click(button('It is true, add to my facts'));
    await waitFor(() => expect(button('Use this CV')).toBeEnabled());
    expect((await loadAll()).profile.facts.skills).toEqual(['Excel', 'Kubernetes']);
  });

  it('loses its approval after any edit', async () => {
    const { user } = await open();
    await fit(user);
    await approve(user);
    await user.click(button('Edit'));
    await user.type(textbox('Summary'), ' Keen.');
    expect(screen.getByText('tailored CV, not yet approved')).toBeInTheDocument();
    await user.click(button('Fill ticked fields'));
    await screen.findByText('Approve the CV before it can be attached.');
    expect(sent('fh:attach')).toHaveLength(0);
  });

  it('keeps an approved CV when the page is read again', async () => {
    const { user } = await open();
    await draft(user);
    await fit(user);
    await approve(user);
    await user.click(button('Read again'));
    await waitFor(() => expect(textbox('Full name')).toBeNull());
    expect(screen.getByText('tailored CV, approved')).toBeInTheDocument();
  });

  it('is fitted again after the facts change in setup', async () => {
    const { user } = await open();
    await fit(user);
    await act(() => saveProfile({ facts: { ...facts, experience: [] }, extras: {} }));
    await screen.findByText('Your facts changed. Fit your CV again.');
    expect(screen.queryByRole('button', { name: 'Use this CV' })).toBeNull();
  });

  it('is not made when the font cannot show a character', async () => {
    const renderCv = vi.fn(async () => { throw new MissingGlyphError(['आ']); });
    const { user } = await open({ renderCv });
    await fit(user);
    await user.click(button('Use this CV'));
    await screen.findByText('The CV font cannot show: आ');
    expect(screen.getByText('tailored CV, not yet approved')).toBeInTheDocument();
    await user.click(button('Fill ticked fields'));
    expect(sent('fh:attach')).toHaveLength(0);
  });

  it('keeps CV files out of the browser\'s small session store', async () => {
    const original = { name: 'my.pdf', base64: btoa('original-bytes') };
    const { user } = await open({ cv: original });
    await fit(user);
    await approve(user);
    const session = async () => JSON.stringify(await chrome.storage.session.get(null));
    await waitFor(async () => expect(await session()).toContain('"mode":"tailored"'));
    expect(await session()).not.toContain(btoa('%PDF'));
    await user.click(button('Use my original'));
    await waitFor(async () => expect(await session()).toContain('"mode":"original"'));
    expect(await session()).not.toContain(original.base64);
  });

  it('still attaches the original, and asks to approve a fitted CV again, after the panel is reopened', async () => {
    const original = { name: 'my.pdf', base64: btoa('original-bytes') };
    const { user, deps, view } = await open({ cv: original });
    await press(user, 'Use my original');
    await screen.findByText('your original CV');
    view.unmount();
    const second = render(<Panel tabId={7} deps={deps} />);
    await screen.findByText('your original CV');
    await user.click(button('Fill ticked fields'));
    await waitFor(() => expect(sent('fh:attach')).toHaveLength(1));
    expect(sent('fh:attach')[0].file).toEqual(original);

    await fit(user);
    await approve(user);
    second.unmount();
    render(<Panel tabId={7} deps={deps} />);
    await screen.findByText('tailored CV, not yet approved');
  });

  it('can be the original instead', async () => {
    const original = { name: 'my.pdf', base64: btoa('original') };
    const { user, deps } = await open({ cv: original });
    await press(user, 'Use my original');
    await screen.findByText('your original CV');
    await user.click(button('Fill ticked fields'));
    await waitFor(() => expect(sent('fh:attach')).toHaveLength(1));
    expect(sent('fh:attach')[0].file).toEqual(original);
    expect(deps.renderCv).not.toHaveBeenCalled();
  });

  it('asks for an upload in setup when there is no original', async () => {
    const { user } = await open();
    await press(user, 'Use my original');
    await screen.findByText('Upload your CV in setup first.');
  });

  it('can be downloaded when the site refuses it', async () => {
    site.attach = () => ({ ok: false, reason: 'refused' });
    const { user } = await open({ cv: { name: 'my.pdf', base64: btoa('original') } });
    await press(user, 'Use my original');
    await user.click(button('Fill ticked fields'));
    await screen.findByText('The site did not accept the file. Download it and upload it yourself.');
    URL.createObjectURL = vi.fn(() => 'blob:made-up');
    URL.revokeObjectURL = vi.fn();
    const clicked = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await user.click(button('Download CV'));
    expect(clicked).toHaveBeenCalled();
    clicked.mockRestore();
  });
});

describe('after filling', () => {
  it('records an application only when the person says so, and once', async () => {
    const { user } = await open();
    await draft(user);
    await user.click(button('Fill ticked fields'));
    await screen.findByText('Did you submit it?');
    expect((await loadAll()).sent).toEqual([]);
    await user.click(button('Not yet'));
    expect(screen.queryByText('Did you submit it?')).toBeNull();
    expect((await loadAll()).sent).toEqual([]);
    for (let i = 0; i < 2; i += 1) {
      await user.click(button('Fill ticked fields'));
      await press(user, 'Yes, I submitted');
      await screen.findByText('It will appear in your FlexHunter tracker the next time the website is open in this browser.');
    }
    const { sent: recorded } = await loadAll();
    expect(recorded).toEqual([
      { id: expect.any(String), title: 'Content Intern', company: 'Acme', applyLink: URL_, confirmedAt: expect.any(String) }
    ]);
  });
});

describe('without an AI', () => {
  it('offers saved details to copy and attaches the original CV', async () => {
    const original = { name: 'my.pdf', base64: btoa('original') };
    const { user, deps } = await open({ ai: { kind: 'none' }, cv: original });
    await screen.findByRole('button', { name: 'Copy Email' });
    const copied = vi.spyOn(navigator.clipboard, 'writeText');
    await user.click(button('Copy Email'));
    expect(copied).toHaveBeenCalledWith('asha@mail.example');
    expect(screen.queryByRole('button', { name: 'Draft answers' })).toBeNull();
    await user.click(button('Attach my CV'));
    await screen.findByText('Filled');
    expect(sent('fh:attach')[0]).toMatchObject({ pageKey: 'k1', id: 'u1', file: original });
    expect(screen.getByText('Did you submit it?')).toBeInTheDocument();
    expect(deps.askAI).not.toHaveBeenCalled();
  });
});
