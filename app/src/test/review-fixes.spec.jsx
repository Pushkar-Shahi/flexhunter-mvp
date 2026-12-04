import React from 'react';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

// Exactly what the previous version wrote into every browser on its first visit.
const DEMO_WEEK = {
  'Mon-9 AM': 'Calculus', 'Mon-10 AM': '', 'Mon-2 PM': 'Statistics', 'Mon-3 PM': '', 'Tue-10 AM': 'Economics', 'Tue-11 AM': '',
  'Wed-9 AM': 'Calculus', 'Wed-10 AM': '', 'Wed-2 PM': 'Statistics', 'Wed-3 PM': '', 'Thu-10 AM': 'Economics', 'Thu-11 AM': '',
  'Fri-9 AM': 'Physics Lab', 'Fri-10 AM': '', 'Fri-1 PM': 'Seminar', 'Fri-2 PM': ''
};
const demoWeek = () => Object.fromEntries(Object.entries(DEMO_WEEK).map(([k, label]) => [k, { blocked: true, label }]));
const demoApps = [
  { id: 'app-saved-1', company: 'Brightside Co.', title: 'Content Writing Intern', status: 'saved', pill: 'Closes in 3 days' },
  { id: 'app-applied-1', company: 'Lumen Labs', title: 'UI/UX Design Intern', status: 'applied', pill: 'Follow-up due in 2 days' }
];
const mine = { id: 'app-custom-1', company: 'Own Co', title: 'My Role', status: 'saved', pill: '' };
const BANNER = /still holds the old demo/;

const job = (over) => ({
  id: 'a', source: 'feed', title: 'Writer', company: 'Acme', location: 'Remote (India)', isRemote: true,
  postedAt: '2026-12-02T00:00:00.000Z', expiresAt: '2999-01-01T00:00:00.000Z', applyLink: 'https://a.example',
  summary: 'Work.', categories: [], paid: null, payText: 'Pay not stated', hoursFrom: 10, hoursTo: 10, meetings: null, ...over
});

let user;
let list;
const nav = (name) => user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: new RegExp(`^${name}`) }));
const stored = (key) => JSON.parse(localStorage.getItem(key));

beforeEach(() => {
  user = userEvent.setup();
  localStorage.clear();
  list = { fetchedAt: '2026-12-04T00:30:00.000Z', jobs: [job()] };
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => ({ ok: true, json: async () => list })));
});
afterEach(() => vi.unstubAllGlobals());

describe('demo data left in a returning browser', () => {
  const seed = (schedule, apps) => {
    localStorage.setItem('flexhunter_schedule', JSON.stringify(schedule));
    localStorage.setItem('flexhunter_exact_apps', JSON.stringify(apps));
  };

  it('is offered for removal, and only the demo part goes', async () => {
    seed(demoWeek(), [...demoApps, mine]);
    render(<App />);
    expect(screen.getByText(BANNER)).toBeInTheDocument();
    expect(stored('flexhunter_exact_apps')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Remove demo data' }));
    expect(stored('flexhunter_exact_apps')).toEqual([mine]);
    expect(stored('flexhunter_schedule')).toEqual({});
    expect(screen.queryByText(BANNER)).toBeNull();
  });

  it('stays if the student keeps it, and is not asked about again', async () => {
    seed(demoWeek(), demoApps);
    const first = render(<App />);
    await user.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(stored('flexhunter_exact_apps')).toEqual(demoApps);
    expect(stored('flexhunter_schedule')).toEqual(demoWeek());
    first.unmount();
    render(<App />);
    expect(screen.queryByText(BANNER)).toBeNull();
  });

  it('leaves a timetable the student has changed', async () => {
    const changed = { ...demoWeek(), 'Sat-9 AM': { blocked: true, label: 'Class' } };
    seed(changed, demoApps);
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Remove demo data' }));
    expect(stored('flexhunter_schedule')).toEqual(changed);
    expect(stored('flexhunter_exact_apps')).toEqual([]);
  });

  it('speaks of a lone timetable in the singular', () => {
    seed(demoWeek(), [mine]);
    render(<App />);
    expect(screen.getByText(/old demo timetable\. It is not yours\./)).toBeInTheDocument();
  });

  it('says nothing about a student\'s own data', () => {
    seed({ 'Mon-9 AM': { blocked: true, label: 'Class' } }, [mine, { ...demoApps[0], company: 'Someone Else' }]);
    render(<App />);
    expect(screen.queryByText(BANNER)).toBeNull();
  });
});

describe('what counts as new', () => {
  it('compares with the list the student last saw, not the time they looked', async () => {
    // The last list was built on 1 December; this role was posted after that.
    localStorage.setItem('flexhunter_last_visit', '2026-12-01T00:30:00.000Z');
    render(<App />);
    await nav('Match feed');
    expect(await screen.findByText(/1 new/)).toBeInTheDocument();
    await waitFor(() => expect(localStorage.getItem('flexhunter_last_visit')).toBe(list.fetchedAt));
  });

  it('never moves the mark backwards when an older saved list is opened', async () => {
    localStorage.setItem('flexhunter_last_visit', '2026-12-09T00:30:00.000Z');
    render(<App />);
    await nav('Match feed');
    await screen.findByRole('button', { name: /Writer/ });
    expect(localStorage.getItem('flexhunter_last_visit')).toBe('2026-12-09T00:30:00.000Z');
  });
});

describe('links in saved entries', () => {
  it('are never followed unless they are https', async () => {
    localStorage.setItem('flexhunter_exact_apps', JSON.stringify([{ ...mine, applyLink: 'javascript:alert(1)' }]));
    render(<App />);
    await nav('Tracker');
    expect(screen.queryByRole('link', { name: 'Open listing' })).toBeNull();
    await nav('Saved');
    expect(screen.queryByRole('link', { name: 'Open listing' })).toBeNull();
  });

  it('include the one a student typed for their own application', async () => {
    localStorage.setItem('flexhunter_exact_apps', JSON.stringify([{ ...mine, jobLink: 'https://mine.example/job' }]));
    render(<App />);
    await nav('Tracker');
    expect(screen.getByRole('link', { name: 'Open listing' })).toHaveAttribute('href', 'https://mine.example/job');
    await nav('Saved');
    expect(screen.getByRole('link', { name: 'Open listing' })).toHaveAttribute('href', 'https://mine.example/job');
  });
});

describe('adding your own application', () => {
  it('records no hours or pay the student did not type', async () => {
    localStorage.setItem('flexhunter_exact_apps', '[]');
    render(<App />);
    await nav('Tracker');
    await user.click(screen.getByRole('button', { name: /Add Application/ }));
    await user.type(screen.getByPlaceholderText(/e\.g\. Swiggy/), 'Beta');
    await user.type(screen.getByPlaceholderText(/e\.g\. UI\/UX Intern/), 'Intern');
    await user.click(screen.getByRole('button', { name: /Create Application/ }));
    const [entry] = stored('flexhunter_exact_apps');
    expect([entry.stipend, entry.hoursRange]).toEqual(['', '']);
    expect(document.body.textContent).not.toMatch(/₹10,000/);
  });
});

describe('confirmations and wording', () => {
  it('shows the save confirmation as a visible, announced message', async () => {
    localStorage.setItem('flexhunter_exact_apps', '[]');
    render(<App />);
    await nav('Match feed');
    await user.click(await screen.findByRole('button', { name: 'Save to Board' }));
    const toast = screen.getByText('Saved "Writer".').closest('[role="status"]');
    expect(toast.classList.contains('bg-black')).toBe(true);
    expect(toast.classList.contains('z-50')).toBe(true);
  });

  it('counts a single class hour in the singular', async () => {
    localStorage.setItem('flexhunter_schedule', JSON.stringify({ 'Mon-9 AM': { blocked: true, label: 'Class' } }));
    render(<App />);
    await nav('Match feed');
    expect(screen.getByText(/^1 class hour blocked/)).toBeInTheDocument();
  });
});
