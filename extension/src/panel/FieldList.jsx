import React from 'react';

const RESULT_TEXT = {
  gone: 'No longer on the page.',
  changed: 'You changed this on the page, so it was left alone.',
  offlimits: 'You fill this one yourself.',
  nochoice: 'That choice is not offered.',
  type: 'This upload does not accept a PDF.',
  refused: 'The site did not accept the file. Download it and upload it yourself.'
};

export const resultMessage = (result) => {
  if (!result) return '';
  if (result.ok) return 'Filled';
  return RESULT_TEXT[result.reason] ?? result.message ?? '';
};

function FieldControl({ field, draft, onChange }) {
  const value = draft.values[0] ?? '';
  if (field.kind === 'select' || field.kind === 'radio') {
    return (
      <select aria-label={field.label} value={value} onChange={(e) => onChange(e.target.value ? [e.target.value] : [])}>
        <option value="">--</option>
        {field.options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    );
  }
  if (field.kind === 'checks') {
    return (
      <fieldset>
        <legend>{field.label}</legend>
        {field.options.map((opt) => {
          const checked = draft.values.includes(opt);
          return (
            <label key={opt} className="choice">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => {
                  const next = e.target.checked ? [...draft.values, opt] : draft.values.filter((v) => v !== opt);
                  onChange(next);
                }}
              />
              <span>{opt}</span>
            </label>
          );
        })}
      </fieldset>
    );
  }
  if (field.kind === 'check') {
    return (
      <label className="choice">
        <input
          type="checkbox"
          aria-label={field.label}
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked ? [field.options[0] || 'Yes'] : [])}
        />
        <span>{field.label}</span>
      </label>
    );
  }
  if (field.kind === 'long') {
    return <textarea aria-label={field.label} value={value} onChange={(e) => onChange(e.target.value ? [e.target.value] : [])} />;
  }
  return <input type="text" aria-label={field.label} value={value} onChange={(e) => onChange(e.target.value ? [e.target.value] : [])} />;
}

export default function FieldList({ fields, drafts, ticks, results, onTick, onEdit }) {
  if (!fields.length) return null;
  const byId = new Map((drafts ?? []).map((d) => [d.id, d]));

  return (
    <section>
      <h2>Form fields</h2>
      {fields.map((field) => {
        const draft = byId.get(field.id);
        const res = results[field.id];
        return (
          <div key={field.id} className="entry">
            <div className="row">
              {draft && (
                <input
                  type="checkbox"
                  aria-label={`Fill ${field.label}`}
                  checked={Boolean(ticks[field.id])}
                  onChange={(e) => onTick(field.id, e.target.checked)}
                />
              )}
              <strong>
                {field.label}
                {field.required ? ' *' : ''}
              </strong>
            </div>
            {field.current.length > 0 && <p className="hint">On the page now: {field.current.join(', ')}</p>}
            {draft && <FieldControl field={field} draft={draft} onChange={(values) => onEdit(field, draft, values)} />}
            {draft?.note && <p className={draft.status === 'check' ? 'warning' : 'hint'}>{draft.note}</p>}
            {res && <p className="status">{resultMessage(res)}</p>}
          </div>
        );
      })}
    </section>
  );
}
