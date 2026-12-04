import { useCallback, useEffect, useState } from 'react';

const stillOpen = (job) => !(Date.parse(job.expiresAt) <= Date.now());

// The job list built at publish time. Offline, the service worker hands back the last copy.
export function useJobs() {
  const [list, setList] = useState({ status: 'loading', jobs: [], fetchedAt: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setList((previous) => ({ ...previous, status: 'loading' }));
    (async () => {
      try {
        const reply = await fetch('./jobs.json', { cache: 'no-cache' });
        if (!reply.ok) throw new Error('job list unavailable');
        const data = await reply.json();
        if (!Array.isArray(data?.jobs)) throw new Error('job list unreadable');
        // A saved copy may be days old, so roles that have since closed are left out.
        if (current) setList({ status: 'ready', jobs: data.jobs.filter(stillOpen), fetchedAt: data.fetchedAt ?? null });
      } catch (error) {
        if (current) setList({ status: 'error', jobs: [], fetchedAt: null });
      }
    })();
    return () => {
      current = false;
    };
  }, [attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...list, reload };
}
