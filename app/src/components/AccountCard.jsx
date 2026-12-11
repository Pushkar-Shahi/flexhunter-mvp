import React, { useState } from 'react';

const card = 'fh-panel';
const button = 'min-h-11 px-5 rounded-xl text-sm font-bold cursor-pointer shrink-0';

const field = 'min-h-11 w-full px-3 rounded-xl text-sm border border-slate-300 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white';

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
    <div className={`max-w-6xl mx-auto p-5 space-y-3 ${card} ${sync.user ? 'mb-12' : ''}`}>
      <h2 className="text-xl font-bold tracking-tight text-[var(--ink)]">{sync.user ? 'Account' : 'Sign in'}</h2>
      {sync.user ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-sm text-slate-700 dark:text-slate-300 break-all">{sync.user.email}</span>
          <button type="button" onClick={onSignOut} className={`${button} border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200`}>
            Sign out
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <label htmlFor="login-email" className="text-sm font-semibold">Email</label>
          <input id="login-email" name="email" type="email" required autoComplete="email" aria-label="Email" placeholder="Email" className={field} />
          <label htmlFor="login-password" className="text-sm font-semibold">Password</label>
          <input id="login-password" name="password" type="password" required minLength={6} autoComplete="current-password" aria-label="Password" placeholder="Password (6 or more characters)" className={field} />
          <button type="submit" className="fh-primary">
            Sign in
          </button>
          <button type="submit" value="create" className={`${button} border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200`}>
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
