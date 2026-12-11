import DialogFrame from './DialogFrame';
import React, { useState } from 'react';
import { Check, Copy, Mail, X } from 'lucide-react';
import { buildDraft } from '../lib/drafts';

export default function EmailDraftModal({ application, profile, onClose }) {
  const [copy, setCopy] = useState('idle'); // 'idle' | 'copied' | 'failed'
  if (!application) return null;

  const { heading, subject, body } = buildDraft(application, profile);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      setCopy('copied');
      setTimeout(() => setCopy('idle'), 2500);
    } catch (error) {
      setCopy('failed');
    }
  };

  return (
    <DialogFrame label={heading} width="max-w-xl" onClose={onClose}>
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <Mail className="w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h3 className="text-lg font-bold tracking-tight text-[var(--ink)]">{heading}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 truncate">{application.company} · {application.title}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="w-11 h-11 flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 cursor-pointer">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4 ">
          <div className="space-y-1">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Subject</span>
            <div className="p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-semibold text-slate-800 dark:text-slate-100 break-words">
              {subject}
            </div>
          </div>
          <textarea
            readOnly
            rows="10"
            aria-label="Email message"
            value={body}
            className="w-full text-sm p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 leading-relaxed"
          />
          <p className="text-xs text-slate-600 dark:text-slate-400">Check it, then send it from your own email. Add your name in My week to sign it.</p>
          {copy === 'failed' && (
            <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-400">Couldn't copy. Select the text and copy it.</p>
          )}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <button type="button" onClick={onClose} className="min-h-11 px-4 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
            Close
          </button>
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy email and subject"
            className="min-h-11 px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
          >
            {copy === 'copied' ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
            <span>{copy === 'copied' ? 'Copied' : 'Copy email and subject'}</span>
          </button>
        </div>
    </DialogFrame>
  );
}
