import React from 'react';
import { normalizeFacts } from '../lib/facts';
import { Input } from '../ui';

const BULLETS = ['bullets', 'What you did (one per line)', true];
const GROUPS = [
  ['experience', 'Jobs and internships', 'Add a job', [['employer', 'Employer'], ['role', 'Role'], ['start', 'Start'], ['end', 'End'], BULLETS]],
  ['education', 'Education', 'Add a school', [['school', 'School'], ['qualification', 'Qualification'], ['start', 'Start'], ['end', 'End'], ['details', 'Details', true]]],
  ['projects', 'Projects', 'Add a project', [['name', 'Project name'], ['link', 'Link'], BULLETS]]
];

const lines = (value) => value.split('\n');
const withBullets = (entries, change) => entries.map((entry) => ({ ...entry, bullets: change(entry.bullets) }));

// While editing, lists are plain text with one item per line, so a new line can be typed.
export const toEdit = (facts) => ({
  ...facts,
  skills: facts.skills.join('\n'),
  notes: facts.notes.join('\n'),
  experience: withBullets(facts.experience, (b) => b.join('\n')),
  projects: withBullets(facts.projects, (b) => b.join('\n'))
});

export const fromEdit = (edit) =>
  normalizeFacts({
    ...edit,
    skills: lines(edit.skills),
    notes: lines(edit.notes),
    experience: withBullets(edit.experience, lines),
    projects: withBullets(edit.projects, lines)
  });

export function Entries({ title, addLabel, fields, items, onChange }) {
  const blank = Object.fromEntries(fields.map(([key]) => [key, '']));
  const set = (index, key) => (value) => onChange(items.map((item, i) => (i === index ? { ...item, [key]: value } : item)));
  return (
    <fieldset>
      <legend>{title}</legend>
      {items.map((item, index) => (
        <div className="entry" key={index}>
          {fields.map(([key, label, multiline]) => (
            <Input key={key} label={label} multiline={multiline} value={item[key]} onChange={set(index, key)} />
          ))}
          <button type="button" onClick={() => onChange(items.filter((_, i) => i !== index))}>Remove</button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, blank])}>{addLabel}</button>
    </fieldset>
  );
}

export default function FactsEditor({ facts, onChange }) {
  const set = (key) => (value) => onChange({ ...facts, [key]: value });
  return (
    <>
      {GROUPS.map(([key, title, addLabel, fields]) => (
        <Entries key={key} title={title} addLabel={addLabel} fields={fields} items={facts[key]} onChange={set(key)} />
      ))}
      <Input label="Skills (one per line)" multiline value={facts.skills} onChange={set('skills')} />
      <Input label="Other facts (one per line)" multiline value={facts.notes} onChange={set('notes')} />
    </>
  );
}
