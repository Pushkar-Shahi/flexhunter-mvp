import React, { useState } from 'react';
import { AI_MESSAGES, AIError } from '../lib/ai';
import { toBase64 } from '../lib/bytes';
import { buildFactsRequest, factsText, normalizeFacts, ungrounded } from '../lib/facts';
import { looksScanned } from '../lib/pdfText';
import { loadAll, saveCv, saveProfile } from '../lib/store';
import { Input, Status } from '../ui';
import FactsEditor, { fromEdit, toEdit } from './FactsEditor';
import { DETAILS, pick } from './DetailsSection';

const MAX_BYTES = 5 * 1024 * 1024;

export default function CvSection({ cv, facts, onFacts, deps }) {
  const [original, setOriginal] = useState(cv?.name ?? '');
  const [text, setText] = useState('');
  const [fileStatus, setFileStatus] = useState('');
  const [listStatus, setListStatus] = useState('');
  const [toCheck, setToCheck] = useState([]);
  const [savedStatus, setSavedStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function upload(event) {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_BYTES) return setFileStatus('That file is over 5 MB.');
    setFileStatus('Reading your PDF…');
    const bytes = new Uint8Array(await file.arrayBuffer());
    let found;
    try {
      found = await deps.readPdf(bytes);
    } catch {
      return setFileStatus('That file could not be read as a PDF. Paste your CV text instead.');
    }
    await saveCv({ name: file.name, base64: toBase64(bytes) });
    setOriginal(file.name);
    if (looksScanned(found)) return setFileStatus('No text found in this PDF. Paste your CV text instead.');
    setText(found);
    setFileStatus('Saved as your original CV. Its text is in the box below.');
  }

  async function makeList() {
    setToCheck([]);
    if (!text.trim()) return setListStatus('Upload your CV or paste its text first.');
    const { ai } = (await loadAll()).settings;
    if (ai.kind === 'none') return setListStatus(AI_MESSAGES.setup);
    setBusy(true);
    setListStatus('Reading your CV…');
    try {
      const found = normalizeFacts(await deps.askAI(ai, buildFactsRequest(text)));
      if (!factsText(found)) throw new AIError('unreadable');
      setToCheck(ungrounded(found, text));
      const next = toEdit(found);
      onFacts((current) => ({
        ...current,
        // Details already typed stay; the CV's own lists replace the old ones.
        ...Object.fromEntries(DETAILS.map((key) => [key, current[key].length ? current[key] : next[key]])),
        ...pick(next, ['skills', 'education', 'experience', 'projects'])
      }));
      setListStatus('Check the list below, correct it, then press Save facts.');
    } catch (error) {
      setListStatus(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const { profile } = await loadAll();
    const next = fromEdit(facts);
    // Saved details are only replaced by "Save details"; this fills the ones that are still empty.
    const details = Object.fromEntries(DETAILS.map((key) => [key, profile.facts[key].length ? profile.facts[key] : next[key]]));
    await saveProfile({ ...profile, facts: { ...next, ...details } });
    setSavedStatus('Facts saved.');
  }

  return (
    <section>
      <h2>2. Your CV and facts</h2>
      <p className="hint">FlexHunter only ever says what is in this list.</p>
      <div className="field">
        <label htmlFor="cv-file">Upload your CV (PDF)</label>
        <input id="cv-file" type="file" accept="application/pdf,.pdf" onChange={upload} />
      </div>
      {original && <p className="hint">Original CV: {original}</p>}
      <Status text={fileStatus} />
      <Input label="Or paste your CV text" multiline rows={6} value={text} onChange={setText} />
      <button type="button" className="primary" onClick={makeList} disabled={busy}>Make my fact list</button>
      <Status text={listStatus} />
      {toCheck.length > 0 && <p className="warning">Not found in your CV text, please check: {toCheck.join(', ')}</p>}
      <FactsEditor facts={facts} onChange={(next) => { setSavedStatus(''); onFacts(() => next); }} />
      <button type="button" className="primary" onClick={save}>Save facts</button>
      <Status text={savedStatus} />
    </section>
  );
}
