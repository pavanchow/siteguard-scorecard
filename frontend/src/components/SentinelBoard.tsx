import { useEffect, useRef, useState, type FormEvent } from 'react';
import { act, active, empty, evaluate, example, last, limit, parseFleet, record, reminders, stamp, statuses,
  type Fleet, type Incident, type Service } from './sentinel';
import { download } from './download';

const date = (at: number) => at ? new Date(at).toLocaleString() : 'Never';
function availability(s: Service) {
  return s.samples.length ? (100 * s.samples.filter(m => m.ok).length / s.samples.length).toFixed(1) + '%' : '—';
}
function severity(s: Service) {
  return s.status === 'Offline' ? 'Critical' : s.status === 'Degraded' ? 'Major' : s.status === 'Missing' ? 'Evidence gap' : 'Awaiting evidence';
}

function ServiceForm({ service, save }: { service?: Service; save: (s: Service) => void }) {
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (key: string) => String(form.get(key) || '').trim();
    save({
      ...(service ?? { id: get('id'), samples: [], incidents: [] }),
      name: get('name'), slowMs: Number(get('slow')), staleMinutes: Number(get('stale')),
      certificate: get('certificate') || undefined, renewal: get('renewal') || undefined,
    });
  }
  return <form onSubmit={submit} className="fields">
    {!service && <label>Stable ID<input name="id" required maxLength={60} pattern="[a-z0-9][a-z0-9\-]*" placeholder="checkout" /></label>}
    <label>Service name<input required name="name" maxLength={100} defaultValue={service?.name} /></label>
    <label>Slow above (ms)<input required name="slow" type="number" min={1} max={60000} defaultValue={service?.slowMs ?? 800} /></label>
    <label>Stale after (min)<input required name="stale" type="number" min={1} max={43200} defaultValue={service?.staleMinutes ?? 10} /></label>
    <label>Certificate expiry<input name="certificate" type="date" defaultValue={service?.certificate} /></label>
    <label>Domain renewal<input name="renewal" type="date" defaultValue={service?.renewal} /></label>
    <button className="primary">{service ? 'Save policy' : 'Register service'}</button>
  </form>;
}

function Case({ incident: i, service, change, live }: {
  incident: Incident; service: Service; change: (action: Parameters<typeof act>[1], value?: string) => void; live: boolean;
}) {
  return <details open={!i.recovered} className="case">
    <summary>{i.recovered ? 'Recovered' : severity(service)} · {date(i.opened)} · {i.owner || 'Unassigned'}</summary>
    <p>{i.acknowledged ? 'Acknowledged' : 'Unacknowledged'}{i.escalated ? ' · Escalated' : ''}{i.recovered ? ' · Recovered ' + date(i.recovered) : ''}</p>
    {!live && !i.recovered && <div className="tools">
      <form className="tools" onSubmit={e => { e.preventDefault(); change('assign', String(new FormData(e.currentTarget).get('owner'))); }}>
        <input name="owner" required maxLength={100} aria-label="Incident owner" placeholder="Owner" defaultValue={i.owner} />
        <button>Assign</button>
      </form>
      <button disabled={!!i.acknowledged} onClick={() => change('ack')}>Acknowledge</button>
      <button disabled={!!i.escalated} onClick={() => change('escalate')}>Escalate</button>
    </div>}
    <ol>{i.timeline.map((event, n) => <li key={n}><time>{date(event.at)}</time> {event.text}</li>)}</ol>
    {i.summary && <p className="summary">{i.summary}</p>}
    {!live && <form onSubmit={e => { e.preventDefault(); change('summary', String(new FormData(e.currentTarget).get('summary'))); }}>
      <label>Postmortem<textarea name="summary" maxLength={2000} required defaultValue={i.summary} placeholder="Impact, contributing factors and next steps" /></label>
      <button>Save postmortem</button>
    </form>}
  </details>;
}

function Detail({ service: s, live, update, now }: {
  service: Service; live: boolean; update: (fn: (service: Service) => void) => void; now: number;
}) {
  const recent = s.samples.slice(-60);
  const max = Math.max(s.slowMs, ...recent.map(m => m.ms));
  return <article className="panel detail">
    <div className="tools spread"><h2>{s.name}</h2><span className={'badge ' + s.status}>{s.status}</span></div>
    <p>{s.id} · Slow above {s.slowMs} ms · Stale after {s.staleMinutes} min</p>
    <p>Certificate {s.certificate || 'unknown'} · Domain renewal {s.renewal || 'unknown'}</p>
    {reminders(s, now).map(r => <p className="notice" key={r}>{r}</p>)}
    <h3>Response time · last {recent.length} observations</h3>
    <div className="bars" role="img" aria-label="Response times, oldest to newest. Values follow in evidence history.">
      {recent.map(m => <span key={m.at} className={!m.ok ? 'Offline' : m.ms > s.slowMs ? 'Degraded' : 'Healthy'}
        style={{ height: (m.ok ? Math.max(6, m.ms * 100 / max) : 100) + '%' }} title={date(m.at) + ' · ' + (m.ok ? m.ms + ' ms' : 'Unavailable')} />)}
    </div>
    <div className="availability" aria-label="Availability history, oldest to newest">
      {recent.map(m => <span key={m.at} className={m.ok ? 'Healthy' : 'Offline'} title={date(m.at) + (m.ok ? ' Up' : ' Down')} />)}
    </div>
    <p>{availability(s)} observed availability · {s.samples.length} samples · Failed checks use full red bars. Gaps are excluded.</p>
    <details><summary>Evidence history ({s.samples.length})</summary>
      <ol className="history">{s.samples.slice().reverse().map(m => <li key={m.at}><time>{date(m.at)}</time>
        {m.ok ? 'Up' : 'Down'} · {m.ms} ms · {m.source}{m.deployment && ' · ' + m.deployment}</li>)}</ol>
    </details>
    {!live && <>
      <details><summary>Record a current observation</summary>
        <form className="fields" onSubmit={e => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          update(copy => record(copy, { at: Date.now(), ms: Number(data.get('ms')), ok: data.get('status') === 'up',
            source: 'Manual observation', deployment: String(data.get('deployment') || '') }));
        }}>
          <label>Observed state<select name="status"><option value="up">Up</option><option value="down">Down</option></select></label>
          <label>Response (ms)<input name="ms" required type="number" min={0} max={3600000} /></label>
          <label>Deployment ID<input name="deployment" maxLength={100} /></label>
          <button>Record</button>
        </form>
      </details>
      <details><summary>Configure service</summary><ServiceForm service={s} save={next => update(copy => Object.assign(copy, next))} /></details>
      <form className="tools" onSubmit={e => {
        e.preventDefault();
        const minutes = Number(new FormData(e.currentTarget).get('duration'));
        update(copy => { copy.maintenanceUntil = Date.now() + minutes * 60000; });
      }}>
        <label>Maintenance (min)<input name="duration" type="number" min={0} max={43200} required defaultValue={30} /></label>
        <button>Set window</button>
        {s.status === 'Maintenance' && <button type="button" onClick={() => update(copy => { copy.maintenanceUntil = Date.now(); })}>End now</button>}
      </form>
    </>}
    {s.status === 'Maintenance' && <p>Maintenance until {date(s.maintenanceUntil!)}</p>}
    <h3>Incidents · {s.incidents.length}</h3>
    {!s.incidents.length && <p>No recorded incidents.</p>}
    {s.incidents.slice().reverse().map((i, index) => <Case key={i.opened} incident={i} service={s} live={live}
      change={(action, value) => update(copy => act(copy.incidents[copy.incidents.length - index - 1], action, value))} />)}
  </article>;
}

function refresh(data: Fleet, now: number) {
  return { ...data, services: data.services.map(s => {
    const next = { ...s, incidents: structuredClone(s.incidents) };
    evaluate(next, now);
    return next;
  }) };
}

export default function SentinelBoard() {
  const [now, setNow] = useState(Date.now);
  const [fleet, setFleet] = useState(() => example(now));
  const [mode, setMode] = useState('Example');
  const [selected, select] = useState('demo-1');
  const [groupId, setGroupId] = useState('');
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [revision, setRevision] = useState(0);
  const [key, setKey] = useState('');
  const [sync, setSync] = useState(0);
  const version = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const [incoming, setIncoming] = useState<Fleet>();
  const live = !!key;
  const services = fleet.services;
  const additions = incoming?.services.filter(s => !services.some(row => row.id === s.id)) ?? [];
  const service = services.find(s => s.id === selected);
  const newest = services.reduce((n, s) => Math.max(n, stamp(s)), 0);
  const deployments = new Map<string, Service[]>();
  for (const s of services) {
    const version = last(s.samples)?.deployment;
    if (version) deployments.set(version, [...(deployments.get(version) ?? []), s]);
  }
  const groups = ['All', 'Incidents', ...statuses, 'Renewals'];
  const matches = (s: Service, group: string) => group === 'All' || s.status === group ||
    (group === 'Incidents' && !!active(s)) || (group === 'Renewals' && !!reminders(s, now).length);
  const visible = services.filter(s => matches(s, filter) && (!groupId || last(s.samples)?.deployment === groupId) &&
    [s.name, s.id, active(s)?.owner, last(s.samples)?.deployment].some(v => v?.toLowerCase().includes(query.trim().toLowerCase())));
  const chosen = visible.find(s => s === service) ?? visible[0];

  useEffect(() => {
    const timer = setInterval(() => {
      const at = Date.now();
      setNow(at);
      setFleet(data => refresh(data, at));
    }, 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    let timer: number;
    async function read() {
      try {
        const response = await fetch(import.meta.env.BASE_URL.replace(/\/$/, '') + '/operations/feed', {
          headers: { Authorization: 'Bearer ' + key }, cache: 'no-store', redirect: 'error',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        });
        if (!response.ok) throw new Error();
        const data = parseFleet(await response.text());
        if (controller.signal.aborted) return;
        const at = Date.now();
        setFleet(refresh(data, at)); setSync(at); setNow(at); setError('');
      } catch {
        if (!controller.signal.aborted) setError('Feed unavailable. Check server configuration and team access. Displayed evidence may be outdated.');
      }
      if (!controller.signal.aborted) timer = window.setTimeout(read, 30000);
    }
    void read();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [key]);

  function replace(data: Fleet, name: string, token = '') {
    if (dirty && !window.confirm('Discard edits? Export JSON first to keep them.')) return;
    const at = Date.now();
    version.current++;
    setIncoming(undefined); setKey(token); setSync(0); setNow(at); setFleet(refresh(data, at)); setMode(name);
    select(data.services[0]?.id ?? ''); setFilter('All'); setQuery(''); setGroupId(''); setDirty(false); setError('');
    setRevision(n => n + 1);
  }
  function edit(fn: (next: Fleet) => void) {
    if (live) return;
    try {
      const next = structuredClone(fleet);
      fn(next);
      const at = Date.now();
      const result = refresh(next, at);
      parseFleet(JSON.stringify(result));
      version.current++;
      setFleet(result); setNow(at); setError(''); setDirty(true);
      return true;
    } catch { setError('Cannot save. Check the ID is unique, fields are valid and data fits within 32 MiB.'); }
  }
  async function open(file: File) {
    setIncoming(undefined);
    const id = ++version.current;
    try {
      if (file.size > limit) throw new Error();
      const data = parseFleet(await file.text());
      if (id === version.current) { setIncoming(data); setError(''); }
    } catch { if (id === version.current) setError('Choose a SiteGuard Sentinel JSON file up to 32 MiB. The current view is unchanged.'); }
  }

  return <>
    <div className="kicker">Sentinel Edition / 1.4.0</div>
    <h1>Service health</h1>
    <div className="tools spread">
      <p role="status"><b>{mode}</b> · {mode === 'Example' ? 'Fictional data. No sites contacted.' : live ?
        'Read only · Last sync ' + date(sync) : 'Local session. Export to keep changes.'}</p>
      <p>Latest evidence · {date(newest)}</p>
    </div>
    <div className="tools controls">
      <button className="primary" onClick={() => replace(empty(), 'New portfolio')}>New portfolio</button>
      <input ref={input} hidden type="file" accept=".json,application/json" onChange={e => {
        const f = e.target.files?.[0]; e.target.value = ''; if (f) void open(f);
      }} />
      <button onClick={() => input.current?.click()}>Import JSON</button>
      <button disabled={!services.length} onClick={() => {
        download('siteguard-sentinel.json', JSON.stringify(fleet), 'application/json');
        setDirty(false);
      }}>Export JSON{dirty ? ' •' : ''}</button>
      <button onClick={() => replace(example(Date.now()), 'Example')}>Load example</button>
      {live && <button onClick={() => replace(empty(), 'New portfolio')}>Disconnect</button>}
    </div>
    {incoming && <section className="detail import-preview">
      <h2>Preview import</h2>
      {mode === 'Example' && <p>Replace the fictional example to start your portfolio. Add more services on the next import.</p>}
      <p>{additions.length} new · {incoming.services.length - additions.length} existing IDs skipped when adding. Replace discards the current portfolio.</p>
      <ul>{incoming.services.map(s => <li key={s.id}>{additions.includes(s) ? 'Add' : 'Keep existing'} · {s.name} ({s.id})</li>)}</ul>
      <div className="tools">
        <button disabled={live || mode === 'Example' || !additions.length} onClick={() => {
          if (edit(next => next.services.push(...structuredClone(additions)))) {
            setIncoming(undefined); select(additions[0].id); setFilter('All'); setGroupId(''); setQuery('');
          }
        }}>Add new services</button>
        <button onClick={() => replace(incoming, 'Imported file')}>Replace portfolio</button>
        <button onClick={() => setIncoming(undefined)}>Cancel import</button>
      </div>
    </section>}
    {import.meta.env.PUBLIC_TEAM_MODE === 'true' && !live && <details><summary>Connect to self-hosted feed</summary>
      <form className="tools" onSubmit={e => {
        e.preventDefault();
        const token = String(new FormData(e.currentTarget).get('key'));
        e.currentTarget.reset(); replace(empty(), 'Server feed', token);
      }}><label>Team key<input name="key" type="password" required autoComplete="off" /></label><button>Connect</button></form>
    </details>}
    {!live && <details key={revision}><summary>Register a service</summary>
      <p>For scheduled measurements, configure the CLI on your own host. This page never polls service URLs.</p>
      <ServiceForm save={s => {
        if (!edit(data => data.services.push(s))) return;
        setRevision(n => n + 1); select(s.id); setFilter('All'); setQuery(''); setGroupId('');
      }} />
    </details>}
    {error && <p role="alert" className="notice">{error}</p>}
    <div className="metrics">{groups.map(group => <button key={group} aria-pressed={filter === group} onClick={() => setFilter(group)}>
      {group}<strong className={group}>{services.filter(s => matches(s, group)).length}</strong>
    </button>)}</div>
    {deployments.size > 0 && <details><summary>Deployment groups · {deployments.size}</summary>
      <p>Grouped by the latest reported deployment. An overlap does not establish cause.</p>
      <div className="tools">{[...deployments].map(([version, group]) =>
        <button key={version} onClick={() => { setGroupId(version); setQuery(''); setFilter('All'); }}>
          {version} · {group.length} services · {group.filter(s => active(s)).length} open
        </button>)}</div>
    </details>}
    {groupId && <button onClick={() => setGroupId('')}>Clear deployment · {groupId} ×</button>}
    <div className="layout">
      <section className="panel">
        <div className="tools spread"><h2>Services</h2><span aria-live="polite">{visible.length} / {services.length}</span></div>
        <input type="search" placeholder="Service, owner or deployment" value={query} aria-label="Filter services" onChange={e => setQuery(e.target.value)} />
        <div className="list">{visible.map(s => <button key={s.id} aria-pressed={chosen?.id === s.id} onClick={() => select(s.id)}>
          <span className="tools spread"><b>{s.name}</b><span className={'badge ' + s.status}>{s.status}</span></span>
          <span>{availability(s)} up · {stamp(s) ? last(s.samples)!.ms + ' ms' : 'No evidence'}</span>
          <span>{date(stamp(s))}{last(s.samples)?.deployment && ' · ' + last(s.samples)?.deployment}</span>
          {active(s) && <span>Open · {active(s)?.owner || 'Unassigned'}{active(s)?.escalated && ' · Escalated'}</span>}
          {reminders(s, now).length > 0 && <span className="notice">Renewal due</span>}
        </button>)}</div>
        {!visible.length && <p>No matching services.</p>}
      </section>
      {chosen ? <Detail key={revision + ':' + chosen.id} service={chosen} live={live} now={now}
        update={fn => edit(data => fn(data.services.find(s => s.id === chosen.id)!))} /> :
        <section className="panel"><h2>{services.length ? 'Adjust your filters' : 'Waiting for service data'}</h2>
          <p>{services.length ? 'Choose All and clear the search field.' : 'Import a portfolio from the CLI or register a service above.'}</p>
        </section>}
    </div>
    <p>Missing means evidence has expired or never arrived. Acknowledgment does not confirm recovery. Exported files include owners, deployment IDs and postmortems.</p>
  </>;
}
