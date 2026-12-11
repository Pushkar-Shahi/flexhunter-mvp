const query = { error: null };
query.eq = () => query;
query.select = () => query;
query.delete = () => query;
query.upsert = () => query;
query.maybeSingle = () => query;

vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ from: () => query }) }));

const load = async (url, key) => {
  vi.resetModules();
  vi.stubEnv('VITE_SUPABASE_URL', url);
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', key);
  return (await import('../lib/supabase')).cloud;
};

afterEach(() => vi.unstubAllEnvs());

it('is off unless both settings are present', async () => {
  expect(await load('', '')).toBeNull();
  expect(await load('https://x.supabase.co', '')).toBeNull();
  expect(await load('', 'anon')).toBeNull();
});

it('rejects when Supabase returns an error', async () => {
  const cloud = await load('https://x.supabase.co', 'anon');
  query.error = new Error('denied');
  await expect(cloud.load('u1')).rejects.toThrow('denied');
  await expect(cloud.save('u1', {}, '2026-12-11T00:00:00Z')).rejects.toThrow('denied');
  await expect(cloud.remove('u1')).rejects.toThrow('denied');
});

it('stays off in tests even when a developer has app/.env.local', () => {
  expect(import.meta.env.VITE_SUPABASE_URL).toBe('');
  expect(import.meta.env.VITE_SUPABASE_ANON_KEY).toBe('');
});
