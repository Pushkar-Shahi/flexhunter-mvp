import React, { useState } from 'react';
import { isSafeAddress, LOCAL_URL } from '../lib/ai';
import { defaultSettings, loadAll, saveSettings } from '../lib/store';
import { Choice, Input, Status } from '../ui';
import { hostPattern } from './hosts';

const KINDS = [
  ['claude', 'Claude (your own API key)'],
  ['other', 'Another AI service'],
  ['local', 'A model on this computer'],
  ['none', 'No AI for now']
];
const MODELS = [
  ['claude-opus-5-5', 'Claude Opus 5.5: strongest, roughly 10–20 cents per application with a CV'],
  ['claude-haiku-5-5', 'Claude Haiku 5.5: roughly a cent or less']
];

const origin = (url) => {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
};

// Each kind of service has its own boxes, so a key typed for one is never shown or saved for another.
function formsFrom(saved) {
  const blank = {
    claude: { model: 'claude-opus-5-5', baseUrl: '', key: '' },
    other: { model: '', baseUrl: '', key: '' },
    local: { model: '', baseUrl: LOCAL_URL, key: '' },
    none: defaultSettings().ai
  };
  const { kind, ...values } = saved;
  return kind === 'none' ? blank : { ...blank, [kind]: values };
}

function problemWith(ai, saved) {
  if (ai.kind === 'claude') return ai.key ? '' : 'Enter your API key first.';
  if (ai.kind === 'none') return '';
  if (ai.kind === 'other' && !(ai.baseUrl && ai.model && ai.key)) return 'Fill in the address, model name and key.';
  if (ai.kind === 'local' && !ai.model) return 'Enter the model name.';
  if (!isSafeAddress(ai.baseUrl || LOCAL_URL) || !origin(ai.baseUrl || LOCAL_URL)) {
    return 'The address must start with https:// (or http://localhost).';
  }
  const moved = saved.kind === 'other' && origin(ai.baseUrl) !== origin(saved.baseUrl);
  return ai.kind === 'other' && moved && ai.key === saved.key ? 'Enter the key for this address.' : '';
}

export default function AiSection({ settings }) {
  const [saved, setSaved] = useState(settings.ai);
  const [kind, setKind] = useState(settings.ai.kind);
  const [forms, setForms] = useState(() => formsFrom(settings.ai));
  const [status, setStatus] = useState('');
  const form = forms[kind];
  const set = (field) => (value) => setForms((all) => ({ ...all, [kind]: { ...all[kind], [field]: value } }));

  async function save() {
    const ai = { kind, model: form.model.trim(), baseUrl: form.baseUrl.trim(), key: kind === 'local' ? '' : form.key.trim() };
    const problem = problemWith(ai, saved);
    setStatus(problem);
    if (problem === 'Enter the key for this address.') set('key')('');
    if (problem) return;
    try {
      // Chrome only shows the permission question straight from the click, so nothing may be awaited before it.
      const needsAccess = kind === 'other' || kind === 'local';
      if (needsAccess && !(await chrome.permissions.request({ origins: [hostPattern(ai.baseUrl)] }))) {
        setStatus('FlexHunter needs permission to reach that address.');
        return;
      }
      await saveSettings({ ...(await loadAll()).settings, ai });
      setSaved(ai);
      setStatus('Saved.');
    } catch (error) {
      setStatus(error.message);
    }
  }

  const keyBox = (
    <>
      <Input label="API key" type="password" autoComplete="off" value={form.key} onChange={set('key')} />
      <p className="hint">Your key stays in this browser, unencrypted, and is left out of backups.</p>
    </>
  );

  return (
    <section>
      <h2>1. Your AI</h2>
      {KINDS.map(([value, label]) => (
        <Choice key={value} name="kind" label={label} checked={kind === value} onChange={() => { setKind(value); setStatus(''); }} />
      ))}
      {kind === 'claude' && (
        <div className="options">
          {MODELS.map(([value, label]) => (
            <Choice key={value} name="model" label={label} checked={form.model === value} onChange={() => set('model')(value)} />
          ))}
          <p className="hint">These are estimates.</p>
          <p className="hint">If Opus 5.5 declines a request, Anthropic may rerun it on another Claude model, billed at that model's rate.</p>
          {keyBox}
        </div>
      )}
      {kind === 'other' && (
        <div className="options">
          <p className="hint">Any service that accepts OpenAI-style requests. Google's free Gemini terms ask people not to send personal information. Use a paid key or another service.</p>
          <Input label="Address" placeholder="https://api.openai.com/v1" value={form.baseUrl} onChange={set('baseUrl')} />
          <Input label="Model name" value={form.model} onChange={set('model')} />
          {keyBox}
        </div>
      )}
      {kind === 'local' && (
        <div className="options">
          <p className="hint">Free and private, usually weaker. If your model refuses the extension, set OLLAMA_ORIGINS to chrome-extension://* and restart it.</p>
          <Input label="Address" value={form.baseUrl} onChange={set('baseUrl')} />
          <Input label="Model name" placeholder="the name your model server lists" value={form.model} onChange={set('model')} />
        </div>
      )}
      {kind === 'none' && <p className="hint">Saving this removes any saved key.</p>}
      <button type="button" className="primary" onClick={save}>Save AI settings</button>
      <Status text={status} />
    </section>
  );
}
