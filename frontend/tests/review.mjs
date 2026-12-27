import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';

const base = 'https://siteguard.test/siteguard-scorecard/';
const dist = new URL('../node_modules/.review-dist/', import.meta.url);

function build(value) {
  const env = { ...process.env, PUBLIC_TEAM_MODE: 'false', ASTRO_TELEMETRY_DISABLED: '1' };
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
    await page.goto(base + '#review');
    assert.equal(await page.locator('.rows details').count(), 6);
    assert.equal(await page.locator('#url-input').count(), 0);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    return page;
  }

  const staticPage = await load(375, false);
  for (const row of await staticPage.locator('.rows details').all()) {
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
  const keptFocus = await page.getByRole('button', { name: 'Start a review' }).evaluate(async button => {
    button.click();
    await Promise.resolve();
    const topic = document.querySelector('aside form input');
    topic.focus();
    await new Promise(resolve => requestAnimationFrame(resolve));
    return document.activeElement === topic;
  });
  assert(keptFocus, 'Starting a review must not steal focus on the next frame');
  assert.equal(await page.getByText('Team workspace', { exact: true }).count(), 0);
  await page.setViewportSize({ width: 320, height: 920 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.equal(await page.locator('.rows select').evaluateAll(rows => rows.every(row => row.value === 'Unreviewed')), true);
  assert.equal(await page.getByText('86 / 100').count(), 0);
  await page.getByLabel('Project or release').fill('Release 7');
  await page.locator('.rows select').first().selectOption('Follow up');
  await page.locator('.rows select').last().selectOption('Reviewed');
  await page.locator('fieldset').getByLabel('Owner', { exact: true }).first().fill('Rae');
  const note = 'Review with team\n<example> & café';
  await page.locator('fieldset textarea').first().fill(note);
  assert.match(await page.locator('aside').innerText(), /1 to follow up · 4 unreviewed/);
  const downloaded = page.waitForEvent('download');
  await click('Save JSON');
  const buffer = await readFile(await (await downloaded).path());
  const data = JSON.parse(buffer);
  assert.equal(data.format, 'siteguard-review-v1');
  assert.deepEqual(data.items.headers, { status: 'Follow up', owner: 'Rae', note });
  page.once('dialog', d => d.dismiss());
  await click('Sample');
  assert.equal(await page.getByLabel('Project or release').inputValue(), 'Release 7');
  await click('I saved the JSON file');
  await click('Sample');
  const open = buffer => page.locator('.toolbar input[type=file]').setInputFiles({ name: 'review.json', mimeType: 'application/json', buffer });
  await open(buffer);
  await page.getByText('Release 7', { exact: true }).waitFor();
  assert.equal(await page.locator('fieldset textarea').first().inputValue(), note);
  assert.equal(await page.locator('fieldset').getByLabel('Owner', { exact: true }).first().inputValue(), 'Rae');
  assert.equal(await page.locator('.rows select').last().inputValue(), 'Reviewed');
  t.diagnostic('320px: blank review, progress and JSON round trip');

  await page.evaluate(() => {
    const read = File.prototype.text;
    File.prototype.text = async function () {
      File.prototype.text = read;
      const text = await read.call(this);
      await new Promise(resolve => { window.finishRead = resolve; });
      return text;
    };
  });
  await open(buffer);
  await page.waitForFunction(() => typeof window.finishRead === 'function');
  await page.getByLabel('Project or release').fill('Edited while opening');
  await page.evaluate(() => {
    window.finishRead();
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
  assert.equal(await page.getByLabel('Project or release').inputValue(), 'Edited while opening');
  t.diagnostic('Stale file read cannot replace newer edits');

  await page.getByLabel('Project or release').fill('Changed');
  page.once('dialog', dialog => dialog.dismiss());
  await click('Sample');
  for (const invalid of [Buffer.from('{'), Buffer.from('{}'), Buffer.alloc(262145), Buffer.from(JSON.stringify(data).replace('Follow up', 'Pass'))]) {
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
  assert.equal(await page.locator('.actions:visible').count(), 0);
  await page.emulateMedia({ media: 'screen' });
  const rows = page.locator('fieldset');
  const status = i => rows.nth(i).locator('select');
  const preview = page.locator('dialog[open]').getByLabel('Markdown preview');
  await status(1).selectOption('Not applicable');
  await page.getByLabel('Reason for exclusion').fill('No cookies in this release');
  await status(2).selectOption('Follow up');
  await rows.last().locator('textarea').fill('Private reviewed note');
  assert.equal(await page.locator('progress').getAttribute('max'), '5');
  assert.match(await page.locator('aside').innerText(), /1 not applicable/);
  await click('Export follow-ups (2)');
  const dialog = page.getByRole('dialog');
  assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  const simple = await preview.inputValue();
  assert.match(simple, /1\/5 reviewed · 2 unreviewed · 1 not applicable/);
  assert.match(simple, /- \[ \] Security headers .*Rae/);
  assert.match(simple, /- \[ \] Exposed files · Unassigned/);
  assert.doesNotMatch(simple, /cookies|Private|Review with team|Subdomain/);
  await page.locator('dialog[open]').getByLabel('Include follow-up notes').check();
  const detailed = await preview.inputValue();
  assert.match(detailed, /Review with team <example> & café/);
  assert.doesNotMatch(detailed, /Private|cookies/);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    configurable: true, value: { writeText: async text => { window.copiedText = text; } },
  }));
  await click('Copy Markdown');
  await dialog.getByText('Markdown copied.').waitFor();
  assert.equal(await page.evaluate(() => window.copiedText), detailed);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await click('Copy Markdown');
  await dialog.getByText(/Clipboard unavailable/).waitFor();
  const md = page.waitForEvent('download');
  await click('Download .md');
  assert.equal(await readFile(await (await md).path(), 'utf8'), detailed);
  await page.keyboard.press('Escape');
  await click('Export follow-ups (2)');
  assert.equal(await preview.inputValue(), simple);
  await click('Close');
  assert(await page.getByText(/Unsaved changes/).isVisible());
  t.diagnostic('Follow-ups only, notes opt-in, clipboard success and failure, Markdown download');

  const v2 = page.waitForEvent('download');
  await click('Save JSON');
  const saved = await readFile(await (await v2).path());
  assert.equal(JSON.parse(saved).format, 'siteguard-review-v2');
  await click('I saved the JSON file');
  await click('Sample');
  await open(saved);
  await page.getByLabel('Reason for exclusion').waitFor();
  assert.equal(await page.getByLabel('Reason for exclusion').inputValue(), 'No cookies in this release');
  await page.emulateMedia({ media: 'print' });
  assert.match(await rows.nth(1).innerText(), /Not applicable.*No cookies/s);
  await page.emulateMedia({ media: 'screen' });
  for (const select of await rows.locator('select').all()) await select.selectOption('Not applicable');
  assert.equal(await page.locator('progress').count(), 0);
  assert(await page.getByText('No applicable topics').isVisible());
  await click('Export follow-ups (0)');
  assert(await dialog.getByText(/No follow-ups yet/).isVisible());
  await click('Close');
  t.diagnostic('Version 2 JSON, exclusion reasons in print, no false completion with six exclusions');

  page.once('dialog', prompt => prompt.dismiss());
  await click('Start next release');
  assert.equal(await status(0).inputValue(), 'Not applicable');
  page.once('dialog', prompt => prompt.accept());
  await click('Start next release');
  assert.equal(await page.getByLabel('Project or release').inputValue(), '');
  assert.equal(await page.locator('fieldset').getByLabel('Owner', { exact: true }).first().inputValue(), 'Rae');
  assert(await rows.locator('select').evaluateAll(all => all.every(el => el.value === 'Unreviewed')));
  assert(await rows.locator('textarea').evaluateAll(all => all.every(el => el.value === '')));
  assert(await page.getByText(/Unsaved changes/).isVisible());
  t.diagnostic('Next release confirms before replacing a draft and carries over only owners');
  assert.equal(await page.evaluate(() => Object.keys(localStorage).length), 0);
  await click('Stop comparing');
  await page.getByLabel('Project or release').fill('Spring');
  await status(0).selectOption('Follow up');
  await status(1).selectOption('Reviewed');
  await status(2).selectOption('Follow up');
  await click('Local history');
  await click('Save snapshot');
  await page.getByText('Snapshot saved on this device.').waitFor();
  await page.reload();
  await click('Local history');
  await click('Open');
  assert.equal(await page.getByLabel('Project or release').inputValue(), 'Spring');
  await page.getByLabel('Project or release').fill('Summer');
  await status(0).selectOption('Reviewed');
  await status(1).selectOption('Follow up');
  await status(2).selectOption('Not applicable');
  await click('Local history');
  await click('Compare');
  const changes = page.getByRole('region', { name: 'Release comparison' });
  assert.match(await changes.innerText(), /Spring → Summer/);
  for (const label of ['Resolved', 'Reopened', 'Excluded']) assert(await changes.getByText(label, { exact: true }).isVisible());
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await click('Stop comparing');
  await page.getByText('PDF report settings').click();
  await page.getByText('Report branding', { exact: true }).click();
  await page.getByLabel('Organization').fill('Example Studio');
  await page.getByLabel('Prepared by').fill('Jordan');
  await page.getByLabel('Executive summary').fill('One remaining action.');
  await page.emulateMedia({ media: 'print' });
  assert.match(await page.locator('.brand').innerText(), /Example Studio.*Jordan/s);
  assert.match(await page.locator('.print-summary').innerText(), /One remaining action.*20%/s);
  await page.emulateMedia({ media: 'screen' });
  await click('Local history');
  page.once('dialog', prompt => prompt.accept());
  await click('Delete');
  assert.equal(await page.evaluate(() => Object.keys(localStorage).length), 0);
  assert.equal(await page.getByLabel('Project or release').inputValue(), 'Summer');
  t.diagnostic('Opt-in snapshots, reload, restore, comparison, exclusions, PDF metadata and deletion');
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  t.diagnostic('Discard cancelled, invalid imports preserved edits, print view and request isolation checked');
});
