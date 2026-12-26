import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';

const base = 'https://siteguard.test/siteguard-scorecard/';
const dist = new URL('../node_modules/.review-dist/', import.meta.url);

function build(value) {
  const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' };
  if (value === undefined) delete env.PUBLIC_WORKER_URL;
  else env.PUBLIC_WORKER_URL = value;
  execFileSync(process.execPath, [process.env.npm_execpath, 'run', 'build', '--', '--outDir', './node_modules/.review-dist'], { env });
  return readFile(new URL('index.html', dist), 'utf8');
}

test('production builds handle configured, blank and missing Worker URLs', async () => {
  const configured = await build('https://worker.example');
  assert.match(configured, /https:\/\/worker\.example/);
  assert.match(configured, /Website scanner/);
  for (const value of ['', '   ', undefined]) {
    const html = await build(value);
    assert.match(html, /store\.example/);
    assert.doesNotMatch(html, /Website scanner|localhost:8787/);
  }
});

test('static review at the Pages base path', async t => {
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const requests = [];
  const errors = [];
  async function load(width, javaScriptEnabled = true) {
    const page = await browser.newPage({ viewport: { width, height: 960 }, javaScriptEnabled });
    page.setDefaultTimeout(8000);
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const request = route.request();
      if (request.method() !== 'GET' || !request.url().startsWith(base)) {
        requests.push(request.url());
        return route.abort();
      }
      const asset = request.url().slice(base.length) || 'index.html';
      return route.fulfill({ path: new URL(asset, dist).pathname });
    });
    await page.goto(base);
    assert.equal(await page.locator('details').count(), 6);
    assert.equal(await page.locator('#url-input').count(), 0);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    return page;
  }

  const staticPage = await load(375, false);
  for (const row of await staticPage.locator('details').all()) {
    await row.locator('summary').press('Enter');
    assert(await row.locator('p').isVisible());
    await row.locator('summary').press('Space');
    assert(await row.locator('p').isHidden());
  }
  await staticPage.emulateMedia({ media: 'print' });
  assert.equal(await staticPage.locator('.paper:visible').count(), 6);
  await staticPage.close();
  t.diagnostic('375px without JS: six keyboard disclosures and six printed notes');

  const page = await load(1280);
  const click = name => page.getByRole('button', { name, exact: true }).click();
  await click('Start a review');
  await page.setViewportSize({ width: 320, height: 920 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.equal(await page.locator('select').evaluateAll(rows => rows.every(row => row.value === 'Unreviewed')), true);
  assert.equal(await page.getByText('86 / 100').count(), 0);
  await page.getByLabel('Project or release').fill('Release 7');
  await page.locator('select').first().selectOption('Follow up');
  await page.locator('select').last().selectOption('Reviewed');
  await page.getByLabel('Owner').first().fill('Rae');
  const note = 'Review with team\n<example> & café';
  await page.locator('textarea').first().fill(note);
  assert.match(await page.locator('aside').innerText(), /1 to follow up · 4 unreviewed/);
  const downloaded = page.waitForEvent('download');
  await click('Save JSON');
  const buffer = await readFile(await (await downloaded).path());
  const data = JSON.parse(buffer);
  assert.deepEqual(data.items.headers, { status: 'Follow up', owner: 'Rae', note });
  await click('Sample');
  const open = buffer => page.locator('input[type=file]').setInputFiles({ name: 'review.json', mimeType: 'application/json', buffer });
  await open(buffer);
  await page.getByText('Release 7', { exact: true }).waitFor();
  assert.equal(await page.locator('textarea').first().inputValue(), note);
  assert.equal(await page.getByLabel('Owner').first().inputValue(), 'Rae');
  assert.equal(await page.locator('select').last().inputValue(), 'Reviewed');
  t.diagnostic('320px: blank review, progress and JSON round trip');

  await page.getByLabel('Project or release').fill('Changed');
  page.once('dialog', dialog => dialog.dismiss());
  await click('Sample');
  for (const invalid of [Buffer.from('{'), Buffer.from('{}'), Buffer.alloc(65537), Buffer.from(JSON.stringify(data).replace('Follow up', 'Pass'))]) {
    await page.getByLabel('Project or release').fill('Changed again');
    await page.getByLabel('Project or release').fill('Changed');
    await page.getByRole('alert').waitFor({ state: 'hidden' });
    await open(invalid);
    await page.getByRole('alert').waitFor();
    assert.equal(await page.getByLabel('Project or release').inputValue(), 'Changed');
  }
  await page.emulateMedia({ media: 'print' });
  assert.equal(await page.locator('fieldset .paper:visible').count(), 6);
  assert((await page.locator('.paper').first().innerText()).includes(note));
  assert(await page.locator('.actions').isHidden());
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  t.diagnostic('Discard cancelled, invalid imports preserved edits, print view and request isolation checked');
});
