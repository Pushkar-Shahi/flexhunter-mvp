// The owner's checked roles from data/picks.json. Pure functions; any bad entry stops the build.
import { DAYS } from './fit.js';

const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isTime = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v ?? '');
const isRealDate = (v) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v ?? '')) return false;
  const date = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === v;
};
const isHttps = (v) => {
  try {
    return new URL(v).protocol === 'https:';
  } catch {
    return false;
  }
};
const isHours = (v) => Number.isInteger(v) && v >= 1 && v <= 60;
const slug = (v) => v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const readMeetings = (meetings, fail) => {
  if (meetings === undefined) return null;
  const ok = Array.isArray(meetings) && meetings.every((m) =>
    m && DAYS.includes(m.day) && isTime(m.start) && isTime(m.end) && m.end > m.start && isText(m.name) &&
    (m.flexible === undefined || typeof m.flexible === 'boolean'));
  if (!ok) fail('meetings', 'need a day (Mon to Sun), start and later end (HH:MM) and a name');
  return meetings.map((m) => ({ day: m.day, start: m.start, end: m.end, label: m.name.trim(), flexible: Boolean(m.flexible) }));
};

const readPick = (pick, number) => {
  const who = `(${pick?.company ?? '?'}: ${pick?.title ?? '?'})`;
  const fail = (field, problem) => {
    throw new Error(`Pick ${number} ${who}: ${field} ${problem}`);
  };
  if (!pick || typeof pick !== 'object') fail('entry', 'must be an object');
  for (const field of ['title', 'company', 'location', 'summary']) if (!isText(pick[field])) fail(field, 'is missing');
  if (!isHttps(pick.applyLink)) fail('applyLink', 'must start with https://');
  if (!isRealDate(pick.closesOn)) fail('closesOn', 'must be a date like 2027-01-15');
  for (const field of ['remote', 'paid']) if (typeof pick[field] !== 'boolean') fail(field, 'must be true or false');
  if (pick.payText !== undefined && !isText(pick.payText)) fail('payText', 'must be text');

  const { hoursFrom, hoursTo } = pick;
  if (hoursFrom !== undefined && !isHours(hoursFrom)) fail('hours', 'hoursFrom must be a whole number from 1 to 60');
  if (hoursTo !== undefined && !(isHours(hoursTo) && isHours(hoursFrom) && hoursTo >= hoursFrom)) {
    fail('hours', 'hoursTo needs a hoursFrom and cannot be below it');
  }

  return {
    id: `pick-${slug(pick.company)}-${slug(pick.title)}`,
    source: 'pick',
    title: pick.title.trim(),
    company: pick.company.trim(),
    location: pick.location.trim(),
    isRemote: pick.remote,
    postedAt: null,
    expiresAt: `${pick.closesOn}T23:59:59+05:30`,
    closesOn: pick.closesOn,
    applyLink: pick.applyLink,
    summary: pick.summary.trim(),
    categories: [],
    paid: pick.paid,
    payText: pick.payText?.trim() ?? (pick.paid ? 'Paid' : 'Unpaid'),
    hoursFrom: hoursFrom ?? null,
    hoursTo: hoursTo ?? null,
    meetings: readMeetings(pick.meetings, fail)
  };
};

// today is the date in India, YYYY-MM-DD.
export function parsePicks(text, today) {
  let list;
  try {
    list = JSON.parse(text);
  } catch (error) {
    throw new Error(`data/picks.json must be a list: ${error.message}`);
  }
  if (!Array.isArray(list)) throw new Error('data/picks.json must be a list of picks');
  const seen = new Set();
  const jobs = list.map((pick, index) => {
    const job = readPick(pick, index + 1);
    if (seen.has(job.id)) throw new Error(`Pick ${index + 1} (${job.company}: ${job.title}): title repeats an earlier pick`);
    seen.add(job.id);
    return job;
  });
  return jobs.filter((job) => job.closesOn >= today).map(({ closesOn, ...job }) => job);
}

const address = (url) => String(url).split(/[?#]/)[0];

// A pick replaces the feed role that has the same link.
export function mergeJobs(feedJobs, pickJobs) {
  const picked = new Set(pickJobs.map((job) => address(job.applyLink)));
  return [...pickJobs, ...feedJobs.filter((job) => !picked.has(address(job.applyLink)))];
}
