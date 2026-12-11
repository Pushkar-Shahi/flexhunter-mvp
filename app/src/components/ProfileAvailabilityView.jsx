import React from 'react';
import { blockedCount, DAYS, HOURS } from '../lib/fit';

const card = 'fh-panel';
const field = 'w-full min-h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white';

function Switch({ label, hint, on, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <div className="text-sm font-bold text-slate-800 dark:text-slate-200">{label}</div>
        <div className="text-xs text-slate-600 dark:text-slate-400">{hint}</div>
      </div>
      <button
        type="button"
        onClick={() => onChange(!on)}
        role="switch"
        aria-checked={on}
        aria-label={label}
        className={`min-w-12 min-h-11 shrink-0 flex items-center justify-end cursor-pointer ${
          on ? 'text-blue-700 dark:text-blue-300' : 'text-slate-600 dark:text-slate-300'
        }`}
      >
        <span className="border border-current rounded-full px-2 py-0.5 text-xs font-bold">{on ? 'On' : 'Off'}</span>
      </button>
    </div>
  );
}

// My week: limits, name and timetable. All of it lives in App and saves as it changes.
export default function ProfileAvailabilityView({
  maxHours, setMaxHours,
  remoteOnly, setRemoteOnly,
  stipendRequired, setStipendRequired,
  schedule, setSchedule,
  name, setName,
  portfolio, setPortfolio,
  signedIn, onSave
}) {
  const classes = blockedCount(schedule);
  const freeHours = Math.max(0, DAYS.length * HOURS.length - classes);

  const toggleSlot = (day, hour) => {
    const key = `${day}-${hour}`;
    setSchedule((previous) => {
      if (!previous[key]?.blocked) return { ...previous, [key]: { blocked: true, label: 'Class' } };
      const next = { ...previous };
      delete next[key];
      return next;
    });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12 animate-in fade-in duration-150">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="fh-title">
            My week
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Changes save as you make them.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(260px,1fr)_2fr] gap-4 items-start">
        <div className={`${card} p-4 sm:p-5 space-y-4`}>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Your limits</h2>
          <div className="space-y-2">
            <div className="flex justify-between items-center text-sm font-bold">
              <span className="text-slate-700 dark:text-slate-300">Weekly hours</span>
              <span className="text-blue-700 dark:text-blue-400 font-extrabold">{maxHours} hrs / week</span>
            </div>
            <input
              type="range"
              min="5"
              max="30"
              step="1"
              value={maxHours}
              onChange={(e) => setMaxHours(Number(e.target.value))}
              aria-label="Weekly hours"
              className="w-full h-11 accent-blue-700 cursor-pointer"
            />
            <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 font-semibold">
              <span>5 hrs</span>
              <span>30 hrs</span>
            </div>
          </div>
          <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Switch label="Remote Only" hint="Flag on-site and hybrid roles" on={remoteOnly} onChange={setRemoteOnly} />
            <Switch label="Stipend Required" hint="Flag unpaid roles and roles with no pay stated" on={stipendRequired} onChange={setStipendRequired} />
          </div>
        </div>

        <div className={`${card} min-w-0 lg:row-span-2 p-4 sm:p-6 space-y-4`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">College Schedule</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Tap the hours you have class. FlexHunter flags roles whose meetings overlap them.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                <span className="w-3 h-3 rounded bg-[var(--lecture)]" />
                Lecture ({classes} hrs)
              </span>
              <span className="text-slate-700 dark:text-slate-300">{freeHours} free hrs / week</span>
            </div>
          </div>

          <div className="sm:max-h-[48dvh] overflow-auto border border-slate-200 dark:border-slate-800 rounded-xl">
            <table className="sm:min-w-[420px] w-full table-fixed text-center text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-[var(--surface)]">
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60">
                  <th className="w-12 sm:w-16" aria-label="Hour" />
                  {DAYS.map((day) => (
                    <th key={day} className="py-2.5 px-0.5 sm:px-2 font-bold text-slate-700 dark:text-slate-300 text-[11px] sm:text-xs">{day}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {HOURS.map((hour) => (
                  <tr key={hour} className="border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 h-10 sm:h-9">
                    <td className="py-1 px-1 sm:px-3 text-left font-semibold text-slate-600 dark:text-slate-400 text-[11px] whitespace-nowrap">{hour}</td>
                    {DAYS.map((day) => {
                      const busy = Boolean(schedule[`${day}-${hour}`]?.blocked);
                      return (
                        <td key={day} className="p-[3px] sm:p-1">
                          <button
                            type="button"
                            onClick={() => toggleSlot(day, hour)}
                            aria-label={`${day} ${hour}`}
                            aria-pressed={busy}
                            className={`w-full min-w-0 sm:min-w-11 h-10 sm:h-11 rounded border cursor-pointer text-[10px] font-bold truncate ${
                              busy
                                ? 'bg-[var(--lecture)] text-[var(--paper)] border-transparent'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                            }`}
                          >
                            <span aria-hidden="true" className="sm:hidden">{busy && "✓"}</span>
                            <span className="hidden sm:inline">{busy ? schedule[`${day}-${hour}`].label || 'Class' : ''}</span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" onClick={onSave} className="fh-primary w-full sm:w-auto">
            View match feed
          </button>
        </div>

        <div className={`${card} p-4 sm:p-5 space-y-4`}>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">About you</h2>
          <div className="space-y-1.5">
            <label htmlFor="student-name" className="text-sm font-bold text-slate-700 dark:text-slate-300">Your name</label>
            <input id="student-name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={field} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="student-portfolio" className="text-sm font-bold text-slate-700 dark:text-slate-300">Portfolio link (optional)</label>
            <input id="student-portfolio" type="url" value={portfolio} onChange={(e) => setPortfolio(e.target.value)} className={field} />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Used to sign your email drafts. {signedIn ? 'Your profile syncs with your account.' : 'Your profile is saved in this browser.'}
          </p>
        </div>
      </div>
    </div>
  );
}
