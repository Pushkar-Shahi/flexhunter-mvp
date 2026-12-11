import { readUnstop } from '../../scripts/unstop.mjs';

const NOW = new Date('2026-12-11T00:00:00Z');
const row = (over) => ({
  id: 1, title: 'HR Intern', seo_url: 'https://unstop.com/internships/hr-1', organisation: { name: 'Acme' },
  approved_date: '2026-12-10 16:35:05 GMT+0530', end_date: '2026-12-25T00:00:00+05:30',
  jobDetail: { type: 'wfh', paid_unpaid: 'paid', show_salary: 1, min_salary: 4000, max_salary: 5000, currency: 'fa-rupee', pay_in: 'monthly' }, ...over
});

it('keeps open internships with the basic facts and the Unstop link', async () => {
  const data = [row(), row({ id: 2, end_date: '2026-12-01T00:00:00+05:30' }), row({ id: 3, seo_url: 'http://elsewhere.example' })];
  const { jobs, warnings } = await readUnstop(async () => ({ data: { data, last_page: 1 } }), NOW);
  expect(warnings).toEqual([]);
  expect(jobs).toEqual([expect.objectContaining({
    id: 'unstop-1', source: 'unstop', company: 'Acme', location: 'Remote (India)', isRemote: true,
    paid: true, payText: 'INR 4,000–5,000 a month', postedAt: '2026-12-10T11:05:05.000Z', summary: ''
  })]);
});

it('warns and carries on when Unstop cannot be read', async () => {
  const { jobs, warnings } = await readUnstop(async () => { throw new Error('403'); }, NOW);
  expect(jobs).toEqual([]);
  expect(warnings).toEqual(['Unstop could not be read (403).']);
});
