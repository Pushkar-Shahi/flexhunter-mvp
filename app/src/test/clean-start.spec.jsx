import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { buildDraft } from '../lib/drafts';

const applied = [{ id: 'app-1', title: 'Writer', company: 'Acme', status: 'applied', pill: '' }];

describe('a clean start with nothing pretend', () => {
  let user;
  const nav = (name) => user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: new RegExp(`^${name}`) }));

  beforeEach(() => {
    user = userEvent.setup();
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ fetchedAt: null, jobs: [] }) }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('starts a new visitor empty', () => {
    render(<App />);
    expect(screen.queryAllByRole('button', { pressed: true, name: /AM|PM/ })).toHaveLength(0);
    expect(JSON.parse(localStorage.getItem('flexhunter_exact_apps'))).toEqual([]);
    expect(JSON.parse(localStorage.getItem('flexhunter_schedule'))).toEqual({});
    expect(document.body.textContent).not.toMatch(/Tanmay|MSOT|resume_2026|Resume|Weekends only/);
    expect(screen.getByLabelText('Your name')).toHaveValue('');
    expect(screen.getByLabelText('Portfolio link (optional)')).toHaveValue('');
  });

  it('keeps what a returning browser has', () => {
    localStorage.setItem('flexhunter_exact_apps', JSON.stringify(applied));
    localStorage.setItem('flexhunter_schedule', JSON.stringify({ 'Mon-9 AM': { blocked: true } }));
    render(<App />);
    expect(JSON.parse(localStorage.getItem('flexhunter_exact_apps'))).toEqual(applied);
    expect(screen.getByRole('button', { name: 'Mon 9 AM' })).toHaveAttribute('aria-pressed', 'true');
  });

  it.each(['applied', 'interview', 'offers', 'rejected'])('drafts %s with only what was entered', (status) => {
    const { body } = buildDraft({ ...applied[0], status }, { name: '', portfolio: '' });
    expect(body.startsWith('Dear Acme team,')).toBe(true);
    expect(body.endsWith('Regards,\n[Your name]')).toBe(true);
    expect(body).not.toMatch(/\d|Tanmay|MSOT|behance|afternoon|attached|accept/i);
  });

  it('signs with the name and portfolio given', () => {
    const { subject, body } = buildDraft(applied[0], { name: 'Asha', portfolio: 'https://asha.example' });
    expect(subject).toBe('Following up: Writer application — Asha');
    expect(body.endsWith('Regards,\nAsha\nhttps://asha.example')).toBe(true);
  });

  it('never uses the old built-in portfolio', async () => {
    localStorage.setItem('flexhunter_portfolio_link', 'https://behance.net/tanmay-portfolio');
    localStorage.setItem('flexhunter_exact_apps', JSON.stringify(applied));
    render(<App />);
    expect(screen.getByLabelText('Portfolio link (optional)')).toHaveValue('');
    await nav('Tracker');
    await user.click(screen.getByRole('button', { name: 'Draft Follow-Up Email' }));
    expect(document.body.textContent).not.toMatch(/behance/);
  });

  it('signs drafts with the entered name', async () => {
    localStorage.setItem('flexhunter_exact_apps', JSON.stringify(applied));
    render(<App />);
    await user.type(screen.getByLabelText('Your name'), 'Asha');
    await nav('Tracker');
    await user.click(screen.getByRole('button', { name: 'Draft Follow-Up Email' }));
    expect(screen.getByRole('textbox', { name: 'Email message' }).value).toContain('Regards,\nAsha');
  });

  it('says copied only when the copy worked', async () => {
    localStorage.setItem('flexhunter_exact_apps', JSON.stringify(applied));
    render(<App />);
    await nav('Tracker');
    await user.click(screen.getByRole('button', { name: 'Draft Follow-Up Email' }));
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('denied'));
    await user.click(screen.getByRole('button', { name: 'Copy email and subject' }));
    expect(await screen.findByText("Couldn't copy. Select the text and copy it.")).toBeInTheDocument();
    expect(screen.queryByText('Copied')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Copy email and subject' }));
    expect(await screen.findByText('Copied')).toBeInTheDocument();
  });
});
