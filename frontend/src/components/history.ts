import { parseReview, serializeReview, type Review } from './review';

export const prefix = 'siteguard:release:';
export const backupLimit = 16 * 1024 * 1024;
const format = 'siteguard-history-v1';
export type Snapshot = { key: string; time: number; review: Review };

function timestamp(key: string) {
  const match = /^siteguard:release:(\d{1,15}):[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.exec(key);
  if (!match) throw new Error('Invalid snapshot key');
  return Number(match[1]);
}

export function snapshots() {
  const entries: Snapshot[] = [];
  let invalid = 0;
  for (const key of Object.keys(localStorage).filter(key => key.startsWith(prefix))) {
    try {
      entries.push({ key, time: timestamp(key), review: parseReview(localStorage.getItem(key) ?? '') });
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

export function mergeHistory(records: Map<string, string>) {
  const added: string[] = [];
  try {
    for (const [key, value] of records) {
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
