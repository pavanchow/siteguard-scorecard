import { parseReview, serializeReview, type Review } from './review';

export const prefix = 'siteguard:release:';
const projects = 'siteguard:project:';

export function scopeFor(project: string) {
  return project ? projects + encodeURIComponent(project.toWellFormed()) + ':' : '';
}

export function projectNames() {
  const names = new Set<string>();
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(projects)) continue;
    try {
      const name = decodeURIComponent(key.slice(projects.length).split(':')[0]);
      const scope = scopeFor(name);
      if (!name || name.length > 60 || !key.startsWith(scope)) continue;
      const id = key.slice(scope.length);
      if (id !== 'siteguard:branding' && !id.startsWith('siteguard:recovery')) timestamp(id);
      names.add(name);
    } catch { continue; }
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}
export const backupLimit = 16 * 1024 * 1024;
const format = 'siteguard-history-v1';
export type Snapshot = { key: string; time: number; review: Review };

function timestamp(key: string) {
  const match = /^siteguard:release:(\d{1,15}):[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.exec(key);
  if (!match) throw new Error('Invalid snapshot key');
  return Number(match[1]);
}

export function snapshots(scope: string) {
  const entries: Snapshot[] = [];
  let invalid = 0;
  for (const key of Object.keys(localStorage).filter(key => key.startsWith(scope + prefix))) {
    try {
      entries.push({ key: key.slice(scope.length), time: timestamp(key.slice(scope.length)), review: parseReview(localStorage.getItem(key) ?? '') });
    } catch { invalid++; }
  }
  return { entries: entries.sort((a, b) => b.time - a.time), invalid };
}

export function archive(entries: Snapshot[]) {
  return JSON.stringify({ format, snapshots: entries.map(({ key, review }) =>
    ({ key, review: JSON.parse(serializeReview(review)) })) });
}

export function readArchive(text: string) {
  const data = JSON.parse(text);
  if (data?.format !== format || !Array.isArray(data.snapshots) || !data.snapshots.length) throw new Error('Invalid archive');
  const records = new Map<string, string>();
  for (const item of data.snapshots) {
    if (typeof item?.key !== 'string' || records.has(item.key)) throw new Error('Invalid snapshot');
    timestamp(item.key);
    records.set(item.key, serializeReview(parseReview(JSON.stringify(item.review))));
  }
  return records;
}

export function mergeHistory(records: Map<string, string>, scope: string) {
  const added: string[] = [];
  try {
    for (const [id, value] of records) {
      const key = scope + id;
      const existing = localStorage.getItem(key);
      if (existing !== null) {
        if (serializeReview(parseReview(existing)) !== value) throw new Error('Conflicting snapshot');
        continue;
      }
      localStorage.setItem(key, value);
      added.push(key);
    }
    return added.length;
  } catch (error) {
    for (const key of added) localStorage.removeItem(key);
    throw error;
  }
}
