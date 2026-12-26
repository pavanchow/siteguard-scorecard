import { useEffect, useRef, useState } from 'react';
import { scopeFor } from './history';
import { useText } from './language';
import { parseReview, serializeReview, type Review } from './review';

type Copy = { key: string; time: number; review: Review };

export default function Recovery({ project, draft, dirty, restore }: {
  project: string;
  draft: Review | null;
  dirty: boolean;
  restore: (review: Review) => void;
}) {
  const t = useText();
  const setting = scopeFor(project) + 'siteguard:recovery';
  const prefix = setting + ':';
  const [enabled, setEnabled] = useState(false);
  const [copies, setCopies] = useState<Copy[]>([]);
  const [error, setError] = useState(false);
  const [updated, setUpdated] = useState(0);
  const current = useRef('');

  useEffect(() => {
    function read() {
      try {
        setEnabled(localStorage.getItem(setting) === 'on');
        const found: Copy[] = [];
        for (const key of Object.keys(localStorage)) {
          if (!key.startsWith(prefix) || key === current.current) continue;
          try {
            const { time, text } = JSON.parse(localStorage.getItem(key) ?? '');
            if (!Number.isFinite(time)) throw new Error();
            found.push({ key, time, review: parseReview(text) });
          } catch { setError(true); }
        }
        setCopies(found.sort((a, b) => b.time - a.time));
      } catch { setError(true); }
    }
    read();
    function changed(e: StorageEvent) {
      if (!e.key || e.key.startsWith(setting)) read();
    }
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, [setting, prefix]);

  useEffect(() => {
    if (!enabled || !draft) return;
    try {
      if (!dirty) {
        if (current.current) localStorage.removeItem(current.current);
        current.current = '';
        setUpdated(0);
        return;
      }
      if (localStorage.getItem(setting) !== 'on') return;
      const time = Date.now();
      const text = serializeReview(draft);
      parseReview(text);
      current.current ||= prefix + crypto.randomUUID();
      localStorage.setItem(current.current, JSON.stringify({ time, text }));
      setUpdated(time);
      setError(false);
    } catch { setError(true); }
  }, [enabled, dirty, draft, setting, prefix]);

  function toggle(value: boolean) {
    try {
      if (value) localStorage.setItem(setting, 'on');
      else {
        localStorage.removeItem(setting);
        setEnabled(false);
        for (const key of Object.keys(localStorage)) if (key.startsWith(prefix)) localStorage.removeItem(key);
        setCopies([]);
        current.current = '';
        setUpdated(0);
      }
      setEnabled(value);
      setError(false);
    } catch { setError(true); }
  }

  return <>
  <details className="screen report-options">
    <summary>{t('Draft recovery')} · {enabled ? t('On') : t('Off')} ({copies.length})</summary>
    <p>{t('Local copies include notes. Avoid shared devices. Turning off recovery deletes all recovery copies for this project.')}</p>
    <label><input type="checkbox" checked={enabled} onChange={e => {
      if (e.target.checked || window.confirm(t('Delete all recovery copies for this project?'))) toggle(e.target.checked);
    }} /> {t('Remember unfinished reviews on this device')}</label>
    {updated && enabled ? <p>{t('Last local copy')} · {new Date(updated).toLocaleString()}</p> : null}
    {copies.map(copy => <div className="entry" key={copy.key}>
      <div><strong>{copy.review.project || t('Untitled review')}</strong> · {new Date(copy.time).toLocaleString()}</div>
      <div className="actions">
        <button onClick={() => restore(copy.review)}>{t('Restore draft')}</button>
        <button onClick={() => {
          if (!window.confirm(t('Delete this recovery copy?'))) return;
          try {
            localStorage.removeItem(copy.key);
            setCopies(copies.filter(c => c.key !== copy.key));
          } catch { setError(true); }
        }}>{t('Delete')}</button>
      </div>
    </div>)}
  </details>
  {error && <p className="screen" role="alert">{t('Draft recovery unavailable. Save JSON.')}</p>}
  </>;
}
