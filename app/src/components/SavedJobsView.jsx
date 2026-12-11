import React from 'react';
import { Bookmark, Trash2, Compass, ArrowRight } from 'lucide-react';
import FitLabel from './FitLabel';
import { getFit } from '../lib/fit';
import { entryLink } from '../lib/links';

export default function SavedJobsView({
  savedApplications, jobs = [], prefs,
  onRemoveFromSaved,
  onGoToFeed
}) {
  const jobsById = new Map(jobs.map(job => [job.id, job]));
  const hasSaved = savedApplications && savedApplications.length > 0;

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-150">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h1 className="fh-title">
            Saved Jobs
          </h1>
          <p className="fh-meta mt-1">
            {savedApplications.length} saved {savedApplications.length === 1 ? 'role' : 'roles'}
          </p>
        </div>

        <button
          onClick={onGoToFeed}
          className="fh-primary inline-flex items-center justify-center gap-2"
        >
          <Compass className="w-3.5 h-3.5" />
          <span>Explore More Roles</span>
        </button>
      </div>

      {!hasSaved ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-12 text-center my-6 space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center mx-auto">
            <Bookmark className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-white">No saved jobs yet</h3>
          <p className="fh-meta max-w-sm mx-auto">
            When you browse the Match Feed, click "Save to Board" on any role to collect them here.
          </p>
          <button
            onClick={onGoToFeed}
            className="fh-primary"
          >
            Go to Match Feed
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {savedApplications.map((app) => {
            const job = jobsById.get(app.jobId);
            return (
              <div
                key={app.id}
                className="fh-panel p-5 flex flex-col justify-between"
              >
                <div>
                  {/* Top: Company and Delete Button */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg tracking-tight font-extrabold text-slate-900 dark:text-white leading-snug">
                        {app.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                        {app.company}
                      </p>
                    </div>

                    <button
                      onClick={() => onRemoveFromSaved(app.id)}
                      className="shrink-0 grid place-items-center h-11 w-11 rounded-lg text-slate-600 dark:text-slate-300 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      title="Remove from saved"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Status Pill */}
                  {app.pill && (
                    <div className="mt-2.5">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        {app.pill}
                      </span>
                    </div>
                  )}

                  <div className="mt-4 space-y-2">
                    {job && prefs && <FitLabel fit={getFit(job, prefs)} />}
                    {(job?.payText || app.stipend) && <p className="fh-meta">{job?.payText || app.stipend}</p>}
                  </div>
                </div>

                {/* Bottom Actions */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-600 dark:text-slate-300 font-semibold">
                    {app.dateMeta}
                  </span>

                  {entryLink(app) && (
                    <a
                      href={entryLink(app)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center space-x-1.5 min-h-11 px-3.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold transition-all"
                    >
                      <span>Open listing</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
