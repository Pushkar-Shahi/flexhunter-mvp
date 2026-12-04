import React from 'react';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

const job = (id, title) => ({
  id, source: 'feed', title, company: 'Acme', location: 'Remote (India)', isRemote: true,
  postedAt: '2026-12-01T00:00:00.000Z', expiresAt: '2999-01-01T00:00:00.000Z', applyLink: `https://${id}.example`,
  summary: 'Work.', categories: [], paid: null, payText: 'Pay not stated', hoursFrom: 10, hoursTo: 10, meetings: null
});

describe('the app with the job list', () => {
  let user;
  const nav = (name) => user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: new RegExp(`^${name}`) }));
  const stored = () => JSON.parse(localStorage.getItem('flexhunter_exact_apps'));

  beforeEach(() => {
    user = userEvent.setup();
    localStorage.clear();
    localStorage.setItem('flexhunter_exact_apps', '[]');
    document.documentElement.className = '';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ fetchedAt: new Date().toISOString(), jobs: [job('a', 'Writer'), job('b', 'Designer')] })
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('saves exactly the chosen role, with its link', async () => {
    render(<App />);
    await nav('Match feed');
    await user.click(await screen.findByRole('button', { name: /Designer/ }));
    await user.click(screen.getByRole('button', { name: 'Save to Board' }));
    expect(stored().map((e) => e.jobId)).toEqual(['b']);
    await nav('Tracker');
    expect(screen.getByRole('link', { name: 'Open listing' })).toHaveAttribute('href', 'https://b.example');
  });

  it('records an application once the student confirms it', async () => {
    render(<App />);
    await nav('Match feed');
    await user.click(await screen.findByRole('button', { name: /Writer/ }));
    await user.click(screen.getByRole('button', { name: 'Save to Board' }));
    await user.click(screen.getByRole('link', { name: 'Apply on Himalayas' }));
    expect(stored()[0].status).toBe('saved');
    await user.click(screen.getByRole('button', { name: 'Yes, I applied' }));
    expect(stored()).toHaveLength(1);
    expect(stored()[0].status).toBe('applied');
  });

  it('keeps a saved role that has left the feed, and moves its stage', async () => {
    localStorage.setItem('flexhunter_exact_apps', JSON.stringify([
      { id: 'app-z', jobId: 'z', title: 'Gone', company: 'Old', applyLink: 'https://z.example', status: 'saved', pill: '' }
    ]));
    render(<App />);
    await nav('Tracker');
    expect(screen.getByRole('link', { name: 'Open listing' })).toHaveAttribute('href', 'https://z.example');
    await user.selectOptions(screen.getByLabelText('Stage for Gone at Old'), 'applied');
    expect(stored()[0].status).toBe('applied');
  });

  it('adds an application and a note without a countdown', async () => {
    render(<App />);
    await nav('Tracker');
    await user.click(screen.getByRole('button', { name: /Add Application/ }));
    await user.type(screen.getByPlaceholderText(/e\.g\. Swiggy/), 'Beta');
    await user.type(screen.getByPlaceholderText(/e\.g\. UI\/UX Intern/), 'Intern');
    await user.click(screen.getByRole('button', { name: /Create Application/ }));
    await user.click(screen.getByText('+ Add Note'));
    await user.type(screen.getByPlaceholderText(/Write a new note/), 'Call Friday');
    expect(screen.queryByText(/Follow-up due/)).toBeNull();
    expect(screen.getByLabelText('Stage for Intern at Beta')).toBeInTheDocument();
  });

  it('marks roles new since the last visit, then remembers this one', async () => {
    localStorage.setItem('flexhunter_last_visit', '2026-11-01T00:00:00.000Z');
    render(<App />);
    await nav('Match feed');
    expect(await screen.findByText(/2 new/)).toBeInTheDocument();
    await waitFor(() => expect(localStorage.getItem('flexhunter_last_visit') > '2026-12').toBe(true));
  });

  it('has no pretend extension', () => {
    render(<App />);
    expect(screen.queryByRole('button', { name: /Extension/ })).toBeNull();
  });

  it('remembers the theme', async () => {
    render(<App />);
    await user.click(screen.getByTitle(/Switch to dark mode/i));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('flexhunter_theme')).toBe('dark');
  });

  it('remembers the weekly hour limit', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Weekly hours'), { target: { value: '25' } });
    expect(localStorage.getItem('flexhunter_exact_hours')).toBe('25');
  });
});
