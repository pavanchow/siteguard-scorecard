export const topics = {
  headers: 'Security headers',
  cookies: 'Cookie flags',
  files: 'Exposed files',
  tls: 'TLS configuration',
  mixed: 'Mixed content',
  domains: 'Subdomain takeover',
};

export const spanishTopics = {
  "Security headers": "Cabeceras de seguridad",
  "Cookie flags": "Atributos de cookies",
  "Exposed files": "Archivos expuestos",
  "TLS configuration": "Configuración TLS",
  "Mixed content": "Contenido mixto",
  "Subdomain takeover": "Control de subdominios",
};

export const frenchTopics = {
  "Security headers": "En-têtes de sécurité",
  "Cookie flags": "Attributs des cookies",
  "Exposed files": "Fichiers exposés",
  "TLS configuration": "Configuration TLS",
  "Mixed content": "Contenu mixte",
  "Subdomain takeover": "Détournement de sous-domaine"
};

export const portugueseTopics = {
  "Security headers": "Cabeçalhos de segurança",
  "Cookie flags": "Atributos de cookies",
  "Exposed files": "Arquivos expostos",
  "TLS configuration": "Configuração TLS",
  "Mixed content": "Conteúdo misto",
  "Subdomain takeover": "Sequestro de subdomínio"
};

export type Topic = keyof typeof topics;
export const keys = Object.keys(topics) as Topic[];
export const statuses = ['Unreviewed', 'Follow up', 'Reviewed', 'Not applicable'] as const;
export type Item = { status: typeof statuses[number]; owner: string; note: string; due?: string; label?: string };
export type Review = { project: string; items: Record<string, Item> };

const customId = /^custom-[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
export const maxTopics = 30;
export const maxBytes = 256 * 1024;

export function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function overdue(item: Item, date: string) {
  return item.status === 'Follow up' && !!item.due && item.due < date;
}

export function normalizeLabel(label: string) {
  return label.trim().replace(/\s+/g, ' ').normalize('NFC').toLowerCase();
}

const reserved = new Set([topics, spanishTopics, frenchTopics, portugueseTopics].flatMap(group => Object.values(group)).map(normalizeLabel));

export function topicExists(review: Review, label: string) {
  const name = normalizeLabel(label);
  return reserved.has(name) || Object.values(review.items).some(item => item.label && normalizeLabel(item.label) === name);
}

export const starterIds = {
  'Client sign-off': 'custom-e9889cbc-c5cf-4049-9082-c1e9587a17b8',
  'Maintenance contact': 'custom-0f9c458c-088a-478e-9ef4-0765af28a71a',
  'Accessibility review': 'custom-2cbf57df-3b1a-405f-98c6-79ec6ecbeb91',
  'Editorial approval': 'custom-63025841-ab39-4a00-baa5-43b45a6585c8',
  'Checkout': 'custom-af156ce4-6681-4da5-b51b-fd0e9634f24c',
  'Order emails': 'custom-1029d727-3c16-4188-b776-5d6c4fdca635',
  'Release notes': 'custom-65e59db9-5ad0-4473-bf9a-97880142746b',
  'Installation guide': 'custom-a513d79c-0916-4f22-9b23-643df4332f35',
};

export function labelFor(review: Review, key: string, t: (text: string) => string) {
  const { label } = review.items[key];
  if (!label) return t(topics[key as Topic]);
  if (starterIds[label as keyof typeof starterIds] !== key) return label;
  const translated = t(label);
  return translated !== label && topicExists(review, translated) ? label : translated;
}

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
  if (!fields(data, ['format', 'project', 'items']) || !line(data.project, 100)) throw new Error('Invalid review');
  const extended = data.format === 'siteguard-review-v3';
  if (!extended && data.format !== 'siteguard-review-v1' && data.format !== 'siteguard-review-v2') throw new Error('Invalid format');
  const names = Object.keys(data.items ?? {});
  const extra = names.filter(key => !keys.includes(key as Topic));
  if (names.length > maxTopics || extra.some(key => !extended || !customId.test(key))
    || !fields(data.items, [...keys, ...extra])) throw new Error('Invalid topics');
  const review = blank();
  review.project = data.project;
  for (const key of [...keys, ...extra]) {
    const row = data.items[key];
    const custom = extra.includes(key);
    const allowed = ['status', 'owner', 'note'];
    if (custom) allowed.push('label');
    const dated = extended && row && typeof row === 'object' && 'due' in row;
    if (dated) allowed.push('due');
    if (!fields(row, allowed) || !line(row.owner, 60)
      || typeof row.note !== 'string' || row.note.length > 1000) throw new Error('Invalid item');
    const status = statuses.find(value => value === row.status);
    if (!status || (data.format === 'siteguard-review-v1' && status === 'Not applicable')) throw new Error('Invalid status');
    const item: Item = { status, owner: row.owner, note: row.note };
    if (custom) {
      if (!line(row.label, 90) || !row.label.trim()) throw new Error('Invalid name');
      const label = row.label.trim();
      item.label = label;
      // Preserve both records when loading older snapshots with ambiguous names.
      for (let n = 2; topicExists(review, item.label); n++) {
        const suffix = ' (' + n + ')';
        item.label = label.slice(0, 90 - suffix.length).replace(/[\uD800-\uDBFF]$/, '').trimEnd() + suffix;
      }
    }
    if (dated) {
      if (status !== 'Follow up' || !line(row.due, 10) || !/^\d{4}-\d{2}-\d{2}$/.test(row.due)
        || row.due.startsWith('0000-') || new Date(row.due).toISOString().slice(0, 10) !== row.due) throw new Error('Invalid date');
      item.due = row.due;
    }
    review.items[key] = item;
  }
  return review;
}

export function serializeReview(review: Review): string {
  const format = Object.values(review.items).some(item => item.label || item.due)
    ? 'siteguard-review-v3' : keys.some(key => review.items[key].status === 'Not applicable')
    ? 'siteguard-review-v2' : 'siteguard-review-v1';
  return JSON.stringify({ format, ...review }, null, 2);
}

export function nextRelease(review: Review, carryOpen = false): Review {
  const next = blank();
  for (const [key, item] of Object.entries(review.items)) {
    next.items[key] = carryOpen && item.status === 'Follow up' ? { ...item }
      : { owner: item.owner, label: item.label, status: 'Unreviewed', note: '' };
  }
  return next;
}

export function summarize(review: Review) {
  const keys = Object.keys(review.items);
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
