import { useEffect, useRef, useState } from 'react';
import { blank, keys, parseReview, statuses, topics, type Item, type Review, type Topic } from './review';

const example: Record<Topic, [string, string]> = {
  headers: ['Review', 'The web team will confirm that the new content policy works with checkout before launch.'],
  cookies: ['Review', 'The commerce team will review how the cart behaves when customers return from another site.'],
  files: ['Pass', 'The release package contains only the storefront’s public assets.'],
  tls: ['Pass', 'The storefront uses an encrypted connection.'],
  mixed: ['Pass', 'Images, scripts and styles on the example page load over HTTPS.'],
  domains: ['Pass', 'The operations team confirmed ownership of the storefront’s connected services.'],
};

export default function ReviewBoard() {
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState<Review | null>(null);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const project = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => setReady(true), []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function replace(next: Review | null) {
    if (dirty && !window.confirm('Discard the unsaved changes in this review?')) return;
    setDraft(next);
    setDirty(false);
    setError('');
    requestAnimationFrame(() => project.current?.focus());
  }

  async function open(input: HTMLInputElement) {
    const selected = input.files?.[0];
    input.value = '';
    if (!selected) return;
    try {
      if (selected.size > 65536) throw new Error('File too large');
      replace(parseReview(await selected.text()));
    } catch {
      setError('Could not open this file. Choose a SiteGuard review JSON file up to 64 KB. Your current view is unchanged.');
    }
  }

  function save() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' }));
    link.download = 'siteguard-review.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    setDirty(false);
    setError('');
  }

  function edit(next: Review) {
    setError('');
    setDraft(next);
    setDirty(true);
  }

  function update(key: Topic, changes: Partial<Item>) {
    if (draft) edit({ ...draft, items: { ...draft.items, [key]: { ...draft.items[key], ...changes } } });
  }

  const done = keys.filter(key => draft ? draft.items[key].status === 'Reviewed' : example[key][0] === 'Pass').length;
  const pending = keys.filter(key => draft ? draft.items[key].status === 'Follow up' : example[key][0] === 'Review').length;

  return <section className="board" aria-label="SiteGuard review">
    <div className="toolbar">
      <div>
        <p className="eyebrow">{draft ? 'Manual review' : 'Sample scorecard'}</p>
        <h2 className="text-2xl font-semibold">{draft ? draft.project.trim() || 'Untitled review' : 'store.example'}</h2>
      </div>
      {ready && <div className="actions">
        {draft && <button onClick={() => replace(null)}>Sample</button>}
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={event => open(event.currentTarget)} />
        <button onClick={() => file.current?.click()}>Open JSON</button>
        <button onClick={() => window.print()}>Print / PDF</button>
        {draft ? <button className="primary" onClick={save}>Save JSON</button>
          : <button className="primary" onClick={() => replace(blank())}>Start a review</button>}
      </div>}
    </div>
    {error && <p className="text-amber-300 mb-4 screen" role="alert">{error}</p>}
    {draft && <div className="screen mb-6">
      <label>Project or release<input ref={project} maxLength={100} value={draft.project} placeholder="Storefront · April release"
        onChange={event => edit({ ...draft, project: event.target.value })} /></label>
      <p className="help" role="status">{dirty ? 'Unsaved changes. ' : ''}Save JSON to resume later. Notes stay in this tab until you download or print them.</p>
    </div>}
    <div className="report">
      <aside aria-live="polite">
        {draft ? <>
          <p className="eyebrow">Reviewed</p>
          <p className="text-4xl font-semibold my-3">{done} / {keys.length}</p>
          <progress value={done} max={keys.length} aria-label="Reviewed topics" />
          <p>{pending} to follow up · {keys.length - done - pending} unreviewed</p>
          <p className="help">Self-reported progress. No scan or grade.</p>
        </> : <>
          <div className="dial">
            <svg viewBox="0 0 120 120" fill="none" strokeWidth="7" aria-hidden="true">
              <circle cx="60" cy="60" r="54" stroke="#28415a" />
              <circle cx="60" cy="60" r="54" pathLength="100" strokeDasharray="86 100" stroke="#5eead4" strokeLinecap="round" />
            </svg>
            <p className="text-5xl font-semibold"><span className="sr-only">Grade </span>B</p>
            <p className="text-teal-200 mt-1">86 / 100</p>
          </div>
          <p>{done} passed · {pending} to review</p>
          <p className="help">Fictional score. No scan was run.</p>
        </>}
      </aside>
      <div className="rows">
        {keys.map(key => {
          const item = draft?.items[key];
          const [status, note] = example[key];
          return item ? <fieldset key={key}>
            <legend>{topics[key]}</legend>
            <div className="grid sm:grid-cols-2 gap-3">
              <label>Status<select value={item.status} onChange={e => update(key, { status: e.target.value as Item['status'] })}>
                {statuses.map(value => <option key={value}>{value}</option>)}
              </select></label>
              <label>Owner<input maxLength={60} value={item.owner} onChange={e => update(key, { owner: e.target.value })} /></label>
            </div>
            <label>Notes and next steps<textarea rows={2} maxLength={1000} value={item.note} onChange={e => update(key, { note: e.target.value })} /></label>
            <div className="paper"><strong>{item.status}</strong> · {item.owner.trim() || 'Unassigned'}
              <p>{item.note.trim() || 'No notes'}</p></div>
          </fieldset> : <article key={key}>
            <details>
              <summary>{topics[key]}<span className={status === 'Pass' ? 'pass' : 'review'}>{status}</span></summary>
              <p>{note}</p>
            </details>
            <p className="paper"><strong>{topics[key]} · {status}</strong><br />{note}</p>
          </article>;
        })}
      </div>
    </div>
  </section>;
}
