import { useState } from 'react';
import { useText } from './language';
import { labelFor, normalizeLabel, overdue, type Review } from './review';

export default function FollowUps({ draft, date }: { draft: Review; date: string }) {
  const t = useText();
  const [query, setQuery] = useState('');
  const [late, setLate] = useState(false);
  const [unassigned, setUnassigned] = useState(false);
  const pending = Object.entries(draft.items).filter(([, item]) => item.status === 'Follow up');
  const label = (key: string) => draft.items[key].label ?? t(labelFor(draft, key));
  const search = normalizeLabel(query);
  const results = pending.filter(([key, item]) =>
    (!late || overdue(item, date)) && (!unassigned || !item.owner.trim()) &&
    [label(key), item.owner].some(value => normalizeLabel(value).includes(search))
  ).sort(([, a], [, b]) => (a.due || 'z').localeCompare(b.due || 'z'));

  return <details className="screen report-options">
    <summary>{t('Follow-up queue')} ({pending.length})</summary>
    <label>{t('Find by topic or owner')}<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
    <div className="actions">
      <label><input type="checkbox" checked={late} onChange={e => setLate(e.target.checked)} /> {t('Overdue only')}</label>
      <label><input type="checkbox" checked={unassigned} onChange={e => setUnassigned(e.target.checked)} /> {t('Unassigned only')}</label>
      <button onClick={() => { setLate(false); setUnassigned(false); setQuery(''); }}>{t('Clear filters')}</button>
    </div>
    <p aria-live="polite">{results.length} / {pending.length} {t('Follow-ups')}</p>
    {!results.length && <p>{t('No matching follow-ups.')}</p>}
    {results.map(([key, item]) => <div key={key} className="entry">
      <div><strong>{label(key)}</strong> · {item.owner.trim() || t('Unassigned')}
        <div className={overdue(item, date) ? 'text-amber-300' : 'text-slate-300'}>
          {item.due || t('No due date')} {overdue(item, date) && t('Overdue')}
        </div>
      </div>
      <button aria-label={t('Go to topic') + ' · ' + label(key)}
        onClick={() => document.getElementById(key)?.focus()}>{t('Go to topic')}</button>
    </div>)}
  </details>;
}
