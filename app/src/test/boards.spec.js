import { readBoards } from '../../scripts/boards.mjs';

const BOARDS = [
  { company: 'Gh', kind: 'greenhouse', slug: 'gh' },
  { company: 'Lv', kind: 'lever', slug: 'lv' },
  { company: 'Down', kind: 'lever', slug: 'down' }
];

const readJson = async (url) => {
  if (url.includes('/down')) throw new Error('503');
  if (url.includes('greenhouse')) {
    return { jobs: [
      { id: 1, title: 'Design Intern', location: { name: 'Bengaluru' }, absolute_url: 'https://gh.example/1', first_published: '2026-12-01T00:00:00Z' },
      { id: 2, title: 'Design Intern', location: { name: 'Dublin' }, absolute_url: 'https://gh.example/2' },
      { id: 3, title: 'Internal Auditor', location: { name: 'Mumbai' }, absolute_url: 'https://gh.example/3' }
    ] };
  }
  return [{ id: 'a', text: 'Trainee - Recruiting', categories: { location: 'Remote, India' }, hostedUrl: 'https://lv.example/a', createdAt: 0 }];
};

it('keeps only India internships and survives a board that is down', async () => {
  const { jobs, warnings } = await readBoards(readJson, BOARDS);
  expect(jobs.map((j) => [j.id, j.isRemote])).toEqual([['company-gh-1', false], ['company-lv-a', true]]);
  expect(jobs[0]).toMatchObject({ source: 'company', company: 'Gh', applyLink: 'https://gh.example/1', paid: null });
  expect(warnings).toEqual(["Down's career board could not be read (503)."]);
});
