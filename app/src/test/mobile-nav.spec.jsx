import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

describe('phone navigation', () => {
  it('reaches all four screens from the bottom bar and marks the current one', async () => {
    const user = userEvent.setup();
    render(<App />);
    const bar = screen.getByRole('navigation', { name: 'Mobile' });
    const crumbs = {
      Feed: 'Discover / Match Feed',
      Tracker: 'Tracker / Applications',
      Saved: 'Collections / Saved Jobs',
      'My week': 'Settings / Availability & Preferences'
    };
    expect(within(bar).getAllByRole('button')).toHaveLength(4);
    for (const [name, crumb] of Object.entries(crumbs)) {
      const button = within(bar).getByRole('button', { name: new RegExp(`^${name}`) }); // Saved also shows a count
      await user.click(button);
      expect(screen.getByText(crumb)).toBeInTheDocument();
      expect(button).toHaveAttribute('aria-current', 'page');
      expect(within(bar).getAllByRole('button').filter((b) => b.hasAttribute('aria-current'))).toHaveLength(1);
    }
  });
});
