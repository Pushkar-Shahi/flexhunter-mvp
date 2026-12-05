import React, { useState } from 'react';
import { resultMessage } from './FieldList';

export default function NoAi({ profile, cv, uploads, results, onAttach }) {
  const [copied, setCopied] = useState('');
  const { facts, extras } = profile;
  const items = [
    ['Name', facts.name],
    ['Email', facts.email],
    ['Phone', facts.phone],
    ['City', facts.city],
    ['College', facts.college],
    ['Expected pay', extras.expectedPay],
    ['Start date', extras.startDate],
    ['Hours per week', extras.hoursPerWeek],
    ['Work permission', extras.workPermission],
    ...facts.links.map((l) => [l.label || 'Link', l.url])
  ].filter(([, value]) => value);

  async function copy(label, value) {
    await navigator.clipboard.writeText(value);
    setCopied(`Copied ${label}.`);
  }

  return (
    <section>
      <h2>Your saved details</h2>
      <div className="row">
        {items.map(([label, value]) => (
          <button key={label} type="button" onClick={() => copy(label, value)}>
            Copy {label}
          </button>
        ))}
      </div>
      {copied && <p className="status">{copied}</p>}
      {uploads.length > 0 && (
        <div className="options">
          <button type="button" className="primary" onClick={onAttach}>
            Attach my CV
          </button>
          {!cv && <p className="hint">Upload your CV in setup first.</p>}
          {uploads.map((u) => results[u.id] && <p key={u.id} className="status">{resultMessage(results[u.id])}</p>)}
        </div>
      )}
    </section>
  );
}
