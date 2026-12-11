import React from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ fetchedAt: null, jobs: [] }) }));
});
afterEach(() => vi.unstubAllGlobals());

const tab = (name) => screen.getAllByRole('button', { name: new RegExp(`^${name}`) })[0];

it('gives each screen its own address, and follows the address', async () => {
  const user = userEvent.setup();
  render(<App cloud={null} />);
  expect(location.hash).toBe('#/week');
  await user.click(tab('Tracker'));
  expect(location.hash).toBe('#/tracker');
  await user.click(tab('Saved'));
  expect(location.hash).toBe('#/saved');
  await act(async () => {
    location.hash = '#/week';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  expect(screen.getByLabelText('Your name')).toBeInTheDocument();
});

it('shows the sign-in address when signed out, then the screen that was asked for', async () => {
  history.replaceState(null, '', '#/tracker');
  let emit;
  const cloud = {
    onUser: (cb) => { emit = cb; return () => {}; },
    load: async () => null,
    save: async () => {}
  };
  render(<App cloud={cloud} />);
  await act(async () => emit(null));
  expect(location.hash).toBe('#/login');
  await act(async () => emit({ id: 'u1', email: 'asha@example.com' }));
  expect(location.hash).toBe('#/tracker');
});
