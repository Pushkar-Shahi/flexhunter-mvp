import { parsePicks, mergeJobs } from '../lib/picks';

const pick = (over) => ({
  title: 'Content Intern', company: 'Acme', applyLink: 'https://acme.example/apply',
  closesOn: '2027-01-15', location: 'Remote (India)', remote: true, paid: true,
  payText: '₹8,000 a month', summary: 'Write posts.', ...over
});
const read = (over, today = '2026-12-04') => parsePicks(JSON.stringify([pick(over)]), today);

describe('checked picks', () => {
  it('turns a pick into a checked role', () => {
    const [job] = read({ hoursFrom: 10, hoursTo: 12, meetings: [{ day: 'Tue', start: '17:00', end: '18:00', name: 'stand-up', flexible: false }] });
    expect(job).toMatchObject({
      id: 'pick-acme-content-intern', source: 'pick', isRemote: true, hoursFrom: 10, hoursTo: 12,
      postedAt: null, expiresAt: '2027-01-15T23:59:59+05:30', categories: [],
      meetings: [{ day: 'Tue', start: '17:00', end: '18:00', label: 'stand-up', flexible: false }]
    });
  });

  it('tells missing meetings from none', () => {
    expect(read({})[0]).toMatchObject({ hoursFrom: null, hoursTo: null, meetings: null });
    expect(read({ meetings: [] })[0].meetings).toEqual([]);
  });

  it('fills in pay wording when it is left out', () => {
    expect(read({ payText: undefined })[0].payText).toBe('Paid');
    expect(read({ paid: false, payText: undefined })[0].payText).toBe('Unpaid');
  });

  it('hides a pick after its closing date', () => {
    expect(read({ closesOn: '2026-12-03' })).toEqual([]);
    expect(read({ closesOn: '2026-12-04' })).toHaveLength(1);
  });

  it.each([
    [{ applyLink: 'http://x.example' }, 'applyLink'],
    [{ closesOn: 'soon' }, 'closesOn'],
    [{ closesOn: '2027-02-30' }, 'closesOn'],
    [{ paid: undefined }, 'paid'],
    [{ summary: '' }, 'summary'],
    [{ hoursFrom: 12, hoursTo: 8 }, 'hours'],
    [{ hoursTo: 8 }, 'hours'],
    [{ meetings: [{ day: 'Xyz', start: '10:00', end: '11:00', name: 'x' }] }, 'meetings'],
    [{ meetings: [{ day: 'Tue', start: '11:00', end: '10:00', name: 'x' }] }, 'meetings'],
  ])('names what is wrong with %o', (over, field) => {
    expect(() => read(over)).toThrow(new RegExp(`^Pick 1 \\(Acme: Content Intern\\): ${field}`));
  });

  it('refuses two picks that would share one identity', () => {
    expect(() => parsePicks(JSON.stringify([pick(), pick({ applyLink: 'https://other.example' })]), '2026-12-04'))
      .toThrow(/^Pick 2 \(Acme: Content Intern\): title/);
  });

  it('rejects a file that is not a list', () => {
    expect(() => parsePicks('{}', '2026-12-04')).toThrow(/list/);
    expect(() => parsePicks('[', '2026-12-04')).toThrow(/list/);
  });

  it('lets a pick replace the same feed role', () => {
    const feed = [{ id: 'f', applyLink: 'https://acme.example/apply?utm_source=api' }, { id: 'g', applyLink: 'https://b.example' }];
    expect(mergeJobs(feed, read({})).map((j) => j.id)).toEqual(['pick-acme-content-intern', 'g']);
  });
});
