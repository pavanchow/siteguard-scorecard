import { useEffect, useRef, useState } from 'react';
import { changes, createProject, dateOf, decode, encode, format, maxFile, projectKey, reminders, tasks, timeline, title, type Project } from './projectData';
import { projectNames, snapshots, scopeFor } from './history';
import { historyData } from './health';
import { parseReview, serializeReview, today } from './review';
import { parseFleet, type Service } from './sentinel';
import { download } from './download';

type Incoming = { projects: Project[] } | { services: Service[] } | { review: ReturnType<typeof parseReview> };
function sources() {
  const reports = historyData();
  const reviews = ['',...projectNames()].flatMap(name => snapshots(scopeFor(name)).entries.map(r=>({...r,name})));
  return {reports,reviews};
}
function counts(p: Project) {
  const list = tasks(p);
  return {open:list.filter(t=>['Open','Reopened'].includes(t.state)).length, pending:list.filter(t=>t.state==='Completed').length,
    verified:list.filter(t=>t.state==='Verified').length};
}
function Monthly({p,now}:{p:Project;now:number}) {
  const [month,setMonth] = useState(today().slice(0,7));
  const within = (at:number) => dateOf(at).slice(0,7)===month;
  const scores = p.reports.filter(r=>within(r.data.time)).map(r=>r.data.score ?? 'Unknown');
  const checks = p.checks.filter(c=>within(c.at));
  const incidents = p.services.flatMap(s=>s.incidents);
  const lines = [
    (p.sample?'Fictional example · ':'')+'SiteGuard · '+month,
    'Reports · '+scores.length+' · Scores in order · '+(scores.join(' → ') || 'None'),
    'Reviews · '+p.reviews.filter(r=>within(r.at)).length,
    ...['Completed','Verified','Reopened'].map(state=>state+' decisions · '+checks.filter(c=>c.state===state).length),
    'Incidents opened · '+incidents.filter(i=>within(i.opened)).length+' · Recoveries · '+incidents.filter(i=>i.recovered && within(i.recovered)).length,
    'Based on retained records as of '+dateOf(now)+'. Decisions are recorded by people. Missing records do not imply a clean result.'
  ];
  return <section className="hp-box monthly">
    <div className="hp-line controls"><h3>Client progress</h3><label>Report month<input type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label></div>
    <article>{lines.map((s,i)=>i ? <p key={i}>{s}</p> : <h2 key={i}>{s}</h2>)}</article>
    <div className="hp-line controls">
      <button disabled={!month} onClick={()=>window.print()}>Print monthly PDF</button>
      <button disabled={!month} onClick={()=>download('progress-'+month+'.md','# '+lines.join('\n\n'),'text/markdown')}>Download monthly Markdown</button>
    </div>
  </section>;
}

export default function ProjectHub() {
  const [list,setList] = useState<Project[]>([]);
  const [selected,select] = useState('');
  const [name,setName] = useState('');
  const [now,setNow] = useState(Date.now);
  const [notice,notify] = useState('');
  const [unavailable,block] = useState(false);
  const [options,setOptions] = useState<ReturnType<typeof sources>>({reviews:[],reports:[]});
  const [incoming,preview] = useState<Incoming>();
  const [accepted,choose] = useState<string[]>([]);
  const [reportId,pickReport] = useState('');
  const [reviewId,pickReview] = useState('');
  const [drafts,setDrafts] = useState<Record<string,string>>({});
  const [focused,setFocused] = useState<Record<string,string>>({});
  const hasDrafts = Object.values(drafts).some(Boolean);
  useEffect(()=>{
    if (!hasDrafts) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[hasDrafts]);
  const raw = useRef<string|null>(null);
  const token = useRef(0);
  const p = list.find(row=>row.id===selected) ?? list[0];
  function reset() {
    token.current++; preview(undefined); choose([]); pickReport(''); pickReview('');
  }
  function pruneDrafts(projects: Project[]) {
    const ids = new Set(projects.map(item=>item.id));
    setDrafts(old=>Object.fromEntries(Object.entries(old).filter(([key])=>ids.has(key.split(':')[0]))));
    setFocused(old=>Object.fromEntries(Object.entries(old).filter(([id])=>ids.has(id))));
  }
  function refresh() {
    const time = Date.now();
    setNow(time);
    try {
      const value = localStorage.getItem(projectKey);
      const data = value===null ? [] : decode(value);
      if (raw.current!==value) {
        reset(); pruneDrafts(data);
        if (raw.current!==null) notify('Projects refreshed from another tab.');
      }
      raw.current = value;
      setList(data); block(false);
      if (value && JSON.parse(value).projects.some((item: Project,i:number)=>item.reports.length!==data[i].reports.length)) {
        if (localStorage.getItem(projectKey)===value) {
          localStorage.setItem(projectKey,encode(data)); raw.current=encode(data);
        }
      }
    } catch { block(true); notify('Cannot read local projects. Storage is unavailable or the saved data is invalid.'); }
    try { setOptions(sources()); } catch { setOptions({reports:[],reviews:[]}); notify('Saved reports or reviews unavailable.'); }
  }
  useEffect(()=>{
    refresh();
    const timer = setInterval(refresh,30000);
    window.addEventListener('storage',refresh);
    window.addEventListener('focus',refresh);
    return ()=>{clearInterval(timer); window.removeEventListener('storage',refresh);window.removeEventListener('focus',refresh);};
  },[]);
  function save(next: Project[], id = p?.id) {
    try {
      if (unavailable || localStorage.getItem(projectKey)!==raw.current) {
        refresh(); notify('Storage changed. Review the latest copy and try again.'); return;
      }
      const checked = decode(encode(next));
      const text = encode(checked);
      localStorage.setItem(projectKey,text); raw.current=text;
      setList(checked); select(id || ''); setName(''); reset(); pruneDrafts(checked); notify('Saved on this device.');
      return true;
    } catch { notify('Cannot save. Check storage space, dates and project limits. Existing projects are unchanged.'); }
  }
  function update(patch: Partial<Project>) {
    return save(list.map(item=>item===p ? {...p,...patch} : item));
  }
  function add(sample:boolean) {
    const project = createProject(sample?'Maple Studio':name,sample);
    save([project,...list],project.id);
  }
  async function load(file: File) {
    reset(); notify('');
    const current = token.current;
    try {
      if (file.size>maxFile) throw Error();
      const text = await file.text();
      if (current!==token.current) return;
      const type = JSON.parse(text).format;
      if (type===format) {
        const projects = decode(text);
        if (!projects.length) throw Error();
        preview({projects}); choose(projects.filter(x=>!list.some(y=>x.id===y.id)).map(x=>x.id));
      } else if (!p || p.sample) notify('Choose a real project for a review or portfolio file.');
      else if (type==='siteguard-sentinel-v1') {
        const {services} = parseFleet(text);
        preview({services}); choose(services.filter(x=>!p.services.some(y=>x.id===y.id)).map(x=>x.id));
      } else { preview({review:parseReview(text)}); choose(['review']); }
    } catch { notify('Invalid file. Choose a project backup, review or Sentinel JSON up to 4 MiB. Nothing changed.'); }
  }
  function merge() {
    if (!incoming) return;
    if ('review' in incoming) return update({reviews:[...p.reviews,{at:Date.now(),review:incoming.review}]});
    if ('services' in incoming) return update({services:[...p.services.filter(s=>!accepted.includes(s.id)),...incoming.services.filter(s=>accepted.includes(s.id))]});
    const chosen = incoming.projects.filter(r=>accepted.includes(r.id));
    save([...list.filter(r=>!accepted.includes(r.id)),...chosen],chosen[0].id);
  }
  const rows = incoming && ('projects' in incoming ? incoming.projects.map(x=>({id:x.id,name:x.name+' · '+x.reviews.length+' reviews · '+x.reports.length+' reports · '+x.services.length+' services',exists:list.some(y=>y.id===x.id)})) :
    'services' in incoming ? incoming.services.map(x=>({id:x.id,name:x.name+' · '+x.incidents.length+' incidents',exists:p.services.some(y=>y.id===x.id)})) :
    [{id:'review',name:'Add review · '+incoming.review.project,exists:false}]);
  const work = p ? tasks(p) : [];
  const task = work.find(t=>t.key===focused[p.id]) ?? work[0];
  const draftKey = p && task ? p.id+':'+task.key : '';
  const evidence = drafts[draftKey] ?? '';
  function note(value: string) {
    setDrafts(old=>({...old,[draftKey]:value}));
  }
  const reports = options.reports.filter(r=>r.data.sample===p?.sample);
  const report = reports.find(r=>r.data.id===reportId);
  const review = options.reviews.find(r=>r.key===reviewId);
  const change = p && changes(p);
  const countsNow = p && counts(p);
  const latest = p?.reviews.at(-1)?.review;
  const previous = p?.reviews.at(-2)?.review;
  function decide(state:'Completed'|'Verified'|'Reopened') {
    if (update({checks:[...p.checks,{key:task.key,state,at:Date.now(),evidence:evidence.trim()}]})) note('');
  }
  return <>
    <div className="hp-kicker">SITEGUARD / 1.5.4</div>
    <h1>Projects</h1>
    <p>Keep a timeline for each website. Records stay in this browser until removed or expired. Backups include private notes, names and incident details.</p>
    <form className="hp-fields" onSubmit={e=>{e.preventDefault(); if (name.trim()) add(false);}}>
      <label>Website or project alias<input maxLength={80} value={name} onChange={e=>setName(e.target.value)} placeholder="Storefront"/></label>
      <button className="hp-primary" disabled={unavailable || !name.trim()}>Create project</button>
      <button type="button" disabled={unavailable} onClick={()=>add(true)}>Explore example</button>
    </form>
    <div className="tiles">{list.map(item=>{
      const n=counts(item);
      return <button key={item.id} aria-pressed={p===item} onClick={()=>{reset(); select(item.id);notify('');}}>
        <strong>{item.sample?'Example · ':''}{item.name}</strong>
        {n.open} open · {n.pending} awaiting verification<br/>{reminders(item,now).length} reminders · {item.services.length} services
      </button>;
    })}</div>
    <div className="hp-fields">
      <label>Import project, review or Sentinel JSON<input type="file" accept=".json,application/json" onChange={e=>{
        const file=e.target.files?.[0];e.target.value=''; if (file) void load(file);
      }}/></label>
      <button disabled={!list.length || unavailable} onClick={()=>download('siteguard-projects.json',encode(decode(encode(list))),'application/json')}>Back up all projects</button>
    </div>
    <p role="status">{notice}</p>
    {hasDrafts && <p>Unrecorded notes stay in this tab only. Record a decision or clear the note before leaving.</p>}
    {rows && <section className="hp-box preview">
      <h3>Import preview · {accepted.length} selected</h3>
      <p>Matching IDs are unchecked. Selecting one replaces that entire project or service, including its history. Back up first.</p>
      {rows.map(row=><label key={row.id}><input type="checkbox" checked={accepted.includes(row.id)} onChange={e=>choose(e.target.checked?[...accepted,row.id]:accepted.filter(id=>id!==row.id))}/>
        {row.exists?'Replace':'Add'} · {row.name} · {row.id}</label>)}
      <div className="hp-line"><button disabled={!accepted.length} onClick={merge}>Apply selected</button><button onClick={reset}>Cancel import</button></div>
    </section>}
    {!p && <section className="hp-box"><h3>Start with one website</h3><p>Create a project, then attach a saved report or review. Import an exported Sentinel portfolio to include its incident history. Try the fictional example to explore without a website.</p></section>}
    {p && <div key={p.id} className="project">
      <div className="hp-line"><h2>{p.name}</h2><span>{p.sample?'Fictional example · ':''}{p.id.slice(0,8)}</span></div>
      <div className="numbers">
        <div><strong>{countsNow.open}</strong>Open</div><div><strong>{countsNow.pending}</strong>Awaiting verification</div>
        <div><strong>{countsNow.verified}</strong>Verified</div><div><strong>{p.services.reduce((n,s)=>n+s.incidents.filter(i=>!i.recovered).length,0)}</strong>Open incidents</div>
      </div>
      <section className="hp-box"><h3>Reminders</h3>
        <label>Next review<input type="date" min="0001-01-01" max="9999-12-31" value={p.next} onChange={e=>{if(e.target.validity.valid) update({next:e.target.value});}}/></label>
        <p>Overdue work and reviews or expiries within seven days appear here.</p>
        <ul>{reminders(p,now).map((r,i)=><li key={i}>{r}</li>)}</ul>
      </section>
      <details className="hp-box attach"><summary>Attach saved work</summary>
        <p>Copies are independent of the originals. Report expiry stays the same. Updating a linked report replaces that copy. A new review or report starts a fresh verification cycle.</p>
        <div className="hp-fields"><label>Saved Website Health report<select value={reportId} onChange={e=>pickReport(e.target.value)}>
          <option value="">Select a report</option>{reports.map(r=><option key={r.data.id} value={r.data.id}>{r.data.name} · {new Date(r.data.time).toLocaleString()}</option>)}
        </select></label><button disabled={!report} onClick={()=>report && update({reports:[...p.reports.filter(r=>r.data.id!==reportId),report]})}>Attach report</button></div>
        {!p.sample && <div className="hp-fields"><label>Saved Review Board snapshot<select value={reviewId} onChange={e=>pickReview(e.target.value)}>
          <option value="">Select a snapshot</option>{options.reviews.map(r=><option value={r.key} key={r.key}>{r.name || 'Default'} · {r.review.project} · {new Date(r.time).toLocaleString()}</option>)}
        </select></label><button disabled={!review || p.reviews.some(r=>r.at===review.time)} onClick={()=>review && update({reviews:[...p.reviews,{at:review.time,review:review.review}]})}>Attach review</button></div>}
        {latest && <button onClick={()=>download('latest-review.json',serializeReview(latest),'application/json')}>Export latest review</button>}
        {p.services.length>0 && <button onClick={()=>download('services.json',JSON.stringify({format:'siteguard-sentinel-v1',services:p.services}),'application/json')}>Export linked services</button>}
      </details>
      {p.services.length>0 && <section className="hp-box"><h3>Linked services</h3><p>Imported snapshots. Open Sentinel for current observations.</p>
        {p.services.map(s=><p key={s.id}>{s.name} · {s.id} · {s.incidents.length} incidents · {s.samples.length} observations</p>)}
      </section>}
      <section className="hp-box comparison"><h3>What changed</h3>
        {p.reports.length<2 ? <p>Attach two reports to compare their results.</p> : <>
          <p>Latest scores · {p.reports.slice(-2).map(r=>r.data.score ?? 'Unknown').join(' → ')}</p>
          {change.map(c=><p key={c.key}><b>{c.kind}</b> · {title(c.key)} · {c.old} → {c.current}</p>)}
        </>}
        {latest && previous && Object.entries(latest.items).map(([k,item])=>{
          const old = previous.items[k]?.status;
          return old===item.status && item.status!=='Follow up' ? null : <p key={k}>{item.label || title(k)} · {old || 'New'} → {item.status}</p>;
        })}
      </section>
      <section className="hp-box verification"><h3>Verification queue</h3>
        {work.length ? <>
          {work.map(row=><p key={row.key}>{[row.label,row.state,row.owner,row.due].filter(Boolean).join(' · ')}</p>)}
          <div className="hp-fields"><label>Task<select value={task.key} onChange={e=>setFocused({...focused,[p.id]:e.target.value})}>
            {work.map(t=><option value={t.key} key={t.key}>{t.label}</option>)}</select></label>
            <label>Evidence or decision note<input maxLength={300} value={evidence} onChange={e=>note(e.target.value)}/></label></div>
          <div className="hp-line">
            <button disabled={task.state==='Completed'||task.state==='Verified'} onClick={()=>decide('Completed')}>Mark completed</button>
            <button disabled={task.state!=='Completed'||!evidence.trim()} onClick={()=>decide('Verified')}>Record verification</button>
            <button disabled={task.state==='Open'||task.state==='Reopened'} onClick={()=>decide('Reopened')}>Reopen task</button>
          </div><p>Record who checked the work and how. Verification is a human decision and does not change the report score.</p>
        </> : <p>Attach a report or review to bring in work.</p>}
      </section>
      <section className="hp-box"><h3>Timeline</h3>
        <ol className="events">{timeline(p).map((e,i)=><li key={i}><time>{new Date(e.at).toLocaleString()}</time>{e.text}</li>)}</ol>
      </section>
      <Monthly p={p} now={now}/>
      <div className="hp-line"><button onClick={()=>download('project.json',encode(decode(encode([p]))),'application/json')}>Export this project</button>
        <button onClick={()=>{if(confirm('Delete this local project and all attached copies? Original reports and reviews are unchanged.')) save(list.filter(x=>x!==p),'');}}>Delete project</button>
      </div>
    </div>}
  </>;
}
