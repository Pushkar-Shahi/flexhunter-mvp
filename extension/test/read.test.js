import { readPage } from '../src/page/read';
import { loadFixture } from './loadFixture';

const byLabel = (list, label) => list.find((item) => item.label === label);

describe('a hosted job board form', () => {
  let result;
  beforeEach(() => {
    result = readPage(loadFixture('hosted-board'));
  });

  it('lists the visible fields with their kinds', () => {
    expect(result.fields.map((f) => f.label)).toEqual(['Full name', 'Email', 'Phone', 'Why do you want this role?']);
    expect(result.fields.map((f) => f.kind)).toEqual(['text', 'email', 'tel', 'long']);
    expect(byLabel(result.fields, 'Full name').required).toBe(true);
    expect(byLabel(result.fields, 'Phone').required).toBe(false);
    expect(byLabel(result.fields, 'Why do you want this role?').maxLength).toBe(600);
  });

  it('lists uploads, even ones hidden behind a button, and knows which is the CV', () => {
    expect(result.uploads.map((u) => [u.label, u.isCv])).toEqual([['Resume/CV', true], ['Cover letter', false]]);
    expect(byLabel(result.uploads, 'Resume/CV').accept).toBe('.pdf,.doc,.docx');
  });

  it('reads the job from the posting data', () => {
    expect(result.job).toMatchObject({ title: 'Content Intern', company: 'Acme' });
    expect(result.job.text).toContain('Write posts for our student blog');
    expect(result.job.text).toContain('About 10 hours a week.');
  });

  it('never lists hidden, locked or button controls', () => {
    const everything = JSON.stringify([result.fields, result.uploads, result.skipped]);
    expect(everything).not.toMatch(/Leave this empty|Reference|Submit|token/);
  });

  it('numbers fields from where it is told, and never twice', () => {
    const again = readPage(document, { firstId: result.nextId });
    expect(again.fields[0].id).toBe(`f${result.nextId}`);
    expect(readPage(document, { firstId: 9 }).fields[0].id).toBe('f9');
  });
});

describe('a form built from cards', () => {
  let result;
  beforeEach(() => {
    result = readPage(loadFixture('cards-board'));
  });

  it('treats a radio pair as one question', () => {
    expect(byLabel(result.fields, 'Can you relocate to Pune?')).toMatchObject({ kind: 'radio', options: ['Yes', 'No'], current: [] });
  });

  it('reads choices, groups, existing values and rich text boxes', () => {
    expect(byLabel(result.fields, 'How did you hear about us?')).toMatchObject({ kind: 'select', options: ['Instagram', 'A friend'], current: [] });
    expect(byLabel(result.fields, 'Tools you know')).toMatchObject({ kind: 'checks', options: ['Excel', 'Canva'] });
    expect(byLabel(result.fields, 'City').current).toEqual(['Pune']);
    expect(byLabel(result.fields, 'Portfolio link').kind).toBe('url');
    expect(byLabel(result.fields, 'Anything else?').kind).toBe('long');
  });

  it('takes the job text from the page without menus or the form', () => {
    expect(result.job.title).toBe('Marketing Intern at Beta Labs');
    expect(result.job.text).toContain('Help us run campaigns');
    expect(result.job.text).not.toMatch(/Footer link|Menu item|How did you hear/);
  });

  it('reports a form frame it cannot reach, and ignores captcha frames', () => {
    expect(result.frames).toEqual(['https://boards.example.org/embed']);
  });
});

describe('off-limits fields', () => {
  let result;
  beforeEach(() => {
    result = readPage(loadFixture('off-limits'));
  });

  it('leaves only the ordinary questions to be drafted', () => {
    expect(result.fields.map((f) => f.label)).toEqual(['Open to pan-India travel?', 'Japan office preference']);
    expect(result.uploads).toEqual([]);
  });

  it('says why each other field is left to the person', () => {
    expect(Object.fromEntries(result.skipped.map((s) => [s.label, s.reason]))).toMatchObject({
      Password: 'password',
      'Card number': 'payment',
      'Bank account number': 'payment',
      'Aadhaar number': 'id',
      PAN: 'id',
      'Passport number': 'id',
      Gender: 'personal',
      Category: 'personal',
      Religion: 'personal',
      'Do you have a disability?': 'personal',
      'Have you ever been convicted?': 'personal',
      Ethnicity: 'personal',
      'I agree to the terms': 'consent',
      'Upload your Aadhaar card': 'id'
    });
    expect(result.skipped).toHaveLength(14);
  });
});

describe('long pages', () => {
  it('sends at most 8000 characters of job text', () => {
    document.body.innerHTML = `<main><p>${'word '.repeat(4000)}</p></main>`;
    expect(readPage(document).job.text.length).toBe(8000);
  });
});
