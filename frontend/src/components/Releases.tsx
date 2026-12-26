import { useState } from 'react';
import { keys, parseReview, serializeReview, summarize, topics, type Review } from './review';

const prefix = 'siteguard:release:';
type Snapshot = { key: string; time: number; review: Review };

export function History({ draft, restore, compare, saved }: {
  draft: Review | null;
  restore: (review: Review) => boolean;
  compare: (review: Review) => void;
  saved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Snapshot[]>([]);
  const [message, setMessage] = useState('');

  function refresh(notice = '') {
    try {
      const list: Snapshot[] = [];
      let invalid = 0;
      for (const key of Object.keys(localStorage).filter(key => key.startsWith(prefix))) {
        try {
          const time = Number(key.split(':')[2]);
          if (!Number.isFinite(new Date(time).getTime())) throw new Error();
          list.push({ key, time, review: parseReview(localStorage.getItem(key) ?? '') });
        } catch { invalid++; }
      }
      setEntries(list.sort((a, b) => b.time - a.time));
      setMessage(invalid ? notice + ' Unreadable entries skipped: ' + invalid : notice);
    } catch {
      setEntries([]);
      setMessage('Browser storage unavailable. Use JSON files instead.');
    }
  }

  function save() {
    if (!draft) return;
    try {
      const key = prefix + Date.now() + ':' + crypto.randomUUID();
      localStorage.setItem(key, serializeReview(draft));
      saved();
      refresh('Snapshot saved on this device.');
    } catch { setMessage('Could not save. Check browser storage or download JSON.'); }
  }

  function remove(entry: Snapshot) {
    if (!window.confirm('Delete this local snapshot of ' + (entry.review.project || 'Untitled review') + '?')) return;
    try {
      localStorage.removeItem(entry.key);
      refresh('Snapshot deleted.');
    } catch { setMessage('Could not delete this snapshot.'); }
  }

  return <div className="screen mb-4">
    <button aria-expanded={open} onClick={() => { refresh(); setOpen(!open); }}>Local history</button>
    {open && <section className="release-panel" aria-label="Local history">
      <p className="help">Snapshots include notes in plain text. Anyone using this browser profile or another app on this origin may access them. Keep a JSON backup.</p>
      {draft && <button className="my-3" onClick={save}>Save snapshot</button>}
      <p role="status">{message}</p>
      {!entries.length && <p className="help">No saved reviews on this device.</p>}
      {entries.map(entry => <div className="entry" key={entry.key}>
        <div><strong>{entry.review.project.trim() || 'Untitled review'}</strong>
          <p className="help">{new Date(entry.time).toLocaleString()}</p></div>
        <div className="actions">
          <button onClick={() => { if (restore(entry.review)) setOpen(false); }}>Open</button>
          {draft && <button onClick={() => { compare(entry.review); setOpen(false); }}>Compare</button>}
          <button onClick={() => remove(entry)}>Delete</button>
        </div>
      </div>)}
    </section>}
  </div>;
}

function completion(review: Review) {
  const { applicable, reviewed } = summarize(review);
  return applicable ? Math.round(100 * reviewed / applicable) + '% (' + reviewed + '/' + applicable + ')' : 'No applicable topics';
}

export function Comparison({ before, after, close }: { before: Review; after: Review; close: () => void }) {
  const changes = keys.flatMap(key => {
    const previous = before.items[key];
    const current = after.items[key];
    const from = previous.status;
    const to = current.status;
    if (from === to && previous.note === current.note && previous.owner === current.owner && to !== 'Follow up') return [];
    let change = from === to ? 'Edited' : 'Changed';
    if (to === 'Follow up') change = from === 'Follow up' ? 'Still open' : from === 'Reviewed' ? 'Reopened' : 'New follow-up';
    if (from === 'Follow up' && to === 'Reviewed') change = 'Resolved';
    if (from !== to && to === 'Not applicable') change = 'Excluded';
    if (from !== to && to === 'Unreviewed') change = 'Reset';
    return [{ key, from, to, change, previous, current }];
  });

  return <section className="release-panel comparison" aria-label="Release comparison">
    <div className="entry">
      <div><p className="eyebrow">Release comparison</p>
        <h3 className="font-semibold">{before.project || 'Untitled'} → {after.project || 'Untitled'}</h3>
        <p>Completion {completion(before)} → {completion(after)}</p>
      </div>
      <button className="screen" onClick={close}>Stop comparing</button>
    </div>
    {changes.length === 0 && <p>No changes or open follow-ups.</p>}
    {changes.map(({key, from, to, change, previous, current}) => <div key={key} className="entry">
      <div><strong>{topics[key]}</strong> · {from === to ? to : from + ' → ' + to}
        {previous.owner !== current.owner && <p>Owner · {previous.owner || 'Unassigned'} → {current.owner || 'Unassigned'}</p>}
        {previous.note !== current.note && <p>Notes changed</p>}
      </div>
      <strong>{change}</strong>
    </div>)}
  </section>;
}

export function ReportSettings({ draft }: { draft: Review }) {
  const [organization, setOrganization] = useState('');
  const [author, setAuthor] = useState('');
  const [summary, setSummary] = useState('');
  const counts = summarize(draft);
  return <>
    <details className="screen report-options">
      <summary>PDF report settings</summary>
      <div className="grid sm:grid-cols-2 gap-3">
        <label>Organization<input maxLength={90} value={organization} onChange={e => setOrganization(e.target.value)} /></label>
        <label>Prepared by<input maxLength={90} value={author} onChange={e => setAuthor(e.target.value)} /></label>
      </div>
      <label>Executive summary<textarea rows={3} maxLength={650} value={summary} onChange={e => setSummary(e.target.value)} /></label>
      <p>These fields apply to this report only. Use Print / PDF and select Save as PDF. All current notes and the active comparison are included.</p>
      <button onClick={() => window.print()}>Print report</button>
    </details>
    <section className="print-summary">
      <p>{[organization, author && 'Prepared by ' + author, new Date().toLocaleDateString()].filter(Boolean).join('   ·   ')}</p>
      {summary && <p className="executive">{summary}</p>}
      <div className="metrics">
        <div><b>{counts.applicable ? Math.round(100 * counts.reviewed / counts.applicable) + '%' : 'N/A'}</b>Completion</div>
        <div><b>{counts.pending}</b>Follow-ups</div>
        <div><b>{counts.unreviewed}</b>Unreviewed</div>
        <div><b>{counts.excluded}</b>Excluded</div>
      </div>
      <p>Manual review · {counts.reviewed} of {counts.applicable} applicable topics reviewed. Progress is self-reported.</p>
    </section>
  </>;
}
