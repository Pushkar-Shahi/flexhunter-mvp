// Builds app/public/jobs.json: the Himalayas feed plus company career boards and data/picks.json. Run: npm run jobs
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isKept, newestPerCompany, toJob } from '../src/lib/feedRules.js';
import { mergeJobs, parsePicks } from '../src/lib/picks.js';
import { readAdzuna } from './adzuna.mjs';
import { BOARDS, readBoards } from './boards.mjs';
import { readUnstop } from './unstop.mjs';

const API = 'https://himalayas.app/jobs/api/search';
const TYPES = ['Intern', 'Part Time'];
const MAX_PAGES = 30;
const LIVE_URL = 'https://pushkar-shahi.github.io/flexhunter-mvp/jobs.json';
const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000;

async function readJson(fetchImpl, url) {
  const reply = await fetchImpl(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
  if (!reply.ok) throw new Error(`${reply.status} from ${url}`);
  return reply.json();
}

async function readFeed(fetchImpl, nowSeconds) {
  const roles = new Map();
  for (const type of TYPES) {
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const query = new URLSearchParams({ country: 'IN', employment_type: type, sort: 'recent', page: String(page) });
      const { jobs } = await readJson(fetchImpl, `${API}?${query}`);
      if (!Array.isArray(jobs)) throw new Error('unexpected reply from the feed');
      if (jobs.length === 0) break;
      for (const role of jobs) roles.set(role.guid, role);
    }
  }
  const kept = [...roles.values()].filter((role) => isKept(role, nowSeconds)).map(toJob);
  // An empty result means the feed is down or has changed shape; never publish it over a good list.
  if (kept.length === 0) throw new Error(`no usable roles among ${roles.size}`);
  return newestPerCompany(kept);
}

async function readLiveList(fetchImpl, liveUrl, now) {
  const list = await readJson(fetchImpl, liveUrl);
  if (!Array.isArray(list?.jobs)) throw new Error('unexpected live list');
  return {
    fetchedAt: list.fetchedAt ?? null,
    jobs: list.jobs.filter((job) => job.source === 'feed' && !(Date.parse(job.expiresAt) <= now.getTime()))
  };
}

export async function buildJobList({ fetchImpl, picksText, liveUrl, now, boards = [], adzuna, unstop = false }) {
  // Picks first: a mistake there should stop the build before any waiting on the network.
  const today = new Date(now.getTime() + INDIA_OFFSET_MS).toISOString().slice(0, 10);
  const picks = parsePicks(picksText, today);
  const warnings = [];
  let feed;
  try {
    feed = { fetchedAt: now.toISOString(), jobs: await readFeed(fetchImpl, now.getTime() / 1000) };
  } catch (error) {
    try {
      feed = await readLiveList(fetchImpl, liveUrl, now);
      warnings.push(`The job feed could not be read (${error.message}). Reused the list on the live site.`);
    } catch (liveError) {
      feed = { fetchedAt: null, jobs: [] };
      warnings.push(`The job feed could not be read (${error.message}) and there is no earlier list (${liveError.message}). Publishing picks only.`);
    }
  }
  const companies = await readBoards((url) => readJson(fetchImpl, url), boards);
  const aggregated = await readAdzuna((url) => readJson(fetchImpl, url), adzuna);
  const listed = unstop ? await readUnstop((url) => readJson(fetchImpl, url), now) : { jobs: [], warnings: [] };
  warnings.push(...companies.warnings, ...aggregated.warnings, ...listed.warnings);
  const jobs = mergeJobs([...feed.jobs, ...newestPerCompany([...companies.jobs, ...aggregated.jobs, ...listed.jobs])], picks);
  return { list: { fetchedAt: feed.fetchedAt, jobs }, warnings };
}

async function main() {
  const root = new URL('../../', import.meta.url);
  const out = new URL('app/public/jobs.json', root);
  const { list, warnings } = await buildJobList({
    fetchImpl: fetch,
    picksText: fs.readFileSync(new URL('data/picks.json', root), 'utf8'),
    liveUrl: process.env.LIVE_JOBS_URL || LIVE_URL,
    now: new Date(),
    boards: BOARDS,
    unstop: true,
    adzuna: { appId: process.env.ADZUNA_APP_ID, appKey: process.env.ADZUNA_APP_KEY }
  });
  fs.writeFileSync(out, JSON.stringify(list));
  for (const warning of warnings) console.log(`::warning::${warning}`);
  console.log(`Wrote ${list.jobs.length} roles to ${fileURLToPath(out)} (feed read: ${list.fetchedAt ?? 'never'})`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`::error::${error.message}`);
    process.exit(1);
  });
}
