import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Send, XCircle } from 'lucide-react';
import { initialJobsData } from '../data/mockData';
import { blockedCount, getFit, sortByFit, weekCells } from '../lib/fit';

const PILL = {
  fits: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  check: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  no: 'bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-300'
};

const NOTE = {
  fits: { icon: CheckCircle2, box: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300' },
  check: { icon: AlertCircle, box: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300' },
  no: { icon: XCircle, box: 'bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-300' }
};

const CELL = {
  free: 'bg-slate-200/80 dark:bg-slate-800',
  class: 'bg-slate-600 dark:bg-slate-500',
  clash: 'bg-red-600',
  maybe: 'bg-amber-600'
};

const chipClass = (on) =>
  `min-h-11 px-4 rounded-full border text-[13px] cursor-pointer transition-colors ${
    on
      ? 'bg-blue-700 border-blue-700 text-white font-bold'
      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800'
  }`;

function WeekStrip({ job, schedule }) {
  const rows = weekCells(job, schedule);
  const hasMaybe = rows.some((row) => row.cells.some((cell) => cell.kind === 'maybe'));
  const clashes = rows.flatMap((row) => row.cells.filter((c) => c.kind === 'clash').map((c) => `${row.day} ${c.hour}`));
  const summary = `Week from 8 AM to 8 PM, ${blockedCount(schedule)} class hours.${
    clashes.length ? ` Clashes: ${clashes.join(', ')}.` : ' No clashes.'
  }`;
  const legend = [
    ['class', 'Class'],
    ['clash', 'Clash'],
    ...(hasMaybe ? [['maybe', 'Possible clash']] : []),
    ['free', 'Free']
  ];

  return (
    <section aria-label="This role against your week" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Against your week</h3>
        <ul className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
          {legend.map(([kind, label]) => (
            <li key={kind} className="flex items-center gap-1.5">
              <span className={`w-3 h-3 rounded-[3px] ${CELL[kind]}`} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </div>
      <div role="img" aria-label={summary} className="space-y-1">
        {rows.map((row) => (
          <div key={row.day} className="grid grid-cols-[2rem_repeat(12,minmax(0,1fr))] gap-[3px] items-center">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">{row.day}</span>
            {row.cells.map((cell) => (
              <span key={cell.hour} className={`h-4 sm:h-[18px] rounded ${CELL[cell.kind]}`} />
            ))}
          </div>
        ))}
        <div className="grid grid-cols-[2rem_1fr]">
          <span />
          <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-400">
            <span>8 AM</span>
            <span>12 PM</span>
            <span>4 PM</span>
            <span>8 PM</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function MatchFeedView({ prefs, onApplyViaExtension, onSaveToBoard, isSaved, searchQuery }) {
  const { maxHours, remoteOnly, stipendRequired, weekendsOnly, schedule } = prefs;
  const [selectedId, setSelectedId] = useState(null);
  const [filters, setFilters] = useState(() => ({
    remote: remoteOnly,
    hours: false,
    weekend: weekendsOnly,
    paid: stipendRequired
  }));
  const detailRef = useRef(null);

  const fits = useMemo(
    () => Object.fromEntries(initialJobsData.map((job) => [job.id, getFit(job, prefs)])),
    // prefs is a new object each render; its parts are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [maxHours, remoteOnly, stipendRequired, schedule]
  );

  const query = searchQuery.trim().toLowerCase();
  const visible = sortByFit(
    initialJobsData.filter((job) => {
      if (filters.remote && !job.isRemote) return false;
      if (filters.hours && !(job.hoursTo !== null && job.hoursTo <= maxHours)) return false;
      if (filters.weekend && !job.weekendOnly) return false;
      if (filters.paid && !job.paid) return false;
      if (query && !job.title.toLowerCase().includes(query) && !job.company.toLowerCase().includes(query)) return false;
      return true;
    }),
    (job) => fits[job.id]
  );
  const selectedJob = visible.find((job) => job.id === selectedId) || visible[0] || null;
  const selectedFit = selectedJob ? fits[selectedJob.id] : null;

  const toggle = (name) => setFilters((current) => ({ ...current, [name]: !current[name] }));

  // On small screens the detail sits below the list, so bring it into view.
  const selectJob = (job) => {
    setSelectedId(job.id);
    if (window.matchMedia?.('(max-width: 1023px)').matches) {
      detailRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-5 pb-12 animate-in fade-in duration-150">
      <header className="space-y-1">
        <h1 className="text-2xl md:text-[28px] font-extrabold tracking-tight text-slate-900 dark:text-white">Roles for your week</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {blockedCount(schedule)} class hours blocked · {maxHours} hour weekly limit · {remoteOnly ? 'remote only' : 'remote and hybrid'}
        </p>
      </header>

      <div role="group" aria-label="Filters" className="flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={filters.remote} onClick={() => toggle('remote')} className={chipClass(filters.remote)}>Remote only</button>
        <button type="button" aria-pressed={filters.hours} onClick={() => toggle('hours')} className={chipClass(filters.hours)}>Up to {maxHours} hours</button>
        <button type="button" aria-pressed={filters.weekend} onClick={() => toggle('weekend')} className={chipClass(filters.weekend)}>Weekends</button>
        <button type="button" aria-pressed={filters.paid} onClick={() => toggle('paid')} className={chipClass(filters.paid)}>Paid</button>
        <span className="ml-auto text-xs font-semibold text-slate-600 dark:text-slate-400">
          {visible.length} of {initialJobsData.length} roles · best fit first
        </span>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">No roles match these filters.</p>
          <button
            type="button"
            onClick={() => setFilters({ remote: false, hours: false, weekend: false, paid: false })}
            className="min-h-11 px-5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <ul className="lg:col-span-5 space-y-3 lg:max-h-[calc(100vh-250px)] lg:overflow-y-auto lg:pr-1">
            {visible.map((job) => {
              const fit = fits[job.id];
              const isSelected = selectedJob?.id === job.id;
              return (
                <li key={job.id}>
                  <button
                    type="button"
                    onClick={() => selectJob(job)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`w-full text-left flex flex-col gap-2.5 p-4 rounded-2xl bg-white dark:bg-slate-900 cursor-pointer transition-shadow hover:shadow-md ${
                      isSelected
                        ? 'border-2 border-blue-700 p-[15px]'
                        : 'border border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <span className={`self-start px-2.5 py-1 rounded-full text-xs font-bold ${PILL[fit.status]}`}>{fit.label}</span>
                    <span className="text-base font-bold text-slate-900 dark:text-white leading-snug">{job.title}</span>
                    <span className="text-[13px] text-slate-600 dark:text-slate-400">
                      {job.company} · {job.stipendShort} · {job.hoursRange}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <article
            ref={detailRef}
            className="lg:col-span-7 lg:sticky lg:top-2 scroll-mt-4 min-w-0 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-7 space-y-6 lg:max-h-[calc(100vh-190px)] lg:overflow-y-auto"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">{selectedJob.title}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {selectedJob.company} · {selectedJob.location} · {selectedJob.postedDate}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onSaveToBoard(selectedJob)}
                  className="min-h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-slate-100 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  {isSaved(selectedJob.id) ? 'Saved to Board ✓' : 'Save to Board'}
                </button>
                <button
                  type="button"
                  onClick={() => onApplyViaExtension(selectedJob)}
                  className="min-h-11 px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  Apply via Extension
                </button>
              </div>
            </div>

            <dl className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-3">
              {[
                ['Stipend', selectedJob.stipend],
                ['Weekly hours', selectedJob.hoursRange],
                ['Length', selectedJob.duration]
              ].map(([term, value]) => (
                <div key={term} className="p-3.5 rounded-xl bg-[#F4F6FB] dark:bg-slate-800">
                  <dt className="text-xs text-slate-600 dark:text-slate-400">{term}</dt>
                  <dd className="mt-1 text-base font-bold text-slate-900 dark:text-white">{value}</dd>
                </div>
              ))}
            </dl>

            <WeekStrip job={selectedJob} schedule={schedule} />

            <ul className="space-y-2">
              {selectedFit.notes.map((note, index) => {
                const { icon: Icon, box } = NOTE[note.status];
                return (
                  <li key={`${note.id}-${index}`} className={`flex items-start gap-2.5 px-3.5 py-3 rounded-xl text-sm font-semibold leading-snug ${box}`}>
                    <Icon className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{note.text}</span>
                  </li>
                );
              })}
            </ul>

            <div className="space-y-1.5">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">About the role</h3>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{selectedJob.about}</p>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">What you'll do</h3>
              <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                {selectedJob.deliverables.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-2 shrink-0" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
