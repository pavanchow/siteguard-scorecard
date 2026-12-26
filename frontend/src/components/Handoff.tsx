import { useRef, useState } from 'react';
import { download } from './download';
import { keys, summarize, topics, type Review } from './review';

function literal(value: string) {
  const text = value.trim().replace(/\s+/g, ' ');
  const fence = '`'.repeat(1 + Math.max(0, ...Array.from(text.matchAll(/`+/g), m => m[0].length)));
  return fence + ' ' + text + ' ' + fence;
}

function markdown(review: Review, notes: boolean) {
  const { reviewed, applicable, unreviewed, excluded } = summarize(review);
  const lines = [
    '## Follow-ups for ' + literal(review.project.trim() || 'Untitled review'),
    '',
    (applicable ? reviewed + '/' + applicable + ' reviewed' : 'No applicable topics') +
      ' · ' + unreviewed + ' unreviewed · ' + excluded + ' not applicable',
    '',
  ];
  for (const key of keys) {
    const item = review.items[key];
    if (item.status !== 'Follow up') continue;
    const owner = item.owner.trim() ? literal(item.owner) : 'Unassigned';
    const note = notes && item.note.trim() ? ' · ' + literal(item.note) : '';
    lines.push('- [ ] ' + topics[key] + ' · ' + owner + note);
  }
  return lines.join('\n') + '\n';
}

export default function Handoff({ review }: { review: Review }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [notes, setNotes] = useState(false);
  const [message, setMessage] = useState('');
  const { pending } = summarize(review);
  const text = markdown(review, notes);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Markdown copied.');
    } catch {
      setMessage('Clipboard unavailable. Select the preview to copy it manually or download the file.');
    }
  }

  return <>
    <button onClick={() => {
      setNotes(false);
      setMessage('');
      dialog.current?.showModal();
    }}>Export follow-ups ({pending})</button>
    <dialog ref={dialog} aria-labelledby="handoff-title" className="handoff screen">
      <div className="flex justify-between items-center gap-3">
        <h3 id="handoff-title" className="font-semibold text-lg">Markdown checklist</h3>
        <button onClick={() => dialog.current?.close()}>Close</button>
      </div>
      {pending ? <>
        <p className="help">Only follow-ups and their owners are listed. Check the preview before sharing.</p>
        <label className="flex gap-2 items-center">
          <input type="checkbox" checked={notes} onChange={event => {
            setNotes(event.target.checked);
            setMessage('');
          }} /> Include follow-up notes
        </label>
        <textarea className="font-mono my-4" aria-label="Markdown preview" readOnly rows={9} value={text}
          onFocus={event => event.currentTarget.select()} />
        <div className="flex items-center gap-4 flex-wrap">
          <button className="primary" onClick={copy}>Copy Markdown</button>
          <button onClick={() => download('siteguard-follow-ups.md', text, 'text/markdown')}>Download .md</button>
        </div>
        <p className="help" role="status">{message}</p>
      </> : <p className="help">No follow-ups yet. Choose “Follow up” on a topic to include it here.</p>}
    </dialog>
  </>;
}
