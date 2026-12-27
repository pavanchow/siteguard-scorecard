import Walkthrough from './Walkthrough';
import { useText } from './language';
import { blank, serializeReview, starterIds, type Review } from './review';
import { download } from './download';

export default function Guide({ draft, start }: { draft: Review | null; start: (review: Review) => void }) {
  const t = useText();
  function template() {
    const copy = blank();
    for (const [key, item] of Object.entries(draft!.items)) {
      if (item.label) copy.items[key] = { label: item.label, status: 'Unreviewed', owner: '', note: '' };
    }
    download('siteguard-template.json', serializeReview(copy), 'application/json');
  }
  function begin(labels: (keyof typeof starterIds)[]) {
    const copy = blank();
    for (const label of labels) {
      copy.items[starterIds[label]] = { label, status: 'Unreviewed', owner: '', note: '' };
    }
    start(copy);
  }
  const target = draft && Object.keys(draft.items).find(key => draft.items[key].status === 'Unreviewed');
  return <div className="screen guide">
    {!draft ? <>
      <h2>{t('First review')}</h2>
      <ol>
        <li>{t('Choose a checklist and name the release.')}</li>
        <li>{t('Mark what you checked. Assign uncertain items to someone for follow-up.')}</li>
        <li>{t('Save a snapshot or download JSON before leaving.')}</li>
      </ol>
      <p className="help">{t('Every checklist includes six core topics. Add custom topics to make your own template.')}</p>
      <div className="actions mt-3">
        <Walkthrough start={start} />
        <button onClick={() => begin(['Checkout', 'Order emails'])}>{t('Store launch')}</button>
        <button onClick={() => begin(['Release notes', 'Installation guide'])}>{t('Open-source release')}</button>
        <button onClick={() => begin(['Client sign-off', 'Maintenance contact'])}>{t('Agency handoff')}</button>
        <button onClick={() => begin(['Accessibility review', 'Editorial approval'])}>{t('Community website')}</button>
        <button onClick={() => begin([])}>{t('Core checklist')}</button>
      </div>
    </> : <>
      <p>{t('Reviewed means you checked the topic. It does not certify safety.')}</p>
      <div className="actions mt-3">
        {target && <button onClick={() => document.getElementById(target)?.focus()}>{t('Next unreviewed topic')}</button>}
        <button onClick={template}>{t('Download template')}</button>
      </div>
      <p className="help">{t('Templates keep topic names and IDs only. Use Open JSON to reuse them.')}</p>
    </>}
  </div>;
}
