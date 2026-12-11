import { useCallback, useEffect, useRef, useState } from 'react';
import { decide, mergeFirstSignIn, stable, studentData } from '../lib/sync';
import { readBrowserData } from '../lib/browserData';

const META_KEY = 'flexhunter_sync';
const DELAY = 1500;

// Read from storage every time: clearing browser data removes this key behind the hook's back.
const readMeta = () => {
  try {
    return JSON.parse(localStorage.getItem(META_KEY));
  } catch (error) {
    return null;
  }
};

const now = () => new Date().toISOString();

export function useSync({ cloud, state, apply }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('idle');
  // False until Supabase has said whether anyone is signed in.
  const [ready, setReady] = useState(false);
  const [, setMetaVersion] = useState(0);
  const current = stable(studentData(state));

  const stateRef = useRef(state);
  stateRef.current = state;
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const userRef = useRef(null);
  const queue = useRef(Promise.resolve());
  const timer = useRef(null);
  // Bumped by sign out and delete: syncs queued before then must not write.
  const epoch = useRef(0);
  const syncRef = useRef(null);
  // The data this tab last saw. Tabs share the sync record but not React state,
  // so only a change from this tab's own copy counts as an edit made here.
  const noted = useRef(current);

  const schedule = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => syncRef.current(), DELAY);
  }, []);

  const writeMeta = useCallback((meta) => {
    if (meta) localStorage.setItem(META_KEY, JSON.stringify(meta));
    else localStorage.removeItem(META_KEY);
    setMetaVersion((v) => v + 1);
  }, []);

  const setSignedIn = useCallback((next) => {
    userRef.current = next;
    setUser(next);
  }, []);

  // Records an edit made in this tab. Returns false when its data has not changed (e.g. just applied).
  const noteChange = useCallback(() => {
    const seen = stable(studentData(stateRef.current));
    if (seen === noted.current) return false;
    noted.current = seen;
    const meta = readMeta();
    if (meta) writeMeta({ ...meta, seen, changedAt: now() });
    return true;
  }, [writeMeta]);

  // auth-js drops the local session before revoking it, so a failed revoke still signs out here.
  const leave = useCallback(async () => {
    try {
      await cloud.signOut();
    } catch (error) {
      // Signed out locally; only the server-side revoke failed.
    }
    writeMeta(null);
    setSignedIn(null);
    setStatus('idle');
  }, [cloud, setSignedIn, writeMeta]);

  const enqueue = useCallback((task) => {
    const run = queue.current.then(task);
    queue.current = run.catch(() => {});
    return run;
  }, []);

  const requestSync = useCallback(() => {
    const started = epoch.current;
    return enqueue(async () => {
      const signedIn = userRef.current;
      const live = () => started === epoch.current && userRef.current?.id === signedIn?.id;
      if (!signedIn || !live() || !navigator.onLine) return;
      const userId = signedIn.id;
      setStatus('syncing');
      try {
        const row = await cloud.load(userId);
        if (!live()) return;
        noteChange();
        const meta = readMeta();
        let data = studentData(stateRef.current);
        if (meta && stable(data) !== meta.seen) {
          // A tab that closed (or failed to upload) left the newest data in this browser's storage:
          // take it over so it still reaches the account. This tab's own older copy is never uploaded.
          const stored = studentData(readBrowserData());
          if (stable(stored) === meta.seen) {
            noted.current = meta.seen;
            stateRef.current = { ...stateRef.current, ...stored };
            applyRef.current(stored);
            data = stored;
          }
        }
        const local = stable(data);
        const action = decide({ meta, userId, data, row });

        if (action === 'blocked') {
          await cloud.signOut();
          setSignedIn(null);
          setStatus('blocked');
          return;
        }
        if (action === 'unlink') {
          await leave();
          return;
        }
        if (action === 'wait') {
          // Another tab's newer data is not uploaded yet; its upload wakes this tab (see onStorage).
          setStatus('idle');
          return;
        }
        if (action === 'pull') {
          const remote = stable(row.data);
          noted.current = remote;
          writeMeta({ userId, synced: remote, seen: remote, changedAt: row.updated_at });
          applyRef.current(row.data);
          // Return before noteChange: state still holds the pre-apply data until the next render.
          setStatus('idle');
          return;
        }
        if (action === 'merge') {
          const merged = studentData(mergeFirstSignIn(data, row.data));
          const mergedKey = stable(merged);
          const changedAt = now();
          noted.current = mergedKey;
          writeMeta({ userId, synced: stable(row.data), seen: mergedKey, changedAt });
          applyRef.current(merged);
          if (mergedKey !== stable(row.data)) {
            await cloud.save(userId, merged, changedAt);
            if (!live()) return;
            writeMeta({ ...readMeta(), synced: mergedKey });
          }
          setStatus('idle');
          return;
        }
        if (action === 'push') {
          const updatedAt = meta?.changedAt ?? now();
          // Tells other tabs signing in now that this data is on its way up.
          if (!meta) writeMeta({ userId, synced: null, seen: local, changedAt: updatedAt });
          await cloud.save(userId, data, updatedAt);
          if (!live()) return;
          const latest = readMeta();
          writeMeta({ userId, synced: local, seen: latest?.seen ?? local, changedAt: latest?.changedAt ?? updatedAt });
        } else {
          writeMeta({ ...meta, synced: local });
        }
        // An edit made while saving is queued like any other.
        if (noteChange()) schedule();
        setStatus('idle');
      } catch (error) {
        if (live()) setStatus('error');
      }
    });
  }, [cloud, enqueue, leave, noteChange, schedule, setSignedIn, writeMeta]);
  syncRef.current = requestSync;

  // Stops pending and running syncs, then runs `task` once they have finished.
  const stopSyncing = useCallback((task) => {
    clearTimeout(timer.current);
    epoch.current += 1;
    return enqueue(task).catch((error) => {
      if (userRef.current) schedule();
      throw error;
    });
  }, [enqueue, schedule]);

  useEffect(() => {
    if (noteChange() && userRef.current) schedule();
  }, [current, noteChange, schedule]);

  useEffect(() => {
    if (!cloud) return undefined;
    const unsubscribe = cloud.onUser((next) => {
      setReady(true);
      // Token refreshes repeat the same user.
      if ((next?.id ?? null) === (userRef.current?.id ?? null)) return;
      clearTimeout(timer.current);
      setSignedIn(next);
      if (next) requestSync();
      else setStatus((s) => (s === 'blocked' ? s : 'idle'));
    });
    const onVisible = () => {
      if (document.visibilityState === 'visible' && userRef.current) requestSync();
    };
    const onOnline = () => {
      if (userRef.current) requestSync();
    };
    // Another tab finished uploading data this tab does not have yet.
    const onStorage = (event) => {
      if (event.key !== META_KEY || !userRef.current) return;
      const meta = readMeta();
      if (meta && meta.synced === meta.seen && meta.seen !== noted.current) requestSync();
    };
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      unsubscribe();
      clearTimeout(timer.current);
      epoch.current += 1;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('storage', onStorage);
    };
  }, [cloud, requestSync, setSignedIn]);

  const signUp = useCallback(async (email, password) => {
    if (cloud) await cloud.signUp(email, password);
  }, [cloud]);

  const signIn = useCallback(async (email, password) => {
    if (cloud) await cloud.signIn(email, password);
  }, [cloud]);

  // Leaves app data alone: the caller clears it.
  const signOut = useCallback(() => {
    if (!cloud) return Promise.resolve();
    return stopSyncing(leave);
  }, [cloud, leave, stopSyncing]);

  const removeAccountData = useCallback(() => {
    const signedIn = userRef.current;
    if (!cloud || !signedIn) return Promise.reject(new Error('Not signed in'));
    return stopSyncing(async () => {
      await cloud.remove(signedIn.id);
      await leave();
    });
  }, [cloud, leave, stopSyncing]);

  // For when this browser's data is cleared while signed out (e.g. after 'blocked').
  const clearStatus = useCallback(() => setStatus('idle'), []);

  const meta = readMeta();
  // Browser-wide: an edit from any tab that is not in the account yet.
  const unsynced = Boolean(user) && (!meta || meta.synced !== meta.seen);
  return { ready, user, status, unsynced, signIn, signUp, signOut, removeAccountData, clearStatus };
}
