import { readHours, readPay, isKept, toJob, newestPerCompany } from '../lib/feedRules';
import { role } from './feedSample';

const NOW = 1796400000;

describe('weekly hours from a listing', () => {
  it.each([
    ['10 hours per week', 10, 10],
    ['10-15 hrs/week', 10, 15],
    ['20 to 25 hours a week', 20, 25],
    ['20+ hours/week', 20, null],
    ['40 hours of video', null, null],
    ['90 hours per week', null, null],
    ['10 hours per week, later 20 hours per week', null, null],
    ['15 hours a week. Again: 15 hours a week', 15, 15],
    // Wording that appears in the feed and must not be read as an exact figure.
    ['for a minimum of 20 hours a week', 20, null],
    ['at least 15 hrs/week', 15, null],
    ['20 hours per week or more', 20, null],
    ['up to 20 hours per week', null, null],
    ['20 hours per week maximum', null, null],
    ['between 10 and 15 hours per week', 10, 15],
    ['7.5 hours per week', null, null],
  ])('reads "%s"', (text, hoursFrom, hoursTo) => expect(readHours(text)).toEqual({ hoursFrom, hoursTo }));
});

describe('pay from a listing', () => {
  it.each([
    [{ minSalary: 500, maxSalary: 800, currency: 'USD', salaryPeriod: 'monthly' }, true, 'USD 500–800 a month'],
    [{ minSalary: 12000, maxSalary: 12000, currency: 'USD', salaryPeriod: 'annual' }, true, 'USD 12,000 a year'],
    [{ description: 'This is an unpaid role.' }, false, 'Unpaid'],
    [{ description: 'We offer unpaid leave.' }, null, 'Pay not stated'],
    [{ description: 'Benefits include unpaid time-off.' }, null, 'Pay not stated'],
    [{ description: 'You will handle paid and unpaid tasks.' }, null, 'Pay not stated'],
    [{ description: 'This is not an unpaid internship.' }, null, 'Pay not stated'],
    [{ description: 'Unlike unpaid schemes elsewhere, we value your time.' }, null, 'Pay not stated'],
    [{ description: 'This is a work from home unpaid position for a month.' }, false, 'Unpaid'],
    [{ description: 'The internship begins as an unpaid program.' }, false, 'Unpaid'],
    [{ description: 'Stipend: Unpaid' }, false, 'Unpaid'],
    [{ description: 'This role is unpaid.' }, false, 'Unpaid'],
    [{ excerpt: 'Unpaid Internship. Responsibilities follow.' }, false, 'Unpaid'],
    [{}, null, 'Pay not stated'],
  ])('reads pay %o', (over, paid, payText) => expect(readPay(role(over))).toEqual({ paid, payText }));
});

describe('which roles are kept', () => {
  it.each([
    [{}, true],
    [{ employmentType: 'Part Time' }, true],
    [{ employmentType: 'Part Time', seniority: ['Mid-level'] }, false],
    [{ employmentType: 'Full Time' }, false],
    [{ expiryDate: NOW - 1 }, false],
    [{ timezoneRestrictions: [-5] }, false],
    [{ timezoneRestrictions: [5.5] }, true],
    [{ applicationLink: 'http://x.example' }, false],
  ])('keeps %o: %s', (over, kept) => expect(isKept(role(over), NOW)).toBe(kept));
});

describe('a feed role as the app uses it', () => {
  it('turns a feed role into a job', () => {
    expect(toJob(role())).toEqual({
      id: 'feed-acme-content-intern-1',
      source: 'feed',
      title: 'Content Intern',
      company: 'Acme',
      location: 'Remote (India)',
      isRemote: true,
      postedAt: new Date(1796300000000).toISOString(),
      expiresAt: new Date(1801500000000).toISOString(),
      applyLink: role().applicationLink,
      summary: 'Write posts.',
      categories: ['Content Writing'],
      paid: null,
      payText: 'Pay not stated',
      hoursFrom: 10,
      hoursTo: 10,
      meetings: null
    });
  });

  it.each([
    [[], 'Remote (worldwide)'],
    [['India', 'Brazil', 'France'], 'Remote (India and 2 more)'],
  ])('names where applicants may live %o', (locationRestrictions, location) => {
    expect(toJob(role({ locationRestrictions })).location).toBe(location);
  });

  it('keeps markup out of text', () => {
    const job = toJob(role({ title: '<b>Intern</b> &amp; more', excerpt: '<img src=x onerror=alert(1)>Hi' }));
    expect([job.title, job.summary]).toEqual(['Intern & more', 'Hi']);
  });

  it('keeps the five newest per company', () => {
    const jobs = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: `${n}`, company: 'A', postedAt: `2026-12-0${n}T00:00:00.000Z` }));
    expect(newestPerCompany(jobs).map((j) => j.id)).toEqual(['7', '6', '5', '4', '3']);
  });
});
