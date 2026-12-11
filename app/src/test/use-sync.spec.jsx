import { act, renderHook } from '@testing-library/react';
import { useSync } from '../hooks/useSync';
import { stable } from '../lib/sync';

const base = { applications: [], schedule: {}, maxHours: 15, stipendRequired: false, name: 'A', portfolio: '' };
const old = '2026-12-01T00:00:00.000Z', recent = '2026-12-10T00:00:00.000Z';
const user = { id: 'u1', email: 'a@example.com' };
const META = 'flexhunter_sync';
const linked = (data, changedAt, userId = 'u1') =>
  localStorage.setItem(META, JSON.stringify({ userId, synced: stable(data), seen: stable(data), changedAt }));
const meta = () => JSON.parse(localStorage.getItem(META));

const deferred = () => {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
};

const makeCloud = (row = null) => {
  let emit = () => {};
  const cloud = {
    row,
    onUser: vi.fn((cb) => { emit = cb; return () => {}; }),
    signIn: vi.fn(async () => {}),
    signOut: vi.fn(async () => {}),
    load: vi.fn(async () => cloud.row),
    save: vi.fn(async (_, data, updated_at) => { cloud.row = { data, updated_at }; }),
    remove: vi.fn(async () => { cloud.row = null; }),
    emit: (u) => act(() => emit(u))
  };
  return cloud;
};

const settle = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

const setup = (cloud, state = base) => {
  const apply = vi.fn();
  const hook = renderHook(({ state }) => useSync({ cloud, state, apply }), { initialProps: { state } });
  return { ...hook, apply };
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('pushes local data on first sign-in', async () => {
  const cloud = makeCloud();
  setup(cloud, { ...base, darkMode: true, apiKey: 'k' });
  await cloud.emit(user);
  await settle();
  expect(cloud.save).toHaveBeenCalledWith('u1', base, expect.any(String));
  expect(meta()).toMatchObject({ userId: 'u1', synced: stable(base) });
});

it('applies the account data on a clean device', async () => {
  const account = { ...base, name: 'Acc', applications: [{ id: 'x' }] };
  const cloud = makeCloud({ data: account, updated_at: old });
  const { apply } = setup(cloud, { ...base, name: '' });
  await cloud.emit(user);
  await settle();
  expect(apply).toHaveBeenCalledWith(account);
  cloud.save.mock.calls.forEach(([, data]) => expect(data).toEqual(account));
  await settle(2000);
  expect(cloud.load).toHaveBeenCalledTimes(1);
  expect(meta().changedAt).toBe(new Date(Date.now() - 2000).toISOString());
});

it('keeps an edit made while loading', async () => {
  linked(base, old);
  const cloud = makeCloud();
  const load = deferred();
  cloud.load.mockReturnValueOnce(load.promise);
  const { rerender, apply } = setup(cloud);
  await cloud.emit(user);
  rerender({ state: { ...base, name: 'new' } });
  load.resolve({ data: base, updated_at: old });
  await settle();
  expect(cloud.save).toHaveBeenCalledWith('u1', { ...base, name: 'new' }, expect.any(String));
  expect(apply).not.toHaveBeenCalled();
});

it('keeps local data when save fails', async () => {
  const cloud = makeCloud();
  cloud.save.mockRejectedValue(new Error('offline'));
  const { result, apply } = setup(cloud);
  await cloud.emit(user);
  await settle();
  expect(result.current.status).toBe('error');
  expect(apply).not.toHaveBeenCalled();
  expect(result.current.unsynced).toBe(true);
});

it('does nothing without a cloud', async () => {
  const { result } = setup(null);
  await settle(2000);
  expect(result.current.user).toBeNull();
  expect(result.current.unsynced).toBe(false);
});

it('uploads a change 1500 ms after it is made', async () => {
  const cloud = makeCloud();
  const { rerender } = setup(cloud);
  await cloud.emit(user);
  await settle(100);
  rerender({ state: { ...base, name: 'B' } });
  await settle(1400);
  expect(cloud.save).toHaveBeenCalledTimes(1);
  await settle(200);
  expect(cloud.save).toHaveBeenLastCalledWith('u1', { ...base, name: 'B' }, expect.any(String));
});

it('treats the same user signing in again as no change', async () => {
  const cloud = makeCloud();
  setup(cloud);
  await cloud.emit(user);
  await settle();
  await cloud.emit({ ...user });
  await settle();
  expect(cloud.load).toHaveBeenCalledTimes(1);
});

it('does not count pulled data as a new local change', async () => {
  linked(base, old);
  const account = { ...base, name: 'Other device' };
  const cloud = makeCloud({ data: account, updated_at: recent });
  const { rerender, apply } = setup(cloud);
  await cloud.emit(user);
  await settle();
  expect(apply).toHaveBeenCalledWith(account);
  await settle(2000);
  expect(cloud.load).toHaveBeenCalledTimes(1);
  expect(meta().changedAt).toBe(recent);
  rerender({ state: account });
  await settle(2000);
  expect(cloud.save).not.toHaveBeenCalled();
});

it('uploads only student data after a first-sign-in merge', async () => {
  const demo = { id: 'app-saved-1', company: 'Brightside Co.', title: 'Content Writing Intern' };
  const cloud = makeCloud({ data: { ...base, applications: [{ id: 'x' }] }, updated_at: old });
  setup(cloud, { ...base, darkMode: true, applications: [demo, { id: 'y' }] });
  await cloud.emit(user);
  await settle();
  expect(cloud.save).toHaveBeenCalledWith('u1', { ...base, applications: [{ id: 'y' }, { id: 'x' }] }, expect.any(String));
});

it('signs out and is blocked when this browser holds another account', async () => {
  linked(base, old, 'u2');
  const cloud = makeCloud();
  const { result } = setup(cloud);
  await cloud.emit(user);
  await settle();
  expect(cloud.signOut).toHaveBeenCalled();
  expect(cloud.save).not.toHaveBeenCalled();
  expect(result.current.status).toBe('blocked');
  expect(result.current.user).toBeNull();
});

it('unlinks when the account data was deleted elsewhere', async () => {
  linked(base, old);
  const cloud = makeCloud();
  const { result } = setup(cloud);
  await cloud.emit(user);
  await settle();
  expect(cloud.save).not.toHaveBeenCalled();
  expect(cloud.signOut).toHaveBeenCalled();
  expect(meta()).toBeNull();
  expect(result.current.user).toBeNull();
});

it('does not let a running sync write after sign out', async () => {
  const cloud = makeCloud();
  const load = deferred();
  cloud.load.mockReturnValueOnce(load.promise);
  const { result } = setup(cloud);
  await cloud.emit(user);
  let done;
  act(() => { done = result.current.signOut(); });
  load.resolve(null);
  await settle(2000);
  await done;
  expect(cloud.save).not.toHaveBeenCalled();
  expect(cloud.signOut).toHaveBeenCalled();
  expect(result.current.user).toBeNull();
});

it('removes account data without a pending sync uploading it again', async () => {
  const cloud = makeCloud();
  const { result, rerender } = setup(cloud);
  await cloud.emit(user);
  await settle();
  rerender({ state: { ...base, name: 'B' } });
  await act(() => result.current.removeAccountData());
  await settle(2000);
  expect(cloud.remove).toHaveBeenCalledWith('u1');
  expect(cloud.row).toBeNull();
  expect(cloud.save).toHaveBeenCalledTimes(1);
  expect(meta()).toBeNull();
  expect(cloud.signOut).toHaveBeenCalled();
  expect(result.current.user).toBeNull();
});

it('leaves everything as it was when removing fails', async () => {
  const cloud = makeCloud();
  cloud.remove.mockRejectedValue(new Error('offline'));
  const { result } = setup(cloud);
  await cloud.emit(user);
  await settle();
  const before = meta();
  await act(() => expect(result.current.removeAccountData()).rejects.toThrow('offline'));
  expect(meta()).toEqual(before);
  expect(cloud.signOut).not.toHaveBeenCalled();
  expect(result.current.user).toEqual(user);
});

it('unlinks even when the sign-out revoke fails', async () => {
  linked(base, old);
  const cloud = makeCloud();
  cloud.signOut.mockRejectedValue(new Error('offline'));
  const { result } = setup(cloud);
  await cloud.emit(user);
  await settle();
  expect(meta()).toBeNull();
  expect(result.current.user).toBeNull();
  expect(result.current.status).toBe('idle');
});

it('signs out even when the revoke request fails', async () => {
  const cloud = makeCloud();
  const { result } = setup(cloud);
  await cloud.emit(user);
  await settle();
  cloud.signOut.mockRejectedValue(new Error('offline'));
  await act(() => result.current.signOut());
  expect(meta()).toBeNull();
  expect(result.current.user).toBeNull();
});

it('finishes removing account data when the revoke request fails', async () => {
  const cloud = makeCloud();
  const { result, rerender } = setup(cloud);
  await cloud.emit(user);
  await settle();
  cloud.signOut.mockRejectedValue(new Error('offline'));
  rerender({ state: { ...base, name: 'B' } });
  await act(() => result.current.removeAccountData());
  await settle(2000);
  expect(cloud.row).toBeNull();
  expect(cloud.save).toHaveBeenCalledTimes(1);
  expect(meta()).toBeNull();
  expect(result.current.user).toBeNull();
});
