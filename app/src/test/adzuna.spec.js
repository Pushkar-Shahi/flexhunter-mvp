import { readAdzuna } from '../../scripts/adzuna.mjs';

const keys = { appId: 'id', appKey: 'secretkey' };
const ad = (over) => ({
  id: '1', title: 'Marketing Intern', redirect_url: 'https://www.adzuna.in/land/ad/1', created: '2026-12-01T00:00:00Z',
  company: { display_name: 'Acme' }, location: { display_name: 'Work From Home, India' }, salary_min: 120000, salary_is_predicted: '0', ...over
});

it('is off without keys', async () => {
  const readJson = vi.fn();
  expect(await readAdzuna(readJson, {})).toEqual({ jobs: [], warnings: [] });
  expect(readJson).not.toHaveBeenCalled();
});

it('keeps internships and never shows an estimated salary', async () => {
  const results = [ad(), ad({ id: '2', salary_is_predicted: '1' }), ad({ id: '3', title: 'Internal Auditor' })];
  const { jobs } = await readAdzuna(async () => ({ results }), keys);
  expect(jobs.map((j) => [j.id, j.paid, j.payText, j.isRemote])).toEqual([
    ['adzuna-1', true, 'INR 120,000 a year', true],
    ['adzuna-2', null, 'Pay not stated', true]
  ]);
});

it('reports a failure without leaking the key', async () => {
  const { jobs, warnings } = await readAdzuna(async (url) => { throw new Error(`401 from ${url}`); }, keys);
  expect(jobs).toEqual([]);
  expect(warnings).toEqual(['Adzuna could not be read (401).']);
});
