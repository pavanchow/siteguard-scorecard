import assert from 'node:assert/strict';
import { test } from 'node:test';
import { preview } from 'astro';
import { chromium, firefox } from 'playwright-core';
import { startSites } from './server.mjs';

const button = (page, name) => page.getByRole('button', { name, exact: true });

async function exercise(page, site) {
  await page.goto(site.url, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.title(), site.name);
  switch (site.name) {
    case 'City Ledger':
      assert.equal(await page.locator('aside').count(), 3);
      return page.locator('aside').last().innerText();
    case 'Trail Maps': {
      const ad = page.locator('aside');
      assert.equal(await ad.evaluate(el => getComputedStyle(el).position), 'fixed');
      const text = await ad.innerText();
      await button(page, 'Hide ad').click();
      assert.equal(await ad.count(), 0);
      return text;
    }
    case 'Market Box':
      await button(page, 'Next offer').click();
      return page.getByText(/Pears/).innerText();
    case 'Sunday Post': {
      await button(page, 'Subscribe').click();
      const text = await page.getByRole('dialog').innerText();
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor({ state: 'hidden' });
      return text;
    }
    case 'River Cinema': {
      const opened = page.waitForEvent('popup');
      await button(page, 'View tickets').click();
      const popup = await opened;
      const text = await popup.getByText(/Row C/).innerText();
      await popup.close();
      return text;
    }
    case 'Station Journal':
    case 'Local Festival': {
      if (site.name === 'Local Festival') await button(page, 'Dismiss').click();
      const moved = page.waitForResponse(r => r.url() === site.url + 'moved');
      await page.getByRole('link').click();
      assert.equal((await moved).status(), 302);
      await page.waitForURL(site.url + 'edition');
      if (site.name === 'Station Journal') return page.getByText(/Gallery opens/).innerText();
      return page.getByText(/Main stage/).innerText();
    }
    case 'Green Line':
      await button(page, 'See departures').click();
      await page.waitForURL(site.url + 'timetable');
      return page.getByText(/Next train/).innerText();
    case 'Harbor Weather':
      await page.getByText('Loading…').waitFor();
      return page.getByText('High tide at noon').innerText();
    case 'Orchard Studio': {
      const image = page.getByRole('img');
      await image.evaluate(el => el.decode());
      assert.equal(await image.evaluate(el => el.naturalWidth), 220);
      return image.getAttribute('alt');
    }
    default: throw new Error('Missing demo interaction');
  }
}

test('SiteGuard manual review alongside ten local demo sites', async t => {
  const { demos, close } = await startSites();
  t.after(close);
  assert.equal(new Set(demos.map(d => d.url)).size, 10);
  const app = await preview({ outDir: './node_modules/.sites-dist', logLevel: 'silent', server: { host: '127.0.0.1', port: 0 } });
  t.after(() => app.stop());
  const url = 'http://127.0.0.1:' + app.port + '/siteguard-scorecard/';
  const browser = process.env.MATRIX_BROWSER === 'firefox' ? await firefox.launch() : await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());

  for (const [index, site] of demos.entries()) {
    const width = [320, 390, 768, 1024, 1280][index % 5];
    await t.test(site.name + ' · ' + site.scenario + ' · ' + width + 'px', async tc => {
      const context = await browser.newContext({ viewport: { width, height: 670 }, serviceWorkers: 'block' });
      tc.after(() => context.close());
      context.setDefaultTimeout(6000);
      const errors = [];
      context.on('weberror', event => errors.push(event.error().message));
      await context.route('**/*', route => {
        const target = route.request().url();
        if (target.startsWith(site.url) || target.startsWith(url)) return route.continue();
        errors.push(target);
        return route.abort();
      });
      const board = await context.newPage();
      await board.goto(url + '#review');
      await button(board, 'Start a review').click();
      const project = board.getByLabel('Project or release');
      await project.fill(site.name);
      await board.getByLabel('Custom topic').fill(site.scenario);
      await button(board, 'Add topic').click();
      const row = board.locator('fieldset').last();
      await row.locator('select').selectOption('Follow up');
      await row.getByLabel('Owner').fill('Rae');
      const notes = row.locator('textarea');
      await notes.fill('In progress');
      const demo = await context.newPage();
      const observation = await exercise(demo, site);
      assert.ok(observation);
      await board.bringToFront();
      assert.equal(await project.inputValue(), site.name);
      assert.equal(await notes.inputValue(), 'In progress');
      await notes.fill(observation);
      const trigger = button(board, 'Export follow-ups (1)');
      await trigger.click();
      await demo.bringToFront();
      await demo.close();
      await board.bringToFront();
      const markdown = board.locator('dialog[open]').getByLabel('Markdown preview');
      assert.equal((await markdown.inputValue()).includes(observation), false);
      await board.locator('dialog[open]').getByLabel('Include follow-up notes').check();
      assert((await markdown.inputValue()).includes(observation.replace(/\s+/g, ' ')));
      assert(await board.getByRole('dialog').evaluate(el => el.scrollWidth <= el.clientWidth));
      await board.keyboard.press('Escape');
      assert(await trigger.evaluate(el => el === document.activeElement));
      assert(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await button(board, 'Local history').click();
      await button(board, 'Save snapshot').click();
      await board.reload();
      await button(board, 'Local history').click();
      await button(board, 'Open').click();
      assert.equal(await project.inputValue(), site.name);
      assert.equal(await notes.inputValue(), observation);
      assert.equal(await row.getByLabel('Owner').inputValue(), 'Rae');
      assert.deepEqual(errors, []);
    });
  }

  await t.test('History reflects saves and deletions in another tab without replacing drafts', async tc => {
    const context = await browser.newContext();
    tc.after(() => context.close());
    context.setDefaultTimeout(4000);
    const [a, b] = await Promise.all([context.newPage(), context.newPage()]);
    for (const [page, site] of [[a, demos[0]], [b, demos[1]]]) {
      await page.goto(url + '#review');
      await button(page, 'Start a review').click();
      await page.getByLabel('Project or release').fill(site.name);
      await button(page, 'Local history').click();
    }
    await button(a, 'Save snapshot').click();
    const copy = b.locator('.release-panel .entry').getByText(demos[0].name, { exact: true });
    const trend = b.locator('.trend').getByText(demos[0].name, { exact: true });
    await copy.waitFor();
    assert.equal(await trend.count(), 1);
    assert(await b.getByText('History updated in another tab.').isVisible());
    const reader = await context.newPage();
    await reader.goto(url + '#review');
    await button(reader, 'Local history').click();
    await button(reader, 'Open').click();
    assert.equal(await reader.getByText(/Unsaved changes/).count(), 0);
    assert.equal(await button(reader, 'Local history').getAttribute('aria-expanded'), 'false');
    a.once('dialog', d => d.accept());
    await button(a, 'Delete').click();
    await copy.waitFor({ state: 'detached' });
    assert.equal(await trend.count(), 0);
    await reader.getByText(/Unsaved changes/).waitFor();
    await a.getByText(/Unsaved changes/).waitFor();
    reader.once('dialog', d => d.dismiss());
    await button(reader, 'Sample').click();
    assert.equal(await reader.getByLabel('Project or release').inputValue(), demos[0].name);
    assert.equal(await b.getByLabel('Project or release').inputValue(), demos[1].name);
    assert(await b.getByText(/Unsaved changes/).isVisible());
  });
});
