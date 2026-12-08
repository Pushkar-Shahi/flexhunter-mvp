// Writes only what it is given, only where nothing has changed since the read, and never presses anything.
import { labelOf, optionsOf, screenOf, snapshotOf } from './read';

const squash = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();

function fire(el, types) {
  const { Event } = el.ownerDocument.defaultView;
  types.forEach((type) => el.dispatchEvent(new Event(type, { bubbles: true })));
}

// Frameworks such as React only notice a value set through the element's own setter.
function setValue(el, value) {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, value);
  fire(el, ['input', 'change']);
}

function why(entry) {
  if (!entry || !entry.elements.every((el) => el.isConnected)) return 'gone';
  if (labelOf(entry.elements, entry.kind) !== entry.label) return 'gone';
  if (screenOf(entry.elements[0], entry.label, optionsOf(entry.elements, entry.kind))) return 'offlimits';
  return snapshotOf(entry.elements).join('\0') === entry.snapshot.join('\0') ? null : 'changed';
}

// False when the value is not one the field can take.
function apply(elements, kind, values) {
  const [el] = elements;
  if (kind === 'radio' || kind === 'checks') {
    const options = optionsOf(elements, kind);
    if (!values.length || (kind === 'radio' && values.length > 1) || !values.every((v) => options.includes(v))) return false;
    elements.forEach((member, i) => {
      const wanted = values.includes(options[i]);
      if (kind === 'radio' ? wanted && !member.checked : wanted !== member.checked) member.click();
    });
    return true;
  }
  if (kind === 'check') {
    if ((String(values[0]).toLowerCase() === 'yes') !== el.checked) el.click();
    return true;
  }
  if (kind === 'select') {
    const option = [...el.options].find((o) => o.value !== '' && !o.disabled && squash(o.textContent) === values[0]);
    if (option) setValue(el, option.value);
    return Boolean(option);
  }
  if (!values[0]) return false;
  if (el.hasAttribute('contenteditable')) {
    el.textContent = values[0];
    fire(el, ['input']);
    return true;
  }
  const value = el.tagName === 'TEXTAREA' ? values[0] : values[0].replace(/\s*[\r\n]+\s*/g, ' ');
  const before = el.value;
  setValue(el, value);
  if (el.value !== '') return true;
  // A number or date box empties itself when it cannot read the value: put back what was there.
  setValue(el, before);
  return false;
}

export function fillFields(registry, writes) {
  return writes.map(({ id, values }) => {
    const entry = registry.get(id);
    const reason = entry?.kind === 'file' ? 'offlimits' : why(entry);
    if (reason) return { id, ok: false, reason };
    if (!apply(entry.elements, entry.kind, values)) return { id, ok: false, reason: 'nochoice' };
    entry.snapshot = snapshotOf(entry.elements);
    return { id, ok: true };
  });
}

const takesPdf = (accept) =>
  !accept.trim() || accept.split(',').some((part) => /^(\.pdf|application\/pdf|application\/\*|\*\/\*)$/i.test(part.trim()));

export function viaDataTransfer(input, file) {
  const transfer = new (input.ownerDocument.defaultView.DataTransfer)();
  transfer.items.add(file);
  input.files = transfer.files;
}

export function attachFile(registry, id, { name, base64 }, putFile = viaDataTransfer) {
  const entry = registry.get(id);
  if (entry && !(entry.kind === 'file' && entry.isCv)) return { ok: false, reason: 'offlimits' };
  const reason = why(entry);
  if (reason) return { ok: false, reason };
  const [input] = entry.elements;
  if (!takesPdf(input.accept)) return { ok: false, reason: 'type' };
  const view = input.ownerDocument.defaultView;
  const bytes = Uint8Array.from(view.atob(base64), (c) => c.charCodeAt(0));
  try {
    putFile(input, new view.File([bytes], name, { type: 'application/pdf' }));
  } catch {
    return { ok: false, reason: 'refused' };
  }
  if (input.files?.[0]?.name !== name) return { ok: false, reason: 'refused' };
  fire(input, ['input', 'change']);
  entry.snapshot = snapshotOf(entry.elements);
  return { ok: true };
}
