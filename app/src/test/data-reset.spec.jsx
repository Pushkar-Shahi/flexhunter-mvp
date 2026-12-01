import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

describe('Reset Demo Data', () => {
  let user;
  beforeEach(() => {
    user = userEvent.setup();
    localStorage.clear();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  const reset = async () => {
    await user.click(screen.getByTitle('Profile & Data Management'));
    await user.click(screen.getByRole('button', { name: /Reset Demo Data/i }));
  };

  it('clears the timetable and the skills shown on the current screen', async () => {
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Sat 8 AM' }));
    await user.click(screen.getByRole('button', { name: /Add skill/i }));
    const input = screen.getByPlaceholderText('Skill...');
    fireEvent.change(input, { target: { value: 'Solidity' } });
    fireEvent.submit(input.closest('form'));
    expect(screen.getByRole('button', { name: 'Sat 8 AM' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Solidity')).toBeInTheDocument();

    await reset();

    expect(screen.getByRole('button', { name: 'Sat 8 AM' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByText('Solidity')).not.toBeInTheDocument();
  });

  it('leaves data from other sites on the same address alone', async () => {
    localStorage.setItem('mirai_cgpa_data', 'keep me');
    render(<App />);
    await reset();
    expect(localStorage.getItem('mirai_cgpa_data')).toBe('keep me');
  });
});
