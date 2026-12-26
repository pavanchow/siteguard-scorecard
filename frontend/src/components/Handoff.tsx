import { useText } from './language';
import { useId, useRef, useState } from 'react';
import { download } from './download';
import { labelFor, summarize, type Review } from './review';

function literal(value: string) {
  const text = value.trim().replace(/\s+/g, ' ');
  const fence = '`'.repeat(1 + Math.max(0, ...Array.from(text.matchAll(/`+/g), m => m[0].length)));
  return fence + ' ' + text + ' ' + fence;
}

function markdown(review: Review, selection: string[] | undefined, notes: boolean, t: (text: string) => string) {
  const { reviewed, applicable, unreviewed, excluded } = summarize(review);
  const lines = [
    '## ' + t('Follow-ups for ') + literal(review.project.trim() || t('Untitled review')),
    '',
    selection ? t('Follow-ups') + ' · ' + selection.length : (applicable ? reviewed + '/' + applicable + t(' reviewed') : t('No applicable topics')) +
      ' · ' + unreviewed + t(' unreviewed · ') + excluded + t(' not applicable'),
    '',
  ];
  for (const key of selection ?? Object.keys(review.items)) {
    const item = review.items[key];
    if (item.status !== 'Follow up') continue;
    const owner = item.owner.trim() ? literal(item.owner) : t('Unassigned');
    const note = notes && item.note.trim() ? ' · ' + literal(item.note) : '';
    const label = item.label ? literal(labelFor(review, key, t)) : labelFor(review, key, t);
    lines.push('- [ ] ' + label + ' · ' + owner + (item.due ? t(' · Due ') + item.due : '') + note);
  }
  return lines.join('\n') + '\n';
}

export default function Handoff({ review, selection }: { review: Review; selection?: string[] }) {
  const titleId = useId();
  const t = useText();
  const dialog = useRef<HTMLDialogElement>(null);
  const [repo, setRepo] = useState('');
  const [notes, setNotes] = useState(false);
  const [message, setMessage] = useState('');
  const pending = selection?.length ?? summarize(review).pending;
  const text = markdown(review, selection, notes, t);

  const valid = /^[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+$/.test(repo) && !/\/\.{1,2}$/.test(repo);
  const path = repo.split('/').map(part => encodeURIComponent(part.toWellFormed())).join('/');
  const title = t('Follow-ups for ') + (review.project.trim() || t('Untitled review'));
  const issue = 'https://github.com/' + path + '/issues/new?title=' + encodeURIComponent(title.toWellFormed())
    + '&body=' + encodeURIComponent(text.toWellFormed());

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(t('Markdown copied.'));
    } catch {
      setMessage(t('Clipboard unavailable. Select the preview to copy it manually or download the file.'));
    }
  }

  return <>
    <button onClick={() => {
      setRepo('');
      setNotes(false);
      setMessage('');
      dialog.current?.showModal();
    }}>{t(selection ? 'Export matching items (' : 'Export follow-ups (')}{pending})</button>
    <dialog ref={dialog} aria-labelledby={titleId} className="handoff screen">
      <div className="flex justify-between items-center gap-3">
        <h3 id={titleId} className="font-semibold text-lg">{t('Markdown checklist')}</h3>
        <button onClick={() => dialog.current?.close()}>{t('Close')}</button>
      </div>
      {pending ? <>
        <p className="help">{t('Only follow-ups, owners and due dates are listed. Check the preview before sharing.')}</p>
        <label className="flex gap-2 items-center">
          <input type="checkbox" checked={notes} onChange={event => {
            setNotes(event.target.checked);
            setMessage('');
          }} /> {t('Include follow-up notes')}
        </label>
        <textarea className="font-mono my-4" aria-label={t('Markdown preview')} readOnly rows={9} value={text}
          onFocus={event => event.currentTarget.select()} />
        <div className="flex items-center gap-4 flex-wrap">
          <button className="primary" onClick={copy}>{t('Copy Markdown')}</button>
          <button onClick={() => download('siteguard-follow-ups.md', text, 'text/markdown')}>{t('Download .md')}</button>
        </div>
        <div className="mt-4 border-t border-slate-600">
          <label>{t('GitHub repository')}<input autoComplete="off" value={repo} placeholder="owner/repository" maxLength={150}
            onChange={e => setRepo(e.target.value.trim())} /></label>
          {repo && (!valid ? <p>{t('Enter owner/repository.')}</p> : issue.length > 7500
            ? <p>{t('Draft too long for a link. Copy Markdown instead.')}</p> : <>
              <p className="help">{t('Opening the draft sends the preview to GitHub in the URL. Check the contents first. Submit only on GitHub.')}</p>
              <a className="text-teal-200 underline" href={issue} target="_blank" rel="noreferrer">{t('Open GitHub issue draft')}</a>
            </>)}
        </div>
        <p className="help" role="status">{message}</p>
      </> : <p className="help">{t('No follow-ups yet. Choose “Follow up” on a topic to include it here.')}</p>}
    </dialog>
  </>;
}
