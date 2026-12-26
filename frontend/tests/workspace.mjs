import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { chromium } from 'playwright-core';
import { blank, maxTopics, nextRelease, overdue, parseReview, serializeReview, summarize } from '../src/components/review.ts';

const require = createRequire(import.meta.url);

test('v3 reviews, dates, custom topics and legacy formats', () => {
  const draft = blank();
  const key = 'custom-' + randomUUID();
  draft.items[key] = { label: 'Design QA', owner: 'Anne', status: 'Follow up', due: '2026-05-17', note: 'Approved copy?' };
  assert.equal(overdue(draft.items[key], '2026-05-17'), false);
  assert.equal(overdue(draft.items[key], '2026-05-18'), true);
  const text = serializeReview(draft);
  assert.equal(JSON.parse(text).format, 'siteguard-review-v3');
  assert.deepEqual(parseReview(text), draft);
  for (const invalid of ['2026-02-29', 'not-a-date', '2026-13-12']) assert.throws(() => parseReview(text.replace('2026-05-17', invalid)));
  assert.throws(() => parseReview(text.replace(key, '__proto__')));
  assert.throws(() => parseReview(text.replace('review-v3', 'review-v1')));
  assert.throws(() => parseReview(text.replace('Design QA', ' ')));
  const next = nextRelease(draft);
  assert.equal(next.items[key].due, undefined);
  assert.equal(next.items[key].owner, 'Anne');
  assert.equal(next.items[key].label, 'Design QA');
  assert.equal(summarize(next).unreviewed, 7);
  for (let i = 0; i < maxTopics; i++) draft.items['custom-' + randomUUID()] = draft.items[key];
  assert.throws(() => parseReview(serializeReview(draft)));
});

test('real origin, two browsers, team conflict, offline reload and accessibility', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'siteguard-'));
  const key = randomUUID();
  const server = spawn(process.execPath, ['team/server.mjs'], {
    cwd: new URL('../../', import.meta.url),
    env: { ...process.env, SITEGUARD_DIST: 'frontend/node_modules/.team-dist', PORT: '0', HOST: '127.0.0.1', TEAM_KEY: key, DATA_DIR: dir },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  t.after(async () => { server.kill(); await rm(dir, { recursive: true, force: true }); });
  const [ready] = await once(server.stdout, 'data', { signal: AbortSignal.timeout(10000) });
  const port = Number(ready.toString().trim().split(' ').pop());
  const url = 'http://127.0.0.1:' + port + '/siteguard-scorecard/';
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const button = (page, name) => page.getByRole('button', { name, exact: true }).click();
  async function open() {
    const page = await browser.newPage({ viewport: { width: 390, height: 890 } });
    page.setDefaultTimeout(6000);
    await page.goto(url);
    await page.getByText('Team workspace', { exact: true }).click();
    await page.getByLabel('Workspace', { exact: true }).fill('demo');
    await page.getByLabel('Team key').fill(key);
    return page;
  }
  const demo = await browser.newPage();
  await demo.goto(url + '?example=compare');
  await demo.getByText(/Resolved/).first().waitFor({ timeout: 5000 });
  assert.equal(await demo.getByLabel('Project or release').inputValue(), 'Example · April');
  await demo.close();
  const a = await open();
  const b = await open();
  assert.equal((await fetch(url + 'team/demo')).status, 401);
  await button(a, 'Start a review');
  await a.getByLabel('Project or release').fill('Site refresh');
  await a.getByLabel('Custom topic').fill('Copy review');
  await button(a, 'Add topic');
  const row = a.locator('.rows fieldset').last();
  await row.locator('select').selectOption('Follow up');
  await row.locator('input[type=date]').fill('2020-03-30');
  await row.getByLabel('Owner').fill('Jordan');
  await row.locator('textarea').fill('Private detail');
  assert(await a.getByText('1 overdue', { exact: true }).isVisible());
  await button(a, 'Export follow-ups (1)');
  await a.getByLabel('GitHub repository').fill('example/website?draft');
  assert.equal(await a.getByText('Open GitHub issue draft').count(), 0);
  await a.getByLabel('GitHub repository').fill('example/website');
  const link = new URL(await a.getByText('Open GitHub issue draft').getAttribute('href'));
  assert.equal(link.origin + link.pathname, 'https://github.com/example/website/issues/new');
  assert.match(link.searchParams.get('body'), /Copy review.*Jordan.*2020-03-30/);
  assert.doesNotMatch(link.searchParams.get('body'), /Private detail/);
  await button(a, 'Close');
  const special = 'April & May #2 + café';
  await a.getByLabel('Project or release').fill(special);
  await button(a, 'Export follow-ups (1)');
  await a.getByLabel('GitHub repository').fill('example/site.docs');
  const encoded = new URL(await a.getByText('Open GitHub issue draft').getAttribute('href'));
  assert.equal(encoded.searchParams.get('title'), 'Follow-ups for ' + special);
  assert.deepEqual([...encoded.searchParams.keys()], ['title', 'body']);
  assert.equal(encoded.hash, '');
  await button(a, 'Close');
  await a.getByLabel('Project or release').fill('Site refresh');
  await a.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const violations = await a.evaluate(async () => (await window.axe.run()).violations
    .filter(v => ['serious', 'critical'].includes(v.impact)).map(v => [v.id, v.nodes[0].target]));
  assert.deepEqual(violations, []);
  assert(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  t.diagnostic('Mobile layout, accessibility, overdue custom item and GitHub draft privacy');
  async function share(page) {
    page.once('dialog', dialog => dialog.accept());
    await button(page, 'Share review');
  }
  await share(a);
  await a.getByText('Shared with the team.').waitFor();
  await button(b, 'Load team review');
  await b.getByText('Team copy loaded.').waitFor();
  assert.equal(await b.locator('.rows fieldset').last().getByLabel('Owner').inputValue(), 'Jordan');
  await b.getByLabel('Project or release').fill('A newer version');
  await share(b);
  await b.getByText('Shared with the team.').waitFor();
  await share(a);
  await a.getByText(/A newer copy exists/).waitFor();
  assert.equal(await a.getByLabel('Project or release').inputValue(), 'Site refresh');
  t.diagnostic('Shared workspace load, save and stale-write protection');
  await button(a, 'Local history');
  await button(a, 'Save snapshot');
  await a.waitForFunction(() => !!navigator.serviceWorker.controller);
  const cached = await a.evaluate(async () => (await Promise.all((await caches.keys()).map(async k =>
    (await (await caches.open(k)).keys()).map(request => request.url)))).flat());
  assert(cached.includes(url + 'index.html'));
  assert(!cached.some(href => href.includes('/team/')));
  await a.context().setOffline(true);
  await a.reload();
  await button(a, 'Local history');
  await button(a, 'Open');
  assert.equal(await a.getByLabel('Project or release').inputValue(), 'Site refresh');
  assert.equal(await a.locator('.rows fieldset').count(), 7);
  await button(a, 'Español');
  await a.getByText('Revisión manual', { exact: true }).first().waitFor();
  assert.equal(await row.getByLabel('Responsable').inputValue(), 'Jordan');
  await button(a, 'English');
  assert.equal(await row.locator('textarea').inputValue(), 'Private detail');
  t.diagnostic('Offline reload with local history and no cached team responses');
});
