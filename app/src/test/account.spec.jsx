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

it('sign out clears this browser and keeps the account row', async () => {
  const cloud = await signedIn();
  await user.type(screen.getByLabelText('Your name'), 'Asha');
  await waitFor(() => expect(cloud.row.data.name).toBe('Asha'), { timeout: 3000 });

  await user.click(screen.getByRole('button', { name: 'Sign out' }));

  expect(window.confirm).toHaveBeenCalledWith(SIGN_OUT);
  await screen.findByRole('button', { name: 'Sign in with Google' });
  expect(cloud.signOut).toHaveBeenCalled();
  expect(cloud.remove).not.toHaveBeenCalled();
  expect(cloud.row.data.name).toBe('Asha');
  expect(screen.getByLabelText('Your name')).toHaveValue('');
  expect(flexhunterData()).not.toContain('Asha');
  expect(localStorage.getItem('flexhunter_sync')).toBeNull();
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
  expect(screen.getByLabelText('Your name')).toHaveValue('');
  expect(flexhunterData()).not.toContain('Asha');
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
