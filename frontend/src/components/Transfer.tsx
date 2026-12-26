import { useRef, useState } from 'react';
import { download } from './download';
import { useText } from './language';
import { labelFor, maxBytes, parseReview, summarize, type Review } from './review';

function cell(text: string) {
  const safe = /^[\s\u0000-\u001f]*[=+@-]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export default function Transfer({ draft, restore, compare }: {
  draft: Review | null;
  restore: (review: Review) => boolean;
  compare: (review: Review) => void;
}) {
  const t = useText();
  const [expanded, setExpanded] = useState(false);
  const [preview, setPreview] = useState<Review | null>(null);
  const [failed, setFailed] = useState(false);
  const [notes, setNotes] = useState(false);
  const request = useRef(0);
  const counts = preview && summarize(preview);

  async function inspect(file?: File) {
    if (!file) return;
    const id = ++request.current;
    setFailed(false);
    setPreview(null);
    try {
      if (file.size > maxBytes) throw new Error();
      const review = parseReview(await file.text());
      if (request.current === id) setPreview(review);
    } catch {
      if (request.current === id) setFailed(true);
    }
  }

  function csv() {
    if (!draft) return;
    const columns = ['Project or release', 'Topic', 'Status', 'Owner', 'Due date'];
    if (notes) columns.push('Notes and next steps');
    const rows = Object.entries(draft.items).map(([key, item]) => {
      const row = [draft.project, labelFor(draft, key, t), t(item.status), item.owner, item.due ?? ''];
      if (notes) row.push(item.note);
      return row;
    });
    const body = [columns.map(t), ...rows].map(row => row.map(cell).join(',')).join('\r\n');
    download('siteguard-review.csv', '\uFEFF' + body + '\r\n', 'text/csv;charset=utf-8');
  }

  return <details className="screen report-options" onToggle={e => {
    setExpanded(e.currentTarget.open);
    if (!e.currentTarget.open) {
      request.current++;
      setPreview(null);
      setFailed(false);
      setNotes(false);
    }
  }}>
    <summary>{t('Import preview and CSV')}</summary>
    <label className="dropzone" onDragOver={e => e.preventDefault()} onDrop={e => {
      e.preventDefault();
      void inspect(e.dataTransfer.files[0]);
    }}>
      {t('Choose or drop a review JSON file up to 256 KiB.')}
      {expanded && <input type="file" accept=".json,application/json" onChange={e => {
        void inspect(e.target.files?.[0]);
        e.target.value = '';
      }} />}
    </label>
    {failed && <p role="alert">{t('Could not open this file. Choose a SiteGuard review JSON file up to 256 KiB. Your current view is unchanged.')}</p>}
    {preview && counts && <>
      <div role="status" className="my-3">
        <strong>{preview.project.trim() || t('Untitled review')}</strong>
        <p>{t('Reviewed')} {counts.reviewed}/{counts.applicable} · {t('Follow-ups')} {counts.pending} · {t('Excluded')} {counts.excluded}</p>
      </div>
      <div className="actions">
        <button onClick={() => { if (restore(preview)) setPreview(null); }}>{t('Open')}</button>
        {draft && <button onClick={() => { compare(preview); setPreview(null); }}>{t('Compare')}</button>}
        <button onClick={() => setPreview(null)}>{t('Close')}</button>
      </div>
    </>}
    {draft && <div className="mt-4">
      <p className="help">{t('CSV includes all topics, owners and dates. Keep JSON for editing.')}</p>
      <label><input type="checkbox" checked={notes} onChange={e => setNotes(e.target.checked)} /> {t('Include notes and exclusion reasons')}</label>
      <button className="mt-2" onClick={csv}>{t('Download CSV')}</button>
    </div>}
  </details>;
}
