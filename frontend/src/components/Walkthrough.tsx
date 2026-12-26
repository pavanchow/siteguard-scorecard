import { useLayoutEffect, useRef, useState } from 'react';
import { useText } from './language';
import { blank, statuses, type Review, type Item } from './review';

export default function Walkthrough({ start }: { start: (review: Review) => void }) {
  const t = useText();
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [project, setProject] = useState('');
  const [status, setStatus] = useState<Item['status']>('Unreviewed');
  const [owner, setOwner] = useState('');
  const titles = ['Project or release', 'Security headers', 'Manual review'];

  const heading = useRef<HTMLHeadingElement>(null);
  function focusStep() {
    const input = dialog.current?.querySelector<HTMLInputElement | HTMLSelectElement>('input,select');
    (input ?? heading.current)?.focus();
  }
  useLayoutEffect(() => {
    if (dialog.current?.open) focusStep();
  }, [step]);

  function finish() {
    const review = blank();
    review.project = project.trim();
    review.items.headers = { status, owner: owner.trim(), note: '' };
    dialog.current?.close();
    start(review);
  }

  return <>
    <button onClick={() => {
      setStep(0);
      setProject('');
      setStatus('Unreviewed');
      setOwner('');
      dialog.current?.showModal();
      if (step === 0) focusStep();
    }}>{t('Take a tour')}</button>
    <dialog className="handoff screen tour" ref={dialog} aria-labelledby="tour-title">
      <div className="actions">
        <h2 id="tour-title" className="font-semibold">{t('First review')}</h2>
        <button onClick={() => dialog.current?.close()}>{t('Close')}</button>
      </div>
      <h3 ref={heading} tabIndex={-1} id="tour-step" aria-live="polite" className="eyebrow my-3">{step + 1} / 3 · {t(titles[step])}</h3>
      {step === 0 && <>
        <p>{t('Practice here. Nothing changes until you use this review.')}</p>
        <label>{t('Project or release')}<input aria-describedby="tour-step" maxLength={100} value={project} placeholder={t('Storefront · April release')}
          onChange={e => setProject(e.target.value)} /></label>
      </>}
      {step === 1 && <>
        <p>{t('Mark what you checked. Assign uncertain items to someone for follow-up.')}</p>
        <label>{t('Status')}<select aria-describedby="tour-step" value={status} onChange={e => setStatus(e.target.value as Item['status'])}>
          {statuses.map(value => <option key={value} value={value}>{t(value)}</option>)}
        </select></label>
        <label>{t('Owner')}<input value={owner} maxLength={60} onChange={e => setOwner(e.target.value)} /></label>
      </>}
      {step === 2 && <>
        <h3 className="font-semibold">{project.trim()}</h3>
        <p>{t('Security headers')} · {t(status)} · {owner.trim() || t('Unassigned')}</p>
        <p className="help">{t('Save a snapshot in Local history or download JSON to resume later.')}</p>
      </>}
      <div className="actions mt-4">
        {step > 0 && <button onClick={() => setStep(step - 1)}>{t('Back')}</button>}
        <button className="primary" disabled={!project.trim()} onClick={() => step === 2 ? finish() : setStep(step + 1)}>
          {t(step === 2 ? 'Use this review' : 'Next')}
        </button>
      </div>
    </dialog>
  </>;
}
