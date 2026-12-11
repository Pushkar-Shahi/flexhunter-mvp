import React, { useState } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { readPage } from '../src/page/read';
import { attachFile, fillFields } from '../src/page/fill';
import { loadFixture } from './loadFixture';

const idOf = (page, label) => [...page.fields, ...page.uploads].find((f) => f.label === label).id;
const elementsOf = (page, label) => page.registry.get(idOf(page, label)).elements;
const read = (name) => readPage(loadFixture(name));
const write = (page, label, ...values) => fillFields(page.registry, [{ id: idOf(page, label), values }]);
// jsdom has no DataTransfer, so the test puts the file in place itself.
const putFile = (input, file) => Object.defineProperty(input, 'files', { configurable: true, get: () => [file] });
const pdf = { name: 'cv.pdf', base64: btoa('%PDF-1.4') };

describe('filling ticked fields', () => {
  it('fills text, long answers and tells the page', () => {
    const page = read('hosted-board');
    const [input] = elementsOf(page, 'Full name');
    const heard = [];
    ['input', 'change'].forEach((type) => input.addEventListener(type, () => heard.push(type)));
    expect(write(page, 'Full name', 'Asha Rao')).toEqual([{ id: idOf(page, 'Full name'), ok: true }]);
    write(page, 'Why do you want this role?', 'I write for our blog.');
    expect(input.value).toBe('Asha Rao');
    expect(heard).toEqual(['input', 'change']);
    expect(elementsOf(page, 'Why do you want this role?')[0].value).toBe('I write for our blog.');
  });

  it('ticks a lone box however its yes is written', () => {
    document.body.innerHTML = '<form><label><input type="checkbox" name="weekends"> I can work weekends</label></form>';
    const page = readPage(document);
    expect(write(page, 'I can work weekends', 'Yes')).toEqual([{ id: idOf(page, 'I can work weekends'), ok: true }]);
    expect(elementsOf(page, 'I can work weekends')[0].checked).toBe(true);
  });

  it('picks choices, ticks boxes and writes rich text boxes', () => {
    const page = read('cards-board');
    write(page, 'How did you hear about us?', 'A friend');
    write(page, 'Can you relocate to Pune?', 'No');
    write(page, 'Tools you know', 'Canva');
    write(page, 'Anything else?', 'I can start in January.');
    expect(elementsOf(page, 'How did you hear about us?')[0].value).toBe('fr');
    expect(elementsOf(page, 'Can you relocate to Pune?').map((el) => el.checked)).toEqual([false, true]);
    expect(elementsOf(page, 'Tools you know').map((el) => el.checked)).toEqual([false, true]);
    expect(elementsOf(page, 'Anything else?')[0].textContent).toBe('I can start in January.');
    expect(elementsOf(page, 'City')[0].value).toBe('Pune');
  });

  it('keeps the value in a form that redraws itself from its own state', () => {
    const seen = vi.fn();
    function Form() {
      const [value, setValue] = useState('');
      const [draws, setDraws] = useState(0);
      return (
        <form>
          <label htmlFor="n">Full name</label>
          <input id="n" value={value} onChange={(e) => { seen(e.target.value); setValue(e.target.value); }} />
          <button type="button" onClick={() => setDraws(draws + 1)}>redraw {draws}</button>
        </form>
      );
    }
    const view = render(<Form />);
    const page = readPage(document);
    act(() => { write(page, 'Full name', 'Asha Rao'); });
    fireEvent.click(view.getByRole('button'));
    expect(view.container.querySelector('input').value).toBe('Asha Rao');
    expect(seen).toHaveBeenLastCalledWith('Asha Rao');
  });

  it.each(['hosted-board', 'cards-board'])('never submits or presses a button (%s)', (name) => {
    const page = read(name);
    const pressed = vi.fn((event) => event.preventDefault());
    document.querySelector('form').addEventListener('submit', pressed);
    document.querySelectorAll('button, input[type=submit], input[type=button]').forEach((b) => b.addEventListener('click', pressed));
    const sample = { email: 'a@b.example', url: 'https://a.example', check: 'yes' };
    const results = fillFields(page.registry, page.fields.map((f) => ({ id: f.id, values: [f.options[0] ?? sample[f.kind] ?? 'text'] })));
    expect(results.every((r) => r.ok)).toBe(true);
    expect(pressed).not.toHaveBeenCalled();
  });

  it('keeps what the person typed after the page was read', () => {
    const page = read('hosted-board');
    const [input] = elementsOf(page, 'Full name');
    input.value = 'mine';
    expect(write(page, 'Full name', 'Asha Rao')).toEqual([{ id: idOf(page, 'Full name'), ok: false, reason: 'changed' }]);
    expect(input.value).toBe('mine');
  });

  it('can replace what it wrote itself a moment ago', () => {
    const page = read('hosted-board');
    write(page, 'Full name', 'Asha');
    expect(write(page, 'Full name', 'Asha Rao')[0].ok).toBe(true);
  });

  it('leaves fields that are gone or have become off limits', () => {
    const page = read('hosted-board');
    const [name] = elementsOf(page, 'Full name');
    const [phone] = elementsOf(page, 'Phone');
    name.remove();
    phone.type = 'password';
    expect(write(page, 'Full name', 'x')[0].reason).toBe('gone');
    expect(write(page, 'Phone', '12345')[0].reason).toBe('offlimits');
    expect(phone.value).toBe('');
  });

  it('refuses a choice that is not offered', () => {
    const page = read('cards-board');
    expect(write(page, 'How did you hear about us?', 'Newspaper')[0].reason).toBe('nochoice');
    expect(write(page, 'Tools you know', 'Excel', 'Photoshop')[0].reason).toBe('nochoice');
    expect(elementsOf(page, 'How did you hear about us?')[0].value).toBe('');
    expect(elementsOf(page, 'Tools you know').map((el) => el.checked)).toEqual([false, false]);
  });
});

describe('attaching the CV', () => {
  it('puts a PDF into the CV field and tells the page', () => {
    const page = read('hosted-board');
    const [input] = elementsOf(page, 'Resume/CV');
    const heard = vi.fn();
    input.addEventListener('change', heard);
    expect(attachFile(page.registry, idOf(page, 'Resume/CV'), pdf, putFile)).toEqual({ ok: true });
    expect([input.files[0].name, input.files[0].type]).toEqual(['cv.pdf', 'application/pdf']);
    expect(heard).toHaveBeenCalled();
  });

  it('only ever attaches to the CV field', () => {
    const page = read('hosted-board');
    expect(attachFile(page.registry, idOf(page, 'Cover letter'), pdf, putFile).reason).toBe('offlimits');
    expect(attachFile(page.registry, idOf(page, 'Full name'), pdf, putFile).reason).toBe('offlimits');
  });

  it('says when the field will not take a PDF', () => {
    loadFixture('hosted-board').getElementById('resume').accept = '.docx';
    const page = readPage(document);
    expect(attachFile(page.registry, idOf(page, 'Resume/CV'), pdf, putFile).reason).toBe('type');
  });

  it('keeps a file the person chose after the read', () => {
    const page = read('hosted-board');
    putFile(elementsOf(page, 'Resume/CV')[0], new File(['x'], 'theirs.pdf'));
    expect(attachFile(page.registry, idOf(page, 'Resume/CV'), pdf, putFile).reason).toBe('changed');
  });

  it.each([
    ['throws', () => { throw new Error('no'); }],
    ['does nothing', () => {}]
  ])('says when the site will not accept the file (%s)', (_, refuse) => {
    const page = read('hosted-board');
    expect(attachFile(page.registry, idOf(page, 'Resume/CV'), pdf, refuse).reason).toBe('refused');
  });
});
