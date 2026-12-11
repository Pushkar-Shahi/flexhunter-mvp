import React, { useState } from 'react';
import { Lock, Mail } from 'lucide-react';

const card = 'fh-panel';
const button = 'min-h-11 px-5 rounded-xl text-sm font-bold cursor-pointer shrink-0';

const field = 'min-h-12 w-full pl-10 pr-3 rounded-xl text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-500 transition-shadow focus:outline-none focus:border-[var(--action)] focus:ring-4 focus:ring-blue-600/15';

// Optional email sign-in that keeps this student's data the same on every device.
export default function AccountCard({ sync, onSignOut }) {
  const [signInError, setSignInError] = useState(null);
  const [created, setCreated] = useState(false);

  const submit = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const creating = event.nativeEvent.submitter?.value === 'create';
    setSignInError(null);
    setCreated(false);
    (creating ? sync.signUp : sync.signIn)(form.get('email'), form.get('password'))
      .then(() => setCreated(creating))
      .catch((error) => setSignInError(error.message));
  };

  const notice =
    sync.status === 'blocked'
      ? "This browser has another account's data. Delete it before signing in."
      : sync.status === 'error'
        ? "Couldn't sync. Your data is still saved here."
        : signInError;

  return (
    <div className={`max-w-6xl mx-auto space-y-3 ${card} ${sync.user ? 'p-5 mb-12' : 'p-6 sm:p-7 shadow-xl shadow-slate-900/10 !rounded-2xl'}`}>
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-[var(--ink)]">{sync.user ? 'Account' : 'Sign in'}</h2>
        {!sync.user && <p className="mt-1 text-sm text-[var(--muted)]">New here? Choose Create account with the same details.</p>}
      </div>
      {sync.user ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-sm text-slate-700 dark:text-slate-300 break-all">{sync.user.email}</span>
          <button type="button" onClick={onSignOut} className={`${button} border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200`}>
            Sign out
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3 pt-1">
          <label htmlFor="login-email" className="text-sm font-semibold">Email</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input id="login-email" name="email" type="email" required autoComplete="email" aria-label="Email" placeholder="Email" className={field} />
          </div>
          <label htmlFor="login-password" className="text-sm font-semibold">Password</label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input id="login-password" name="password" type="password" required minLength={6} autoComplete="current-password" aria-label="Password" placeholder="Password (6+ characters)" className={field} />
          </div>
          <button type="submit" className="fh-primary min-h-12 mt-1 shadow-md shadow-blue-900/20">
            Sign in
          </button>
          <button type="submit" value="create" className={`${button} min-h-12 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 hover:border-[var(--action)]`}>
            Create account
          </button>
        </form>
      )}
      {created && !sync.user && (
        <p role="status" className="text-xs font-bold text-emerald-700 dark:text-emerald-400">Account created. Now click Sign in.</p>
      )}
      {notice && <p role="alert" className="text-xs font-bold text-red-700 dark:text-red-400">{notice}</p>}
    </div>
  );
}
