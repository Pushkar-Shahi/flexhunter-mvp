import React from 'react';
import { blockedCount, DAYS, HOURS } from '../lib/fit';

const card = 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs';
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
        className={`relative before:absolute before:-inset-y-2.5 before:inset-x-0 w-11 h-6 shrink-0 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
          on ? 'bg-blue-700 justify-end' : 'bg-slate-400 dark:bg-slate-600 justify-start'
        }`}
      >
        <span className="w-4 h-4 rounded-full bg-white" />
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
  onSave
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
          <h1 className="text-2xl md:text-[28px] font-extrabold text-slate-900 dark:text-white tracking-tight">
            My Availability & Career Preferences
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Tell FlexHunter your limits so it can check each role against your week. Changes save as you make them.
          </p>
        </div>
        <button type="button" onClick={onSave} className="min-h-11 px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold cursor-pointer shrink-0">
          Save Preferences
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className={`${card} p-5 space-y-4`}>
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

        <div className={`${card} p-5 space-y-4`}>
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
            Used to sign your email drafts. Everything stays in this browser; export a backup from the menu to keep a copy.
          </p>
        </div>
      </div>

      <div className={`${card} p-3 sm:p-6 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">College Schedule</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Tap the hours you have class. FlexHunter flags roles whose meetings overlap them.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
            <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <span className="w-3 h-3 rounded bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800" />
              Lecture ({classes} hrs)
            </span>
            <span className="text-slate-700 dark:text-slate-300">{freeHours} free hrs / week</span>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full table-fixed text-center text-xs border-collapse">
            <thead>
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
                      <td key={day} className="p-0.5 sm:p-1">
                        <button
                          type="button"
                          onClick={() => toggleSlot(day, hour)}
                          aria-label={`${day} ${hour}`}
                          aria-pressed={busy}
                          className={`w-full h-8 sm:h-7 rounded border cursor-pointer text-[10px] font-bold truncate ${
                            busy
                              ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-800'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                          }`}
                        >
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
      </div>
    </div>
  );
}
