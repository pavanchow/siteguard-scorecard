import { validReports, summary } from './health';
import { keys, topics, parseReview, serializeReview, blank, today, type Review, type Topic } from './review';
import { parseFleet, type Service } from './sentinel';

export const projectKey = 'siteguard:projects:v1';
export const format = 'siteguard-projects-v1';
export const maxFile = 4 * 1024 * 1024;
type Check = { at: number; key: string; state: 'Completed' | 'Verified' | 'Reopened'; evidence: string };
export type Project = {
  id: string; name: string; created: number; next: string; sample: boolean;
  cycleStart?: number;
  reports: ReturnType<typeof validReports>;
  reviews: { at: number; review: Review }[];
  services: Service[]; checks: Check[];
};
export const dateOf = (at: number) => {
  const d = new Date(at);
  return new Date(at - d.getTimezoneOffset()*60000).toISOString().slice(0,10);
};
export function createProject(name: string, sample = false): Project {
  const now = Date.now();
  const p: Project = {id:crypto.randomUUID(),name:name.trim(),created:now,next:'',sample,reports:[],reviews:[],services:[],checks:[]};
  if (sample) {
    const before = summary(), after = summary();
    before.time = now - 86400000; before.score = 76;
    before.tasks[0].status = 'fail'; before.tasks[1].status = 'warning';
    p.reports = [before,after].map(data => ({data,expires:now+86400000}));
    const review = blank();
    review.project = 'Example release';
    review.items.headers = {status:'Follow up',owner:'Rae',note:'Review changes',due:dateOf(now-86400000)};
    p.reviews.push({at:now,review});
    p.services.push({id:'demo-store',name:'Store',slowMs:800,staleMinutes:10,samples:[],incidents:[
      {opened:now-7200000,recovered:now-3600000,owner:'QA',timeline:[],summary:'Fictional interruption'}
    ]});
    p.next = today();
  }
  return p;
}

function valid(ok: unknown): asserts ok {
  if (!ok) throw Error('Invalid workspace');
}
const stamp = (v: number) => Number.isSafeInteger(v) && v>0 && v<=Date.now()+60000;
export function decode(text: string): Project[] {
  valid(new TextEncoder().encode(text).length <= maxFile);
  const data = JSON.parse(text);
  valid(data.format===format && Array.isArray(data.projects) && data.projects.length<=100);
  const ids = new Set<string>();
  return data.projects.map((p: Project) => {
    valid(typeof p.id==='string' && /^[a-f0-9-]{36}$/.test(p.id) && !ids.has(p.id));
    ids.add(p.id);
    valid(typeof p.name==='string' && p.name.trim() && p.name.length<=80 && typeof p.sample==='boolean' && stamp(p.created));
    valid(typeof p.next==='string' && (!p.next || (/^\d{4}-\d\d-\d\d$/.test(p.next) && new Date(p.next).toISOString().slice(0,10)===p.next)));
    valid(p.cycleStart === undefined || stamp(p.cycleStart));
    const reports = validReports(p.reports).sort((a,b)=>a.data.time-b.data.time);
    valid(reports.every(r=>r.data.sample===p.sample && stamp(r.data.time) && r.expires<=8640000000000000));
    valid(new Set(reports.map(r=>r.data.id)).size===reports.length);
    valid(Array.isArray(p.reviews) && p.reviews.length<=100 && Array.isArray(p.checks) && p.checks.length<=2000);
    const reviews = p.reviews.map(r=>{
      valid(stamp(r.at));
      return {at:r.at,review:parseReview(serializeReview(r.review))};
    }).sort((a,b)=>a.at-b.at);
    // Include expiring reports before pruning their content, even in older backups.
    const cycleStart = Math.max(p.cycleStart ?? 0, reviews.at(-1)?.at ?? 0,
      ...p.reports.map(r => stamp(r.data?.time) ? r.data.time : 0)) || undefined;
    const services = parseFleet(JSON.stringify({format:'siteguard-sentinel-v1',services:p.services})).services;
    const checks = p.checks.map(({at,key,state,evidence})=>{
      valid(stamp(at) && typeof key==='string' && (keys.includes(key as Topic) || reviews.some(r=>Object.hasOwn(r.review.items,key))));
      valid(['Completed','Verified','Reopened'].includes(state) && typeof evidence==='string' && evidence.length<=300 && (state!=='Verified' || evidence.trim()));
      return {at,key,state,evidence};
    });
    return {id:p.id,name:p.name,created:p.created,next:p.next,sample:p.sample,cycleStart,reports,reviews,services,checks};
  });
}
export const encode = (projects: Project[]) => JSON.stringify({format,projects});
export const title = (key:string) => topics[key as Topic] || 'Custom topic';
export function changes(p: Project) {
  const a = p.reports.at(-2)?.data, b = p.reports.at(-1)?.data;
  if (!a || !b) return [];
  const rank = {pass:2,warning:1,fail:0};
  return keys.flatMap((key,i)=>{
    const old = a.tasks[i].status, current = b.tasks[i].status;
    if (old===current && (current==='pass' || !b.tasks[i].selected)) return [];
    const kind = current==='unknown' || old==='unknown' ? 'Needs evidence' :
      current===old ? 'Unresolved' : rank[current]>rank[old] ? 'Improved' : 'Regressed';
    return [{key,old,current,kind}];
  });
}
export function tasks(p: Project) {
  const report = p.reports.at(-1)?.data;
  const review = p.reviews.at(-1);
  const ids = new Set<string>(keys);
  Object.keys(review?.review.items ?? {}).forEach(k=>ids.add(k));
  return [...ids].flatMap(key=>{
    const row = review?.review.items[key];
    const task = report?.tasks[keys.indexOf(key as Topic)];
    const follow = row?.status==='Follow up';
    if (!follow && !task?.selected && row?.status!=='Reviewed') return [];
    const at = Math.max(p.cycleStart ?? 0, review?.at ?? 0, report?.time ?? 0);
    const latest = p.checks.findLast(c=>c.key===key && c.at>=at);
    const newerReport = !!task?.selected && (report?.time ?? 0) > (review?.at ?? 0);
    const completed = newerReport ? task?.done : !follow && (row?.status==='Reviewed' || task?.done);
    const state = latest?.state ?? (completed ? 'Completed' : 'Open');
    const assignment = newerReport || (task?.selected && !follow && row?.status!=='Reviewed') ? task : row;
    return [{key,label:row?.label || title(key),due:assignment?.due,owner:assignment?.owner,state}];
  });
}
export function reminders(p: Project, now:number) {
  const day = dateOf(now);
  const notes = tasks(p).flatMap(t=>t.due && t.due<day && ['Open','Reopened'].includes(t.state) ? ['Overdue · '+t.label+' · '+t.due] : []);
  if (p.next && p.next<=dateOf(now+7*86400000)) notes.push((p.next<day?'Review overdue':'Review due')+' · '+p.next);
  for (const r of p.reports) if (r.expires-now<=7*86400000) notes.push('Report expires · '+dateOf(r.expires));
  return notes;
}
export function timeline(p: Project) {
  return [
    {at:p.created,text:'Project created'},
    ...p.reports.map(({data:r})=>({at:r.time,text:'Website Health · '+(r.score ?? 'Unknown')})),
    ...p.reviews.map(r=>({at:r.at,text:'Review · '+(r.review.project || 'Untitled')+' · '+Object.values(r.review.items).filter(i=>i.status==='Follow up').length+' follow-ups'})),
    ...p.checks.map(c=>({at:c.at,text:[c.state,p.reviews.at(-1)?.review.items[c.key]?.label || title(c.key),c.evidence].filter(Boolean).join(' · ')})),
    ...p.services.flatMap(s=>s.incidents.flatMap(i=>[
      {at:i.opened,text:s.name+' · Incident opened'},
      ...(i.acknowledged?[{at:i.acknowledged,text:s.name+' · Acknowledged'}]:[]),
      ...(i.recovered?[{at:i.recovered,text:s.name+' · Recovered'}]:[])
    ]))
  ].sort((a,b)=>b.at-a.at);
}
