// @vitest-environment node
import { readFileSync } from 'node:fs';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { cvFileName, MissingGlyphError, renderCv } from '../src/lib/cvPdf';
import { looksScanned, pdfText } from '../src/lib/pdfText';
import { normalizeFacts } from '../src/lib/facts';

const font = (path) => readFileSync(new URL(`../node_modules/@expo-google-fonts/noto-sans/${path}`, import.meta.url));
const fonts = { regular: font('400Regular/NotoSans_400Regular.ttf'), bold: font('700Bold/NotoSans_700Bold.ttf') };
const A4 = 595.28;
const MARGIN = { clean: 54, compact: 36 };

const facts = normalizeFacts({
  name: 'Zoë Fernández', email: 'zoe@mail.example', phone: '+91 98765 43210', city: 'Pune',
  links: [{ label: 'Portfolio', url: 'zoe.example' }],
  skills: ['Excel', 'Writing', 'Cooking'],
  education: [{ school: 'Pune College', qualification: 'BA English', start: '2023', end: '2026' }],
  experience: [{ employer: 'Daily Campus', role: 'Writer', start: 'Jun 2025', end: 'Dec 2025', bullets: ['Earned ₹5,000 in a month', 'Omitted bullet'] }],
  projects: [{ name: 'College blog', link: 'blog.example', bullets: ['Reached 500 readers'] }, { name: 'Hidden project', bullets: ['Secret'] }]
});
const draft = {
  summary: 'Writer who ships.',
  skills: ['Excel', 'Writing'],
  experience: [{ ref: 0, bullets: [{ from: 0, text: 'Earned ₹5,000 in a month' }] }],
  projects: [{ ref: 0, bullets: [{ from: 0, text: 'Reached 500 readers' }] }],
  education: [{ ref: 0, details: 'Dean’s list.' }]
};
const render = (over = {}) => renderCv({ draft, facts, layout: 'clean', fonts, ...over });
const read = async (bytes) => (await pdfText(bytes, pdfjs)).replace(/\s+/g, ' ');

async function pages(bytes) {
  const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const all = [];
  for (let n = 1; n <= doc.numPages; n += 1) all.push((await (await doc.getPage(n)).getTextContent()).items);
  return all;
}

const longFacts = normalizeFacts({
  ...facts,
  experience: Array.from({ length: 12 }, (_, i) => ({
    employer: `Company ${i + 1}`, role: 'Intern', start: '2024', end: '2025',
    bullets: Array.from({ length: 5 }, (__, j) => `Job ${i + 1} task ${j + 1}: wrote the weekly report and kept the tracker honest for the whole team`)
  }))
});
const longDraft = { ...draft, experience: longFacts.experience.map((e, ref) => ({ ref, bullets: e.bullets.map((text, from) => ({ from, text })) })) };

describe.each(['clean', 'compact'])('the %s layout', (layout) => {
  it('shows every part of the draft, with accents and ₹', async () => {
    const text = await read(await render({ layout }));
    for (const part of ['Zoë Fernández', 'zoe@mail.example', 'zoe.example', 'Writer who ships.', 'Experience', 'Writer, Daily Campus',
      'Jun 2025 – Dec 2025', '₹5,000', 'Projects', 'College blog', 'Education', 'BA English, Pune College', 'Dean’s list.', 'Skills', 'Excel, Writing']) {
      expect(text).toContain(part);
    }
  });

  it('leaves out what the draft left out', async () => {
    const text = await read(await render({ layout }));
    expect(text).not.toMatch(/Omitted bullet|Hidden project|Secret|Cooking/);
  });

  it('wraps a very long link inside the page', async () => {
    const link = `https://${'a'.repeat(290)}END123`;
    const long = normalizeFacts({ ...facts, projects: [{ name: 'Blog', link }] });
    const bytes = await render({ layout, facts: long });
    expect((await read(bytes)).replace(/\s/g, '')).toContain('END123');
    const right = Math.max(...(await pages(bytes)).flat().filter((item) => item.str.trim()).map((item) => item.transform[4] + item.width));
    expect(right).toBeLessThanOrEqual(A4 - MARGIN[layout] + 1);
  });
});

describe('longer and unusual CVs', () => {
  it('runs onto more pages and loses nothing', async () => {
    const clean = await render({ draft: longDraft, facts: longFacts });
    const compact = await render({ draft: longDraft, facts: longFacts, layout: 'compact' });
    const cleanPages = await pages(clean);
    expect(cleanPages.length).toBeGreaterThanOrEqual(2);
    expect((await pages(compact)).length).toBeLessThanOrEqual(cleanPages.length);
    for (const bytes of [clean, compact]) expect(await read(bytes)).toContain('Job 12 task 5');
    const lowest = Math.min(...cleanPages.flat().filter((item) => item.str.trim()).map((item) => item.transform[5]));
    expect(lowest).toBeGreaterThanOrEqual(MARGIN.clean - 1);
  });

  it('omits an empty section', async () => {
    const text = await read(await render({ draft: { ...draft, projects: [], skills: [] } }));
    expect(text).not.toMatch(/Projects|Skills/);
  });

  it('joins letters and accents typed separately', async () => {
    const text = await read(await render({ facts: { ...facts, name: 'Zoë Rao' } }));
    expect(text).toContain('Zoë Rao');
  });

  it('refuses to drop a character the font cannot draw, and names it', async () => {
    const error = await render({ facts: { ...facts, name: 'आशा Rao' } }).catch((e) => e);
    expect(error).toBeInstanceOf(MissingGlyphError);
    expect(error.chars).toContain('आ');
    expect(error.message).toContain('The CV font cannot show:');
    expect(error.message).toContain('आ');
  });

  it('draws Greek and Cyrillic names', async () => {
    const text = await read(await render({ facts: { ...facts, name: 'Ольга Ψαρρού' } }));
    expect(text).toContain('Ольга Ψαρρού');
  });

  it('stays small enough to upload', async () => {
    expect((await render()).length).toBeLessThan(3_000_000);
  });
});

describe('helpers', () => {
  it('spots a scanned PDF', () => {
    expect(looksScanned('   ')).toBe(true);
    expect(looksScanned('a '.repeat(39))).toBe(true);
    expect(looksScanned('a '.repeat(40))).toBe(false);
  });

  it('names the file after the person and the company', () => {
    expect(cvFileName({ name: 'Asha Rao' }, { company: 'A/B: Co' })).toBe('Asha Rao - CV - AB Co.pdf');
    expect(cvFileName({ name: '' }, { company: '' })).toBe('CV.pdf');
  });
});
