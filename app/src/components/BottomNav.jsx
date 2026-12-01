import React from 'react';
import { menuItems } from './Sidebar';

const shortLabel = { feed: 'Feed' };

// Phone navigation; the sidebar takes over from the md breakpoint.
export default function BottomNav({ activeView, setActiveView, savedCount = 0 }) {
  return (
    <nav
      aria-label="Mobile"
      className="md:hidden shrink-0 grid grid-cols-5 gap-1 px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800"
    >
      {menuItems.map(({ id, label, icon: Icon }) => {
        const isActive = activeView === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setActiveView(id)}
            aria-current={isActive ? 'page' : undefined}
            className={`relative min-h-[52px] flex flex-col items-center justify-center gap-1 rounded-2xl text-[11px] cursor-pointer ${
              isActive
                ? 'bg-blue-50 text-blue-700 font-bold dark:bg-blue-950 dark:text-blue-300'
                : 'text-slate-600 font-semibold dark:text-slate-400'
            }`}
          >
            <Icon className="w-[22px] h-[22px]" aria-hidden="true" />
            <span>{shortLabel[id] || label}</span>
            {id === 'saved' && savedCount > 0 && (
              <span className="absolute top-1 right-3 min-w-4 h-4 px-1 rounded-full bg-blue-700 text-white text-[10px] font-bold flex items-center justify-center">
                {savedCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
