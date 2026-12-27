import { blank, keys, type Topic } from './review';
import type { ScanResult } from '../types/scan';

export const fields = ['securityHeaders','cookieFlags','exposedFiles','tlsGrade','mixedContent','subdomainTakeover'] as const;
export const states = ['pass','warning','fail','unknown'] as const;
export type Task = {
  status: typeof states[number]; owner: string; due: string; selected: boolean; done: boolean;
  priority: number; effort: number;
};
export type Health = { id: string; name: string; time: number; sample: boolean; score: number | null; tasks: Task[] };
export const storeKey = 'siteguard:health:v1';
export const docs = [
  'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Security',
  'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies',
  'https://developer.mozilla.org/en-US/docs/Learn_web_development/Getting_started/Environment_setup/Dealing_with_files',
  'https://developer.mozilla.org/en-US/docs/Web/Security/Transport_Layer_Security',
  'https://developer.mozilla.org/en-US/docs/Web/Security/Mixed_content',
  'https://developers.cloudflare.com/dns/manage-dns-records/',
];

export function summary(result?: ScanResult): Health {
  const score = result ? result.overallScore : 82;
  const sample = ['warning','fail','pass','pass','pass','unknown'] as const;
  return {
    id: crypto.randomUUID(), name: result ? '' : 'Maple Studio', sample: !result,
    time: result && Number.isFinite(Date.parse(result.timestamp)) ? Date.parse(result.timestamp) : Date.now(),
    score: Number.isFinite(score) && score >= 0 && score <= 100 ? score : null,
    tasks: fields.map((key, index) => {
      const raw = result ? result.checks?.[key]?.status : sample[index];
      const status = states.includes(raw) ? raw : 'unknown';
      return { status, owner: '', due: '', selected: status !== 'pass', done: false,
        priority: status === 'fail' ? 1 : status === 'pass' ? 3 : 2, effort: [1,2,1,2,2,1][index] };
    }),
  };
}

export function toReview(data: Health, titles: string[], include: boolean) {
  const review = blank();
  review.project = data.sample ? 'Example · Maple Studio' : data.name;
  data.tasks.forEach((task, n) => {
    if (!task.selected || task.done) return;
    review.items[keys[n] as Topic] = { status: 'Follow up', owner: include ? task.owner : '',
      due: include && task.due || undefined, note: 'P' + task.priority + ' · ' + titles[n] };
  });
  return review;
}

export function historyData(): { data: Health; expires: number }[] {
  const all = JSON.parse(localStorage.getItem(storeKey) ?? '[]');
  const entries = validReports(all);
  if (entries.length !== all.length) localStorage.setItem(storeKey, JSON.stringify(entries));
  return entries;
}

export function validReports(all: unknown): {data: Health; expires: number}[] {
  if (!Array.isArray(all) || all.length > 50) throw new Error();
  const entries: {data: Health; expires: number}[] = [];
  for (const { data, expires } of all) {
    if (!Number.isFinite(expires)) throw new Error();
    if (expires <= Date.now()) continue;
    if (typeof data.id !== 'string' || typeof data.name !== 'string' || data.name.length > 80 ||
      typeof data.sample !== 'boolean' || !Number.isFinite(data.time) ||
      !(data.score === null || Number.isFinite(data.score) && data.score >= 0 && data.score <= 100) ||
      !Array.isArray(data.tasks) || data.tasks.length !== keys.length) throw new Error();
    for (const t of data.tasks) {
      if (!states.includes(t.status) || typeof t.owner !== 'string' || t.owner.length > 60 ||
        typeof t.due !== 'string' || (t.due && !/^\d{4}-\d{2}-\d{2}$/.test(t.due)) ||
        ![1,2,3].includes(t.priority) || ![1,2,3].includes(t.effort) ||
        typeof t.done !== 'boolean' || typeof t.selected !== 'boolean') throw new Error();
    }
    entries.push({ data, expires });
  }
  return entries;
}

export function csv(rows: string[][]) {
  return '\uFEFF' + rows.map(row => row.map(text => {
    const safe = /^[\s\u0000-\u001f]*[=+@-]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"','""') + '"';
  }).join(',')).join('\r\n');
}
