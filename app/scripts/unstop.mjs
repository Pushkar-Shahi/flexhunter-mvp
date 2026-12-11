// Internships from Unstop's public listings address, which its robots.txt allows.
// Only the basic facts are kept; the student applies on Unstop.
import { plain } from '../src/lib/feedRules.js';

const API = 'https://unstop.com/api/public/opportunity/search-result';
const PAGES = 6;
const PER_PAGE = 50;
const PERIOD = { monthly: ' a month', yearly: ' a year', weekly: ' a week', hourly: ' an hour' };

const iso = (value) => {
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
};

const readPay = (detail = {}) => {
  if (detail.paid_unpaid === 'unpaid') return { paid: false, payText: 'Unpaid' };
  const amounts = detail.show_salary ? [detail.min_salary, detail.max_salary].map(Number).filter((n) => n > 0) : [];
  const rupees = amounts.length && detail.currency === 'fa-rupee';
  return {
    paid: detail.paid_unpaid === 'paid' || amounts.length ? true : null,
    payText: rupees
      ? `INR ${[...new Set(amounts)].map((n) => n.toLocaleString('en-US')).join('–')}${PERIOD[detail.pay_in] ?? ''}`
      : 'Pay not stated'
  };
};

const toJob = (row) => {
  const detail = row.jobDetail ?? {};
  const isRemote = detail.type === 'wfh';
  const city = plain(detail.locations?.[0]);
  return {
    id: `unstop-${row.id}`,
    source: 'unstop',
    title: plain(row.title),
    company: plain(row.organisation?.name) || 'Company not named',
    location: isRemote ? 'Remote (India)' : city || 'India',
    isRemote,
    postedAt: iso(row.approved_date),
    expiresAt: iso(row.end_date),
    applyLink: row.seo_url,
    summary: '',
    categories: [],
    ...readPay(detail),
    hoursFrom: null,
    hoursTo: null,
    meetings: null
  };
};

export async function readUnstop(readJson, now) {
  const rows = [];
  const warnings = [];
  for (let page = 1; page <= PAGES; page += 1) {
    const query = new URLSearchParams({ opportunity: 'internships', oppstatus: 'open', per_page: String(PER_PAGE), page: String(page) });
    try {
      const { data } = await readJson(`${API}?${query}`);
      rows.push(...data.data);
      if (page >= data.last_page) break;
    } catch (error) {
      warnings.push(`Unstop could not be read (${error.message}).`);
      break;
    }
  }
  const jobs = rows
    .filter((row) => String(row.seo_url).startsWith('https://unstop.com/'))
    .map(toJob)
    .filter((job) => !(Date.parse(job.expiresAt) <= now.getTime()));
  return { jobs, warnings };
}
