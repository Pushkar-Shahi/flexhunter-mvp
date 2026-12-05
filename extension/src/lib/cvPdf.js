// Turns an approved draft into a one-column A4 CV. Contact details, names and dates are copied from the facts.
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument } from 'pdf-lib';
import regularUrl from '@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf?url';
import boldUrl from '@expo-google-fonts/noto-sans/700Bold/NotoSans_700Bold.ttf?url';

const PAGE = [595.28, 841.89];
const LAYOUTS = {
  clean: { margin: 54, size: 10.5, leading: 1.45, rule: true },
  compact: { margin: 36, size: 9, leading: 1.25, rule: false }
};

export class MissingGlyphError extends Error {
  constructor(chars) {
    super(`The CV font cannot show: ${chars.join(' ')}`);
    this.name = 'MissingGlyphError';
    this.chars = chars;
  }
}

// The PDF library draws one glyph per letter. Scripts that join or reorder letters (the font does hold
// Devanagari) come out wrong or crash it, so only these count as drawable.
const DRAWABLE = /[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Common}]/u;

const tidy = (value) =>
  String(value ?? '')
    .normalize('NFC')
    .replace(/[\p{Cc}​⁠﻿]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const join = (parts, glue) => parts.map(tidy).filter(Boolean).join(glue);
const dates = (entry) => join([entry.start, entry.end], ' – ');

// The CV as a list of paragraphs, before any of it is placed on a page.
function blocksOf(draft, facts) {
  const blocks = [];
  const add = (text, style = {}) => text && blocks.push({ text, ...style });
  add(tidy(facts.name), { bold: true, scale: 1.9 });
  add(join([facts.email, facts.phone, facts.city, ...facts.links.map((link) => link.url)], ' · '));
  add(tidy(draft.summary), { space: 0.8 });

  const section = (title, items, write) => {
    if (!items.length) return;
    blocks.push({ text: title, bold: true, scale: 1.15, space: 1, heading: true });
    items.forEach((item, i) => write(item, i ? 0.5 : 0.2));
  };
  const bullets = (entry) => entry.bullets.forEach((b) => add(tidy(b.text), { bullet: true }));

  section('Experience', draft.experience, (entry, space) => {
    const saved = facts.experience[entry.ref];
    add(join([saved.role, saved.employer], ', '), { bold: true, space, keep: 3 });
    add(dates(saved));
    bullets(entry);
  });
  section('Projects', draft.projects, (entry, space) => {
    const saved = facts.projects[entry.ref];
    add(tidy(saved.name), { bold: true, space, keep: 3 });
    add(tidy(saved.link));
    bullets(entry);
  });
  section('Education', draft.education, (entry, space) => {
    const saved = facts.education[entry.ref];
    add(join([saved.qualification, saved.school], ', '), { bold: true, space, keep: 3 });
    add(dates(saved));
    add(tidy(entry.details));
  });
  section('Skills', draft.skills.length ? [join(draft.skills, ', ')] : [], (skills, space) => add(skills, { space }));
  return blocks;
}

// Breaks only between words, unless one word is wider than the line by itself.
function wrap(text, font, size, width) {
  const fits = (line) => font.widthOfTextAtSize(line, size) <= width;
  const lines = [];
  let line = '';
  for (let word of text.split(' ')) {
    const joined = line ? `${line} ${word}` : word;
    if (fits(joined)) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    while (!fits(word)) {
      const letters = Array.from(word);
      let count = letters.length - 1;
      while (count > 1 && !fits(letters.slice(0, count).join(''))) count -= 1;
      lines.push(letters.slice(0, count).join(''));
      word = letters.slice(count).join('');
    }
    line = word;
  }
  return line ? [...lines, line] : lines;
}

export async function renderCv({ draft, facts, layout, fonts }) {
  const { margin, size: body, leading, rule } = LAYOUTS[layout] ?? LAYOUTS.clean;
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  // Whole fonts are embedded: subsetting has been known to drop letters.
  const regular = await pdf.embedFont(fonts.regular, { subset: false });
  const bold = await pdf.embedFont(fonts.bold, { subset: false });

  const blocks = blocksOf(draft, facts);
  const covered = new Set(regular.getCharacterSet());
  const drawable = (char) => DRAWABLE.test(char) && covered.has(char.codePointAt(0));
  const missing = new Set(blocks.flatMap((block) => Array.from(block.text)).filter((char) => !drawable(char)));
  if (missing.size) throw new MissingGlyphError([...missing]);

  const [width, height] = PAGE;
  let page = pdf.addPage(PAGE);
  let y = height - margin;
  const room = (needed) => {
    if (y - needed >= margin) return;
    page = pdf.addPage(PAGE);
    y = height - margin;
  };

  for (const block of blocks) {
    const font = block.bold ? bold : regular;
    const size = body * (block.scale ?? 1);
    const step = size * leading;
    const indent = block.bullet ? body : 0;
    if (y < height - margin) y -= body * (block.space ?? 0);
    // A heading never sits alone at the foot of a page.
    room(step * (block.heading ? 4 : block.keep ?? 1));
    wrap(block.text, font, size, width - margin * 2 - indent).forEach((line, i) => {
      room(step);
      y -= step;
      if (block.bullet && !i) page.drawText('•', { x: margin, y, size, font });
      page.drawText(line, { x: margin + indent, y, size, font });
    });
    if (block.heading && rule) {
      page.drawLine({ start: { x: margin, y: y - 4 }, end: { x: width - margin, y: y - 4 }, thickness: 0.5 });
      y -= 4;
    }
  }
  pdf.setTitle(join([facts.name, 'CV'], ' '));
  return pdf.save();
}

export async function loadFonts() {
  const load = async (url) => (await fetch(url)).arrayBuffer();
  const [regular, bold] = await Promise.all([load(regularUrl), load(boldUrl)]);
  return { regular, bold };
}

export function cvFileName(facts, job) {
  const safe = (value) => tidy(String(value ?? '').replace(/[\\/:*?"<>|]/g, ''));
  return `${[safe(facts.name), 'CV', safe(job.company)].filter(Boolean).join(' - ')}.pdf`;
}
