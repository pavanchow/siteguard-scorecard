import { createPortal, flushSync } from 'react-dom';
import Trends from './Trends';
import { useText } from './language';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { labelFor, parseReview, serializeReview, summarize, type Review } from './review';
import { download } from './download';
import { archive, backupLimit, mergeHistory, prefix, readArchive, scopeFor, snapshots, type Snapshot } from './history';

export function History({ project, draft, restore, compare, saved, removed }: {
  project: string;
  draft: Review | null;
  restore: (review: Review, key: string) => boolean;
  compare: (review: Review) => void;
  saved: (key: string) => void;
  removed: (key: string | null) => void;
}) {
  const t = useText();
  const scope = scopeFor(project);
  const historyButton = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Snapshot[]>([]);
  const [message, setMessage] = useState('');

  const file = useRef<HTMLInputElement>(null);
  const importVersion = useRef(0);
  useEffect(() => () => { importVersion.current++; }, []);

  function backup() {
    try {
      const { entries, invalid } = snapshots(scope);
      if (!entries.length || invalid) return refresh(t('Could not back up all snapshots.'));
      const text = archive(entries);
      if (new Blob([text]).size > backupLimit) throw new Error();
      download('siteguard-history.json', text, 'application/json');
      refresh(t('Snapshots exported') + ' · ' + entries.length);
    } catch { setMessage(t('Could not back up all snapshots.')); }
  }

  async function importFile(input: HTMLInputElement) {
    const selected = input.files?.[0];
    input.value = '';
    if (!selected) return;
    const version = ++importVersion.current;
    let records: Map<string, string>;
    try {
      if (selected.size > backupLimit) throw new Error();
      records = readArchive(await selected.text());
    } catch { return setMessage(t('Invalid history backup. Choose a SiteGuard history file up to 16 MiB.')); }
    if (version !== importVersion.current) return;
    if (!window.confirm(t('Merge these snapshots into local history?') + ' · ' + (project ? '“' + project + '”' : t('Default')) + ' (' + records.size + ')')) return;
    try {
      const added = mergeHistory(records, scope);
      refresh(t('Restored') + ' · ' + added + ' / ' + records.size + '. ' + t('Existing copies skipped.'));
    } catch { refresh(t('Restore failed. Check available space and conflicting snapshots.')); }
  }

  function refresh(notice = '') {
    try {
      const { entries, invalid } = snapshots(scope);
      setEntries(entries);
      setMessage(invalid ? notice + t(' Unreadable entries skipped: ') + invalid : notice);
    } catch {
      setEntries([]);
      setMessage(t('Browser storage unavailable. Use JSON files instead.'));
    }
  }

  const notifyRemoved = useEffectEvent(removed);
  const refreshFromStorage = useEffectEvent(() => refresh(t('History updated in another tab.')));
  useEffect(() => {
    let timer: number | undefined;
    function onStorage(event: StorageEvent) {
      if (event.key !== null && !event.key.startsWith(scope + prefix)) return;
      if (event.storageArea !== localStorage) return;
      if (event.newValue === null) notifyRemoved(event.key);
      if (!open) return;
      // A backup restore sends one storage event per snapshot.
      window.clearTimeout(timer);
      timer = window.setTimeout(() => refreshFromStorage(), 60);
    }
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.clearTimeout(timer);
    };
  }, [open, scope]);

  function save() {
    if (!draft) return;
    try {
      const key = scope + prefix + Date.now() + ':' + crypto.randomUUID();
      const text = serializeReview(draft);
      parseReview(text);
      localStorage.setItem(key, text);
      saved(key);
      refresh(t('Snapshot saved on this device.'));
    } catch { setMessage(t('Could not save. Check browser storage or download JSON.')); }
  }

  function remove(entry: Snapshot) {
    if (!window.confirm(t('Delete this local snapshot of ') + (entry.review.project || t('Untitled review')) + ' · ' + new Date(entry.time).toLocaleString() + '?')) return;
    try {
      localStorage.removeItem(scope + entry.key);
      removed(scope + entry.key);
      refresh(t('Snapshot deleted.'));
      historyButton.current?.focus();
    } catch { setMessage(t('Could not delete this snapshot.')); }
  }

  return <div className="screen mb-4">
    <button ref={historyButton} aria-expanded={open} onClick={() => { refresh(); setOpen(!open); }}>{t('Local history')}</button>
    {open && <section className="release-panel" aria-label={t('Local history')}>
      <p className="eyebrow">{t('Local project')} · {project ? '“' + project + '”' : t('Default')}</p>
      <p className="help">{t('Snapshots include notes in plain text. Anyone using this browser profile or another app on this origin may access them. Keep a JSON backup.')}</p>
      <div className="actions my-3">
        {draft && <button onClick={save}>{t('Save snapshot')}</button>}
        {entries.length > 0 && <button onClick={backup}>{t('Back up history')}</button>}
        <input ref={file} type="file" hidden accept=".json,application/json" onChange={e => importFile(e.currentTarget)} />
        <button onClick={() => file.current?.click()}>{t('Restore history')}</button>
      </div>
      <p className="help">{t('Backups contain all saved snapshots and notes. Unsaved edits stay in this tab.')}</p>
      <p role="status">{message}</p>
      {!entries.length && <p className="help">{t('No saved reviews on this device.')}</p>}
      {!!entries.length && <Trends entries={entries} />}
      {entries.length > 1 && <HistoryComparison entries={entries} />}
      {entries.map((entry, index) => <div className="entry" key={entry.key}>
        <div id={`snapshot-${index}`}><strong>{entry.review.project.trim() || t('Untitled review')}</strong>
          <p className="help">{new Date(entry.time).toLocaleString()}</p></div>
        <div className="actions">
          <button aria-describedby={`snapshot-${index}`} onClick={() => { if (restore(entry.review, scope + entry.key)) setOpen(false); }}>{t('Open')}</button>
          {draft && <button aria-describedby={`snapshot-${index}`} onClick={() => { compare(entry.review); setOpen(false); }}>{t('Compare')}</button>}
          <button aria-describedby={`snapshot-${index}`} onClick={() => remove(entry)}>{t('Delete')}</button>
        </div>
      </div>)}
    </section>}
  </div>;
}

function HistoryComparison({ entries }: { entries: Snapshot[] }) {
  const t = useText();
  const [pair, setPair] = useState<[string, string] | null>(null);
  const selected = pair?.map(key => entries.find(e => e.key === key));
  const before = selected?.[0];
  const after = selected?.[1];
  return <>
    <button aria-expanded={!!pair} onClick={() => setPair(pair ? null : [entries[1].key, entries[0].key])}>{t('Compare snapshots')}</button>
    {pair && <div className="history-pair">
      <div className="grid sm:grid-cols-2 gap-3">
        {pair.map((key, i) => <label key={i}>{t(i ? 'Comparison snapshot' : 'Baseline snapshot')}
          <select value={selected?.[i] ? key : ''} onChange={e => setPair(i ? [pair[0], e.target.value] : [e.target.value, pair[1]])}>
            <option value="" disabled>{t('Choose a snapshot')}</option>
            {entries.map((entry, index) => <option key={entry.key} value={entry.key}>
              {entries.length - index} · {entry.review.project || t('Untitled review')} · {new Date(entry.time).toLocaleString()}
            </option>)}
          </select>
        </label>)}
      </div>
      {before && after && before.key !== after.key
        ? <SnapshotReport key={JSON.stringify(pair)} before={before} after={after} close={() => setPair(null)} />
        : <p role="status">{t('Choose two different snapshots.')}</p>}
    </div>}
  </>;
}

function SnapshotReport({ before, after, close }: { before: Snapshot; after: Snapshot; close: () => void }) {
  const t = useText();
  const [printing, setPrinting] = useState(false);
  const [notes, setNotes] = useState(false);
  useEffect(() => {
    const finish = () => setPrinting(false);
    window.addEventListener('afterprint', finish);
    return () => window.removeEventListener('afterprint', finish);
  }, []);
  const report = <>
    <p>{t('Baseline snapshot')} · {new Date(before.time).toLocaleString()}</p>
    <p>{t('Comparison snapshot')} · {new Date(after.time).toLocaleString()}</p>
    <Comparison before={before.review} after={after.review} close={close} showNotes={notes} />
  </>;
  return <>
    <label><input type="checkbox" checked={notes} onChange={e => setNotes(e.target.checked)} /> {t('Show and print changed notes')}</label>
    <button className="my-3" onClick={() => {
      flushSync(() => setPrinting(true));
      window.print();
    }}>{t('Print this comparison')}</button>
    {report}
    {printing && createPortal(<div className="print-pair board">{report}</div>, document.body)}
  </>;
}

function completion(review: Review) {
  const { applicable, reviewed } = summarize(review);
  return applicable ? Math.round(100 * reviewed / applicable) + '% (' + reviewed + '/' + applicable + ')' : 'No applicable topics';
}

export function Comparison({ before, after, close, showNotes, omitNotes }: {
  before: Review; after: Review; close: () => void; showNotes?: boolean; omitNotes?: boolean;
}) {
  const t = useText();
  const [reveal, setReveal] = useState(false);
  const visible = showNotes ?? reveal;
  const a = summarize(before);
  const b = summarize(after);
  const delta = (value: number) => value > 0 ? '+' + value : String(value);
  const points = a.applicable && b.applicable
    ? Math.round(100 * b.reviewed / b.applicable) - Math.round(100 * a.reviewed / a.applicable) : null;
  const keys = [...new Set([...Object.keys(before.items), ...Object.keys(after.items)])];
  const changes = keys.flatMap(key => {
    const previous = before.items[key];
    const current = after.items[key];
    const from = previous?.status ?? 'Absent';
    const to = current?.status ?? 'Absent';
    if (from === to && previous.label === current.label && previous.due === current.due && previous.note === current.note && previous.owner === current.owner && to !== 'Follow up') return [];
    let change = from === to ? 'Edited' : 'Changed';
    if (to === 'Follow up') change = from === 'Follow up' ? 'Still open' : from === 'Reviewed' ? 'Reopened' : 'New follow-up';
    if (from === 'Follow up' && to === 'Reviewed') change = 'Resolved';
    if (from !== to && to === 'Not applicable') change = 'Excluded';
    if (from !== to && to === 'Unreviewed') change = 'Reset';
    if (!previous) change = 'Added';
    if (!current) change = 'Removed';
    return [{ key, from, to, change, previous, current }];
  });

  return <section className="release-panel comparison" aria-label={t('Release comparison')}>
    <div className="entry">
      <div><p className="eyebrow">{t('Release comparison')}</p>
        <h3 className="font-semibold">{before.project || t('Untitled')} → {after.project || t('Untitled')}</h3>
        <p>{t('Completion')} {t(completion(before))} → {t(completion(after))}</p>
      </div>
      <button className="screen" onClick={close}>{t('Stop comparing')}</button>
    </div>
    {showNotes === undefined && <label className="screen">
      <input type="checkbox" checked={reveal} onChange={e => setReveal(e.target.checked)} /> {t('Show and print changed notes')}
    </label>}
    <p className="delta">
      {points !== null && <strong>{delta(points)} {t('percentage points')} · </strong>}
      {t('Reviewed')} {delta(b.reviewed - a.reviewed)} · {t('Follow-ups')} {delta(b.pending - a.pending)} · {t('Excluded')} {delta(b.excluded - a.excluded)}
    </p>
    {changes.length === 0 && <p>{t('No changes or open follow-ups.')}</p>}
    {changes.map(({key, from, to, change, previous, current}) => <div key={key} className="entry">
      <div><strong>{previous?.label && current?.label && previous.label !== current.label && labelFor(before, key, t) + ' → '}
        {labelFor(current ? after : before, key, t)}</strong> · {from === to ? t(to) : t(from) + ' → ' + t(to)}
        {previous && current && previous.owner !== current.owner && <p>{t('Owner ·')} {previous.owner || t('Unassigned')} → {current.owner || t('Unassigned')}</p>}
        {previous && current && previous.due !== current.due && <p>{t('Due ·')} {previous.due || '—'} → {current.due || '—'}</p>}
        {(!previous || !current) && <p>{t('Owner ·')} {(previous ?? current).owner || t('Unassigned')} · {t('Due ·')} {(previous ?? current).due || '—'}</p>}
        {(previous?.note ?? '') !== (current?.note ?? '') && <>
          <p>{t('Notes changed')}</p>
          {visible && <div className={omitNotes ? 'screen note-pair' : 'note-pair'}>
            <div><strong>{t('Before')}</strong><p>{previous?.note || '—'}</p></div>
            <div><strong>{t('After')}</strong><p>{current?.note || '—'}</p></div>
          </div>}
        </>}
      </div>
      <strong>{t(change)}</strong>
    </div>)}
  </section>;
}

export function ReportSettings({ draft, omitNotes, setOmitNotes }: {
  draft: Review; omitNotes: boolean; setOmitNotes: (value: boolean) => void;
}) {
  const t = useText();
  const [summary, setSummary] = useState('');
  const counts = summarize(draft);
  return <>
    <details className="screen report-options">
      <summary>{t('PDF report settings')}</summary>
      <label>{t('Executive summary')}<textarea rows={3} maxLength={650} value={summary} onChange={e => setSummary(e.target.value)} /></label>
      <label><input type="checkbox" checked={omitNotes} onChange={e => setOmitNotes(e.target.checked)} /> {t('Omit topic notes and exclusion reasons')}</label>
      <p>{t('Report settings reset when switching reviews. The summary, owners, dates and active comparison still print.')}</p>
      <button onClick={() => window.print()}>{t('Print report')}</button>
    </details>
    <section className="print-summary">
      <p>{new Date().toLocaleDateString()}</p>
      {omitNotes && <strong>{t('Topic notes and exclusion reasons omitted.')}</strong>}
      {summary && <p className="executive">{summary}</p>}
      <div className="metrics">
        <div><b>{counts.applicable ? Math.round(100 * counts.reviewed / counts.applicable) + '%' : 'N/A'}</b>{t('Completion')}</div>
        <div><b>{counts.pending}</b>{t('Follow-ups')}</div>
        <div><b>{counts.unreviewed}</b>{t('Unreviewed')}</div>
        <div><b>{counts.excluded}</b>{t('Excluded')}</div>
      </div>
      <p>{t('Manual review ·')} {counts.reviewed} {t('of')} {counts.applicable} {t('applicable topics reviewed. Progress is self-reported.')}</p>
    </section>
  </>;
}
