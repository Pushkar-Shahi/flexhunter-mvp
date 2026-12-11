import React, { useState } from 'react';

const card = 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs';
const button = 'min-h-11 px-5 rounded-xl text-sm font-bold cursor-pointer shrink-0';

// Optional Google sign-in that keeps this student's data the same on every device.
export default function AccountCard({ sync, onSignOut }) {
  const [signInError, setSignInError] = useState(null);

  const signIn = () => {
    setSignInError(null);
    sync.signIn().catch((error) => setSignInError(error.message));
  };

  const notice =
    sync.status === 'blocked'
      ? "This browser has another account's data. Delete it before signing in."
      : sync.status === 'error'
        ? "Couldn't sync. Your data is still saved here."
        : signInError;

  return (
    <div className={`max-w-6xl mx-auto mb-12 p-5 space-y-3 ${card}`}>
      <h2 className="text-sm font-bold text-slate-900 dark:text-white">Account</h2>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {sync.user ? (
          <>
            <span className="text-sm text-slate-700 dark:text-slate-300 break-all">{sync.user.email}</span>
            <button type="button" onClick={onSignOut} className={`${button} border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200`}>
              Sign out
            </button>
          </>
        ) : (
          <button type="button" onClick={signIn} className={`${button} bg-blue-700 hover:bg-blue-800 text-white`}>
            Sign in with Google
          </button>
        )}
      </div>
      {notice && <p role="alert" className="text-xs font-bold text-red-700 dark:text-red-400">{notice}</p>}
    </div>
  );
}
