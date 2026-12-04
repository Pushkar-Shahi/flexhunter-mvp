import { execFileSync } from 'node:child_process';
import { buildJobList } from '../../scripts/build-jobs.mjs';
import { role } from './feedSample';

const NOW = new Date('2026-12-04T00:30:00Z');
const reply = (body) => ({ ok: true, json: async () => body });
const LIVE = {
  fetchedAt: '2026-12-03T00:30:00.000Z',
  jobs: [
    { id: 'old', source: 'feed', applyLink: 'https://a.example', company: 'A', expiresAt: '2027-01-01T00:00:00.000Z' },
    { id: 'gone', source: 'feed', applyLink: 'https://b.example', company: 'B', expiresAt: '2026-12-01T00:00:00.000Z' },
    { id: 'stale-pick', source: 'pick', applyLink: 'https://c.example', company: 'C', expiresAt: '2027-01-01T00:00:00.000Z' }
  ]
};

const server = ({ feedDown = false, liveDown = false, feedRole = role() } = {}) => async (url) => {
  const u = new URL(url);
  if (u.hostname !== 'himalayas.app') {
    if (liveDown) throw new Error('down');
    return reply(LIVE);
  }
  if (feedDown) throw new Error('down');
  const first = u.searchParams.get('employment_type') === 'Intern' && u.searchParams.get('page') === '1';
  return reply({ jobs: first ? [feedRole] : [] });
};
const build = (opts, picksText = '[]') =>
  buildJobList({ fetchImpl: server(opts), picksText, liveUrl: 'https://site.example/jobs.json', now: NOW });

describe('building the daily job list', () => {
  it('builds from the feed', async () => {
    const { list, warnings } = await build();
    expect(list.fetchedAt).toBe(NOW.toISOString());
    expect(list.jobs.map((j) => j.id)).toEqual(['feed-acme-content-intern-1']);
    expect(warnings).toEqual([]);
  });

  it('adds picks, using the date in India to retire old ones', async () => {
    const pick = (title, closesOn) => ({ title, company: 'Zed', applyLink: `https://z.example/${title}`, closesOn,
      location: 'Remote (India)', remote: true, paid: true, summary: 'Work.' });
    // 00:30 UTC on 4 December is 06:00 on 4 December in India.
    const { list } = await build({}, JSON.stringify([pick('today', '2026-12-04'), pick('past', '2026-12-03')]));
    expect(list.jobs.map((j) => j.id)).toEqual(['pick-zed-today', 'feed-acme-content-intern-1']);
  });

  it('reuses the live list and its date when the feed fails', async () => {
    const { list, warnings } = await build({ feedDown: true });
    expect([list.fetchedAt, list.jobs.map((j) => j.id)]).toEqual([LIVE.fetchedAt, ['old']]);
    expect(warnings).toHaveLength(1);
  });

  it('treats a feed with nothing usable as a failure, so the list is not emptied', async () => {
    const { list, warnings } = await build({ feedRole: role({ employmentType: 'Full Time' }) });
    expect(list.jobs.map((j) => j.id)).toEqual(['old']);
    expect(warnings).toHaveLength(1);
  });

  it('publishes picks only when nothing can be read', async () => {
    expect((await build({ feedDown: true, liveDown: true })).list).toEqual({ fetchedAt: null, jobs: [] });
  });

  it('loads in plain Node, which is how the publish run uses it', () => {
    const load = "await import('./scripts/build-jobs.mjs')";
    expect(() => execFileSync(process.execPath, ['--input-type=module', '-e', load], { stdio: 'pipe' })).not.toThrow();
  });

  it('stops on a broken pick', async () => {
    await expect(build({}, '[{}]')).rejects.toThrow(/^Pick 1/);
  });
});
