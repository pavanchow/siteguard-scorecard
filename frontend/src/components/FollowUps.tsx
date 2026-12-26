import Handoff from './Handoff';
import { useState } from 'react';
import { useText } from './language';
import { labelFor, normalizeLabel, overdue, type Review } from './review';

export default function FollowUps({ draft, date }: { draft: Review; date: string }) {
  const t = useText();
  const [query, setQuery] = useState('');
  const [owner, setOwner] = useState('');
  const [until, setUntil] = useState('');
  const [late, setLate] = useState(false);
  const [unassigned, setUnassigned] = useState(false);
  const pending = Object.entries(draft.items).filter(([, item]) => item.status === 'Follow up');
  const owners = [...new Set(pending.map(([, item]) => item.owner.trim()).filter(Boolean))].sort();
  if (owner && !owners.includes(owner)) owners.push(owner);
  const label = (key: string) => labelFor(draft, key, t);
  const search = normalizeLabel(query);
  const results = pending.filter(([key, item]) =>
    (!owner || item.owner.trim() === owner) && (!until || (!!item.due && item.due <= until)) &&
    (!late || overdue(item, date)) && (!unassigned || !item.owner.trim()) &&
    [label(key), item.owner].some(value => normalizeLabel(value).includes(search))
  ).sort(([, a], [, b]) => (a.due || 'z').localeCompare(b.due || 'z'));

  const groups = [
    { title: 'Unreviewed', rows: Object.entries(draft.items).filter(([, item]) => item.status === 'Unreviewed') },
    { title: 'Unassigned', rows: pending.filter(([, item]) => !item.owner.trim()) },
    { title: 'No due date', rows: pending.filter(([, item]) => !item.due) },
    { title: 'Overdue', rows: pending.filter(([, item]) => overdue(item, date)) },
  ];
  return <>
  <section className="screen readiness" aria-label={t('Review readiness')}>
    <h3 className="eyebrow">{t('Review readiness')}</h3>
    <div className="actions mt-2">
      {groups.map(({ title, rows }) => <button key={title} disabled={!rows.length}
        onClick={() => document.getElementById(rows[0][0])?.focus()}>
        {t(title)} · {rows.length}
      </button>)}
    </div>
    <p className="help">{t('Choose a count to jump to the first matching topic. Counts can overlap.')}</p>
  </section>
  <details className="screen report-options">
    <summary>{t('Follow-up queue')} ({pending.length})</summary>
    <label>{t('Find by topic or owner')}<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
    <div className="grid sm:grid-cols-2 gap-3">
      <label>{t('Owner')}<select value={owner} onChange={e => { setOwner(e.target.value); setUnassigned(false); }}>
        <option value="">{t('All owners')}</option>
        {owners.map(value => <option key={value}>{value}</option>)}
      </select></label>
      <label>{t('Due by')}<input type="date" value={until} onChange={e => setUntil(e.target.value)} /></label>
    </div>
    <div className="actions">
      <label><input type="checkbox" checked={late} onChange={e => setLate(e.target.checked)} /> {t('Overdue only')}</label>
      <label><input type="checkbox" checked={unassigned} onChange={e => { setOwner(''); setUnassigned(e.target.checked); }} /> {t('Unassigned only')}</label>
      <button onClick={() => { setLate(false); setUnassigned(false); setQuery(''); setOwner(''); setUntil(''); }}>{t('Clear filters')}</button>
    </div>
    <p aria-live="polite">{results.length} / {pending.length} {t('Follow-ups')}</p>
    {!!results.length && <Handoff review={draft} selection={results.map(([key]) => key)} />}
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
  </details></>;
}
