import { useState } from 'react';
import { useText } from './language';
import { normalizeLabel, summarize } from './review';
import type { Snapshot } from './history';

export default function Trends({ entries }: { entries: Snapshot[] }) {
  const t = useText();
  const [filter, setFilter] = useState('');
  const query = normalizeLabel(filter);
  const series = entries.filter(e => normalizeLabel(e.review.project).includes(query)).slice(0, 12).reverse();
  return <details className="report-options">
    <summary>{t('Completion trends')}</summary>
    <label>{t('Filter snapshot names')}<input type="search" value={filter} onChange={e => setFilter(e.target.value)} /></label>
    <p>{t('Latest 12 matching snapshots, oldest first. Excluded topics do not count.')}</p>
    <p role="status">{series.length} / {entries.length}</p>
    <ol>
      {series.map(({ review, time, key }) => {
        const { reviewed, applicable, pending } = summarize(review);
        const percent = applicable ? Math.round(100 * reviewed / applicable) : null;
        return <li className="trend" key={key}>
          <div><strong>{review.project.trim() || t('Untitled review')}</strong> · {new Date(time).toLocaleString()}</div>
          <div className="track" aria-hidden="true"><div style={{ width: (percent ?? 0) + '%' }} /></div>
          <div>{percent === null ? t('No applicable topics') : percent + '% (' + reviewed + '/' + applicable + ')'} · {t('Follow-ups')} {pending}</div>
        </li>;
      })}
    </ol>
  </details>;
}
