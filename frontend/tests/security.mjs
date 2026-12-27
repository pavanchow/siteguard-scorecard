import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, after, test } from 'node:test';
import { chromium } from 'playwright-core';
import { blank, maxBytes, serializeReview } from '../src/components/review.ts';

let server, dir, url, browser;
const key = randomUUID();
const body = serializeReview(blank());
const headers = { Authorization: 'Bearer ' + key, 'If-Match': '"new"' };
before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'siteguard-security-'));
  server = spawn(process.execPath, ['team/server.mjs'], {
    cwd: new URL('../../', import.meta.url),
    env: { ...process.env, PORT: '0', HOST: '127.0.0.1', TEAM_KEY: key, DATA_DIR: dir,
      SITEGUARD_DIST: 'frontend/node_modules/.team-dist' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const [ready] = await once(server.stdout, 'data', { signal: AbortSignal.timeout(10000) });
  url = 'http://127.0.0.1:' + Number(ready.toString().trim().split(' ').pop()) + '/siteguard-scorecard/';
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => {
  await browser?.close();
  server?.kill();
  if (dir) await rm(dir, { recursive: true, force: true });
});

for (const token of ['', 'Bearer invalid', 'Basic ' + key]) {
  test('Reject unauthorized read and write · ' + (token.split(' ')[0] || 'missing'), async () => {
    for (const method of ['GET', 'PUT']) {
      const response = await fetch(url + 'team/private', {
        method, headers: { Authorization: token, 'If-Match': '"new"' },
        body: method === 'PUT' ? body : undefined,
      });
      assert.equal(response.status, 401);
      assert.equal(await response.text(), '');
    }
  });
}

for (const [name, payload] of [
  ['broken JSON', '{'],
  ['unexpected field', body.replace('"project":', '"unknown":0,"project":')],
  ['prototype topic', body.replace('"headers":', '"__proto__":')],
  ['oversized body', ' '.repeat(maxBytes + 1)],
]) test('Reject invalid write · ' + name, async () => {
  const response = await fetch(url + 'team/' + name.toLowerCase().replaceAll(' ', '-'), {
    method: 'PUT', headers, body: payload,
  });
  assert.equal(response.status, name === 'oversized body' ? 413 : 400);
  const read = await fetch(url + 'team/' + name.toLowerCase().replaceAll(' ', '-'), { headers });
  assert.equal(read.status, 404);
});

test('Reject stale writes and preserve the stored review', async () => {
  assert.equal((await fetch(url + 'team/revisions', { method: 'PUT', headers, body })).status, 200);
  assert.equal((await fetch(url + 'team/revisions', { method: 'PUT', headers, body })).status, 412);
  const response = await fetch(url + 'team/revisions', { headers });
  assert.deepEqual((await response.json()).review, JSON.parse(body));
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
});

test('Concurrent creation allows exactly one writer', async () => {
  const responses = await Promise.all(Array.from({ length: 4 }, () =>
    fetch(url + 'team/concurrent', { method: 'PUT', headers, body })));
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 412, 412, 412]);
});

test('Imported HTML stays literal in fields and print', async () => {
  const page = await browser.newPage();
  try {
    page.setDefaultTimeout(6000);
    await page.goto(url + '#review');
    await page.getByRole('button', { name: 'Start a review', exact: true }).click();
    const data = blank();
    const text = '<img src="/unexpected" onerror="window.executed=1">';
    data.project = text;
    data.items.headers = { status: 'Follow up', owner: '<b>Owner</b>', note: text };
    const unexpected = [];
    page.on('request', request => {
      if (request.url().includes('/unexpected')) unexpected.push(request.url());
    });
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Open JSON', exact: true }).click();
    await (await chooser).setFiles({ name: 'review.json', mimeType: 'application/json', buffer: Buffer.from(serializeReview(data)) });
    await page.getByRole('heading', { name: text, exact: true }).waitFor();
    assert.equal(await page.locator('fieldset textarea').first().inputValue(), text);
    await page.emulateMedia({ media: 'print' });
    assert((await page.locator('body').innerText()).includes(text));
    assert.equal(await page.evaluate(() => window.executed), undefined);
    assert.equal(await page.locator('img[src="/unexpected"]').count(), 0);
    assert.deepEqual(unexpected, []);
  } finally { await page.context().close(); }
});
