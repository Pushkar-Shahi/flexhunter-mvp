import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

const student = { id: 'u1', email: 'asha@example.com' };
const SIGN_OUT = 'Sign out and remove FlexHunter data from this browser?';
const UNSYNCED = " Some changes haven't synced yet and will be lost.";

const makeCloud = () => {
  let emit = () => {};
  const cloud = {
    row: null,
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

const job = { id: 'job-1', company: 'Acme Studio', title: 'Design Intern', status: 'saved' };
const seedStudent = () => {
  localStorage.setItem('flexhunter_exact_apps', JSON.stringify([job]));
  localStorage.setItem('flexhunter_schedule', JSON.stringify({ 'Sat-8 AM': { blocked: true, label: 'Class' } }));
};
const expectStudentGone = () => {
  expect(screen.getByLabelText('Your name')).toHaveValue('');
  expect(screen.getByRole('button', { name: 'Sat 8 AM' })).toHaveAttribute('aria-pressed', 'false');
  expect(flexhunterData()).not.toMatch(/Asha|Acme Studio|Sat-8 AM/);
};

const flexhunterData = () =>
  Object.keys(localStorage).filter((key) => key.startsWith('flexhunter_')).map((key) => localStorage.getItem(key)).join(' ');

let user;
beforeEach(() => {
  user = userEvent.setup();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ fetchedAt: null, jobs: [] }) }));
});
afterEach(() => vi.unstubAllGlobals());

// Signs in on a clean browser and waits for the first push.
const signedIn = async () => {
  seedStudent();
  const cloud = makeCloud();
  render(<App cloud={cloud} />);
  await cloud.emit(student);
  await waitFor(() => expect(cloud.save).toHaveBeenCalled());
  await screen.findByText(student.email);
  return cloud;
};

const clearMyData = async () => {
  await user.click(screen.getByTitle('Profile & Data Management'));
  await user.click(screen.getByRole('button', { name: /Clear my data/i }));
};

it('shows no account card when not configured', () => {
  render(<App cloud={null} />);
  expect(screen.getByLabelText('Your name')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Sign in with Google' })).not.toBeInTheDocument();
});

it('offers Google sign-in and shows why it failed', async () => {
  const cloud = makeCloud();
  cloud.signIn.mockRejectedValue(new Error('Popup closed'));
  render(<App cloud={cloud} />);
  await user.click(screen.getByRole('button', { name: 'Sign in with Google' }));
  expect(cloud.signIn).toHaveBeenCalled();
  expect(await screen.findByText('Popup closed')).toBeInTheDocument();
});

it('says when Google sign-in was cancelled and cleans the address', async () => {
  window.history.replaceState(null, '', '/app/?error=access_denied&error_code=403&error_description=The+user+denied&tab=1#top');
  render(<App cloud={makeCloud()} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Google sign-in was cancelled.');
  expect(window.location.pathname + window.location.search + window.location.hash).toBe('/app/?tab=1#top');
  window.history.replaceState(null, '', '/');
});

it('leaves the address alone when sign-in is not configured', () => {
  window.history.replaceState(null, '', '/?error=access_denied');
  render(<App cloud={null} />);
  expect(window.location.search).toBe('?error=access_denied');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  window.history.replaceState(null, '', '/');
});

it('sign out clears this browser and keeps the account row', async () => {
  const cloud = await signedIn();
  await user.type(screen.getByLabelText('Your name'), 'Asha');
  await waitFor(() => expect(cloud.row.data.name).toBe('Asha'), { timeout: 3000 });

  await user.click(screen.getByRole('button', { name: 'Sign out' }));

  expect(window.confirm).toHaveBeenCalledWith(SIGN_OUT);
  await screen.findByRole('button', { name: 'Sign in with Google' });
  expect(cloud.signOut).toHaveBeenCalled();
  expect(cloud.remove).not.toHaveBeenCalled();
  expect(cloud.row.data).toMatchObject({ name: 'Asha', applications: [job] });
  expectStudentGone();
  expect(localStorage.getItem('flexhunter_sync')).toBeNull();
  expect(localStorage.getItem('flexhunter_cleared')).not.toBeNull();
});

it('cancelling sign out keeps everything', async () => {
  const cloud = await signedIn();
  window.confirm.mockReturnValue(false);
  await user.type(screen.getByLabelText('Your name'), 'Asha');

  await user.click(screen.getByRole('button', { name: 'Sign out' }));

  expect(window.confirm).toHaveBeenCalledWith(SIGN_OUT + UNSYNCED);
  expect(cloud.signOut).not.toHaveBeenCalled();
  expect(screen.getByText(student.email)).toBeInTheDocument();
  expect(screen.getByLabelText('Your name')).toHaveValue('Asha');
  expect(localStorage.getItem('flexhunter_name')).toBe('Asha');
});

it('delete removes the account row, then local data', async () => {
  const cloud = await signedIn();
  await user.type(screen.getByLabelText('Your name'), 'Asha');
  let nameWhenRemoved;
  cloud.remove.mockImplementation(async () => {
    nameWhenRemoved = localStorage.getItem('flexhunter_name');
    cloud.row = null;
  });

  await clearMyData();

  expect(window.confirm).toHaveBeenCalledWith('Delete your FlexHunter data from your account and this browser?');
  await screen.findByRole('button', { name: 'Sign in with Google' });
  expect(cloud.remove).toHaveBeenCalledWith('u1');
  expect(nameWhenRemoved).toBe('Asha');
  expect(cloud.row).toBeNull();
  expectStudentGone();
  expect(localStorage.getItem('flexhunter_cleared')).not.toBeNull();
});

it('delete while offline removes nothing and says why', async () => {
  const cloud = await signedIn();
  await user.type(screen.getByLabelText('Your name'), 'Asha');
  cloud.remove.mockRejectedValue(new Error('Failed to fetch'));

  await clearMyData();

  expect(await screen.findByText("Couldn't delete your account data. Nothing was removed.")).toBeInTheDocument();
  expect(cloud.row).not.toBeNull();
  expect(screen.getByText(student.email)).toBeInTheDocument();
  expect(screen.getByLabelText('Your name')).toHaveValue('Asha');
  expect(localStorage.getItem('flexhunter_name')).toBe('Asha');
});

it('another tab signing out clears this tab without signalling again', async () => {
  const cloud = await signedIn();
  await user.type(screen.getByLabelText('Your name'), 'Asha');
  await waitFor(() => expect(cloud.row.data.name).toBe('Asha'), { timeout: 3000 });
  const saves = cloud.save.mock.calls.length;

  // The other tab has already removed FlexHunter's keys, then set the marker.
  Object.keys(localStorage).filter((key) => key.startsWith('flexhunter_')).forEach((key) => localStorage.removeItem(key));
  await act(async () => {
    window.dispatchEvent(new StorageEvent('storage', { key: 'flexhunter_cleared', newValue: '1' }));
  });

  await screen.findByRole('button', { name: 'Sign in with Google' });
  expect(cloud.signOut).toHaveBeenCalled();
  expectStudentGone();
  expect(localStorage.getItem('flexhunter_cleared')).toBeNull();
  await new Promise((resolve) => setTimeout(resolve, 1700));
  expect(cloud.save).toHaveBeenCalledTimes(saves);
  expect(cloud.row.data.name).toBe('Asha');
});

it("clears the other account's notice after deleting this browser's data", async () => {
  localStorage.setItem('flexhunter_sync', JSON.stringify({ userId: 'someone-else', synced: '', seen: '', changedAt: '2026-12-01T00:00:00.000Z' }));
  const cloud = makeCloud();
  render(<App cloud={cloud} />);
  await cloud.emit(student);
  const notice = "This browser has another account's data. Delete it before signing in.";
  expect(await screen.findByText(notice)).toBeInTheDocument();

  await clearMyData();

  expect(window.confirm).toHaveBeenCalledWith('Delete your FlexHunter data from this browser?');
  await waitFor(() => expect(screen.queryByText(notice)).not.toBeInTheDocument());
});

it('a pull updates the paid filter without resetting the others', async () => {
  const cloud = await signedIn();
  await user.click(screen.getByRole('button', { name: 'Save Preferences' }));
  await user.click(await screen.findByRole('button', { name: 'Checked by us' }));
  cloud.row = { data: { ...cloud.row.data, stipendRequired: true }, updated_at: '2030-01-01T00:00:00.000Z' };

  await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });

  await waitFor(() => expect(screen.getByRole('button', { name: 'Paid' })).toHaveAttribute('aria-pressed', 'true'));
  expect(screen.getByRole('button', { name: 'Checked by us' })).toHaveAttribute('aria-pressed', 'true');
});
