import { entryFor, markApplied, saveLabel, toggleSaved } from '../lib/saved';

const job = { id: 'feed-a', title: 'Writer', company: 'Acme', applyLink: 'https://x.example', payText: 'Pay not stated' };
const TODAY = '2026-12-04';
const old = { id: 'app-custom-1', title: 'Writer', company: 'Acme', status: 'applied' };

describe('saved entries tied to a role', () => {
  it('saves a role under its id, beside a same-named entry', () => {
    const after = toggleSaved([old], job, TODAY);
    expect(after).toHaveLength(2);
    expect(entryFor(after, job)).toEqual({
      id: 'app-feed-a', jobId: 'feed-a', title: 'Writer', company: 'Acme', applyLink: job.applyLink,
      stipend: 'Pay not stated', status: 'saved', dateMeta: 'Saved 4 Dec', pill: '', pillType: 'neutral'
    });
  });

  it('removes only that entry while still saved', () => {
    expect(toggleSaved(toggleSaved([old], job, TODAY), job, TODAY)).toEqual([old]);
  });

  it('never removes an entry that has moved on', () => {
    const applied = markApplied([], job, TODAY);
    expect(toggleSaved(applied, job, TODAY)).toBe(applied);
    expect(saveLabel(applied[0])).toBe('Applied');
  });

  it('moves a saved role to Applied without adding another', () => {
    const after = markApplied(toggleSaved([], job, '2026-12-01'), job, TODAY);
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ status: 'applied', dateMeta: 'Applied 4 Dec' });
  });

  it('leaves later stages alone when applying again', () => {
    const interview = [{ ...markApplied([], job, TODAY)[0], status: 'interview' }];
    expect(markApplied(interview, job, TODAY)).toBe(interview);
  });

  it.each([
    [undefined, 'Save to Board'],
    [{ status: 'saved' }, 'Saved'],
    [{ status: 'interview' }, 'Interview'],
    [{ status: 'offers' }, 'Offer'],
    [{ status: 'rejected' }, 'Closed'],
  ])('labels %o', (entry, label) => expect(saveLabel(entry)).toBe(label));
});
