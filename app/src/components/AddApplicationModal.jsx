import DialogFrame from './DialogFrame';
import React, { useState } from 'react';
import { X, Plus, Building2, Briefcase, Clock, IndianRupee, AlertCircle, Link as LinkIcon, Calendar } from 'lucide-react';

export default function AddApplicationModal({ isOpen, onClose, onAddApplication }) {
  if (!isOpen) return null;

  const [company, setCompany] = useState('');
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState('applied');
  const [hours, setHours] = useState('');
  const [stipend, setStipend] = useState('');
  const [pill, setPill] = useState('');
  const [pillType, setPillType] = useState('neutral');
  const [jobLink, setJobLink] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!company.trim() || !title.trim()) return;

    const newApp = {
      id: `app-custom-${Date.now()}`,
      company: company.trim(),
      title: title.trim(),
      dateMeta: 'Added today',
      status,
      hoursRange: hours ? `${hours} hrs/wk` : '',
      stipend: stipend.trim(),
      pill: pill.trim(),
      pillType,
      jobLink: jobLink.trim(),
      notes: notes.trim() ? [notes.trim()] : []
    };

    onAddApplication(newApp);
    onClose();
  };

  return (
    <DialogFrame label="Add New Application" width="max-w-lg" onClose={onClose}>
        
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-lg font-bold tracking-tight text-[var(--ink)]">
                Add New Application
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Track a role you found on another site.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close"
            className="grid place-items-center p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 ">
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="application-company" className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1">
                <Building2 className="w-3 h-3 text-slate-400" />
                <span>Company Name *</span>
              </label>
              <input id="application-company"
                type="text"
                required
                placeholder="e.g. Swiggy, Zerodha, Vercel"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="w-full text-sm p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="application-title" className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1">
                <Briefcase className="w-3 h-3 text-slate-400" />
                <span>Role / Title *</span>
              </label>
              <input id="application-title"
                type="text"
                required
                placeholder="e.g. UI/UX Intern, Growth Associate"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full text-sm p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label htmlFor="application-stage" className="text-sm font-semibold text-slate-700 dark:text-slate-300">Stage</label>
              <select id="application-stage"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full text-sm p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none font-semibold cursor-pointer"
              >
                <option value="saved">Saved</option>
                <option value="applied">Applied</option>
                <option value="interview">Screening / Interview</option>
                <option value="offers">Offers</option>
                <option value="rejected">Rejected / Ghosted</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="application-hours" className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1">
                <Clock className="w-3 h-3 text-slate-400" />
                <span>Hours / Week</span>
              </label>
              <input id="application-hours"
                type="number"
                min="1"
                max="40"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="w-full text-sm p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none font-medium"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="application-stipend" className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1">
                <IndianRupee className="w-3 h-3 text-slate-400" />
                <span>Stipend</span>
              </label>
              <input id="application-stipend"
                type="text"
                value={stipend}
                onChange={(e) => setStipend(e.target.value)}
                className="w-full text-sm p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none font-medium"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="application-followup" className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1">
              <Calendar className="w-3 h-3 text-slate-400" />
              <span>Next Action / Follow-Up Tag</span>
            </label>
            <div className="flex gap-2">
              <input id="application-followup"
                type="text"
                placeholder="e.g. Follow-up due in 3 days, Interview Tuesday 2 PM"
                value={pill}
                onChange={(e) => setPill(e.target.value)}
                className="min-w-0 flex-1 text-sm p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none font-medium"
              />
              <select aria-label="Follow-up urgency"
                value={pillType}
                onChange={(e) => setPillType(e.target.value)}
                className="text-sm p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none font-semibold cursor-pointer"
              >
                <option value="dark">Due / Urgent</option>
                <option value="neutral">Neutral / Info</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="application-link" className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1">
              <LinkIcon className="w-3 h-3 text-slate-400" />
              <span>Job Posting URL (Optional)</span>
            </label>
            <input id="application-link"
              type="url"
              placeholder="https://internshala.com/internship/..."
              value={jobLink}
              onChange={(e) => setJobLink(e.target.value)}
              className="w-full text-sm p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none font-medium placeholder:text-slate-600 dark:placeholder:text-slate-300"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="application-notes" className="text-sm font-semibold text-slate-700 dark:text-slate-300">Initial Notes (Optional)</label>
            <textarea id="application-notes"
              rows="3"
              placeholder="e.g. Referral from senior; submitted custom Canva portfolio sample."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full text-sm p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none font-medium leading-relaxed"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-md shadow-blue-500/20"
            >
              Create Application
            </button>
          </div>

        </form>

    </DialogFrame>
  );
}
