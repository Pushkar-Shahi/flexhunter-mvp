// India internships from Adzuna's official API. Off unless both keys are set.
import { plain } from '../src/lib/feedRules.js';

const API = 'https://api.adzuna.com/v1/api/jobs/in/search';
const PAGES = 3;
const STUDENT = /\b(intern|internship|trainee|apprentice)\b/i;
const REMOTE = /\bremote\b|work from home/i;
const PERIOD = ' a year';

const toJob = (ad) => {
  // Adzuna fills missing salaries with its own estimate; never show that as the employer's pay.
  const amounts = String(ad.salary_is_predicted) === '1' ? [] : [ad.salary_min, ad.salary_max].map(Number).filter((n) => n > 0);
  const location = plain(ad.location?.display_name) || 'India';
  return {
    id: `adzuna-${ad.id}`,
    source: 'adzuna',
    title: plain(ad.title),
    company: plain(ad.company?.display_name) || 'Company not named',
    location,
    isRemote: REMOTE.test(`${ad.title} ${location}`),
    postedAt: ad.created ?? null,
    expiresAt: null,
    applyLink: ad.redirect_url,
    summary: plain(ad.description).slice(0, 300),
    categories: ad.category?.label ? [plain(ad.category.label)] : [],
    paid: amounts.length ? true : null,
    payText: amounts.length ? `INR ${[...new Set(amounts)].map((n) => n.toLocaleString('en-US')).join('–')}${PERIOD}` : 'Pay not stated',
    hoursFrom: null,
    hoursTo: null,
    meetings: null
  };
};

export async function readAdzuna(readJson, { appId, appKey } = {}) {
  if (!appId || !appKey) return { jobs: [], warnings: [] };
  const ads = [];
  const warnings = [];
  for (let page = 1; page <= PAGES; page += 1) {
    const query = new URLSearchParams({ app_id: appId, app_key: appKey, results_per_page: '50', what: 'intern', sort_by: 'date', max_days_old: '30' });
    try {
      const { results } = await readJson(`${API}/${page}?${query}`);
      ads.push(...results);
      if (results.length < 50) break;
    } catch (error) {
      // The address in the message holds the key, and build logs are public.
      warnings.push(`Adzuna could not be read (${String(error.message).split(' from ')[0].replaceAll(appKey, '***')}).`);
      break;
    }
  }
  const jobs = ads
    .filter((ad) => STUDENT.test(ad.title) && String(ad.redirect_url).startsWith('http'))
    .map(toJob);
  return { jobs, warnings };
}
