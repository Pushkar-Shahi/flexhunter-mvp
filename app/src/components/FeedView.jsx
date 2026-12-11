import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, SlidersHorizontal, AlertCircle, CheckCircle2, ExternalLink, XCircle } from 'lucide-react';
import { blockedCount, getFit, sortByFit } from '../lib/fit';
import { isNew, updatedLabel } from '../lib/freshness';
import { entryFor, saveLabel } from '../lib/saved';
import FitLabel from './FitLabel';
import WeekStrip from './WeekStrip';

const PAGE = 30;
const APPLY_ON = { feed: 'Apply on Himalayas', unstop: 'Apply on Unstop' };

const NOTE = {
  fits: { icon: CheckCircle2, box: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300' },
  check: { icon: AlertCircle, box: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300' },
  no: { icon: XCircle, box: 'bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-300' }
};

const MARK = {
  new: 'bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
  checked: 'bg-violet-50 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300'
};

const chipClass = (on) =>
  `min-h-11 px-2 sm:px-4 rounded-full border text-xs sm:text-[13px] whitespace-nowrap text-center cursor-pointer transition-colors ${
    on
      ? 'bg-blue-700 border-blue-700 text-white font-bold'
      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800'
  }`;

const secondaryButton = 'fh-secondary';
const primaryButton = 'fh-primary inline-flex items-center gap-2';

const hoursText = ({ hoursFrom, hoursTo }) => {
  if (hoursFrom == null) return 'Hours not stated';
  if (hoursTo == null) return `${hoursFrom}+ hrs a week`;
  return hoursFrom === hoursTo ? `${hoursFrom} hrs a week` : `${hoursFrom}–${hoursTo} hrs a week`;
};

// Adzuna's terms: every advert of theirs carries its linked name, at least 116 by 23 pixels.
const AdzunaCredit = () => (
  <a href="https://www.adzuna.in" target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center min-w-[116px] min-h-11 text-sm font-extrabold text-blue-700 dark:text-blue-400 underline">
    Adzuna
  </a>
);

// Sites that don't offer a job feed: open their own search for the same words.
const searchSites = (query) => {
  const words = encodeURIComponent(query);
  const slug = encodeURIComponent(query.toLowerCase().replace(/\s+/g, '-'));
  return [
    ['Internshala', `https://internshala.com/internships/${query ? `keywords-${slug}/` : ''}`],
    ['LinkedIn', `https://www.linkedin.com/jobs/search/?keywords=${words}%20intern&location=India`],
    ['Indeed', `https://in.indeed.com/jobs?q=${words}%20intern`],
    ['Wellfound', 'https://wellfound.com/jobs']
  ];
};

// Picks carry no posted date; they count as newest.
const recency = (job) => (job.postedAt ? Date.parse(job.postedAt) : Number.MAX_SAFE_INTEGER);

function Message({ children }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
      {children}
    </div>
  );
}

export default function FeedView({ feed, prefs, previousVisit, applications, onToggleSave, onApplied, searchQuery }) {
  const { maxHours, remoteOnly, stipendRequired, schedule } = prefs;
  const [filters, setFilters] = useState(() => ({ hours: false, paid: stipendRequired, checked: false }));
  // Account data can change the preference while the feed is open; follow it, keep the other filters.
  const [paidPref, setPaidPref] = useState(stipendRequired);
  if (paidPref !== stipendRequired) {
    setPaidPref(stipendRequired);
    setFilters((current) => ({ ...current, paid: stipendRequired }));
  }
  const [selectedId, setSelectedId] = useState(null);
  const [askedAbout, setAskedAbout] = useState(null);
  const [shown, setShown] = useState(PAGE);
  const detailRef = useRef(null);
  const opener = useRef(null);
  const listScroll = useRef(0);
  const [reading, setReading] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  useLayoutEffect(() => {
    if (!opener.current) return;
    const main = opener.current.closest('main');
    if (reading) {
      detailRef.current?.focus({ preventScroll: true });
      if (main) main.scrollTop = 0;
    } else {
      opener.current.focus({ preventScroll: true });
      if (main) main.scrollTop = listScroll.current;
    }
  }, [reading]);

  const fits = useMemo(
    () => new Map(feed.jobs.map((job) => [job.id, getFit(job, prefs)])),
    // prefs is a new object each render; its parts are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [feed.jobs, maxHours, remoteOnly, stipendRequired, schedule]
  );

  const query = searchQuery.trim().toLowerCase();
  const matches = feed.jobs.filter((job) => {
    if (filters.hours && !(job.hoursTo != null && job.hoursTo <= maxHours)) return false;
    if (filters.paid && job.paid !== true) return false;
    if (filters.checked && job.source !== 'pick') return false;
    return !query || [job.title, job.company, ...(job.categories ?? [])].some((text) => text.toLowerCase().includes(query));
  });
  const ordered = sortByFit([...matches].sort((a, b) => recency(b) - recency(a)), (job) => fits.get(job.id));
  const visible = ordered.slice(0, shown);
  const selected = visible.find((job) => job.id === selectedId) || visible[0] || null;
  const entry = selected ? entryFor(applications, selected) : undefined;
  const newCount = feed.jobs.filter((job) => isNew(job, previousVisit)).length;
  const classHours = blockedCount(schedule);

  const toggle = (name) => {
    setShown(PAGE);
    setFilters((current) => ({ ...current, [name]: !current[name] }));
  };

  const select = (job, button) => {
    setSelectedId(job.id);
    setAskedAbout(null);
    if (window.matchMedia?.('(max-width: 1023px)').matches) {
      opener.current = button;
      listScroll.current = button.closest('main')?.scrollTop ?? 0;
      setReading(true);
    }
  };

  const header = (
    <header className="space-y-1">
      <h1 className="fh-title">Roles for your week</h1>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        {classHours ? `${classHours} class hour${classHours === 1 ? '' : 's'} blocked` : 'Add your classes in My week to spot clashes'} · {maxHours} hour weekly limit
        {remoteOnly ? ' · remote only' : ''}
      </p>
    </header>
  );

  if (feed.status === 'loading') {
    return <div className="space-y-5 pb-12">{header}<Message>Loading roles…</Message></div>;
  }
  if (feed.status === 'error') {
    return (
      <div className="space-y-5 pb-12">
        {header}
        <Message>
          <p>Couldn't reach the job list.</p>
          <p className="text-xs text-slate-500 mt-1">
            FlexHunter pulls fresh roles daily from the Himalayas feed. If it's down, the last working list stays visible.
          </p>
          <button type="button" onClick={feed.reload} className={secondaryButton}>Try again</button>
        </Message>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-12 animate-in fade-in duration-150">
      <div className={reading && selected ? 'hidden lg:block' : ''}>{header}</div>
      <div className={reading && selected ? 'hidden lg:block' : ''}>
        <div className="flex items-center justify-between gap-2">
          <button type="button" className="fh-secondary flex items-center gap-2" aria-expanded={filtersOpen} aria-controls="feed-filters" onClick={() => setFiltersOpen(!filtersOpen)}>
            <SlidersHorizontal size={16} /> Filters{Object.values(filters).some(Boolean) && ` (${Object.values(filters).filter(Boolean).length})`}
          </button>
          <span className="fh-meta">{matches.length} roles · best fit first</span>
        </div>
        <div id="feed-filters" role="group" aria-label="Filters" className={filtersOpen ? "mt-3 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center" : "hidden"}>
          <button type="button" aria-pressed={filters.hours} onClick={() => toggle('hours')} className={chipClass(filters.hours)}>Up to {maxHours} hours</button>
          <button type="button" aria-pressed={filters.paid} onClick={() => toggle('paid')} className={chipClass(filters.paid)}>Paid</button>
          <button type="button" aria-pressed={filters.checked} onClick={() => toggle('checked')} className={chipClass(filters.checked)}>Checked by us</button>
        </div>
      </div>

      {!selected ? (
        <Message>
          <p>{feed.jobs.length ? 'No roles match these filters.' : 'No roles right now. Check back tomorrow.'}</p>
          {feed.jobs.length > 0 && (
            <button type="button" onClick={() => setFilters({ hours: false, paid: false, checked: false })} className={secondaryButton}>
              Clear filters
            </button>
          )}
        </Message>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className={`${reading ? "hidden lg:block" : ""} lg:col-span-5 space-y-3 lg:max-h-[calc(100dvh-235px)] lg:overflow-y-auto lg:pr-1`}>
            <ul className="space-y-3">
              {visible.map((job) => {
                const fit = fits.get(job.id);
                const reason = job.hoursFrom == null && fit.label === 'Hours not stated'
                  ? fit.notes.find(note => note.id === 'meetings')
                  : fit.notes.find(note => note.label === fit.label);
                const isSelected = job.id === selected.id;
                return (
                  <li key={job.id}>
                    <button
                      type="button"
                      onClick={(event) => select(job, event.currentTarget)}
                      aria-current={isSelected ? 'true' : undefined}
                      className={`w-full text-left flex flex-col gap-2.5 rounded-xl bg-[var(--surface)] cursor-pointer transition-shadow hover:shadow-md ${
                        isSelected ? 'border-2 border-blue-700 p-[15px]' : 'border border-[var(--line)] p-4'
                      }`}
                    >
                      <span className="flex flex-wrap items-center gap-1.5">
                        <FitLabel fit={fit} />
                        {isNew(job, previousVisit) && <span className={`px-2 py-1 rounded-full text-xs font-bold ${MARK.new}`}>New</span>}
                        {job.source === 'pick' && <span className={`px-2 py-1 rounded-full text-xs font-bold ${MARK.checked}`}>Checked</span>}
                      </span>
                      <span className="text-xl tracking-tight font-bold text-slate-900 dark:text-white leading-snug break-words">{job.title}</span>
                      <span className="text-[13px] text-slate-600 dark:text-slate-400">{job.company} · {job.location}</span>
                      <span className="w-full border-t border-[var(--line)] pt-2 text-sm">{(reason ?? fit.notes[0]).text}</span>
                      <span className="text-xs font-bold">{job.payText}{job.hoursFrom != null && ` · ${hoursText(job)}`}</span>
                    </button>
                    {job.source === 'adzuna' && <AdzunaCredit />}
                  </li>
                );
              })}
            </ul>
            {ordered.length > visible.length && (
              <button type="button" onClick={() => setShown((n) => n + PAGE)} className={`w-full ${secondaryButton}`}>Show more</button>
            )}
          </div>

          <article
            ref={detailRef}
            tabIndex={-1}
            className={`${reading ? "" : "hidden lg:block"} fh-panel lg:col-span-7 lg:sticky lg:top-2 scroll-mt-4 min-w-0 p-4 sm:p-7 space-y-6 lg:max-h-[calc(100vh-210px)] lg:overflow-y-auto`}
          >
            <button type="button" className="fh-secondary lg:hidden inline-flex items-center gap-2" onClick={() => setReading(false)}><ArrowLeft size={16} />Match feed</button>
            <div><FitLabel fit={fits.get(selected.id)} /></div>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight break-words">{selected.title}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">{selected.company}</p>
                {selected.source === 'adzuna' && <AdzunaCredit />}
              </div>
              <WeekStrip job={selected} schedule={schedule} />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => onToggleSave(selected)} disabled={Boolean(entry && entry.status !== 'saved')} className={secondaryButton}>
                  {saveLabel(entry)}
                </button>
                <a href={selected.applyLink} target="_blank" rel="noopener noreferrer" onClick={() => setAskedAbout(selected.id)} className={primaryButton}>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  {APPLY_ON[selected.source] ?? 'Apply'}
                </a>
              </div>
              {askedAbout === selected.id && (
                <div role="status" className="flex flex-wrap items-center gap-2 p-3.5 rounded-xl bg-[#E0E9FF] dark:bg-slate-800">
                  <span className="mr-auto text-sm font-bold text-blue-950 dark:text-slate-100">Did you apply?</span>
                  <button type="button" onClick={() => { onApplied(selected); setAskedAbout(null); }} className={primaryButton}>Yes, I applied</button>
                  <button type="button" onClick={() => setAskedAbout(null)} className={secondaryButton}>Not yet</button>
                </div>
              )}
            </div>

            <dl className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-3">
              {[
                ['Pay', selected.payText],
                ['Weekly hours', selected.hoursFrom == null ? 'Not stated' : hoursText(selected)],
                ['Where', selected.location]
              ].map(([term, value]) => (
                <div key={term} className="p-3.5 rounded-xl bg-[#F4F6FB] dark:bg-slate-800">
                  <dt className="text-xs text-slate-600 dark:text-slate-400">{term}</dt>
                  <dd className="mt-1 text-sm font-bold text-slate-900 dark:text-white break-words">{value}</dd>
                </div>
              ))}
            </dl>



            <ul className="space-y-2">
              {fits.get(selected.id).notes.map((note, index) => {
                const { icon: Icon, box } = NOTE[note.status];
                return (
                  <li key={`${note.id}-${index}`} className={`flex items-start gap-2.5 px-3.5 py-3 rounded-xl text-sm font-semibold leading-snug ${box}`}>
                    <Icon className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{note.text}</span>
                  </li>
                );
              })}
            </ul>

            {selected.summary && (
              <div className="space-y-1.5">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">About the role</h3>
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 break-words">{selected.summary}</p>
              </div>
            )}
          </article>
        </div>
      )}
      <div className={reading && selected ? 'hidden lg:block' : 'space-y-1'}>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          <span>{updatedLabel(feed.fetchedAt, new Date())}{newCount ? ` · ${newCount} new` : ''}</span>
          {' · '}
          <a href="https://himalayas.app" target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-700 dark:text-blue-400 underline">
            Jobs from Himalayas
          </a>
          {', Unstop and company career pages'}
        </p>
        <nav aria-label="Search other job sites" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <span className="col-span-2 text-xs font-semibold text-slate-600 dark:text-slate-400">Search more on</span>
          {searchSites(searchQuery.trim()).map(([site, url]) => (
            <a key={site} href={url} target="_blank" rel="noopener noreferrer" className={`${chipClass(false)} inline-flex items-center justify-center gap-1.5`}>
              {site}
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          ))}
        </nav>

      </div>
    </div>
  );
}
