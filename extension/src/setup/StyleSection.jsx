import React, { useState } from 'react';
import { loadAll, saveSettings } from '../lib/store';
import { Choice, Input, Status } from '../ui';

const LAYOUTS = [['clean', 'Clean'], ['compact', 'Compact']];

export default function StyleSection({ settings }) {
  const [layout, setLayout] = useState(settings.layout);
  const [instructions, setInstructions] = useState(settings.instructions);
  const [status, setStatus] = useState('');

  async function save() {
    await saveSettings({ ...(await loadAll()).settings, layout, instructions });
    setStatus('Style saved.');
  }

  return (
    <section>
      <h2>4. CV layout and instructions</h2>
      {LAYOUTS.map(([value, label]) => (
        <Choice key={value} name="layout" label={label} checked={layout === value} onChange={() => { setLayout(value); setStatus(''); }} />
      ))}
      <p className="hint">Clean has room to breathe. Compact fits more on a page.</p>
      <Input label="Instructions for the AI" multiline placeholder="short answers, mention my projects" value={instructions} onChange={(value) => { setInstructions(value); setStatus(''); }} />
      <button type="button" className="primary" onClick={save}>Save style</button>
      <Status text={status} />
    </section>
  );
}
