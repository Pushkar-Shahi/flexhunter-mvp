import React, { useRef, useState } from 'react';
import { clearAll, makeBackup, restoreBackup } from '../lib/store';
import { Status } from '../ui';

export default function DataSection({ message, onChanged }) {
  const [confirming, setConfirming] = useState(false);
  const [status, setStatus] = useState(message);
  const picker = useRef(null);

  async function download() {
    const url = URL.createObjectURL(new Blob([await makeBackup()], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'flexhunter-helper-backup.json' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function restore(event) {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    try {
      await restoreBackup(await file.text());
    } catch (error) {
      return setStatus(error.message);
    }
    onChanged('Backup restored.');
  }

  async function clear() {
    await clearAll();
    onChanged('Your data is removed.');
  }

  return (
    <section>
      <h2>Your data</h2>
      <p className="hint">Your setup, CV and key stay in this browser, unencrypted. A backup leaves out the key.</p>
      <div className="row">
        <button type="button" onClick={download}>Download backup</button>
        <button type="button" onClick={() => picker.current.click()}>Restore backup</button>
        {confirming ? (
          <>
            <button type="button" className="danger" onClick={clear}>Yes, remove</button>
            <button type="button" onClick={() => setConfirming(false)}>Keep it</button>
          </>
        ) : (
          <button type="button" className="danger" onClick={() => setConfirming(true)}>Clear my data</button>
        )}
      </div>
      <input ref={picker} className="hidden-file" type="file" accept="application/json,.json" aria-label="Backup file" onChange={restore} />
      <Status text={status} />
    </section>
  );
}
