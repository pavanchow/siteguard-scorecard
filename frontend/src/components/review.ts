export const topics = {
  headers: 'Security headers',
  cookies: 'Cookie flags',
  files: 'Exposed files',
  tls: 'TLS configuration',
  mixed: 'Mixed content',
  domains: 'Subdomain takeover',
};

export type Topic = keyof typeof topics;
export const keys = Object.keys(topics) as Topic[];
export const statuses = ['Unreviewed', 'Follow up', 'Reviewed', 'Not applicable'] as const;
export type Item = { status: typeof statuses[number]; owner: string; note: string };
export type Review = { project: string; items: Record<Topic, Item> };

export function blank(): Review {
  const items = {} as Review['items'];
  for (const key of keys) items[key] = { status: 'Unreviewed', owner: '', note: '' };
  return { project: '', items };
}

function fields(value: unknown, names: string[]): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === names.length
    && names.every(name => Object.prototype.hasOwnProperty.call(value, name));
}

function line(value: unknown, length: number): value is string {
  return typeof value === 'string' && value.length <= length && !/[\r\n]/.test(value);
}

export function parseReview(text: string): Review {
  const data: unknown = JSON.parse(text);
  if (!fields(data, ['format', 'project', 'items']) || (data.format !== 'siteguard-review-v1' && data.format !== 'siteguard-review-v2')
    || !line(data.project, 100) || !fields(data.items, keys)) throw new Error('Invalid review');
  const review = blank();
  review.project = data.project;
  for (const key of keys) {
    const row = data.items[key];
    if (!fields(row, ['status', 'owner', 'note']) || !line(row.owner, 60)
      || typeof row.note !== 'string' || row.note.length > 1000) throw new Error('Invalid item');
    const status = statuses.find(value => value === row.status);
    if (!status || (data.format === 'siteguard-review-v1' && status === 'Not applicable')) throw new Error('Invalid status');
    review.items[key] = { status, owner: row.owner, note: row.note };
  }
  return review;
}

export function serializeReview(review: Review): string {
  const format = keys.some(key => review.items[key].status === 'Not applicable')
    ? 'siteguard-review-v2' : 'siteguard-review-v1';
  return JSON.stringify({ format, ...review }, null, 2);
}

export function nextRelease(review: Review): Review {
  const next = blank();
  for (const key of keys) next.items[key].owner = review.items[key].owner;
  return next;
}

export function summarize(review: Review) {
  const count = (status: Item['status']) => keys.filter(key => review.items[key].status === status).length;
  const excluded = count('Not applicable');
  return {
    reviewed: count('Reviewed'),
    pending: count('Follow up'),
    unreviewed: count('Unreviewed'),
    applicable: keys.length - excluded,
    excluded,
  };
}
