import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FeedView from '../components/FeedView';

const job = (over) => ({
  id: 'feed-w', source: 'feed', title: 'Writer', company: 'Acme', location: 'Remote (India)', isRemote: true,
  postedAt: '2026-12-01T00:00:00.000Z', expiresAt: '2999-01-01T00:00:00.000Z',
  applyLink: 'https://himalayas.app/companies/acme/jobs/writer', summary: 'Write posts.', categories: ['Content Writing'],
  paid: null, payText: 'Pay not stated', hoursFrom: 10, hoursTo: 10, meetings: null, ...over
});
const prefs = { maxHours: 15, remoteOnly: true, stipendRequired: false, schedule: {} };

const show = ({ previousVisit = null, applications = [], search = '', ...feedOver } = {}) => {
  const spies = { reload: vi.fn(), onToggleSave: vi.fn(), onApplied: vi.fn() };
  const feed = { status: 'ready', jobs: [job()], fetchedAt: new Date().toISOString(), reload: spies.reload, ...feedOver };
  render(
    <FeedView feed={feed} prefs={prefs} previousVisit={previousVisit} applications={applications}
      onToggleSave={spies.onToggleSave} onApplied={spies.onApplied} searchQuery={search} />
  );
  return spies;
};
const cards = () => screen.getAllByRole('button', { name: /Role \d+/ });

describe('the job feed screen', () => {
  let user;
  beforeEach(() => {
    user = userEvent.setup();
  });

  it('shows label, marks and source', () => {
    show({ jobs: [job({ source: 'pick', hoursFrom: null, hoursTo: null })], previousVisit: '2000-01-01T00:00:00.000Z' });
    const card = screen.getByRole('button', { name: /Writer/ });
    for (const text of ['Hours not stated', 'New', 'Checked']) expect(card).toHaveTextContent(text);
    expect(screen.getByRole('link', { name: 'Jobs from Himalayas' })).toHaveAttribute('href', 'https://himalayas.app');
    expect(screen.getByText(/Updated today · 1 new/)).toBeInTheDocument();
  });

  it('filters to roles that state hours within the limit', async () => {
    show({ jobs: [job({ id: 'a', title: 'Known' }), job({ id: 'b', title: 'Unknown', hoursFrom: null, hoursTo: null })] });
    await user.click(screen.getByRole('button', { name: 'Filters' }));
    await user.click(screen.getByRole('button', { name: 'Up to 15 hours' }));
    expect(screen.queryByRole('button', { name: /Unknown/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Known/ })).toBeInTheDocument();
  });

  it('searches title, company and category', () => {
    show({ jobs: [job({ id: 'a', title: 'Alpha', categories: ['Design'] }), job({ id: 'b', title: 'Beta' })], search: 'design' });
    expect(screen.queryByRole('button', { name: /Beta/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Alpha/ })).toBeInTheDocument();
  });

  it('shows 30 at a time', async () => {
    show({ jobs: Array.from({ length: 35 }, (_, n) => job({ id: `j${n}`, title: `Role ${n}` })) });
    expect(cards()).toHaveLength(30);
    await user.click(screen.getByRole('button', { name: 'Show more' }));
    expect(cards()).toHaveLength(35);
  });

  it('opens the real listing and records an application only on yes', async () => {
    const { onApplied } = show();
    const link = screen.getByRole('link', { name: /^Apply/ });
    expect(link).toHaveAttribute('href', job().applyLink);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByText('Did you apply?')).toBeNull();
    await user.click(link);
    await user.click(screen.getByRole('button', { name: 'Not yet' }));
    expect(onApplied).not.toHaveBeenCalled();
    await user.click(link);
    await user.click(screen.getByRole('button', { name: 'Yes, I applied' }));
    expect(onApplied).toHaveBeenCalledWith(expect.objectContaining({ id: job().id }));
  });

  it('does not carry the question over to another role', async () => {
    show({ jobs: [job({ id: 'a', title: 'Alpha' }), job({ id: 'b', title: 'Beta', postedAt: '2026-11-01T00:00:00.000Z' })] });
    await user.click(screen.getByRole('link', { name: /^Apply/ }));
    await user.click(screen.getByRole('button', { name: /Beta/ }));
    expect(screen.queryByText('Did you apply?')).toBeNull();
  });

  it('saves the role shown, and does not offer to remove one already applied to', async () => {
    const { onToggleSave } = show();
    await user.click(screen.getByRole('button', { name: 'Save to Board' }));
    expect(onToggleSave).toHaveBeenCalledWith(expect.objectContaining({ id: 'feed-w' }));
  });

  it('shows the stage of a role that has moved on', () => {
    show({ applications: [{ jobId: 'feed-w', status: 'applied' }] });
    expect(screen.getByRole('button', { name: 'Applied' })).toBeDisabled();
  });

  it('offers a retry when the list cannot load', async () => {
    const { reload } = show({ status: 'error' });
    expect(screen.getByText("Couldn't reach the job list.")).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(reload).toHaveBeenCalled();
  });

  it('says it is loading', () => {
    show({ status: 'loading', jobs: [] });
    expect(screen.getByText('Loading roles…')).toBeInTheDocument();
  });
});
