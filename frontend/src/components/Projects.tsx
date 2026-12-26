import { useState } from 'react';
import { projectNames } from './history';
import { useText } from './language';

export default function Projects({ active, change }: { active: string; change: (name: string) => boolean }) {
  const t = useText();
  const [open, setOpen] = useState(false);
  const [names, setNames] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [failed, setFailed] = useState(false);
  const next = name.trim().toWellFormed().normalize('NFC');

  function toggle() {
    if (!open) {
      try {
        setNames(projectNames());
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
        <div className="actions my-3">
          {['', ...new Set([...names, ...(active ? [active] : [])])].map(value =>
            <button key={value} aria-pressed={active === value} onClick={() => choose(value)}>{value ? '“' + value + '”' : t('Default')}</button>)}
        </div>
        <form onSubmit={e => { e.preventDefault(); if (next) choose(next); }}>
          <label>{t('Project name')}<input maxLength={60} value={name} onChange={e => setName(e.target.value)} /></label>
          <button className="mt-2" disabled={!next || next === active}>{t('Create or switch')}</button>
        </form>
      </>}
    </div>}
  </div>;
}
