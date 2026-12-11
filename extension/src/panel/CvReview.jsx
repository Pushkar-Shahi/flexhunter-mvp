import React, { useState } from 'react';
import { cvChanges } from '../lib/tailor';
import { resultMessage } from './FieldList';

function problemText(problem) {
  if (problem.kind === 'skill') return `“${problem.value}” is not one of your skills.`;
  if (problem.kind === 'number') return `“${problem.value}” is not in your facts for this entry.`;
  return `“${problem.value}” is not in your facts.`;
}

function downloadPdf(file) {
  const bytes = Uint8Array.from(atob(file.base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  URL.revokeObjectURL(url);
}

export default function CvReview({
  uploads,
  ticks,
  results,
  cvState,
  facts,
  problems,
  busy,
  error,
  onTick,
  onFit,
  onApprove,
  onUseOriginal,
  onEditDraft,
  onRemoveProblem,
  onAddToFacts
}) {
  const [editing, setEditing] = useState(false);

  const badge =
    cvState.mode === 'original'
      ? 'your original CV'
      : cvState.mode === 'tailored'
        ? cvState.approved
          ? 'tailored CV, approved'
          : 'tailored CV, not yet approved'
        : 'no CV chosen yet';

  const changes = cvState.mode === 'tailored' && cvState.draft ? cvChanges(cvState.draft, facts) : null;
  const downloadable = cvState.file ?? null;

  return (
    <section>
      <h2>CV</h2>
      <p className="hint">{badge}</p>
      {uploads.map((upload) => (
        <div key={upload.id} className="entry">
          <label className="choice">
            <input
              type="checkbox"
              aria-label={`Attach CV to ${upload.label}`}
              checked={Boolean(ticks[upload.id])}
              onChange={(e) => onTick(upload.id, e.target.checked)}
            />
            <span>{upload.label}</span>
          </label>
          {upload.current && <p className="hint">On the page now: {upload.current}</p>}
          {results[upload.id] && <p className="status">{resultMessage(results[upload.id])}</p>}
        </div>
      ))}

      <div className="row">
        <button type="button" onClick={onFit} disabled={busy}>
          Fit my CV to this job
        </button>
        <button type="button" onClick={onUseOriginal} disabled={busy}>
          Use my original
        </button>
        {downloadable && (
          <button type="button" onClick={() => downloadPdf(downloadable)}>
            Download CV
          </button>
        )}
      </div>

      {error && <p className="warning">{error}</p>}

      {cvState.mode === 'tailored' && cvState.draft && (
        <div className="options">
          {problems.length > 0 && (
            <div className="warning">
              {problems.map((problem, i) => (
                <div key={`${problem.kind}-${problem.value}-${i}`} className="entry">
                  <p>{problemText(problem)}</p>
                  <div className="row">
                    <button type="button" onClick={() => onRemoveProblem(problem)}>
                      Remove
                    </button>
                    <button type="button" onClick={() => onAddToFacts(problem)}>
                      It is true, add to my facts
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {changes && (
            <div>
              {changes.movedUp.length > 0 && <p className="hint">Moved up: {changes.movedUp.join('; ')}</p>}
              {changes.reworded.map((item, i) => (
                <p key={i} className="hint">
                  Reworded: {item.before} → {item.after}
                </p>
              ))}
              {changes.added.length > 0 && <p className="hint">Added: {changes.added.join('; ')}</p>}
              {changes.leftOut.length > 0 && <p className="hint">Left out: {changes.leftOut.join('; ')}</p>}
            </div>
          )}

          {editing && (
            <div className="field">
              <label htmlFor="cv-summary-edit">Summary</label>
              <textarea
                id="cv-summary-edit"
                aria-label="Summary"
                value={cvState.draft.summary}
                onChange={(e) => onEditDraft({ ...cvState.draft, summary: e.target.value })}
              />
              <label htmlFor="cv-skills-edit">Skills (one per line)</label>
              <textarea
                id="cv-skills-edit"
                aria-label="Skills"
                value={cvState.draft.skills.join('\n')}
                onChange={(e) =>
                  onEditDraft({
                    ...cvState.draft,
                    skills: e.target.value
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean)
                  })
                }
              />
            </div>
          )}

          <div className="row">
            <button type="button" className="primary" onClick={onApprove} disabled={busy || problems.length > 0}>
              Use this CV
            </button>
            <button type="button" onClick={() => setEditing((v) => !v)}>
              {editing ? 'Done editing' : 'Edit'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
