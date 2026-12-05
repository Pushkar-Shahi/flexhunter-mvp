// Reads a job form: its fields, its uploads, what is left to the person, and the job text.
import { screenField } from './screen';

const TEXT_TYPES = new Set(['text', 'email', 'tel', 'url', 'number', 'date', 'month', 'week', 'time', 'search', 'password']);
const KIND_BY_TYPE = { email: 'email', tel: 'tel', url: 'url', number: 'number', date: 'date', textarea: 'long' };
const CONTROLS = 'input, textarea, select, [contenteditable="true"], [contenteditable=""]';
const NOISE_FRAMES = /recaptcha|hcaptcha|challenges\.cloudflare|youtube|vimeo|doubleclick|googletagmanager|facebook\.com\/plugins/i;
const CV_LABEL = /(?<!\p{L})(resume|résumé|resumé|cv|curriculum vitae)(?!\p{L})/iu;
const JOB_TEXT_LIMIT = 8000;

const squash = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
const withoutStar = (text) => text.replace(/\s*\*+$/, '');

function textOf(node) {
  const copy = node.cloneNode(true);
  copy.querySelectorAll('input, select, textarea, button, script, style').forEach((el) => el.remove());
  return squash(copy.textContent);
}

function ariaText(el) {
  const ids = (el.getAttribute('aria-labelledby') ?? '').split(/\s+/);
  const named = ids.map((id) => el.ownerDocument.getElementById(id)).filter(Boolean);
  return squash(named.map(textOf).join(' ')) || squash(el.getAttribute('aria-label'));
}

function rawLabel(el) {
  const own = el.labels?.[0];
  return (
    (own && textOf(own)) ||
    ariaText(el) ||
    squash(el.getAttribute('placeholder')) ||
    squash(el.getAttribute('title')) ||
    squash(el.getAttribute('name'))
  );
}

function groupLabel(first) {
  const legend = [...(first.closest('fieldset')?.children ?? [])].find((child) => child.tagName === 'LEGEND');
  if (legend) return textOf(legend);
  const group = first.closest('[role="radiogroup"], [role="group"]');
  return (group && ariaText(group)) || squash(first.getAttribute('name')) || rawLabel(first);
}

const optionLabel = (el) => withoutStar(rawLabel(el)) || el.value;

export const labelOf = (elements, kind) =>
  withoutStar(kind === 'radio' || kind === 'checks' ? groupLabel(elements[0]) : rawLabel(elements[0]));

export function snapshotOf(elements) {
  return elements.map((el) => {
    if (el.type === 'radio' || el.type === 'checkbox') return el.checked ? '1' : '0';
    if (el.type === 'file') return [...(el.files ?? [])].map((file) => file.name).join('/');
    return el.hasAttribute('contenteditable') ? el.textContent : el.value;
  });
}

export const optionsOf = (elements, kind) => {
  if (kind === 'select') return [...elements[0].options].filter((o) => o.value !== '' && !o.disabled).map((o) => squash(o.textContent));
  return kind === 'radio' || kind === 'checks' ? elements.map(optionLabel) : [];
};

function isShown(el) {
  const view = el.ownerDocument.defaultView;
  for (let node = el; node; node = node.parentElement) {
    if (node.hasAttribute('hidden') || node.getAttribute('aria-hidden') === 'true') return false;
    const style = view.getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
  }
  return true;
}

// Tick boxes and file inputs are often hidden behind a styled label or button.
const isReachable = (el) =>
  isShown(el) || (el.labels?.[0] ? isShown(el.labels[0]) : el.type === 'file' && isShown(el.parentElement));

function currentOf(elements, kind) {
  const [el] = elements;
  if (kind === 'check') return el.checked ? ['yes'] : [];
  if (kind === 'radio' || kind === 'checks') return elements.filter((o) => o.checked).map(optionLabel);
  if (kind === 'select') return el.value === '' ? [] : [squash(el.selectedOptions[0]?.textContent)];
  const value = el.hasAttribute('contenteditable') ? squash(el.textContent) : el.value;
  return value ? [value] : [];
}

export const screenOf = (el, label, options) =>
  screenField({
    type: el.type,
    autocomplete: el.getAttribute('autocomplete') ?? '',
    name: el.getAttribute('name') ?? '',
    id: el.id,
    label,
    options
  });

function addField(out, nextId, elements, kind) {
  const [el] = elements;
  const raw = kind === 'radio' || kind === 'checks' ? groupLabel(el) : rawLabel(el);
  const label = withoutStar(raw);
  const options = optionsOf(elements, kind);
  const reason = screenOf(el, label, options);
  if (reason) {
    out.skipped.push({ label, reason });
    return;
  }
  const id = nextId();
  const required = raw.endsWith('*') || elements.some((o) => o.required || o.getAttribute('aria-required') === 'true');
  const maxLength = el.maxLength > 0 ? el.maxLength : null;
  out.fields.push({ id, label, kind, options, required, current: currentOf(elements, kind), maxLength });
  out.registry.set(id, { elements, label, kind, snapshot: snapshotOf(elements) });
}

function addUpload(out, nextId, el) {
  const label = withoutStar(rawLabel(el));
  const reason = screenOf(el, label, []);
  if (reason) {
    out.skipped.push({ label, reason });
    return;
  }
  const id = nextId();
  const isCv = CV_LABEL.test(label) && !/cover/i.test(label);
  const current = [...(el.files ?? [])].map((file) => file.name).join(', ');
  out.uploads.push({ id, label, isCv, accept: el.getAttribute('accept') ?? '', current });
  out.registry.set(id, { elements: [el], label, kind: 'file', isCv, snapshot: snapshotOf([el]) });
}

function readControls(doc, out, nextId) {
  const controls = [...doc.querySelectorAll(CONTROLS)];
  const grouped = new Set();
  for (const el of controls) {
    if (el.disabled || el.readOnly || el.closest('fieldset[disabled]') || grouped.has(el)) continue;
    const tag = el.tagName.toLowerCase();
    const type = tag === 'input' ? el.type : tag;
    if (type === 'file') {
      if (isReachable(el)) addUpload(out, nextId, el);
    } else if (type === 'radio' || type === 'checkbox') {
      const mates = el.name ? controls.filter((o) => o.type === type && o.name === el.name && o.form === el.form) : [el];
      mates.forEach((mate) => grouped.add(mate));
      const members = mates.filter((mate) => !mate.disabled && isReachable(mate));
      if (!members.length) continue;
      const kind = type === 'radio' ? 'radio' : members.length === 1 ? 'check' : 'checks';
      addField(out, nextId, members, kind);
    } else {
      if (tag === 'input' && !TEXT_TYPES.has(type)) continue;
      if (!isShown(el)) continue;
      const kind = tag === 'select' ? 'select' : el.hasAttribute('contenteditable') ? 'long' : KIND_BY_TYPE[type] ?? 'text';
      addField(out, nextId, [el], kind);
    }
  }
}

function jobPosting(doc) {
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    let data;
    try {
      data = JSON.parse(script.textContent);
    } catch {
      continue;
    }
    const items = [data].flat().flatMap((item) => item?.['@graph'] ?? [item]);
    const found = items.find((item) => [item?.['@type']].flat().includes('JobPosting'));
    if (found) return found;
  }
  return null;
}

function htmlText(doc, html) {
  const spaced = String(html).replace(/<\/?(p|div|li|ul|ol|br|h\d|tr|table|section)\b[^>]*>/gi, ' $& ');
  return squash(new doc.defaultView.DOMParser().parseFromString(spaced, 'text/html').body.textContent);
}

function textWithout(root, selector) {
  const copy = root.cloneNode(true);
  copy.querySelectorAll(selector).forEach((el) => el.remove());
  const walker = root.ownerDocument.createTreeWalker(copy, 4);
  const parts = [];
  while (walker.nextNode()) parts.push(walker.currentNode.nodeValue);
  return squash(parts.join(' '));
}

function pageText(doc) {
  const root = doc.querySelector('main, article') ?? doc.body;
  const chrome = 'nav, header, footer, script, style, noscript, iframe, select';
  // Some sites wrap the whole page in one form; keep its text rather than send nothing.
  return textWithout(root, `${chrome}, form`) || textWithout(root, chrome);
}

function readJob(doc) {
  const posting = jobPosting(doc);
  const title = posting?.title || textOf(doc.querySelector('h1') ?? doc.createElement('h1')) || doc.title;
  const company = posting?.hiringOrganization?.name || doc.querySelector('meta[property="og:site_name"]')?.content || '';
  const text = posting?.description ? htmlText(doc, posting.description) : pageText(doc);
  return { title: squash(title), company: squash(company), text: text.slice(0, JOB_TEXT_LIMIT) };
}

export function readPage(doc, { firstId = 1 } = {}) {
  let count = firstId;
  const nextId = () => `f${count++}`;
  const out = { fields: [], skipped: [], uploads: [], frames: [], registry: new Map() };
  const documents = [doc];
  for (const frame of doc.querySelectorAll('iframe[src]')) {
    const url = new URL(frame.getAttribute('src'), doc.baseURI);
    if (url.origin === doc.location.origin) {
      if (frame.contentDocument) documents.push(frame.contentDocument);
    } else if (url.protocol === 'https:' && !NOISE_FRAMES.test(url.href)) {
      out.frames.push(url.href);
    }
  }
  documents.forEach((one) => readControls(one, out, nextId));
  return { ...out, job: readJob(doc), nextId: count };
}
