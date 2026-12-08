import React, { useEffect, useRef, useState } from 'react';
import { askAI as defaultAskAI } from '../lib/ai';
import { buildAnswerRequest, checkAnswers } from '../lib/answers';
import { toBase64 } from '../lib/bytes';
import { cvFileName, loadFonts as defaultLoadFonts, renderCv as defaultRenderCv } from '../lib/cvPdf';
import { factsText } from '../lib/facts';
import { addSent, loadAll, saveProfile } from '../lib/store';
import { addToFacts, buildCvRequest, checkCv, removeProblem, toCvDraft } from '../lib/tailor';
import { Input, Status } from '../ui';
import CvReview from './CvReview';
import FieldList from './FieldList';
import NoAi from './NoAi';
import { loadTabState, saveDraftSession, tabKey } from './session';

const EMPTY_CV = { mode: 'none', draft: null, approved: false, file: null };
const SKIP_LABEL = {
  password: 'password',
  payment: 'payment',
  id: 'government ID',
  personal: 'personal question',
  consent: 'consent',
  captcha: 'captcha'
};
const defaultDeps = { askAI: defaultAskAI, renderCv: defaultRenderCv, loadFonts: defaultLoadFonts };

// A file the person already attached on the page is never replaced unless they tick it.
const defaultUploadTicks = (uploads) => Object.fromEntries(uploads.filter((u) => u.isCv).map((u) => [u.id, !u.current]));

export default function Panel({ tabId, deps = defaultDeps }) {
  const [loaded, setLoaded] = useState(false);
  const [store, setStore] = useState(null);
  const [record, setRecord] = useState(null);
  const [changed, setChanged] = useState(false);

  const [pageKey, setPageKey] = useState(null);
  const [url, setUrl] = useState('');
  const [page, setPage] = useState(null);
  const [job, setJob] = useState({ title: '', company: '', text: '' });
  const [drafts, setDrafts] = useState(null);
  const [ticks, setTicks] = useState({});
  const [results, setResults] = useState({});
  const [cvState, setCvState] = useState(EMPTY_CV);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cvError, setCvError] = useState('');
  const [askSubmitted, setAskSubmitted] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const readSeqRef = useRef(0);
  const pageKeyRef = useRef(null);
  const cvStateRef = useRef(EMPTY_CV);
  const ownProfileSaveRef = useRef(false);

  pageKeyRef.current = pageKey;
  cvStateRef.current = cvState;

  const persistSession = (next) => {
    if (!next.pageKey) return;
    // A CV file is too big for the browser's 10 MB session store, which every tab shares: keep it in memory.
    const { file, ...cv } = next.cvState;
    saveDraftSession(tabId, {
      pageKey: next.pageKey,
      url: next.url,
      page: next.page,
      job: next.job,
      drafts: next.drafts,
      ticks: next.ticks,
      cv
    }).catch(() => {
      // Only reopening the panel needs these; the drafts on screen are unaffected.
    });
  };

  async function readFresh({ keepApprovedCv = false } = {}) {
    readSeqRef.current += 1;
    setBusy(false);
    setError('');
    setCvError('');
    setChanged(false);
    setResults({});
    setAskSubmitted(false);
    setSubmittedNotice(false);
    try {
      const reply = await chrome.tabs.sendMessage(tabId, { type: 'fh:read' });
      if (!reply?.ok) {
        setChanged(true);
        return;
      }
      const nextCv =
        keepApprovedCv && (cvStateRef.current.approved || cvStateRef.current.mode === 'original') ? cvStateRef.current : EMPTY_CV;
      const nextTicks = defaultUploadTicks(reply.page.uploads);
      const nextJob = reply.page.job;
      setPageKey(reply.pageKey);
      setUrl(reply.url);
      setPage(reply.page);
      setJob(nextJob);
      setDrafts(null);
      setTicks(nextTicks);
      setCvState(nextCv);
      persistSession({ pageKey: reply.pageKey, url: reply.url, page: reply.page, job: nextJob, drafts: null, ticks: nextTicks, cvState: nextCv });
    } catch {
      setChanged(true);
    }
  }

  // The original comes back from setup; a fitted CV has to be approved again, which makes its PDF anew.
  const restoredCv = (saved, original) => {
    if (saved?.mode === 'original') return original ? { ...saved, approved: true, file: original } : EMPTY_CV;
    return saved?.mode === 'tailored' ? { ...saved, approved: false, file: null } : EMPTY_CV;
  };

  async function syncTab(nextRecord, savedSession = null, original = null) {
    setRecord(nextRecord);
    if (!nextRecord || nextRecord.state !== 'ready') return;
    const knownKey = pageKeyRef.current ?? savedSession?.pageKey ?? null;
    if (knownKey) {
      try {
        const ping = await chrome.tabs.sendMessage(tabId, { type: 'fh:ping' });
        if (ping?.ok && ping.pageKey === knownKey) {
          if (!pageKeyRef.current && savedSession) {
            setPageKey(savedSession.pageKey);
            setUrl(savedSession.url);
            setPage(savedSession.page);
            setJob(savedSession.job);
            setDrafts(savedSession.drafts ?? null);
            setTicks(savedSession.ticks ?? defaultUploadTicks(savedSession.page.uploads));
            setCvState(restoredCv(savedSession.cv, original));
          }
          setChanged(false);
          return;
        }
      } catch {
        // Fall through to fresh read or changed state.
      }
    }
    await readFresh({ keepApprovedCv: false });
  }

  useEffect(() => {
    let active = true;
    (async () => {
      const [all, { record: rec, saved }] = await Promise.all([loadAll(), loadTabState(tabId)]);
      if (!active) return;
      setStore(all);
      await syncTab(rec, saved, all.cv);
      if (active) setLoaded(true);
    })();

    const onChanged = async (changes, area) => {
      if (area === 'session' && changes[tabKey(tabId)]) {
        await syncTab(changes[tabKey(tabId)].newValue ?? null);
      }
      if (area === 'local') {
        const all = await loadAll();
        setStore(all);
        if (changes['flexhunter.profile']) {
          if (ownProfileSaveRef.current) {
            ownProfileSaveRef.current = false;
          } else if (cvStateRef.current.mode === 'tailored') {
            setCvState(EMPTY_CV);
            setCvError('Your facts changed. Fit your CV again.');
          }
        }
      }
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => {
      active = false;
      chrome.storage.onChanged.removeListener(onChanged);
    };
  }, [tabId]);

  useEffect(() => {
    if (!pageKey || !page) return;
    persistSession({ pageKey, url, page, job, drafts, ticks, cvState });
  }, [pageKey, url, page, job, drafts, ticks, cvState]);

  if (!loaded || !store) return null;

  if (!record) {
    return (
      <main className="panel">
        <p>Click the FlexHunter icon on the page you want to fill.</p>
      </main>
    );
  }
  if (record.state === 'blocked') {
    return (
      <main className="panel">
        <section>
          <p className="warning">
            FlexHunter does not run on {record.site} — its terms restrict automated form-filling tools.
          </p>
          <p className="hint">
            You can still use FlexHunter on other job sites, including Indeed, Wellfound, and most company career pages.
          </p>
        </section>
      </main>
    );
  }
  if (record.state === 'cannot') {
    return (
      <main className="panel">
        <p>FlexHunter cannot read this page.</p>
      </main>
    );
  }

  const { profile, settings, cv } = store;
  const hasSetup = Boolean(factsText(profile.facts).trim() || cv);
  if (!hasSetup) {
    return (
      <main className="panel">
        <section>
          <h1>Set up FlexHunter first</h1>
          <button type="button" className="primary" onClick={() => chrome.runtime.openOptionsPage()}>
            Open setup
          </button>
        </section>
      </main>
    );
  }

  if (changed) {
    return (
      <main className="panel">
        <section>
          <p className="warning">This page changed. Click the FlexHunter icon to read it again.</p>
        </section>
      </main>
    );
  }

  if (!page) return null;

  const heading = [job.title, job.company].filter(Boolean).join(', ');
  const cvUploads = page.uploads.filter((u) => u.isCv);
  const otherUploads = page.uploads.filter((u) => !u.isCv);
  const problems = cvState.mode === 'tailored' && cvState.draft ? checkCv(cvState.draft, profile.facts, job) : [];

  async function handleDraft() {
    const seq = readSeqRef.current;
    setBusy(true);
    setError('');
    try {
      const request = buildAnswerRequest({ fields: page.fields, job, profile, instructions: settings.instructions });
      const reply = await deps.askAI(settings.ai, request);
      if (seq !== readSeqRef.current) return;
      const checked = checkAnswers(reply, page.fields, profile, job);
      const nextTicks = { ...ticks };
      for (const item of checked) nextTicks[item.id] = item.tick;
      setDrafts(checked);
      setTicks(nextTicks);
    } catch (err) {
      if (seq === readSeqRef.current) setError(err?.message || 'Could not draft answers.');
    } finally {
      if (seq === readSeqRef.current) setBusy(false);
    }
  }

  async function handleFitCv() {
    const seq = readSeqRef.current;
    setBusy(true);
    setCvError('');
    try {
      const request = buildCvRequest({ job, profile, instructions: settings.instructions });
      const reply = await deps.askAI(settings.ai, request);
      if (seq !== readSeqRef.current) return;
      const draft = toCvDraft(reply, profile.facts);
      setCvState({ mode: 'tailored', draft, approved: false, file: null });
    } catch (err) {
      if (seq === readSeqRef.current) setCvError(err?.message || 'Could not fit CV.');
    } finally {
      if (seq === readSeqRef.current) setBusy(false);
    }
  }

  async function handleApproveCv() {
    if (!cvState.draft || problems.length > 0) return;
    setBusy(true);
    setCvError('');
    try {
      const fonts = await deps.loadFonts();
      const bytes = await deps.renderCv({ draft: cvState.draft, facts: profile.facts, layout: settings.layout, fonts });
      setCvState({
        ...cvState,
        approved: true,
        file: { name: cvFileName(profile.facts, job), base64: toBase64(bytes) }
      });
    } catch (err) {
      setCvError(err?.message || 'Could not create the CV PDF.');
    } finally {
      setBusy(false);
    }
  }

  function handleUseOriginal() {
    if (!cv) {
      setCvError('Upload your CV in setup first.');
      return;
    }
    setCvError('');
    setCvState({ mode: 'original', draft: null, approved: true, file: cv });
  }

  function handleEditField(field, draft, values) {
    setDrafts((prev) => prev.map((d) => (d.id === field.id ? { ...d, values } : d)));
    if (field.current.length === 0 && draft.values.length === 0 && values.length > 0) {
      setTicks((prev) => ({ ...prev, [field.id]: true }));
    }
  }

  function handleEditCvDraft(nextDraft) {
    setCvState({ mode: 'tailored', draft: nextDraft, approved: false, file: null });
  }

  function handleRemoveProblem(problem) {
    if (!cvState.draft) return;
    handleEditCvDraft(removeProblem(cvState.draft, problem));
  }

  async function handleAddToFacts(problem) {
    if (!cvState.draft) return;
    const nextFacts = addToFacts(profile.facts, cvState.draft, problem);
    const nextProfile = { ...profile, facts: nextFacts };
    ownProfileSaveRef.current = true;
    await saveProfile(nextProfile);
    setStore((prev) => ({ ...prev, profile: nextProfile }));
  }

  async function handleFill() {
    const nextResults = { ...results };
    let didAction = false;
    const writes = (drafts ?? []).filter((d) => ticks[d.id] && d.values.length > 0).map((d) => ({ id: d.id, values: d.values }));
    if (writes.length > 0) {
      try {
        const reply = await chrome.tabs.sendMessage(tabId, { type: 'fh:fill', pageKey, writes });
        if (!reply?.ok && reply?.reason === 'newpage') {
          setChanged(true);
          return;
        }
        for (const r of reply?.results ?? []) nextResults[r.id] = r;
        didAction = true;
      } catch {
        setChanged(true);
        return;
      }
    }

    for (const upload of cvUploads) {
      if (!ticks[upload.id]) continue;
      if (!cvState.approved || !cvState.file) {
        nextResults[upload.id] = { ok: false, message: 'Approve the CV before it can be attached.' };
        continue;
      }
      try {
        const reply = await chrome.tabs.sendMessage(tabId, { type: 'fh:attach', pageKey, id: upload.id, file: cvState.file });
        if (!reply?.ok && reply?.reason === 'newpage') {
          setChanged(true);
          return;
        }
        nextResults[upload.id] = reply;
        didAction = true;
      } catch {
        setChanged(true);
        return;
      }
    }

    setResults(nextResults);
    if (didAction) {
      setAskSubmitted(true);
      setSubmittedNotice(false);
    }
  }

  async function handleNoAiAttach() {
    if (!cv) {
      setCvError('Upload your CV in setup first.');
      return;
    }
    const nextResults = { ...results };
    for (const upload of cvUploads) {
      try {
        const reply = await chrome.tabs.sendMessage(tabId, { type: 'fh:attach', pageKey, id: upload.id, file: cv });
        if (!reply?.ok && reply?.reason === 'newpage') {
          setChanged(true);
          return;
        }
        nextResults[upload.id] = reply;
      } catch {
        setChanged(true);
        return;
      }
    }
    setResults(nextResults);
    setAskSubmitted(true);
    setSubmittedNotice(false);
  }

  async function handleConfirmSubmitted() {
    await addSent({
      id: pageKey,
      title: job.title,
      company: job.company,
      applyLink: url,
      confirmedAt: new Date().toISOString()
    });
    setAskSubmitted(false);
    setSubmittedNotice(true);
  }

  const noControls = page.fields.length === 0 && page.uploads.length === 0;

  return (
    <main className="panel">
      <header className="panel-head">
        <h1>{heading ? `FlexHunter · ${heading}` : 'FlexHunter'}</h1>
        <p className="hint">
          {page.fields.length} {page.fields.length === 1 ? 'field' : 'fields'} found
        </p>
        <p className="hint">Check the page, then press Submit yourself.</p>
        <div className="row">
          <button type="button" onClick={() => readFresh({ keepApprovedCv: true })}>
            Read again
          </button>
          <button type="button" className="link" onClick={() => chrome.runtime.openOptionsPage()}>
            Setup
          </button>
        </div>
      </header>

      {noControls && page.frames.length > 0 && (
        <section>
          <p>The form is inside a frame FlexHunter cannot reach.</p>
          <button type="button" className="primary" onClick={() => chrome.tabs.create({ url: page.frames[0] })}>
            Open the form in its own tab
          </button>
        </section>
      )}

      {noControls && page.frames.length === 0 && (
        <section>
          <p>No form fields found on this page.</p>
        </section>
      )}

      {!noControls && (
        <>
          <section>
            <h2>Job details</h2>
            <Input label="Job title" value={job.title} onChange={(title) => setJob((j) => ({ ...j, title }))} />
            <Input label="Company" value={job.company} onChange={(company) => setJob((j) => ({ ...j, company }))} />
            <Input label="Job text" multiline value={job.text} onChange={(text) => setJob((j) => ({ ...j, text }))} />
          </section>

          {settings.ai.kind === 'none' ? (
            <NoAi profile={profile} cv={cv} uploads={cvUploads} results={results} onAttach={handleNoAiAttach} />
          ) : (
            <>
              <div className="row panel-actions">
                <button type="button" className="primary" onClick={handleDraft} disabled={busy}>
                  Draft answers
                </button>
              </div>
              {error && <p className="warning">{error}</p>}

              <FieldList
                fields={page.fields}
                drafts={drafts}
                ticks={ticks}
                results={results}
                onTick={(id, checked) => setTicks((prev) => ({ ...prev, [id]: checked }))}
                onEdit={handleEditField}
              />

              <CvReview
                uploads={cvUploads}
                ticks={ticks}
                results={results}
                cvState={cvState}
                facts={profile.facts}
                problems={problems}
                busy={busy}
                error={cvError}
                onTick={(id, checked) => setTicks((prev) => ({ ...prev, [id]: checked }))}
                onFit={handleFitCv}
                onApprove={handleApproveCv}
                onUseOriginal={handleUseOriginal}
                onEditDraft={handleEditCvDraft}
                onRemoveProblem={handleRemoveProblem}
                onAddToFacts={handleAddToFacts}
              />

              <div className="row panel-actions">
                <button type="button" className="primary" onClick={handleFill} disabled={busy}>
                  Fill ticked fields
                </button>
              </div>
            </>
          )}
        </>
      )}

      {askSubmitted && (
        <section>
          <h2>Did you submit it?</h2>
          <div className="row">
            <button type="button" className="primary" onClick={handleConfirmSubmitted}>
              Yes, I submitted
            </button>
            <button type="button" onClick={() => setAskSubmitted(false)}>
              Not yet
            </button>
          </div>
        </section>
      )}

      {submittedNotice && (
        <section>
          <Status text="It will appear in your FlexHunter tracker the next time the website is open in this browser." />
        </section>
      )}

      {(page.skipped.length > 0 || otherUploads.length > 0) && (
        <section>
          <h2>You fill these yourself</h2>
          <ul>
            {page.skipped.map((item, i) => (
              <li key={`skip-${i}`}>
                {item.label} ({SKIP_LABEL[item.reason] ?? item.reason})
              </li>
            ))}
            {otherUploads.map((item) => (
              <li key={item.id}>{item.label} (upload)</li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
