import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

describe('Clear my data', () => {
  let user;
  beforeEach(() => {
    user = userEvent.setup();
    localStorage.clear();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ fetchedAt: null, jobs: [] }) }));
  });
  afterEach(() => vi.unstubAllGlobals());

  const clear = async () => {
    await user.click(screen.getByTitle('Profile & Data Management'));
    await user.click(screen.getByRole('button', { name: /Clear my data/i }));
  };

  it('asks first, then clears the timetable and name shown on the current screen', async () => {
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Sat 8 AM' }));
    await user.type(screen.getByLabelText('Your name'), 'Asha');
    expect(screen.getByRole('button', { name: 'Sat 8 AM' })).toHaveAttribute('aria-pressed', 'true');

    await clear();

    expect(window.confirm).toHaveBeenCalledWith('Delete your FlexHunter data from this browser?');
    expect(screen.getByRole('button', { name: 'Sat 8 AM' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByLabelText('Your name')).toHaveValue('');
  });

  it('keeps everything when the student says no', async () => {
    window.confirm.mockReturnValue(false);
    render(<App />);
    await user.type(screen.getByLabelText('Your name'), 'Asha');
    await clear();
    expect(screen.getByLabelText('Your name')).toHaveValue('Asha');
  });

  it('leaves data from other sites on the same address alone', async () => {
    localStorage.setItem('mirai_cgpa_data', 'keep me');
    render(<App />);
    await clear();
    expect(localStorage.getItem('mirai_cgpa_data')).toBe('keep me');
  });
});
