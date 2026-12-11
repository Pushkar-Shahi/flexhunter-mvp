import React from 'react';
import { blockedCount, weekCells } from '../lib/fit';

const CELL = {
  free: 'bg-[var(--free)]',
  class: 'bg-[var(--lecture)]',
  clash: 'bg-red-600',
  maybe: 'bg-amber-600'
};

// A role drawn against the student's week.
export default function WeekStrip({ job, schedule }) {
  const rows = weekCells(job, schedule);
  const hasMaybe = rows.some((row) => row.cells.some((cell) => cell.kind === 'maybe'));
  const clashes = rows.flatMap((row) => row.cells.filter((c) => c.kind === 'clash').map((c) => `${row.day} ${c.hour}`));
  const unstated = job.meetings == null;
  const summary = `Week from 8 AM to 8 PM, ${blockedCount(schedule)} class hours.${
    unstated ? ' Meeting times are not stated.' : clashes.length ? ` Clashes: ${clashes.join(', ')}.` : ' No clashes.'
  }`;
  const legend = [
    ['class', 'Class'],
    ...(unstated ? [] : [['clash', 'Clash']]),
    ...(hasMaybe ? [['maybe', 'Possible clash']] : []),
    ['free', 'Free']
  ];

  return (
    <section aria-label="This role against your week" className="rounded-xl border border-[var(--line)] p-3 space-y-3">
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
      {unstated && (
        <p className="text-xs text-slate-600 dark:text-slate-400">Meeting times are not stated, so only your classes are shown.</p>
      )}
    </section>
  );
}
