import { Component, lazy, type ReactNode, Suspense, useEffect, useRef, useState } from 'react';
import ScannerForm from './ScannerForm';
import HealthPlan from './HealthPlan';
import { historyData, storeKey, summary, toReview, type Health } from './health';
import { languages, translator } from './healthLanguage';
import { parseReview, serializeReview } from './review';
import { download } from './download';
import type { ScanResult, ScanError } from '../types/scan';

const ReportCard = lazy(() => import('./ReportCard'));
class EvidenceView extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <p role="alert">Technical view unavailable. Your plan is still open.</p> : this.props.children;
  }
}
type ScanResponse = ScanResult | ScanError;
const when = (r: Health) => (r.sample ? '◇ ' : '') + (r.name || '—') + ' · ' + new Date(r.time).toLocaleString();

export default function App({ workerUrl }: { workerUrl: string }) {
  const [language, selectLanguage] = useState(0);
  const t = translator(language);
  const [isLoading, setIsLoading] = useState(false);
  const [historyNotice, setHistoryNotice] = useState('');
  const [raw, setRaw] = useState<ScanResult>();
  const [report, setReport] = useState<Health>();
  const [mode, setMode] = useState<'simple' | 'pro' | 'tech'>('simple');
  const [baselineId, compare] = useState<string>();
  const [presentation, setPresentation] = useState(false);
  const [history, setHistory] = useState<ReturnType<typeof historyData>>([]);
  const baseline = history.find(({ data }) => data.id === baselineId && data.sample === report?.sample && data.name === report?.name)?.data;
  const [original, setOriginal] = useState<ReturnType<typeof historyData>[number]>();
  const [conflict, setConflict] = useState(false);
  const [days, setDays] = useState(30);
  const [include, setInclude] = useState(false);
  const [notice, setNotice] = useState('');
  const [dirty, setDirty] = useState(false);
  const [revision, setRevision] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const [formId, resetForm] = useState(0);
  const lang = languages[language][0];

  function reload() {
    try { setHistory(historyData()); }
    catch { setHistory([]); setNotice('Local history unavailable. Use a private export instead.'); }
  }
  useEffect(() => {
    reload();
    window.addEventListener('focus', reload);
    window.addEventListener('storage', reload);
    return () => { window.removeEventListener('focus', reload); window.removeEventListener('storage', reload); };
  }, []);
  useEffect(() => {
    if (!history.length) return;
    const delay = Math.min(...history.map(entry => entry.expires)) - Date.now();
    const timer = window.setTimeout(reload, Math.max(0, Math.min(delay, 2147483647)));
    return () => window.clearTimeout(timer);
  }, [history]);
  useEffect(() => {
    if (!dirty && !presentation) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, presentation]);
  useEffect(() => { if (revision) heading.current?.focus(); }, [revision]);

  function change(next?: Health, evidence?: ScanResult, expires?: number) {
    setOriginal(next && expires ? { data: next, expires } : undefined);
    setDays(expires ? 0 : 30); setConflict(false);
    setPresentation(false); setReport(next); setRaw(evidence); setInclude(false); compare(undefined);
    setNotice(''); setHistoryNotice(''); setMode('simple'); setDirty(false); setRevision(n => n+1);
    resetForm(n => n+1);
  }
  function allow() {
    if (presentation) return window.confirm('Discard the current view and any plan edits? Local saves exclude the client summary and branding. Export them before leaving.');
    return !dirty || window.confirm('Replace the current plan? Save a local copy first to retain edits.');
  }
  function save(copy = false) {
    if (!report) return;
    if (copy && !days) return setHistoryNotice('Select a new retention period for the separate copy.');
    if (!report.name.trim()) return setHistoryNotice('Choose a project alias to keep history separated.');
    const write = () => {
      try {
        const data = copy ? { ...report, id: crypto.randomUUID() } : report;
        const all = historyData();
        const previous = all.find(entry => entry.data.id === data.id);
        if (!copy && JSON.stringify(previous) !== JSON.stringify(original)) {
          setHistory(all); setConflict(true); setDirty(true);
          return setHistoryNotice('This copy changed, expired or was deleted. Your edits are still here. Open the latest copy or save separately.');
        }
        const entries = all.filter(entry => entry !== previous);
        if (entries.length >= 50) return setHistoryNotice('History is full. Delete one of the 50 reports first.');
        const expires = days ? Date.now() + days * 86400000 : previous?.expires ?? 0;
        if (expires <= Date.now()) return setHistoryNotice('Select a new retention period for the separate copy.');
        const entry = { data, expires };
        entries.unshift(entry);
        localStorage.setItem(storeKey, JSON.stringify(entries));
        setOriginal(entry); setDays(0); setConflict(false); setReport(data);
        setHistory(entries); setDirty(false); setHistoryNotice(t('history') + ' ✓');
      } catch { setHistoryNotice('Could not save. Check browser storage.'); }
    };
    if (navigator.locks) void navigator.locks.request(storeKey, write).catch(() => setHistoryNotice('Could not lock local history.'));
    else write();
  }
  function remove(id?: string) {
    if (!window.confirm(id ? 'Delete this saved copy?' : 'Delete all Website Health history?')) return;
    try {
      if (!id) localStorage.removeItem(storeKey);
      else localStorage.setItem(storeKey, JSON.stringify(historyData().filter(entry => entry.data.id !== id)));
      if (!id || baseline?.id === id) compare(undefined);
      reload(); setNotice('Saved copy removed. Open plans stay in this tab until cleared.');
    } catch { setNotice('Could not remove local data. Check browser settings.'); }
  }

  async function handleScan(url: string) {
    if (!allow()) return;
    setIsLoading(true); setNotice('');
    try {
      const response = await fetch(`${workerUrl}/scan`, {
        method: 'POST',
        signal: AbortSignal.timeout(45000),
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url }),
      });

      const data = (await response.json().catch(() => ({
        error: 'Invalid response',
        details: `HTTP ${response.status}: ${response.statusText}`,
      }))) as ScanResponse;

      if (!response.ok) {
        const errData = data as ScanError;
        throw new Error(errData.error || `HTTP ${response.status}: ${response.statusText}`);
      }

      if ('error' in data || !data.checks) throw new Error();
      change(summary(data), data);
    } catch { setNotice(t('error')); }
    finally { setIsLoading(false); }
  }

  function transfer() {
    if (!report) return;
    try {
      const review = toReview(report, t('actions').split(','), include);
      if (!include) review.project = report.sample ? 'Example' : '';
      const text = serializeReview(review);
      parseReview(text);
      window.dispatchEvent(new CustomEvent('siteguard-plan', { detail: text }));
    } catch { setNotice('Check task dates and names before transferring.'); }
  }

  const titles = t('topics').split(',');
  const actions = t('actions').split(',');
  const series = history.map(e => e.data).filter(r => report && r.sample === report.sample && r.name === report.name && r.score !== null)
    .sort((a,b) => a.time - b.time).slice(-12);
  const done = report?.tasks.filter(task => task.selected && task.done).length ?? 0;
  return <div className="hp" lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
    <div className="screen">
      <div className="hp-hero">
        <div>
          <div className="hp-kicker">SITEGUARD / 1.5</div>
          <h2>{t('title')}</h2>
          <p>{t('intro')}</p>
        </div>
        <select aria-label="Language" value={language} onChange={e => selectLanguage(Number(e.target.value))}>
          {languages.map(([code, name],i) => <option key={code} lang={code} value={i}>{name}</option>)}
        </select>
      </div>
      <div className="hp-line">
        <button className="hp-primary" disabled={isLoading} onClick={() => allow() && change(summary())}>{t('example')} →</button>
        <a href={import.meta.env.BASE_URL.replace(/\/$/, '') + '/example/'}>Embed a lesson ↗</a>
        <a href="https://github.com/pavanchow/siteguard-scorecard/blob/main/docs/website-health.md">Agency guide ↗</a>
      </div>
      {workerUrl && <section className="hp-box">
        <h3>{t('scanner')}</h3>
        <p id="health-notice">{t('notice')} <bdi>{workerUrl}</bdi>. No credentials, query strings or fragments.</p>
        <ScannerForm key={formId} t={t} onScan={handleScan} isLoading={isLoading} />
      </section>}
      <details className="hp-box"><summary>{t('privacy')} · {t('glossary')}</summary>
        <p>Only submitting the scanner form sends a website address to the displayed service. Avoid private paths. Your team names and deadlines stay in the tab unless you save, transfer or share them.</p>
        <p>Scores reflect the original report. Unknown means the report supplied no recognized status. A completed task records your decision and does not change the score. Technical details can contain private data and are excluded from saved summaries and exports.</p>
        <p>{t('glossaryText')}</p>
        {titles.map((name,i) => <p key={name}><b>{name}</b> · {actions[i]}</p>)}
        <p>Browser printing can add page addresses and headers. Disable them in print settings when preparing a client PDF.</p>
        <button onClick={() => remove()}>Delete all health history</button>
      </details>
      <details className="hp-box"><summary>{t('history')} ({history.length})</summary>
        <p>{t('retention')} Expired copies are removed when history is read. Deletion leaves the open view intact.</p>
        {series.length > 1 && <figure><figcaption>{t('score')} · {report?.name || '—'} · {series.length}</figcaption>
          {series.map(r => <div key={r.id} className="hp-line">{new Date(r.time).toLocaleDateString()} <progress max={100} value={r.score ?? 0} aria-label={when(r)} /> {r.score}</div>)}
        </figure>}
        {history.map(({ data, expires }) => <div className="hp-line hp-row" key={data.id}>
          <div>{when(data)} · {data.score ?? '—'}/100<br /><small>Expires {new Date(expires).toLocaleDateString()}</small></div>
          <button disabled={isLoading} onClick={() => allow() && change(data, undefined, expires)}>{t('open')}</button>
          {report && data.id !== report.id && data.sample === report.sample && data.name === report.name &&
            <button onClick={() => compare(data.id)}>{t('compare')}</button>}
          <button onClick={() => remove(data.id)}>{t('delete')}</button>
        </div>)}
      </details>
      <div role="status" aria-live="polite">{isLoading ? t('wait') : notice || (report && t('ready'))}</div>
    </div>
    {report && <div inert={isLoading}>
      <div className="screen hp-box">
        <div className="hp-line">
          <h3 ref={heading} tabIndex={-1}>{report.sample ? t('fictional') : t('ready')} · {t('score')} {report.score ?? '—'}/100</h3>
          <button disabled={isLoading} onClick={() => allow() && change()}>{t('clear')}</button>
        </div>
        <p>{new Date(report.time).toLocaleString()} · {t('limit')}</p>
        <div className="hp-line">{(['simple','pro','tech'] as const).map(view =>
          <button key={view} aria-pressed={mode === view} onClick={() => setMode(view)}>{t(view)}</button>)}</div>
        <div className="hp-counts">{(['pass','warning','fail','unknown'] as const).map(status =>
          <div key={status}><strong>{report.tasks.filter(task => task.status === status).length}</strong>{t(status)}</div>)}</div>
        {mode === 'pro' && <p>{t('done')} {done} · {t('plan')} {report.tasks.filter(task => task.selected && !task.done).length} · {t('priority')} P1 {report.tasks.filter(task => task.selected && !task.done && task.priority === 1).length}</p>}
        {mode === 'tech' && (raw && report.tasks.every(task => task.status !== 'unknown') ?
          <EvidenceView key={revision}><Suspense fallback={<p role="status">{t('wait')}</p>}><ReportCard result={raw} /></Suspense></EvidenceView> :
          <div><p>Summary only. Raw details are never saved.</p>
            {report.tasks.map((task,n) => <p key={n}>{titles[n]} · {t(task.status)}</p>)}</div>)}
        <div className="hp-fields">
          <label>{t('project')}<input value={report.name} maxLength={80} onChange={e => { setReport({...report,name:e.target.value}); compare(undefined); setHistoryNotice(''); setDirty(true); }} /></label>
          <label>{t('history')}<select value={days} onChange={e => setDays(Number(e.target.value))}>
            {original && <option value={0}>Keep expiry · {new Date(original.expires).toLocaleString()}</option>}
            {[1,7,30,90].map(d => <option key={d} value={d}>{d} {t('days')}</option>)}</select></label>
          <p className="hp-hint">{t('retention')}</p>
          <button onClick={() => save()}>{t('save')}</button>
          {conflict && <button onClick={() => save(true)}>Save separate copy</button>}
        </div>
        {presentation && <p>Client summary and branding stay in this view only. Export a PDF to keep them.</p>}
        <p role="status">{dirty ? '• ' : ''}{historyNotice}</p>
        {baseline && <p>{t('compare')} · {when(baseline)} → {when(report)} <button aria-label="Stop comparing" onClick={() => compare(undefined)}>×</button></p>}
      </div>
      <HealthPlan onPresentation={setPresentation} key={revision} report={report} t={t} baseline={baseline} professional={mode === 'pro'}
        update={data => { setDirty(true); setHistoryNotice(''); setReport(data); }} transfer={transfer} include={include} setInclude={setInclude} />
      <details className="hp-box screen"><summary>Sentinel · service handoff</summary>
        <p>Create a portfolio for this service using only the project alias. The service starts as Missing until new measurements arrive. No scanner data or tasks are imported.</p>
        <div className="hp-line">
          <button disabled={!report.name.trim() || report.sample} onClick={() => download('service.json', JSON.stringify({
            format: 'siteguard-sentinel-v1', services: [{ id: 'service-' + report.id, name: report.name.trim(),
              slowMs: 800, staleMinutes: 10, samples: [], incidents: [] }]
          }), 'application/json')}>Download service JSON</button>
          <a target="_blank" rel="noreferrer" href={import.meta.env.BASE_URL.replace(/\/$/, '') + '/sentinel/'}>Open Sentinel → Import JSON → Add new services</a>
        </div>
      </details>
    </div>}
  </div>;
}
