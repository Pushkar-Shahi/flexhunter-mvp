import React from 'react';

// Offered once to browsers that still hold the old demo content. Nothing is removed unasked.
export default function DemoDataNotice({ week, entries, onRemove, onKeep }) {
  const what = week && entries ? 'timetable and sample applications' : week ? 'timetable' : 'applications';
  return (
    <div className="flex flex-wrap items-center gap-2 p-3.5 mb-4 rounded-2xl bg-amber-100 dark:bg-slate-800">
      <p className="flex-1 min-w-[14rem] text-sm font-semibold text-amber-950 dark:text-slate-100">
        This browser still holds the old demo {what}. {week && !entries ? 'It is' : 'They are'} not yours.
      </p>
      <button type="button" onClick={onRemove} className="min-h-11 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold cursor-pointer">
        Remove demo data
      </button>
      <button type="button" onClick={onKeep} className="min-h-11 px-4 rounded-xl border border-slate-400 dark:border-slate-600 text-sm font-bold text-slate-900 dark:text-slate-100 cursor-pointer">
        Keep it
      </button>
    </div>
  );
}
