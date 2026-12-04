import { renderHook, waitFor, act } from '@testing-library/react';
import { useJobs } from '../hooks/useJobs';
import { isNew, updatedLabel } from '../lib/freshness';

const ok = (body) => ({ ok: true, json: async () => body });

describe('loading the job list', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads the list', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ fetchedAt: 'x', jobs: [{ id: 'a' }] })));
    const { result } = renderHook(() => useJobs());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.jobs).toHaveLength(1);
    expect(fetch).toHaveBeenCalledWith('./jobs.json', { cache: 'no-cache' });
  });

  it('drops roles that have expired since the list was built', async () => {
    const jobs = [{ id: 'open', expiresAt: '2999-01-01T00:00:00.000Z' }, { id: 'closed', expiresAt: '2000-01-01T00:00:00.000Z' }];
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ fetchedAt: null, jobs })));
    const { result } = renderHook(() => useJobs());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.jobs.map((j) => j.id)).toEqual(['open']);
  });

  it.each([[{ ok: false }], [ok({ nope: 1 })]])('reports %o as an error, then retries', async (bad) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(bad).mockResolvedValue(ok({ fetchedAt: null, jobs: [] })));
    const { result } = renderHook(() => useJobs());
    await waitFor(() => expect(result.current.status).toBe('error'));
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.status).toBe('ready'));
  });
});

describe('freshness', () => {
  it('marks only roles posted since the last visit', () => {
    const job = { postedAt: '2026-12-04T05:00:00.000Z' };
    expect([
      isNew(job, null),
      isNew(job, '2026-12-03T00:00:00.000Z'),
      isNew(job, '2026-12-05T00:00:00.000Z'),
      isNew({ postedAt: null }, '2026-12-03T00:00:00.000Z'),
    ]).toEqual([false, true, false, false]);
  });

  it.each([[0, 'Updated today'], [1, 'Updated yesterday'], [3, 'Updated 3 days ago'], [4, 'Last updated 4 days ago']])(
    '%i days old', (days, label) => {
      expect(updatedLabel(new Date(2026, 11, 10 - days, 9).toISOString(), new Date(2026, 11, 10, 18))).toBe(label);
    });

  it('says when there is no feed yet', () => {
    expect(updatedLabel(null, new Date())).toBe('Feed not available yet');
  });
});
