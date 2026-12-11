import React from 'react';
import { X } from 'lucide-react';

// Two looks for the same offer: a dark card in the sidebar and a light banner on phones.
// offer: 'install' (browser can install it) or 'ios' (add it from the Share sheet).

const IOS_STEPS = 'Tap Share, then Add to Home Screen.';

export function InstallCard({ offer, onInstall, onDismiss }) {
  if (!offer) return null;
  return (
    <div className="hidden lg:flex flex-col gap-2.5 p-4 rounded-2xl bg-slate-800">
      <span className="text-[13px] font-bold text-white">Use it like an app</span>
      <span className="text-xs leading-relaxed text-slate-300">
        {offer === 'install' ? 'Install FlexHunter to open it from your dock or home screen.' : IOS_STEPS}
      </span>
      {offer === 'install' && (
        <button
          type="button"
          onClick={onInstall}
          className="min-h-11 rounded-xl bg-white text-slate-900 text-[13px] font-bold cursor-pointer hover:bg-slate-100"
        >
          Install app
        </button>
      )}
      <button type="button" onClick={onDismiss} className="min-h-11 text-xs font-semibold text-slate-400 hover:text-white cursor-pointer">
        Not now
      </button>
    </div>
  );
}

export function InstallBanner({ offer, onInstall, onDismiss }) {
  if (!offer) return null;
  return (
    <div className="md:hidden flex items-center gap-2 pl-4 pr-1 py-2 mb-3 rounded-2xl bg-[#E0E9FF] dark:bg-slate-800">
      <span className="flex-1 text-[13px] leading-snug font-semibold text-blue-950 dark:text-slate-100">
        {offer === 'install' ? 'Add FlexHunter to your home screen. It opens offline.' : `Add FlexHunter to your home screen: ${IOS_STEPS.toLowerCase()}`}
      </span>
      {offer === 'install' && (
        <button
          type="button"
          onClick={onInstall}
          className="min-h-11 px-4 rounded-xl bg-blue-700 text-white text-[13px] font-bold cursor-pointer"
        >
          Install
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss install suggestion"
        className="w-11 h-11 flex items-center justify-center rounded-xl text-blue-900 dark:text-slate-300 cursor-pointer"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
