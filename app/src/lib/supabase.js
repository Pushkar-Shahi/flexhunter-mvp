import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const check = ({ data, error }) => {
  if (error) throw error;
  return data;
};

const createCloud = () => {
  const client = createClient(url, anonKey);
  const table = () => client.from('student_data');

  return {
    onUser(cb) {
      // Deferred: Supabase deadlocks if the callback queries while the auth lock is held.
      const { data } = client.auth.onAuthStateChange((_, session) => {
        const user = session ? { id: session.user.id, email: session.user.email } : null;
        setTimeout(() => cb(user), 0);
      });
      return () => data.subscription.unsubscribe();
    },
    async signIn(email, password) {
      check(await client.auth.signInWithPassword({ email, password }));
    },
    async signUp(email, password) {
      // A throwaway client: Supabase signs a new account straight in, and the student
      // should stay on the sign-in page until they sign in themselves.
      const signUpOnly = createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false, storageKey: 'flexhunter-signup' }
      });
      check(await signUpOnly.auth.signUp({ email, password }));
    },
    async signOut() {
      check(await client.auth.signOut({ scope: 'local' }));
    },
    async load(userId) {
      return check(await table().select('data, updated_at').eq('user_id', userId).maybeSingle());
    },
    async save(userId, data, updatedAt) {
      check(await table().upsert({ user_id: userId, data, updated_at: updatedAt }));
    },
    async remove(userId) {
      check(await table().delete().eq('user_id', userId));
    }
  };
};

export const cloud = url && anonKey ? createCloud() : null;
