import Recovery from './Recovery';
import Branding from './Branding';
import Projects from './Projects';
import Transfer from './Transfer';
import FollowUps from './FollowUps';
import Guide from './Guide';
import { Locale, languages, useText, type Language } from './language';
import Team from './Team';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { History, Comparison, ReportSettings } from './Releases';
import Handoff from './Handoff';
import { download } from './download';
import { labelFor, normalizeLabel, topicExists, today, overdue, maxBytes, maxTopics, blank, keys, nextRelease, parseReview, serializeReview, summarize, statuses, topics, type Item, type Review, type Topic } from './review';

const example: Record<Topic, [string, string]> = {
  headers: ['Review', 'The web team will confirm that the new content policy works with checkout before launch.'],
  cookies: ['Review', 'The commerce team will review how the cart behaves when customers return from another site.'],
  files: ['Pass', 'The release package contains only the storefront’s public assets.'],
  tls: ['Pass', 'The storefront uses an encrypted connection.'],
  mixed: ['Pass', 'Images, scripts and styles on the example page load over HTTPS.'],
  domains: ['Pass', 'The operations team confirmed ownership of the storefront’s connected services.'],
};

export default function ReviewBoard() {
  const [language, setLanguage] = useState<Language>('en');
  return <Locale.Provider value={language}>
    <div lang={language}>
      <Board language={language} change={setLanguage} />
    </div>
  </Locale.Provider>;
}

function Board({ language, change }: { language: Language; change: (value: Language) => void }) {
  const [light, setLight] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  useEffect(() => {
    document.documentElement.classList.toggle('light', light);
    document.documentElement.classList.toggle('dark', !light);
  }, [light]);
  const t = useText();
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState<Review | null>(null);
  const [comparisonId, setComparisonId] = useState(0);
  const [baseline, setBaseline] = useState<Review | null>(null);
  const [workspace, setWorkspace] = useState('');
  const [teamSession, setTeamSession] = useState(0);
  const [revision, setRevision] = useState(0);
  const comparing = useRef(false);
  const readVersion = useRef(0);
  const [carry, setCarry] = useState(false);
  const [omitNotes, setOmitNotes] = useState(false);
  const [custom, setCustom] = useState('');
  const [date, setDate] = useState(today);
  useEffect(() => {
    const timer = setInterval(() => setDate(today()), 60000);
    return () => clearInterval(timer);
  }, []);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const project = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const newTopic = useRef('');
  useLayoutEffect(() => {
    if (revision) project.current?.focus();
  }, [revision]);
  useLayoutEffect(() => {
    if (!newTopic.current) return;
    document.getElementById(newTopic.current)?.focus();
    newTopic.current = '';
  }, [draft]);
  useEffect(() => {
    setReady(true);
    if (new URLSearchParams(location.search).get('example') !== 'compare') return;
    const prior = blank();
    prior.project = 'Example · March';
    for (const key of keys) prior.items[key].status = 'Reviewed';
    prior.items.headers = { status: 'Follow up', owner: 'Rae', note: 'Confirm checkout works before launch.' };
    prior.items.cookies = { status: 'Follow up', owner: 'Sam', note: 'Review cart behavior.' };
    const current = structuredClone(prior);
    current.project = 'Example · April';
    current.items.headers = { status: 'Reviewed', owner: 'Rae', note: 'Checkout approved.' };
    setBaseline(prior);
    setDraft(current);
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function saved(key: string | null) {
    setSnapshot(key);
    setDirty(false);
    setDownloaded(false);
  }

  function removed(key: string | null) {
    if (snapshot && (key === null || snapshot === key)) {
      setSnapshot(null);
      setDirty(true);
    }
  }

  function replace(next: Review | null, key: string | null = null, fromTeam = false) {
    if (dirty && !window.confirm(t('Discard the unsaved changes in this review?'))) return false;
    readVersion.current++;
    if (draft && !fromTeam) setTeamSession(n => n + 1);
    setBaseline(null);
    setPlan(undefined);
    setCustom('');
    setCarry(false);
    setOmitNotes(false);
    setRevision(n => n + 1);
    setDraft(next);
    saved(key);
    setError('');
    return true;
  }

  const [plan, setPlan] = useState<Review>();
  const [take, setTake] = useState<Topic[]>([]);
  const receivePlan = useEffectEvent((event: Event) => {
    const review = parseReview((event as CustomEvent<string>).detail);
    if (draft) {
      setTake(keys.filter(k => {
        const item = draft.items[k];
        return review.items[k].status === 'Follow up' && item.status === 'Unreviewed' && !item.owner && !item.due && !item.note;
      }));
      setPlan(review);
    } else {
      if (!replace(review)) return;
      edit(review);
    }
    location.hash = 'review';
    requestAnimationFrame(() => (document.getElementById('merge-plan') ?? project.current)?.focus());
  });
  useEffect(() => {
    const receive = (event: Event) => receivePlan(event);
    window.addEventListener('siteguard-plan', receive);
    return () => window.removeEventListener('siteguard-plan', receive);
  }, []);

  async function open(input: HTMLInputElement) {
    const selected = input.files?.[0];
    input.value = '';
    if (!selected) return;
    const version = ++readVersion.current;
    try {
      if (selected.size > maxBytes) throw new Error('File too large');
      const useAsBaseline = comparing.current;
      const text = await selected.text();
      if (version !== readVersion.current) return;
      const review = parseReview(text);
      if (useAsBaseline) compare(review);
      else replace(review);
    } catch {
      if (version !== readVersion.current) return;
      setError(t('Could not open this file. Choose a SiteGuard review JSON file up to 256 KiB. Your current view is unchanged.'));
    }
  }

  function switchProject(name: string) {
    if (!replace(null)) return false;
    if (!draft) setTeamSession(n => n + 1);
    setWorkspace(name);
    return true;
  }

  function compare(review: Review | null) {
    readVersion.current++;
    setComparisonId(n => n + 1);
    setBaseline(review);
    setError('');
  }

  function save() {
    if (!draft) return;
    download('siteguard-review.json', serializeReview(draft), 'application/json');
    setDownloaded(true);
    setError('');
  }

  function edit(next: Review) {
    setPlan(undefined);
    readVersion.current++;
    setError('');
    if (carry && !summarize(next).pending) setCarry(false);
    setDraft(next);
    setDownloaded(false);
    setSnapshot(null);
    setDirty(true);
  }

  function addTopic() {
    const label = custom.trim();
    if (!draft || !label || Object.keys(draft.items).length >= maxTopics) return;
    const name = normalizeLabel(label);
    if (topicExists(draft, label) || Object.keys(draft.items).some(key => normalizeLabel(labelFor(draft, key, t)) === name)) {
      setError(t('Choose a different topic name.'));
      return;
    }
    const key = 'custom-' + crypto.randomUUID();
    edit({ ...draft, items: { ...draft.items, [key]: { label, status: 'Unreviewed', owner: '', note: '' } } });
    setCustom('');
    newTopic.current = key;
  }

  function removeTopic(key: string) {
    if (!draft || !draft.items[key].label || !window.confirm(t('Remove this topic and its notes?'))) return;
    const items = { ...draft.items };
    delete items[key];
    document.getElementById('custom-name')?.focus();
    edit({ ...draft, items });
  }

  function update(key: string, changes: Partial<Item>) {
    if (changes.status && changes.status !== 'Follow up') changes.due = undefined;
    if (draft) edit({ ...draft, items: { ...draft.items, [key]: { ...draft.items[key], ...changes } } });
  }

  function startNext() {
    if (!draft) return;
    const keep = carry && summarize(draft).pending > 0;
    const message = keep
      ? t('Keep open follow-ups with their notes and dates? All other topics reset. Owners stay assigned.')
      : t('Start a new release with the same owners? This clears the project name, statuses, dates and notes in this tab.');
    if (!window.confirm(dirty ? message + ' ' + t('Unsaved changes will be lost.') : message)) return;
    setBaseline(draft);
    setPlan(undefined);
    setCustom('');
    setCarry(false);
    setOmitNotes(false);
    setRevision(n => n + 1);
    edit(nextRelease(draft, keep));
  }

  const late = draft ? Object.values(draft.items).filter(item => overdue(item, date)).length : 0;
  const counts = draft && summarize(draft);
  const passed = keys.filter(key => example[key][0] === 'Pass').length;

  return <section className="board" aria-label="SiteGuard review">
        {plan && draft && <section className="screen release-panel" id="merge-plan" tabIndex={-1}>
          <h2>Merge open tasks · {plan.project || 'Website Health'} → {draft.project || 'Current review'}</h2>
          <p>Checked topics replace the entire row. Existing work stays unchecked. Editing the board cancels this preview.</p>
          {keys.filter(k => plan.items[k].status === 'Follow up').map(k => {
            const describe = (row: Item) => [row.status, row.owner, row.due, row.note].filter(Boolean).join(' · ');
            return <label key={k} className="block my-3">
              <input type="checkbox" checked={take.includes(k)} onChange={e => setTake(e.target.checked ? [...take,k] : take.filter(key => key !== k))} />
              <strong> {labelFor(draft,k,t)}</strong><br/>Current · {describe(draft.items[k])}<br/>Incoming · {describe(plan.items[k])}
            </label>;
          })}
          <button disabled={!take.length} onClick={() => {
            const next = structuredClone(draft);
            for (const k of take) next.items[k] = plan.items[k];
            edit(next); project.current?.focus();
          }}>Merge selected tasks</button>
          <button onClick={() => { if (replace(plan)) edit(plan); }}>Replace review</button>
          <button onClick={() => setPlan(undefined)}>Cancel transfer</button>
        </section>}
        <div className="screen my-9">
          {ready && <div className="actions preferences">
            {languages.map(([code, name]) => <button key={code} lang={code} aria-pressed={language === code}
              onClick={() => change(code)}>{name}</button>)}
            <button onClick={() => setLight(!light)}>{t(light ? 'Dark theme' : 'Light theme')}</button>
          </div>}
          <p className="text-3xl sm:text-4xl font-semibold tracking-tight mb-3">{t('Website security review')}</p>
          <p className="text-slate-300">{t('Explore the sample or start a blank checklist. Assign owners, record next steps and print a copy.')}</p>
        </div>
    {ready && <Projects active={workspace} change={switchProject} />}
    {ready && <Recovery key={JSON.stringify([workspace, revision])} project={workspace} draft={draft} dirty={dirty}
      restore={review => { if (replace(review)) edit(review); }} />}
    {ready && <Guide draft={draft} start={review => {
      if (replace(review) && (review.project || Object.keys(review.items).length > keys.length)) edit(review);
    }} />}
    <div className="toolbar">
      <div>
        <p className="eyebrow">{t(draft ? 'Manual review' : 'Sample scorecard')}</p>
        <h2 className="text-2xl font-semibold">{draft ? draft.project.trim() || t('Untitled review') : 'store.example'}</h2>
      </div>
      {ready && <div className="actions">
        {draft && <button onClick={() => replace(null)}>{t('Sample')}</button>}
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={event => open(event.currentTarget)} />
        <button onClick={() => { comparing.current = false; file.current?.click(); }}>{t('Open JSON')}</button>
        <button onClick={() => window.print()}>{t('Print / PDF')}</button>
        {draft ? <button className="primary" onClick={save}>{t('Save JSON')}</button>
          : <button className="primary" onClick={() => replace(blank())}>{t('Start a review')}</button>}
      </div>}
    </div>
    {ready && import.meta.env.PUBLIC_TEAM_MODE === 'true' && <Team key={teamSession} draft={draft} restore={review => replace(review, null, true)} />}
    {ready && <Transfer key={'transfer-' + revision} draft={draft} restore={replace} compare={compare} />}
    {ready && <History key={'history-' + workspace} project={workspace} draft={draft} restore={replace} compare={compare} saved={saved} removed={removed} />}
    {error && <p className="text-amber-300 mb-4 screen" role="alert">{error}</p>}
    {draft && <div className="screen mb-6">
      {dirty && downloaded && <button onClick={() => saved(null)}>{t('I saved the JSON file')}</button>}
      <label>{t('Project or release')}<input ref={project} maxLength={100} value={draft.project} placeholder={t('Storefront · April release')}
        onChange={event => edit({ ...draft, project: event.target.value })} /></label>
      <p className="help" role="status">{dirty ? t('Unsaved changes.') + ' ' : ''}{t('Save a snapshot in Local history or download JSON to resume later.')}</p>
    </div>}
    {draft && <>
      <div className="screen mb-2"><button onClick={() => { comparing.current = true; file.current?.click(); }}>{t('Compare JSON')}</button></div>
      <Branding project={workspace} key={'branding-' + revision} />
      <ReportSettings key={revision} draft={draft} omitNotes={omitNotes} setOmitNotes={setOmitNotes} />
      <FollowUps key={'queue-' + revision} draft={draft} date={date} />
      {baseline && <Comparison key={'comparison-' + revision + '-' + comparisonId} omitNotes={omitNotes} before={baseline} after={draft} close={() => compare(null)} />}
    </>}
    <div className="report">
      <aside>
        {draft && counts ? <>
          <div aria-live="polite">
            <p className="eyebrow">{t('Reviewed')}</p>
            {counts.applicable ? <>
              <p className="text-4xl font-semibold my-3">{counts.reviewed} / {counts.applicable}</p>
              <progress value={counts.reviewed} max={counts.applicable} aria-label={t('Reviewed topics')} />
            </> : <p className="my-3">{t('No applicable topics')}</p>}
            <p>{counts.pending} {t('to follow up ·')} {counts.unreviewed} {t('unreviewed')}</p>
            {late > 0 && <p className="text-amber-300">{late} {t('overdue')}</p>}
            {counts.excluded > 0 && <p>{counts.excluded} {t('not applicable')}</p>}
            <p className="help">{t('Self-reported progress. No scan or grade.')}</p>
          </div>
          <div className="screen flex flex-col gap-3 mt-5 mx-auto max-w-56">
            <Handoff review={draft} />
            <form className="text-left" onSubmit={e => { e.preventDefault(); addTopic(); }}>
              <label>{t('Custom topic')}<input id="custom-name" maxLength={90} value={custom} onChange={e => setCustom(e.target.value)} /></label>
              <button className="mt-2 w-full" disabled={!custom.trim() || Object.keys(draft.items).length >= maxTopics}>{t('Add topic')}</button>
              {Object.keys(draft.items).length >= maxTopics && <p>{t('30 topics maximum')}</p>}
            </form>
            {counts.pending > 0 && <label className="text-left">
              <input type="checkbox" checked={carry} onChange={e => setCarry(e.target.checked)} /> {t('Carry open follow-ups into next release')}
              {carry && <span className="block help">{t('Includes owners, dates and notes.')}</span>}
            </label>}
            <button onClick={startNext}>{t('Start next release')}</button>
          </div>
        </> : <>
          <div className="dial">
            <svg viewBox="0 0 120 120" fill="none" strokeWidth="7" aria-hidden="true">
              <circle cx="60" cy="60" r="54" stroke="#28415a" />
              <circle cx="60" cy="60" r="54" pathLength="100" strokeDasharray="86 100" stroke="#5eead4" strokeLinecap="round" />
            </svg>
            <p className="text-5xl font-semibold"><span className="sr-only">{t('Grade')} </span>B</p>
            <p className="text-teal-200 mt-1">86 / 100</p>
          </div>
          <p>{passed} {t('passed ·')} {keys.length - passed} {t('to review')}</p>
          <p className="help">{t('Fictional score. No scan was run.')}</p>
        </>}
      </aside>
      <div className="rows">
        {(draft ? Object.keys(draft.items) : keys).map(key => {
          const item = draft?.items[key];
          const [status, note] = example[key as Topic] ?? [];
          return item ? <fieldset key={key}>
            <legend>{labelFor(draft!, key, t)}</legend>
            {item.label && <button className="screen" onClick={() => removeTopic(key)}>{t('Remove topic')}</button>}
            <div className="grid sm:grid-cols-2 gap-3">
              <label>{t('Status')}<select id={key} value={item.status} onChange={e => update(key, { status: e.target.value as Item['status'] })}>
                {statuses.map(value => <option key={value} value={value}>{t(value)}</option>)}
              </select></label>
              <label>{t('Owner')}<input maxLength={60} value={item.owner} onChange={e => update(key, { owner: e.target.value })} /></label>
            </div>
            {item.status === 'Follow up' && <label>{t('Due date')} {overdue(item, date) && <strong className="text-amber-300">{t('Overdue')}</strong>}
              <input type="date" min="0001-01-01" max="9999-12-31" value={item.due ?? ''} onChange={e => {
                  if (e.target.value && (!e.target.validity.valid || e.target.value.length !== 10)) {
                    e.target.value = item.due ?? '';
                    setError(t('Choose a year from 0001 to 9999.'));
                    return;
                  }
                  update(key, { due: e.target.value || undefined });
                }} /></label>}
            <label>{item.status === 'Not applicable' ? t('Reason for exclusion') : t('Notes and next steps')}<textarea rows={2} maxLength={1000} value={item.note} onChange={e => update(key, { note: e.target.value })} /></label>
            <div className="paper"><strong>{t(item.status)}</strong> · {item.owner.trim() || t('Unassigned')}
              {item.due && <strong> · {item.due}{overdue(item, date) && ' · ' + t('Overdue')}</strong>}
              {!omitNotes && <p>{item.note.trim() || (item.status === 'Not applicable' ? t('No reason recorded') : t('No notes'))}</p>}</div>
          </fieldset> : <article key={key}>
            <details>
              <summary>{t(topics[key as Topic])}<span className={status === 'Pass' ? 'pass' : 'review'}>{t(status)}</span></summary>
              <p>{t(note)}</p>
            </details>
            <p className="paper"><strong>{t(topics[key as Topic])} · {t(status)}</strong><br />{t(note)}</p>
          </article>;
        })}
      </div>
    </div>
    {draft && counts && <nav className="screen mobile-rail" aria-label={t('Review shortcuts')}>
      <button onClick={() => project.current?.focus()}>{t('Project or release')}</button>
      <button disabled={!counts.unreviewed} aria-description={t('Next unreviewed topic')} onClick={() => {
        const key = Object.keys(draft.items).find(k => draft.items[k].status === 'Unreviewed') ?? keys[0];
        document.getElementById(key)?.focus();
      }}>{t('Next')} · {counts.applicable ? counts.reviewed + '/' + counts.applicable : '—'}</button>
      <button className="primary" onClick={save}>{t('Download JSON')}</button>
    </nav>}
  </section>;
}
