import React, { useCallback, useEffect, useState } from 'react';
import { loadAll } from '../lib/store';
import AiSection from './AiSection';
import CvSection from './CvSection';
import DataSection from './DataSection';
import DetailsSection from './DetailsSection';
import { toEdit } from './FactsEditor';
import StyleSection from './StyleSection';

export default function Setup({ deps }) {
  const [page, setPage] = useState(null);
  const [facts, setFacts] = useState(null);
  const [extras, setExtras] = useState(null);

  // Starts the page again from what is stored: on opening, and after a restore or a clear.
  const load = useCallback(async (message = '') => {
    const data = await loadAll();
    setFacts(toEdit(data.profile.facts));
    setExtras(data.profile.extras);
    setPage((previous) => ({ ...data, message, version: (previous?.version ?? 0) + 1 }));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!page) return null;
  return (
    <main className="setup">
      <h1>FlexHunter setup</h1>
      <p>Do this once. FlexHunter then helps you fill each application, and you press Submit yourself.</p>
      <div key={page.version}>
        <AiSection settings={page.settings} />
        <CvSection cv={page.cv} facts={facts} onFacts={setFacts} deps={deps} />
        <DetailsSection facts={facts} extras={extras} onFacts={setFacts} onExtras={setExtras} />
        <StyleSection settings={page.settings} />
        <DataSection message={page.message} onChanged={load} />
      </div>
      <p className="hint">FlexHunter does not run on LinkedIn or Internshala.</p>
    </main>
  );
}
