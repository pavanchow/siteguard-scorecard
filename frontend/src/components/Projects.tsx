import { useState } from 'react';
import { summarize } from './review';
import { projectNames, scopeFor, snapshots, type Snapshot } from './history';
import { useText } from './language';

export default function Projects({ active, change }: { active: string; change: (name: string) => boolean }) {
  const t = useText();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<{ name: string; latest?: Snapshot }[]>([]);
  const [name, setName] = useState('');
  const [failed, setFailed] = useState(false);
  const next = name.trim().toWellFormed().normalize('NFC');

  function toggle() {
    if (!open) {
      try {
        setRows([...new Set(['', active, ...projectNames()])]
          .map(name => ({ name, latest: snapshots(scopeFor(name)).entries[0] }))
          .sort((a, b) => (b.latest?.time ?? 0) - (a.latest?.time ?? 0)));
        setFailed(false);
      } catch {
        setFailed(true);
      }
    }
    setOpen(!open);
  }

  function choose(value: string) {
    if (value === active || change(value)) {
      setName('');
      setOpen(false);
    }
  }

  return <div className="screen projects">
    <button aria-expanded={open} onClick={toggle}>{t('Local project')} · {active ? '“' + active + '”' : t('Default')}</button>
    {open && <div className="release-panel">
      <p className="help">{t('Switching closes this review. Save a snapshot to keep a project in this browser.')}</p>
      {failed ? <p role="alert">{t('Browser storage unavailable. Use JSON files instead.')}</p> : <>
        <h3 className="eyebrow mt-4">{t('Project dashboard')} · {t('Latest snapshot')}</h3>
        <div className="project-list">
          {rows.map(({ name, latest }) => {
            const counts = latest && summarize(latest.review);
            return <button key={name} aria-pressed={active === name} onClick={() => choose(name)}>
              <strong>{name ? '“' + name + '”' : t('Default')}</strong>
              {latest && counts ? <>
                <span>{latest.review.project || t('Untitled review')} · {new Date(latest.time).toLocaleString()}</span>
                <span>{t('Completion')} {counts.applicable ? Math.round(100 * counts.reviewed / counts.applicable) + '%' : '—'} · {t('Follow-ups')} {counts.pending}</span>
              </> : <span>{t('No snapshots')}</span>}
            </button>;
          })}
        </div>
        <form onSubmit={e => { e.preventDefault(); if (next) choose(next); }}>
          <label>{t('Project name')}<input maxLength={60} value={name} onChange={e => setName(e.target.value)} /></label>
          <button className="mt-2" disabled={!next || next === active}>{t('Create or switch')}</button>
        </form>
      </>}
    </div>}
  </div>;
}
