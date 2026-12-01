import { describe, it, expect } from 'vitest';
import { getFit, weekCells, blockedCount, sortByFit } from '../lib/fit';
import { initialJobsData, initialScheduleSlots } from '../data/mockData';

const prefs = (over) => ({ maxHours: 15, remoteOnly: true, stipendRequired: false, schedule: initialScheduleSlots, ...over });
const sample = (id) => initialJobsData.find((j) => j.id === id);
const plain = { isRemote: true, paid: true, hoursFrom: 10, hoursTo: 10, meetings: [] };
const fit = (job, over) => getFit({ ...plain, ...job }, prefs(over));
const tuesdayClass = { schedule: { 'Tue-10 AM': { blocked: true, label: 'Economics' } } };
const meeting = (start, end, extra) => ({ meetings: [{ day: 'Tue', start, end, label: 'standup', ...extra }] });

describe('fit for the sample roles', () => {
  it.each([
    ['job-lumen-labs', 'no', 'Clashes Tue 10 AM'],
    ['job-orbit-growth', 'check', 'Check Friday sync'],
    ['job-northwind-studio', 'fits', 'Fits your week'],
    ['job-pixelnest', 'check', 'Hours vary'],
  ])('%s is %s: %s', (id, status, label) => {
    const result = getFit(sample(id), prefs());
    expect(result.status).toBe(status);
    expect(result.label).toBe(label);
  });

  it('explains the clash in words', () => {
    const notes = getFit(sample('job-lumen-labs'), prefs()).notes;
    expect(notes.map((n) => n.text)).toContain('Tue 10:00–11:00 standup overlaps your 10 AM class.');
  });
});

describe('weekly hours', () => {
  it.each([
    [{ hoursFrom: 15, hoursTo: 15 }, 'fits', 'Fits your week'],
    [{ hoursFrom: 12, hoursTo: 15 }, 'fits', 'Fits your week'],
    [{ hoursFrom: 12, hoursTo: 20 }, 'check', 'Up to 20 hrs a week'],
    [{ hoursFrom: 16, hoursTo: 16 }, 'no', 'Over your 15 hr limit'],
    [{ hoursFrom: 8, hoursTo: null }, 'check', 'Hours vary'],
  ])('%o is %s', (job, status, label) => {
    expect(fit(job)).toMatchObject({ status, label });
  });

  it('follows the limit the student sets', () => {
    expect(fit({ hoursFrom: 12, hoursTo: 12 }, { maxHours: 10 }).label).toBe('Over your 10 hr limit');
    expect(fit({ hoursFrom: 12, hoursTo: 12 }, { maxHours: 12 }).status).toBe('fits');
  });
});

describe('meetings', () => {
  it.each([
    ['10:00', '11:00', 'no'],
    ['10:30', '10:45', 'no'],
    ['09:00', '10:01', 'no'],
    ['11:00', '12:00', 'fits'],
    ['09:00', '10:00', 'fits'],
    ['21:00', '22:00', 'fits'],
  ])('Tue %s-%s against a 10 AM class is %s', (start, end, status) => {
    expect(fit(meeting(start, end), tuesdayClass).status).toBe(status);
  });

  it('only asks about a meeting whose time is not fixed', () => {
    const result = fit(meeting('12:00', '18:00', { day: 'Tue', flexible: true, label: 'Tuesday sync' }), tuesdayClass);
    expect(result).toMatchObject({ status: 'fits' });
    const clash = fit(meeting('09:00', '12:00', { flexible: true, label: 'Tuesday sync' }), tuesdayClass);
    expect(clash).toMatchObject({ status: 'check', label: 'Check Tuesday sync' });
  });
});

describe('preferences', () => {
  it('flags work that is not remote only when remote is wanted', () => {
    expect(fit({ isRemote: false })).toMatchObject({ status: 'no', label: 'Not remote' });
    expect(fit({ isRemote: false }, { remoteOnly: false }).status).toBe('fits');
  });

  it('flags unpaid work only when pay is required', () => {
    expect(fit({ paid: false }, { stipendRequired: true })).toMatchObject({ status: 'no', label: 'Unpaid' });
    expect(fit({ paid: false }).status).toBe('fits');
  });
});

describe('week picture', () => {
  const cell = (rows, day, hour) => rows.find((r) => r.day === day).cells.find((c) => c.hour === hour).kind;

  it('marks classes, clashes and free hours', () => {
    const rows = weekCells(sample('job-lumen-labs'), initialScheduleSlots);
    expect(rows).toHaveLength(7);
    expect(rows[0].cells).toHaveLength(12);
    expect(cell(rows, 'Tue', '10 AM')).toBe('clash');
    expect(cell(rows, 'Mon', '9 AM')).toBe('class');
    expect(cell(rows, 'Sat', '8 AM')).toBe('free');
  });

  it('marks a class a flexible meeting might hit as possible', () => {
    expect(cell(weekCells(sample('job-orbit-growth'), initialScheduleSlots), 'Fri', '1 PM')).toBe('maybe');
  });

  it('counts blocked class hours', () => {
    expect(blockedCount(initialScheduleSlots)).toBe(16);
    expect(blockedCount({ 'Mon-9 AM': { blocked: false }, 'Mon-10 AM': { blocked: true } })).toBe(1);
  });
});

describe('ordering', () => {
  it('lists roles that fit first without reordering equals', () => {
    const jobs = [{ id: 'a', rank: 'no' }, { id: 'b', rank: 'fits' }, { id: 'c', rank: 'check' }, { id: 'd', rank: 'fits' }];
    expect(sortByFit(jobs, (j) => ({ status: j.rank })).map((j) => j.id)).toEqual(['b', 'd', 'c', 'a']);
  });
});
