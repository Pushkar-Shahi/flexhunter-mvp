// Internships in India from companies' own public career boards (Greenhouse and Lever).
import { plain } from '../src/lib/feedRules.js';

export const BOARDS = [
  { company: 'Groww', kind: 'greenhouse', slug: 'groww' },
  { company: 'Rubrik', kind: 'greenhouse', slug: 'rubrik' },
  { company: 'Druva', kind: 'greenhouse', slug: 'druva' },
  { company: 'Paytm', kind: 'lever', slug: 'paytm' },
  { company: 'Meesho', kind: 'lever', slug: 'meesho' },
  { company: 'CRED', kind: 'lever', slug: 'cred' }
];

const STUDENT = /\b(intern|internship|trainee|apprentice)\b/i;
const INDIA = /india|bengaluru|bangalore|mumbai|delhi|gurgaon|gurugram|noida|pune|hyderabad|chennai/i;

const READ = {
  greenhouse: {
    url: (slug) => `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs`,
    rows: (body) => body.jobs.map((j) => ({
      id: j.id, title: j.title, location: j.location?.name, applyLink: j.absolute_url, postedAt: j.first_published ?? j.updated_at
    }))
  },
  lever: {
    url: (slug) => `https://api.lever.co/v0/postings/${slug}?mode=json`,
    rows: (body) => body.map((j) => ({
      id: j.id, title: j.text, location: j.categories?.location, applyLink: j.hostedUrl,
      postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : null
    }))
  }
};

const toJob = (company, row) => ({
  id: `company-${company.toLowerCase()}-${row.id}`,
  source: 'company',
  title: plain(row.title),
  company,
  location: plain(row.location),
  isRemote: /remote/i.test(row.location),
  postedAt: row.postedAt ?? null,
  expiresAt: null,
  applyLink: row.applyLink,
  summary: '',
  categories: [],
  paid: null,
  payText: 'Pay not stated',
  hoursFrom: null,
  hoursTo: null,
  meetings: null
});

// One board failing only loses that company's roles.
export async function readBoards(readJson, boards) {
  const warnings = [];
  const jobs = (await Promise.all(boards.map(async ({ company, kind, slug }) => {
    try {
      const rows = READ[kind].rows(await readJson(READ[kind].url(slug)));
      return rows
        .filter((row) => STUDENT.test(row.title) && INDIA.test(row.location) && String(row.applyLink).startsWith('https://'))
        .map((row) => toJob(company, row));
    } catch (error) {
      warnings.push(`${company}'s career board could not be read (${error.message}).`);
      return [];
    }
  }))).flat();
  return { jobs, warnings };
}
