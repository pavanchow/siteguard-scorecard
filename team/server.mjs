import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { join } from 'node:path';
import { maxBytes, parseReview, serializeReview } from '../frontend/src/components/review.ts';

const base = '/siteguard-scorecard/';
const root = process.env.SITEGUARD_DIST || 'frontend/dist';
const data = process.env.DATA_DIR || 'data';
const key = process.env.TEAM_KEY;
if (!key || !/^[!-~]{24,128}$/.test(key)) throw new Error('TEAM_KEY must be 24–128 printable ASCII characters without spaces');
const expected = Buffer.from('Bearer ' + key);
mkdirSync(data, { recursive: true });
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };
const assets = new Map();
for (const file of readdirSync(root, { recursive: true })) {
  const type = mime[file.split('.').pop()];
  if (type) assets.set(base + file, { type, file: join(root, file) });
}
assets.set(base, assets.get(base + 'index.html'));
assets.set(base + 'testing/', assets.get(base + 'testing/index.html'));

assets.set(base + 'example/', assets.get(base + 'example/index.html'));
assets.set(base + 'projects/', assets.get(base + 'projects/index.html'));
assets.set(base + 'sentinel/', assets.get(base + 'sentinel/index.html'));

const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  const end = (status, body = '') => { res.writeHead(status); res.end(body); };
  try {
    if (path === '/' || path === base.slice(0, -1)) {
      res.setHeader('Location', base);
      return end(302);
    }
    const asset = assets.get(path);
    if (asset && req.method === 'GET') {
      res.setHeader('Content-Type', asset.type);
      return end(200, readFileSync(asset.file));
    }
    const name = path.match(/^\/siteguard-scorecard\/team\/([a-z0-9-]{1,48})$/)?.[1];
    const feed = path === base + 'operations/feed' && process.env.SENTINEL_FILE;
    if (!name && !feed) return end(404);
    const supplied = Buffer.from(req.headers.authorization || '');
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return end(401);
    if (feed) {
      if (req.method !== 'GET') return end(405);
      res.setHeader('Content-Type', 'application/json');
      return existsSync(feed) ? end(200, readFileSync(feed)) : end(404);
    }
    const file = join(data, name + '.json');
    res.setHeader('Content-Type', 'application/json');
    if (req.method === 'GET') return existsSync(file) ? end(200, readFileSync(file)) : end(404);
    if (req.method !== 'PUT') return end(405);
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > maxBytes) return end(413);
      chunks.push(chunk);
    }
    let review;
    try { review = serializeReview(parseReview(Buffer.concat(chunks).toString())); }
    catch { return end(400); }
    // Keep the revision check and rename in one turn of this single-process server.
    const current = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).revision : 'new';
    if (req.headers['if-match'] !== '"' + current + '"') return end(412);
    const revision = randomUUID();
    const body = JSON.stringify({ revision, review: JSON.parse(review) });
    writeFileSync(file + '.tmp', body, { mode: 0o600 });
    renameSync(file + '.tmp', file);
    end(200, body);
  } catch { end(500); }
});
server.listen(Number(process.env.PORT ?? 8080), process.env.HOST || '127.0.0.1', () => {
  console.log('SiteGuard listening on ' + server.address().port);
});
