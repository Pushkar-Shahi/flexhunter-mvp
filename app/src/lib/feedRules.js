// Rules for turning Himalayas feed roles into FlexHunter jobs. Pure functions.

const INDIA_OFFSET = 5.5;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (text) =>
  text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, name) => {
    if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? whole;
    const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
const stripTags = (text) => text.replace(/<[^>]*>/g, ' ');

// Feed text becomes plain text: no tags, no entities.
export const plain = (value) => stripTags(decode(stripTags(String(value ?? '')))).replace(/\s+/g, ' ').trim();

const WEEKLY = /(?<![\d.,])(\d{1,3})\s*(\+)?\s*(?:(?:-|–|—|to)\s*(\d{1,3})\s*)?(?:hours?|hrs?)\s*(?:per|a|each|\/)\s*(?:week|wk)\b/gi;
const AT_LEAST_BEFORE = /(?:at least|minimum(?: of)?|min\.?)\s*$/i;
const AT_MOST_BEFORE = /(?:up to|maximum(?: of)?|max\.?|under|less than|no more than)\s*$/i;
const AT_LEAST_AFTER = /^\s*(?:or more|minimum|min\b|at least)/i;
const AT_MOST_AFTER = /^\s*(?:or less|maximum|max\b|at most)/i;
const UNKNOWN_HOURS = { hoursFrom: null, hoursTo: null };

// Weekly hours only when the text gives exactly one clear figure or range.
export function readHours(text) {
  const clean = plain(text).replace(/between\s+(\d{1,3})\s+and\s+(\d{1,3})/gi, '$1-$2');
  const found = new Map();
  for (const match of clean.matchAll(WEEKLY)) {
    const before = clean.slice(Math.max(0, match.index - 20), match.index);
    const after = clean.slice(match.index + match[0].length, match.index + match[0].length + 20);
    const [, first, plus, second] = match;
    const from = Number(first);
    const to = second ? Number(second) : null;
    let reading;
    if (!second && (AT_MOST_BEFORE.test(before) || AT_MOST_AFTER.test(after))) reading = null;
    else if (!second && (plus || AT_LEAST_BEFORE.test(before) || AT_LEAST_AFTER.test(after))) reading = { hoursFrom: from, hoursTo: null };
    else reading = { hoursFrom: from, hoursTo: to ?? from };
    const valid = reading && from >= 1 && from <= 60 && (to === null || (to >= from && to <= 60));
    found.set(valid ? `${reading.hoursFrom}-${reading.hoursTo}` : 'unclear', valid ? reading : UNKNOWN_HOURS);
  }
  return found.size === 1 ? { ...[...found.values()][0] } : { ...UNKNOWN_HOURS };
}

const PERIOD = { hourly: ' an hour', daily: ' a day', weekly: ' a week', monthly: ' a month', annual: ' a year', yearly: ' a year' };
const roleText = (role) => plain(`${role.excerpt ?? ''} ${role.description ?? ''}`);

// "unpaid" counts only when it describes this role: not leave, tasks, other schemes or a denial.
const ROLE = '(?:internship|role|position|programme|program|opportunity|traineeship)';
const UNPAID = '(?<!\\bnot\\s)(?<!\\bnot\\san\\s)(?<!\\bnot\\sa\\s)\\bunpaid\\b';
const SAYS_UNPAID = new RegExp([
  `${UNPAID}\\s+(?:(?!leave\\b|time\\b)\\w+\\s+)?${ROLE}\\b`,
  `\\b${ROLE}\\s+(?:is|will be)\\s+(?:an?\\s+)?${UNPAID}`,
  `\\bthis\\s+is\\s+(?:an?\\s+)?${UNPAID}`,
  `\\b(?:stipend|salary|compensation|pay|payment)\\s*[:\\-–]\\s*unpaid\\b`
].join('|'), 'i');

export function readPay(role) {
  const amounts = [role.minSalary, role.maxSalary].filter((n) => Number(n) > 0).map(Number);
  if (amounts.length) {
    const figures = [...new Set(amounts)].map((n) => n.toLocaleString('en-US')).join('–');
    return { paid: true, payText: `${role.currency ? `${plain(role.currency)} ` : ''}${figures}${PERIOD[role.salaryPeriod] ?? ''}` };
  }
  if (SAYS_UNPAID.test(roleText(role))) return { paid: false, payText: 'Unpaid' };
  return { paid: null, payText: 'Pay not stated' };
}

export function isKept(role, nowSeconds) {
  const studentLevel = role.employmentType === 'Intern' ||
    (role.employmentType === 'Part Time' && (role.seniority ?? []).includes('Entry-level'));
  const open = !role.expiryDate || role.expiryDate > nowSeconds;
  const zones = role.timezoneRestrictions ?? [];
  const fromIndia = zones.length === 0 || zones.some((z) => Math.abs(Number(z) - INDIA_OFFSET) < 0.01);
  return studentLevel && open && fromIndia && String(role.applicationLink).startsWith('https://');
}

const whereApplicantsLive = (countries = []) => {
  if (countries.length === 0) return 'Remote (worldwide)';
  if (countries.length === 1) return `Remote (${plain(countries[0])})`;
  const first = countries.includes('India') ? 'India' : countries[0];
  return `Remote (${plain(first)} and ${countries.length - 1} more)`;
};

const isoFromSeconds = (seconds) => (seconds ? new Date(seconds * 1000).toISOString() : null);

export function toJob(role) {
  const slug = String(role.guid).split(/[?#]/)[0].split('/').filter(Boolean).pop();
  return {
    id: `feed-${role.companySlug}-${slug}`,
    source: 'feed',
    title: plain(role.title),
    company: plain(role.companyName),
    location: whereApplicantsLive(role.locationRestrictions),
    isRemote: true,
    postedAt: isoFromSeconds(role.pubDate),
    expiresAt: isoFromSeconds(role.expiryDate),
    applyLink: role.applicationLink,
    summary: plain(role.excerpt).slice(0, 300),
    categories: (role.categories ?? []).map((c) => plain(c).replace(/-/g, ' ')),
    ...readPay(role),
    ...readHours(`${role.excerpt ?? ''} ${role.description ?? ''}`),
    meetings: null
  };
}

// Newest first, and no single company may crowd out the rest.
export function newestPerCompany(jobs, limit = 5) {
  const count = new Map();
  return [...jobs]
    .sort((a, b) => String(b.postedAt).localeCompare(String(a.postedAt)))
    .filter((job) => {
      const seen = (count.get(job.company) ?? 0) + 1;
      count.set(job.company, seen);
      return seen <= limit;
    });
}
