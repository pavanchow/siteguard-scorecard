import { useEffect, useState } from 'react';
import { csv, docs, type Health, type Task } from './health';
import type { Translate } from './healthLanguage';
import { download } from './download';

type Props = { onPresentation: (changed: boolean) => void; report: Health; baseline?: Health; t: Translate; update: (report: Health) => void;
  include: boolean; setInclude: (value: boolean) => void; transfer: () => void; professional: boolean };

export default function HealthPlan({ onPresentation, report, baseline, t, update, include, setInclude, transfer, professional }: Props) {
  const [executive, setExecutive] = useState('');
  const [agency, setAgency] = useState('');
  const [accent, setAccent] = useState('#0d766e');
  const [logo, setLogo] = useState('');
  const [repo, setRepo] = useState('');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState('');
  const [white, setWhite] = useState(false);
  useEffect(() => {
    onPresentation(!!(agency || executive || logo || white || accent !== '#0d766e'));
  }, [agency, executive, logo, white, accent, onPresentation]);
  const titles = t('topics').split(',');
  const actions = t('actions').split(',');
  const impact = t('impact').split(',');
  const sizes = t('sizes').split(',');
  const order = report.tasks.map((_, i) => i).sort((a,b) => report.tasks[a].priority - report.tasks[b].priority);
  const chosen = order.filter(i => report.tasks[i].selected);
  const open = chosen.filter(i => !report.tasks[i].done);
  const patch = (n: number, change: Partial<Task>) => update({ ...report,
    tasks: report.tasks.map((task, i) => i === n ? { ...task, ...change } : task) });
  const name = include ? report.name : '';
  const title = [white ? '' : 'SiteGuard', agency, t('title'), name].filter(Boolean).join(' · ');
  const delta = baseline && typeof baseline.score === 'number' && typeof report.score === 'number'
    ? (report.score > baseline.score ? '+' : '') + (report.score - baseline.score) : '';
  const stats = [
    report.sample ? t('fictional') : '', new Date(report.time).toLocaleDateString(),
    t('score') + ' ' + (report.score ?? '—') + '/100', t('done') + ' ' + (chosen.length - open.length) + '/' + chosen.length,
    delta && t('compare') + ' ' + delta + ' (' + new Date(baseline!.time).toLocaleDateString() + ')',
  ].filter(Boolean).join(' · ');
  const rows = chosen.map(n => {
    const task = report.tasks[n];
    return [titles[n], actions[n], t(task.status), 'P' + task.priority, sizes[task.effort - 1],
      task.done ? t('done') : '☐',
      ...(include ? [task.owner, task.due] : [])];
  });
  const literal = (value: string) => value.replace(/[`\r\n]/g,' ').replace(/@/g,'＠');
  const md = ['# ' + literal(title).replace(/[<>\[\]]/g,''), stats, t('limit'), executive && '> ' + literal(executive).replace(/[<>\[\]]/g,''), '',
    ...rows.map((row, n) => '- [' + (report.tasks[chosen[n]].done ? 'x' : ' ') + '] ' +
      row.filter((value,j) => j !== 5 && value).map(v => '`' + literal(v) + '`').join(' · '))].join('\n');
  const url = 'https://github.com/' + repo + '/issues/new?title=' + encodeURIComponent(title.toWellFormed()) +
    '&body=' + encodeURIComponent(md.toWellFormed());
  const validRepo = /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+$/.test(repo) && !/\/\.{1,2}$/.test(repo);

  return <>
    <section className="hp-box screen">
      <div className="hp-line"><h3>{t('plan')}</h3><b>{t('done')} · {chosen.length - open.length}/{chosen.length}</b></div>
      <progress aria-label={t('done')} max={chosen.length || 1} value={chosen.length - open.length} />
      <p className="hp-hint">P1 → P3 · Editable planning estimates. Completing tasks leaves the original score unchanged.</p>
      {order.map(n => {
        const task = report.tasks[n];
        const prior = baseline?.tasks[n];
        return <div className="hp-task" key={n}>
          <div className="hp-line">
            <label><input type="checkbox" checked={task.selected} onChange={e => patch(n, { selected: e.target.checked })} /> {titles[n]}</label>
            <span className={'hp-status ' + task.status}>{prior && prior.status !== task.status && t(prior.status) + ' → '}{t(task.status)}</span>
          </div>
          <p>{actions[n]} · <a href={docs[n]} target="_blank" rel="noreferrer">{t('guide')} ↗</a></p>
          {professional && <p className="hp-hint">{impact[n]}</p>}
          {task.selected && <div className="hp-fields">
            <label>{t('priority')}<select value={task.priority} onChange={e => patch(n, { priority: Number(e.target.value) })}>
              {[1,2,3].map(p => <option key={p} value={p}>P{p}</option>)}</select></label>
            <label>{t('effort')}<select value={task.effort} onChange={e => patch(n, { effort: Number(e.target.value) })}>
              {sizes.map((s,j) => <option key={s} value={j+1}>{s}</option>)}</select></label>
            <label>{t('owner')}<input maxLength={60} value={task.owner} onChange={e => patch(n,{ owner: e.target.value })} /></label>
            <label>{t('due')}<input type="date" min="0001-01-01" max="9999-12-31" value={task.due}
              onChange={e => { if (e.target.validity.valid) patch(n, { due: e.target.value }); }} /></label>
            <label><input type="checkbox" checked={task.done} onChange={e => patch(n,{ done: e.target.checked })} /> {t('done')}</label>
          </div>}
        </div>;
      })}
    </section>
    <section className="hp-box screen">
      <h3>{t('preview')}</h3>
      <label><input type="checkbox" checked={include} onChange={e => setInclude(e.target.checked)} /> {t('include')}</label>
      <p className="hp-hint">Project alias, owners and deadlines are optional. {t('scope')} Branding appears when supplied.</p>
      <details><summary>Agency branding · PDF</summary>
        <div className="hp-fields">
          <label>Organization<input maxLength={80} value={agency} onChange={e => setAgency(e.target.value)} /></label>
          <label>Accent<input type="color" value={accent} onChange={e => setAccent(e.target.value)} /></label>
          <label>Logo · PNG/JPEG ≤ 1 MiB<input type="file" accept="image/jpeg,image/png" onChange={e => {
            const file = e.target.files?.[0]; e.target.value = '';
            if (!file) return;
            if (file.size > 1048576 || !['image/jpeg','image/png'].includes(file.type)) { setMessage('Use a PNG or JPEG up to 1 MiB.'); return; }
            const reader = new FileReader();
            reader.onload = () => { setLogo(String(reader.result)); setMessage(''); };
            reader.readAsDataURL(file);
          }} /></label>
          {logo && <button onClick={() => setLogo('')}>Remove logo</button>}
        </div>
        <label>Client summary · included in PDF and Markdown<textarea maxLength={500} value={executive} onChange={e => setExecutive(e.target.value)} /></label>
        <label><input type="checkbox" checked={white} onChange={e => setWhite(e.target.checked)} /> Hide SiteGuard name</label>
      </details>
    </section>
    <article className="hp-paper" style={{ borderTopColor: accent }}>
      {logo && <img src={logo} alt="" onError={() => { setLogo(''); setMessage('Cannot read this image.'); }} />}
      <h2>{title}</h2><p>{stats}</p><p>{t('limit')}</p>
      {executive && <p className="whitespace-pre-wrap">{executive}</p>}
      {professional && <p>{t('priority')} P1 · {open.filter(n => report.tasks[n].priority === 1).length} · {t('plan')} {open.length}</p>}
      {rows.map((row, i) => <section key={i}><strong>{row[5]} {row[0]}</strong>
        <p>{row[1]}</p>{professional && <p>{impact[chosen[i]]}</p>}<small>{row.slice(2).filter((v,j) => j !== 3 && v).join(' · ')}</small>
      </section>)}
      <small>{t('generated')} · {new Date().toLocaleDateString()}</small>
    </article>
    <section className="hp-box screen">
      <div className="hp-line">
        <button className="hp-primary" onClick={() => window.print()}>{t('print')}</button>
        <button onClick={async () => {
          try { await navigator.clipboard.writeText(md); setCopied(md); }
          catch { setMessage('Select and copy the Markdown preview below.'); }
        }}>{t('copy')} {copied === md && '✓'}</button>
        <button onClick={() => download('health-plan.md', md,'text/markdown')}>Markdown</button>
        <button onClick={() => download(report.sample ? 'fictional-health-plan.csv' : 'health-plan.csv', csv([[report.sample ? t('fictional') + ' · ' + t('title') : t('title'), t('plan'), 'Status', t('priority'), t('effort'), t('done'),
          ...(include ? [t('owner'), t('due')] : [])], ...rows]),'text/csv;charset=utf-8')}>CSV</button>
      </div>
      <p role="status">{message}</p>
      <details><summary>Markdown &amp; GitHub</summary>
        <textarea readOnly rows={7} aria-label="Markdown" value={md} />
        <label>GitHub · owner/repository<input autoComplete="off" value={repo} maxLength={150} onChange={e => setRepo(e.target.value.trim())} /></label>
        <p>Opening a draft sends this Markdown to GitHub in the URL. It can remain in browser history. Review it before posting.</p>
        {repo && (!validRepo ? <p>Enter owner/repository.</p> : url.length > 7500 ? <p>Copy the Markdown for this long draft.</p> :
          <a target="_blank" rel="noreferrer" href={url}>Open issue draft ↗</a>)}
      </details>
      <button disabled={!open.length} onClick={transfer}>{t('review')} ({open.length})</button>
    </section>
  </>;
}
