import React from 'react';
import { Compass, Kanban, Sliders, Bookmark, FileText, ChevronLeft, ChevronRight } from 'lucide-react';
import { InstallCard } from './InstallPrompt';

export const menuItems = [
  { id: 'feed', label: 'Match feed', icon: Compass },
  { id: 'tracker', label: 'Tracker', icon: Kanban },
  { id: 'settings', label: 'My week', icon: Sliders },
  { id: 'saved', label: 'Saved', icon: Bookmark },
  { id: 'resume', label: 'Resume', icon: FileText }
];

export function LogoMark({ className = 'w-8 h-8' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#2563EB" />
      <rect x="7" y="8" width="5" height="16" rx="2" fill="#fff" />
      <rect x="14" y="8" width="11" height="5" rx="2" fill="#fff" />
      <rect x="14" y="15" width="7" height="5" rx="2" fill="#6EE7B7" />
    </svg>
  );
}

// Icon rail from md, full sidebar from lg; phones use BottomNav instead.
export default function Sidebar({
  activeView,
  setActiveView,
  isCollapsed,
  setIsCollapsed,
  savedCount,
  install
}) {
  const labelClass = isCollapsed ? 'hidden' : 'hidden lg:inline';

  return (
    <aside
      className={`${
        isCollapsed ? 'w-[76px]' : 'w-[76px] lg:w-60'
      } hidden md:flex bg-slate-900 text-slate-200 flex-col justify-between shrink-0 overflow-y-auto transition-all duration-200 ease-in-out select-none z-10`}
    >
      <div>
        <div className={`h-16 px-4 flex items-center ${isCollapsed ? 'justify-center' : 'justify-center lg:justify-between'}`}>
          <div className={`items-center gap-2.5 ${isCollapsed ? 'flex lg:hidden' : 'flex'}`}>
            <LogoMark />
            {!isCollapsed && <span className="hidden lg:inline text-lg font-extrabold text-white tracking-tight">FlexHunter</span>}
          </div>
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden lg:flex w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 items-center justify-center cursor-pointer"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav aria-label="Main" className="p-3 space-y-1.5">
          {menuItems.map(({ id, label, icon: Icon }) => {
            const isActive = activeView === id;
            const badge = id === 'saved' && savedCount > 0 ? savedCount : null;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveView(id)}
                aria-current={isActive ? 'page' : undefined}
                title={label}
                className={`w-full min-h-11 flex items-center ${isCollapsed ? 'justify-center' : 'justify-center lg:justify-between'} px-3 rounded-xl text-sm cursor-pointer transition-colors ${
                  isActive ? 'bg-blue-600 text-white font-bold' : 'text-slate-300 font-semibold hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span className={labelClass}>{label}</span>
                </span>
                {badge && !isCollapsed && (
                  <span className="hidden lg:inline px-2 py-0.5 rounded-full bg-slate-700 text-white text-[11px] font-bold">{badge}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-3">
        {!isCollapsed && <InstallCard offer={install?.offer} onInstall={install?.install} onDismiss={install?.dismiss} />}
      </div>
    </aside>
  );
}
