export type Status = 'Healthy' | 'Degraded' | 'Offline' | 'Missing' | 'Maintenance';
export type Sample = { at: number; ok: boolean; ms: number; source: string; deployment?: string };
export type Incident = {
  opened: number; recovered?: number; owner: string; acknowledged?: number;
  escalated?: number; summary: string; timeline: { at: number; text: string }[];
};
export type Service = {
  id: string; name: string; slowMs: number; staleMinutes: number;
  certificate?: string; renewal?: string; maintenanceUntil?: number;
  notified?: string[];
  samples: Sample[]; incidents: Incident[]; status?: Status;
};
export type Fleet = { format: 'siteguard-sentinel-v1'; services: Service[] };
export const empty = (): Fleet => ({ format: 'siteguard-sentinel-v1', services: [] });
export const limit = 32 * 1024 * 1024;
export const statuses: Status[] = ['Healthy', 'Degraded', 'Offline', 'Missing', 'Maintenance'];
export const last = <T>(list: T[]): T | undefined => list[list.length - 1];
export const active = (s: Service) => s.incidents.find(i => !i.recovered);
export const stamp = (s: Service) => last(s.samples)?.at ?? 0;

function requireValue(ok: unknown): asserts ok {
  if (!ok) throw new Error('Invalid Sentinel data. Check service IDs, timestamps, limits and field values.');
}
const line = (value: unknown, max: number) => typeof value === 'string' && value.length <= max && !/[\r\n]/.test(value);
const time = (n: number, now: number) => Number.isSafeInteger(n) && n > 0 && n <= now;
const positive = (n: number, max: number) => Number.isInteger(n) && n >= 1 && n <= max;

function validateSample(m: Sample, now: number) {
  requireValue(time(m.at, now) && typeof m.ok === 'boolean' && Number.isInteger(m.ms) && m.ms >= 0 && m.ms <= 3600000
    && line(m.source, 100) && m.source.trim() && (m.deployment === undefined || line(m.deployment, 100)));
}

export function parseFleet(text: string, now = Date.now()): Fleet {
  requireValue(new TextEncoder().encode(text).length <= limit);
  const data: Fleet = JSON.parse(text);
  requireValue(data.format === empty().format && Array.isArray(data.services) && data.services.length <= 500);
  const ids = new Set<string>();
  for (const s of data.services) {
    requireValue(line(s.id, 60) && /^[a-z0-9][a-z0-9-]*$/.test(s.id) && !ids.has(s.id) && line(s.name, 100) && s.name.trim());
    ids.add(s.id);
    requireValue(s.notified === undefined || (Array.isArray(s.notified) && s.notified.length <= 2 && s.notified.every(token => line(token, 80))));
    requireValue(positive(s.slowMs, 60000) && positive(s.staleMinutes, 43200)
      && (s.maintenanceUntil === undefined || time(s.maintenanceUntil, 8640000000000000))
      && (s.status === undefined || statuses.includes(s.status)));
    for (const date of [s.certificate, s.renewal]) {
      if (date !== undefined) requireValue(line(date, 10) && /^\d{4}-\d\d-\d\d$/.test(date) && new Date(date).toISOString().slice(0, 10) === date);
    }
    requireValue(Array.isArray(s.samples) && s.samples.length <= 720 && Array.isArray(s.incidents) && s.incidents.length <= 80);
    let previous = 0;
    for (const m of s.samples) {
      validateSample(m, now);
      requireValue(m.at > previous);
      previous = m.at;
    }
    let end = 0;
    for (const i of s.incidents) {
      requireValue(time(i.opened, now) && i.opened >= end && line(i.owner, 100)
        && typeof i.summary === 'string' && i.summary.length <= 2000 && Array.isArray(i.timeline) && i.timeline.length <= 100);
      for (const n of [i.recovered, i.acknowledged, i.escalated]) {
        if (n !== undefined) requireValue(time(n, now) && n >= i.opened);
      }
      for (const e of i.timeline) requireValue(time(e.at, now) && e.at >= i.opened && line(e.text, 300));
      end = i.recovered ?? Infinity;
    }
  }
  return data;
}

export function state(s: Service, now: number): Status {
  const m = last(s.samples);
  if ((s.maintenanceUntil ?? 0) > now) return 'Maintenance';
  if (!m || m.at < (s.maintenanceUntil ?? 0) || now - m.at >= s.staleMinutes * 60000) return 'Missing';
  if (!m.ok) return 'Offline';
  return m.ms > s.slowMs ? 'Degraded' : 'Healthy';
}

export function log(i: Incident, at: number, text: string) {
  i.timeline.push({ at, text });
  if (i.timeline.length > 100) i.timeline.splice(1, 1);
}

export function evaluate(s: Service, now = Date.now(), measured = false) {
  const next = state(s, now);
  const changed = s.status !== next;
  s.status = next;
  let i = active(s);
  if (next === 'Healthy') {
    const m = last(s.samples)!;
    if (measured && i && m.at > i.opened && m.at >= (s.maintenanceUntil ?? 0)) {
      i.recovered = now;
      log(i, now, 'Recovery confirmed · ' + m.source);
    }
  } else if (next !== 'Maintenance' && !i) {
    i = { opened: now, owner: '', summary: '', timeline: [] };
    s.incidents.push(i);
    s.incidents = s.incidents.slice(-80);
    log(i, now, next);
  } else if (changed && i) log(i, now, next);
  return changed;
}

export function record(s: Service, m: Sample, now = Date.now()) {
  validateSample(m, now);
  if (m.at <= stamp(s)) throw new Error('Evidence must be newer than the last measurement.');
  const expiry = stamp(s) + s.staleMinutes * 60000;
  if (stamp(s) && expiry < m.at && s.status !== 'Missing' && s.status !== 'Maintenance'
      && expiry > (last(s.incidents)?.recovered ?? 0) && expiry > (active(s)?.opened ?? 0)) evaluate(s, expiry);
  s.samples.push(m);
  s.samples = s.samples.slice(-720);
  return evaluate(s, now, true);
}

export function act(i: Incident, action: 'assign' | 'ack' | 'escalate' | 'summary', value = '', now = Date.now()) {
  if (i.recovered && action !== 'summary') throw new Error('Incident already recovered.');
  if (action === 'assign') {
    requireValue(line(value, 100) && value.trim());
    i.owner = value.trim();
    log(i, now, 'Assigned to ' + i.owner);
  } else if (action === 'summary') {
    requireValue(value.trim() && value.length <= 2000);
    i.summary = value.trim();
    log(i, now, 'Postmortem updated');
  } else if (action === 'ack' && !i.acknowledged) {
    i.acknowledged = now;
    log(i, now, 'Acknowledged');
  } else if (action === 'escalate' && !i.escalated) {
    i.escalated = now;
    log(i, now, 'Escalated');
  }
}

export function reminders(s: Service, now: number) {
  return [['Certificate', s.certificate], ['Domain', s.renewal]].flatMap(([label, date]) => {
    if (!date) return [];
    const days = Math.round((Date.parse(date) - Date.parse(new Date(now).toISOString().slice(0, 10))) / 86400000);
    return days <= 30 ? [label + (days < 0 ? ' past due' : ' due in ' + days + 'd') + ' · ' + date] : [];
  });
}

export function example(now: number): Fleet {
  const fleet = empty();
  ['Storefront', 'Checkout', 'Accounts', 'Orders', 'Catalog', 'Help center'].forEach((name, n) => {
    const s: Service = { id: 'demo-' + n, name, slowMs: 650, staleMinutes: 10, samples: [], incidents: [] };
    if (n === 4) s.renewal = new Date(now + 6 * 86400000).toISOString().slice(0, 10);
    for (let k = 47; k >= (n === 3 ? 14 : 0); k--) {
      const at = now - (k * 60 + 15) * 1000;
      const ok = !(n === 1 && k < 6 || n === 4 && k >= 13 && k < 19);
      record(s, { at, ok, ms: n === 2 && k < 8 ? 880 + k * 12 : 125 + (k * 47 + n * 13) % 270,
        source: 'Fictional heartbeat', deployment: k < 9 ? 'release-42' : 'release-41' }, at);
    }
    if (n === 5) s.maintenanceUntil = now + 3600000;
    evaluate(s, now);
    const i = active(s);
    if (i && n === 1) act(i, 'assign', 'Rae', now);
    fleet.services.push(s);
  });
  return fleet;
}
