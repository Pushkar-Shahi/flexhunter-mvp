import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { mergeSent } from '../lib/handoff';
import App from '../App';

describe('mergeSent', () => {
  it('adds a confirmed application as applied and deduplicates repeats', () => {
    const item = {
      id: '123',
      title: 'Backend Intern',
      company: 'Acme',
      applyLink: 'https://acme.test/apply',
      confirmedAt: '2026-12-05T12:00:00.000Z'
    };

    const once = mergeSent([], [item]);
    expect(once).toEqual([
      {
        id: 'app-ext-123',
        title: 'Backend Intern',
        company: 'Acme',
        applyLink: 'https://acme.test/apply',
        stipend: '',
        status: 'applied',
        dateMeta: 'Applied 5 Dec',
        pill: '',
        pillType: 'neutral'
      }
    ]);

    expect(mergeSent(once, [item])).toEqual(once);
  });

  it('promotes a saved entry with matching applyLink, leaves interview alone, and strips unsafe links', () => {
    const existing = [
      { id: 'app-1', title: 'Role A', company: 'Co A', applyLink: 'https://a.test/apply', status: 'saved', dateMeta: 'Saved 1 Dec', pill: '', pillType: 'neutral' },
      { id: 'app-2', title: 'Role B', company: 'Co B', applyLink: 'https://b.test/apply', status: 'interview', dateMeta: 'Interview 2 Dec', pill: '', pillType: 'neutral' }
    ];

    const merged = mergeSent(existing, [
      { id: 'x1', title: 'Role A', company: 'Co A', applyLink: 'https://a.test/apply', confirmedAt: '2026-12-05T12:00:00.000Z' },
      { id: 'x2', title: 'Role B', company: 'Co B', applyLink: 'https://b.test/apply', confirmedAt: '2026-12-05T12:00:00.000Z' },
      { id: 'x3', title: 'Role C', company: 'Co C', applyLink: 'javascript:alert(1)', confirmedAt: '2026-12-05T12:00:00.000Z' },
      { id: 'x4', title: '', company: 'Missing', applyLink: 'https://d.test', confirmedAt: '2026-12-05T12:00:00.000Z' }
    ]);

    expect(merged.find((e) => e.id === 'app-1').status).toBe('applied');
    expect(merged.find((e) => e.id === 'app-2').status).toBe('interview');
    expect(merged.find((e) => e.id === 'app-ext-x3').applyLink).toBe('');
    expect(merged.find((e) => e.id === 'app-ext-x4')).toBeUndefined();
  });
});

describe('App extension handoff', () => {
  it('adds sent items to the Tracker, posts received, and ignores foreign origins', async () => {
    localStorage.clear();
    const postSpy = vi.spyOn(window, 'postMessage');

    render(<App />);

    // Foreign origin must be ignored
    window.dispatchEvent(
      new MessageEvent('message', {
        source: window,
        origin: 'https://evil.example',
        data: {
          source: 'flexhunter-helper',
          type: 'sent',
          items: [{ id: 'bad', title: 'Evil', company: 'BadCo', applyLink: 'https://evil.example', confirmedAt: '2026-12-05T12:00:00.000Z' }]
        }
      })
    );

    // Same origin valid handoff
    window.dispatchEvent(
      new MessageEvent('message', {
        source: window,
        origin: window.location.origin,
        data: {
          source: 'flexhunter-helper',
          type: 'sent',
          items: [{ id: 'ok-1', title: 'Platform Intern', company: 'GoodCo', applyLink: 'https://good.example/job', confirmedAt: '2026-12-05T12:00:00.000Z' }]
        }
      })
    );

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        { source: 'flexhunter-app', type: 'received', ids: ['ok-1'] },
        window.location.origin
      );
    });

    fireEvent.click(screen.getAllByRole('button', { name: /Tracker/i })[0]);
    expect(screen.getByText('Platform Intern')).toBeInTheDocument();
    expect(screen.queryByText('Evil')).not.toBeInTheDocument();

    postSpy.mockRestore();
  });
});
