import React, { useState } from 'react';
import { loadAll, saveProfile } from '../lib/store';
import { Input, Status } from '../ui';
import { Entries, fromEdit } from './FactsEditor';

const SINGLE = [['name', 'Name'], ['email', 'Email'], ['phone', 'Phone'], ['city', 'City'], ['college', 'College'], ['interests', 'Interests']];
export const DETAILS = [...SINGLE.map(([key]) => key), 'links'];
const EXTRAS = [['expectedPay', 'Expected pay'], ['startDate', 'Start date'], ['hoursPerWeek', 'Hours per week'], ['workPermission', 'Work permission']];

export const pick = (object, keys) => Object.fromEntries(keys.map((key) => [key, object[key]]));

export default function DetailsSection({ facts, extras, onFacts, onExtras }) {
  const [status, setStatus] = useState('');
  const edit = (change) => {
    setStatus('');
    change();
  };
  const set = (key) => (value) => edit(() => onFacts((current) => ({ ...current, [key]: value })));

  async function save() {
    const { profile } = await loadAll();
    await saveProfile({ facts: { ...profile.facts, ...pick(fromEdit(facts), DETAILS) }, extras });
    setStatus('Details saved.');
  }

  return (
    <section>
      <h2>3. Your details</h2>
      {SINGLE.map(([key, label]) => (
        <Input key={key} label={label} value={facts[key]} onChange={set(key)} />
      ))}
      <Entries title="Links" addLabel="Add a link" fields={[['label', 'Label'], ['url', 'Web address']]} items={facts.links} onChange={set('links')} />
      <p className="hint">The rest is optional. A question you leave out here stays blank on the form.</p>
      {EXTRAS.map(([key, label]) => (
        <Input key={key} label={label} value={extras[key]} onChange={(value) => edit(() => onExtras({ ...extras, [key]: value }))} />
      ))}
      <button type="button" className="primary" onClick={save}>Save details</button>
      <Status text={status} />
    </section>
  );
}
