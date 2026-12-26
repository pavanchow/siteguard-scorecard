import { mkdirSync, existsSync, readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { act, active, empty, evaluate, parseFleet, record, reminders, stamp } from '../frontend/src/components/sentinel.ts';

const [command, id, value, extra, deployment] = process.argv.slice(2);
const file = resolve(process.env.SENTINEL_FILE || '.sentinel/sentinel.json');
const config = resolve(process.env.SENTINEL_ENDPOINTS || '.sentinel/endpoints.json');
const help = `SiteGuard Sentinel • Node 24
  add ID NAME [slowMs] [staleMinutes]
  record ID up|down milliseconds [deployment]
  ingest observations.json
  once | watch [intervalSeconds] | tick | status
  assign ID OWNER | ack ID | escalate ID | summary ID TEXT
  maintenance ID MINUTES | dates ID YYYY-MM-DD|- YYYY-MM-DD|-
See docs/sentinel.md for private endpoint configuration and data retention.`;
const load = () => parseFleet(readFileSync(file, 'utf8'));
const emit = data => console.log(JSON.stringify(data));

async function observe(id, url) {
  const start = Date.now();
  let ok = false;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10000), redirect: 'manual' });
    ok = response.ok;
    await response.body?.cancel().catch(() => {});
  } catch { ok = false; }
  return { id, at: Date.now(), ok, ms: Math.max(0, Date.now() - start), source: 'HTTPS health endpoint' };
}

async function poll() {
  const services = load().services;
  const entries = Object.entries(JSON.parse(readFileSync(config, 'utf8'))).map(([key, raw]) => {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
        !services.some(s => s.id === key)) throw new Error('Expected registered IDs and plain HTTPS health URLs.');
    return [key, url];
  });
  if (!entries.length) throw new Error('No endpoints configured.');
  const rows = [];
  for (let i = 0; i < entries.length; i += 5) {
    rows.push(...await Promise.all(entries.slice(i, i + 5).map(([key, url]) => observe(key, url))));
  }
  return rows;
}

function update(rows = []) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const lock = file + '.lock';
  writeFileSync(lock, String(process.pid), { flag: 'wx', mode: 0o600 });
  try {
    const fleet = command === 'add' && !existsSync(file) ? empty() : load();
    const find = key => {
      const service = fleet.services.find(s => s.id === key);
      if (!service) throw new Error('Unknown service ID');
      return service;
    };
    const now = Date.now();
    const changes = [];
    const previous = new Map(fleet.services.map(s => [s.id, s.status]));
    if (command === 'add') {
      fleet.services.push({ id, name: value, slowMs: Number(extra ?? 800), staleMinutes: Number(deployment ?? 10), samples: [], incidents: [] });
    } else if (command === 'record') {
      if (!['up', 'down'].includes(value)) throw new Error(help);
      rows = [{ id, at: now, ok: value === 'up', ms: Number(extra), source: 'CLI observation', deployment }];
    } else if (command === 'maintenance') {
      const minutes = Number(value);
      if (!Number.isInteger(minutes) || minutes < 0 || minutes > 43200) throw new Error('Expected 0–43200 minutes.');
      find(id).maintenanceUntil = now + minutes * 60000;
    } else if (command === 'dates') {
      if (!value || !extra) throw new Error(help);
      find(id).certificate = value === '-' ? undefined : value;
      find(id).renewal = extra === '-' ? undefined : extra;
    } else if (['assign', 'ack', 'escalate', 'summary'].includes(command)) {
      const service = find(id);
      evaluate(service, now);
      const incident = command === 'summary' ? service.incidents.at(-1) : active(service);
      if (!incident) throw new Error('No matching incident.');
      act(incident, command, value, now);
      changes.push({ id, action: command, at: now });
    }
    for (const row of rows) {
      const s = find(row.id);
      if (['watch', 'once'].includes(command) && row.at <= stamp(s)) continue;
      const { at, ms, ok, source, deployment } = row;
      record(s, { at, ms, ok, source, deployment }, now);
    }
    for (const s of fleet.services) {
      evaluate(s, now);
      const notices = reminders(s, now);
      const upcoming = notices.map(text => text.split(' · ').at(-1) + ':' + text.split(' ')[0] + ':' + text.includes('past due'));
      for (const [n, token] of upcoming.entries()) {
        if (!s.notified?.includes(token)) changes.push({ id: s.id, at: now, reminder: notices[n] });
      }
      s.notified = upcoming;
      if (previous.get(s.id) !== s.status) changes.push({ id: s.id, at: now, from: previous.get(s.id), to: s.status });
    }
    const json = JSON.stringify(fleet);
    parseFleet(json);
    writeFileSync(file + '.tmp', json, { mode: 0o600 });
    renameSync(file + '.tmp', file);
    changes.forEach(emit);
  } finally { unlinkSync(lock); }
}

async function run() {
  if (command === 'watch' || command === 'once') {
    const seconds = Number(id ?? 60);
    if (!Number.isInteger(seconds) || seconds < 30 || seconds > 86400) throw new Error('Interval must be 30–86400 seconds.');
    do {
      try { update(await poll()); }
      catch (error) {
        if (command === 'once') throw error;
        console.error('Polling failed. Check configuration, storage and lock file.');
        try { update(); } catch { console.error('Freshness update failed.'); }
      }
      if (command === 'once') break;
      await sleep(seconds * 1000);
    } while (true);
  } else if (command === 'status') {
    for (const s of load().services) {
      evaluate(s);
      emit({ id: s.id, status: s.status, lastAt: stamp(s) || null, incident: active(s)?.opened, reminders: reminders(s, Date.now()) });
    }
  } else if (command === 'ingest') {
    const rows = JSON.parse(readFileSync(id, 'utf8'));
    if (!Array.isArray(rows) || !rows.length || new Set(rows.map(r => r.id)).size !== rows.length) throw new Error('Expected one observation per service.');
    update(rows);
  } else if (['add', 'record', 'maintenance', 'assign', 'ack', 'escalate', 'summary', 'dates', 'tick'].includes(command)) update();
  else if (!command || command === '--help') console.log(help);
  else throw new Error(help);
}

run().catch(error => {
  console.error(error.code === 'EEXIST' ? 'State is locked. Retry when the writer finishes.' : error.message);
  process.exitCode = 1;
});
