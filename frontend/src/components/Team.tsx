import { useText } from './language';
import { useLayoutEffect, useRef, useState } from 'react';
import { parseReview, serializeReview, type Review } from './review';

export default function Team({ draft, restore }: {
  draft: Review | null;
  restore: (review: Review) => boolean;
}) {
  const t = useText();
  const password = useRef<HTMLInputElement>(null);
  const [room, setRoom] = useState('');
  const [revision, setRevision] = useState('new');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const [shared, setShared] = useState<Review | null>(null);
  const latest = useRef(draft);
  useLayoutEffect(() => { latest.current = draft; }, [draft]);

  async function sync(write: boolean) {
    if (!password.current?.value || !/^[a-z0-9-]{1,48}$/.test(room)) {
      setNotice(t('Enter a team key and a workspace name using lowercase letters, numbers or hyphens.'));
      return;
    }
    if (write && !window.confirm(t('Share this review including all notes with everyone in ') + room + '?')) return;
    setBusy(true);
    setNotice('');
    setShared(null);
    try {
      const response = await fetch(import.meta.env.BASE_URL.replace(/\/$/, '') + '/team/' + room, {
        method: write ? 'PUT' : 'GET',
        headers: {
          Authorization: 'Bearer ' + password.current.value,
          ...(write ? { 'If-Match': '"' + revision + '"', 'Content-Type': 'application/json' } : {}),
        },
        body: write && draft ? serializeReview(draft) : undefined,
        redirect: 'error',
        cache: 'no-store',
      });
      if (response.status === 412) return setNotice(t('A newer copy exists. Save your JSON, load the team copy and compare before sharing again.'));
      if (response.status === 401) return setNotice(t('Check your team key.'));
      if (response.status === 404) return setNotice(t('Workspace not found. Share a review to create it.'));
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (!write && latest.current !== draft) return setNotice(t('Review changed during loading. Try again.'));
      if (!write && !restore(parseReview(JSON.stringify(result.review)))) return;
      setRevision(result.revision);
      if (write) setShared(draft);
      setNotice(t(write ? 'Shared with the team.' : 'Team copy loaded.'));
    } catch { setNotice(t('Team workspace unavailable. Keep a local copy and try again.')); }
    finally { setBusy(false); }
  }

  return <details className="screen report-options">
    <summary>{t('Team workspace')}</summary>
    <p>{t('Everyone with the server key can read and edit all workspaces. Updates are manual. Save local changes first.')}</p>
    <label>{t('Workspace')}<input disabled={busy} value={room} maxLength={48} onChange={e => {
      setRoom(e.target.value); setRevision('new'); setNotice(''); setShared(null);
    }} /></label>
    <label>{t('Team key')}<input ref={password} disabled={busy} type="password" autoComplete="off" /></label>
    <div className="actions mt-3">
      <button disabled={busy} onClick={() => sync(false)}>{t('Load team review')}</button>
      {draft && <button disabled={busy} onClick={() => sync(true)}>{t('Share review')}</button>}
      <button disabled={busy} onClick={() => {
        if (password.current) password.current.value = '';
        setRoom(''); setRevision('new'); setNotice(''); setShared(null);
      }}>{t('Disconnect')}</button>
    </div>
    <p role="status">{shared && shared !== draft
      ? t('An earlier version was shared. Current changes are local.')
      : notice}</p>
  </details>;
}
