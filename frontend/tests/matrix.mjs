import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { preview } from 'astro';
import { chromium, devices, firefox } from 'playwright-core';
import { launchSafari } from './safari.mjs';

const engine = process.env.MATRIX_BROWSER || 'chrome';
const safari = engine === 'safari';
let server, browser;
before(async () => {
  server = await preview({ outDir: './node_modules/.matrix-dist', logLevel: 'silent', server: { host: '127.0.0.1', port: 0 } });
  if (safari) browser = await launchSafari('http://127.0.0.1:' + server.port + '/siteguard-scorecard/');
  else if (engine === 'firefox') browser = await firefox.launch();
  else if (engine === 'chrome' || engine === 'android-emulated') browser = await chromium.launch({ channel: 'chrome' });
  else throw new Error('Unknown test browser: ' + engine);
  console.log(engine, browser.version());
});
after(async () => {
  await browser?.close();
  await server?.stop();
});

function check(name, run, route = '#review') {
  test(name, async t => {
    const page = safari ? await browser.newPage({ route }) : await browser.newPage({ ...(engine === 'android-emulated' ? devices['Pixel 7'] : {}), serviceWorkers: 'block' });
    const errors = [];
    if (!safari) {
      t.after(() => page.context().close());
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(5000);
      await page.goto('http://127.0.0.1:' + server.port + '/siteguard-scorecard/' + route);
      await page.locator('astro-island:not([ssr])').first().waitFor({ state: 'attached' });
    }
    if (route === '#review') await click(page, 'Start a review');
    await run(page);
    assert.deepEqual(safari ? await page.errors() : errors, []);
  });
}

const click = (page, name) => page.getByRole('button', { name, exact: true }).click();
const project = page => page.getByLabel('Project or release');
const rows = page => page.locator('.rows fieldset');
const custom = 'custom-a886bcd7-e355-48b7-b584-c33c5729a234';
const item = (status = 'Unreviewed', owner = '', note = '') => ({ status, owner, note });
function review() {
  return { format: 'siteguard-review-v3', project: 'April', items: {
    headers: item(), cookies: item(), files: item(), tls: item(), mixed: item(), domains: item(),
  } };
}

async function upload(page, data, action = 'Open JSON') {
  if (safari) return page.upload(action, data);
  const chooser = page.waitForEvent('filechooser');
  await click(page, action);
  await (await chooser).setFiles({ name: 'review.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
}
async function open(page, data) {
  await upload(page, data);
  await page.getByRole('heading', { name: data.project, exact: true }).waitFor();
}
async function save(page) {
  if (safari) return page.save();
  const downloaded = page.waitForEvent('download');
  await click(page, 'Save JSON');
  return JSON.parse(await readFile(await (await downloaded).path(), 'utf8'));
}

for (const [locale, label, prior] of [
  ['en', 'security HEADERS'], ['en', ' Cookie flags '], ['en', 'TLS configuration'],
  ['es', 'Cabeceras de seguridad'], ['es', 'CONFIGURACIÓN TLS'], ['es', 'Contenido mixto'],
  ['en', 'copy', 'Copy'], ['en', 'Cafe\u0301', 'Café'], ['es', '  DISEÑO ', 'Diseño'], ['es', 'Review   UI', 'Review UI'],
]) check('Duplicate topics · ' + label, async page => {
  const add = async value => {
    await page.getByLabel(locale === 'es' ? 'Tema personalizado' : 'Custom topic').fill(value);
    await click(page, locale === 'es' ? 'Añadir tema' : 'Add topic');
  };
  if (locale === 'es') await click(page, 'Español');
  if (prior) await add(prior);
  await add(label);
  assert.equal(await rows(page).count(), prior ? 7 : 6);
  assert(await page.getByRole('alert').isVisible());
});

for (const date of ['0001-01-01', '0099-12-31', '1600-02-29', '1900-02-28', '2000-02-29',
  '2024-02-29', '2026-12-31', '2038-01-19', '2400-02-29', '9999-12-31']) {
  check('Date round trip · ' + date, async page => {
    const data = review();
    data.items.headers = { ...item('Follow up'), due: date };
    await open(page, data);
    assert.equal(await rows(page).first().locator('input[type=date]').inputValue(), date);
    assert.deepEqual(await save(page), data);
  });
}

for (const [name, change] of [
  ['year zero', d => d.items.headers.due = '0000-01-01'],
  ['non-leap year', d => d.items.headers.due = '1900-02-29'],
  ['April 31', d => d.items.headers.due = '2026-04-31'],
  ['date without follow-up', d => d.items.headers.status = 'Reviewed'],
  ['oversized project', d => d.project = 'A'.repeat(101)],
  ['multi-line owner', d => d.items.headers.owner = 'A\nB'],
  ['missing topic', d => delete d.items.files],
  ['unknown version', d => d.format = 'siteguard-review-v4'],
  ['malformed custom ID', d => d.items['custom-' + '-'.repeat(36)] = { ...item(), label: 'New' }],
  ['blank custom label', d => d.items[custom] = { ...item(), label: '  ' }],
]) check('Invalid import · ' + name, async page => {
  const data = review();
  data.items.headers = { ...item('Follow up'), due: '2026-02-01' };
  change(data);
  await upload(page, data);
  await page.getByRole('alert').waitFor();
  assert.equal(await project(page).inputValue(), '');
  assert(await page.getByRole('alert').isVisible());
});

for (const [name, from, to] of [
  ['Resolved', 'Follow up', 'Reviewed'], ['Reopened', 'Reviewed', 'Follow up'],
  ['Excluded', 'Reviewed', 'Not applicable'], ['Reset', 'Not applicable', 'Unreviewed'],
  ['New follow-up', 'Unreviewed', 'Follow up'], ['Still open', 'Follow up', 'Follow up'],
  ['Added', null, 'Reviewed'], ['Removed', 'Reviewed', null],
  ['Edited', 'Reviewed', 'Reviewed'], ['Changed', 'Not applicable', 'Reviewed'],
]) check('Compare · ' + name, async page => {
  const before = review(), after = review();
  before.project = 'March';
  if (from) before.items[custom] = { ...item(from), label: 'Copy' };
  if (to) after.items[custom] = { ...item(to), label: name === 'Edited' ? 'Editorial' : 'Copy' };
  await open(page, after);
  await upload(page, before, 'Compare JSON');
  const diff = page.locator('.comparison');
  await diff.waitFor();
  assert(await diff.getByText(name, { exact: true }).isVisible(), await diff.innerText());
  if (name === 'Edited') assert.match(await diff.innerText(), /Copy.*Editorial/s);
});

for (const [width, height] of [[320,568],[360,740],[375,667],[390,844],[412,915],[640,360],[720,480],[721,540],[768,1024],[1280,720]]) {
  check('Layout · ' + width + 'x' + height, async page => {
    await page.setViewportSize({ width, height });
    const data = review();
    data.project = 'W'.repeat(100);
    data.items[custom] = { ...item('Follow up', 'W'.repeat(60)), label: 'W'.repeat(90), due: '2027-01-01' };
    await open(page, data);
    await page.getByText('Follow-up queue (1)').click();
    await click(page, 'Español');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.locator('.rows fieldset').last().locator('select').focus();
    assert(await page.evaluate(() => document.activeElement.getBoundingClientRect().bottom <= innerHeight));
  });
}

for (const [query, expected] of [
  ['rae', 2], ['  SAM ', 1], ['cookies', 0], ['cookie', 1], ['headers', 1],
  ['コピー', 1], ['Design', 1], ['Élodie', 1], ['nobody', 0], ['', 4],
]) check('Queue · ' + JSON.stringify(query), async page => {
  const data = review();
  data.items.headers = item('Follow up', 'Rae');
  data.items.cookies = item('Follow up', 'Sam');
  data.items.mixed = item('Follow up', 'Élodie');
  data.items[custom] = { ...item('Follow up', 'Rae'), label: 'Design コピー' };
  data.items.tls = item('Reviewed', 'Rae');
  await open(page, data);
  await page.getByText('Follow-up queue (4)').click();
  const search = page.getByLabel('Find by topic or owner');
  await search.fill(query);
  assert.equal(await page.getByRole('button', { name: /Go to topic/ }).count(), expected);
  if (query === 'Design') {
    await search.fill('Design   コピー');
    assert.equal(await page.getByRole('button', { name: /Go to topic/ }).count(), 1, 'Equivalent spacing');
  }
  if (query === 'Élodie') {
    await search.fill('E\u0301lodie');
    assert.equal(await page.getByRole('button', { name: /Go to topic/ }).count(), 1, 'Equivalent accent input');
  }
  assert.equal(await rows(page).count(), 7);
});

for (const text of ['R&D', 'Mañana', '新着', '🔥', 'C#', 'v1.0 + v2.0', '100%', 'Q?A', 'Sam / Alex', 'Café ☕']) {
  check('Draft link · ' + text, async page => {
    await project(page).fill(text);
    const row = rows(page).first();
    await row.locator('select').selectOption('Follow up');
    await row.locator('textarea').fill('Confidential ' + text);
    await click(page, 'Export follow-ups (1)');
    await page.locator('dialog[open]').getByLabel('GitHub repository').fill('example/demo');
    const url = new URL(await page.getByText('Open GitHub issue draft').getAttribute('href'));
    assert.equal(url.searchParams.get('title'), 'Follow-ups for ' + text);
    assert.doesNotMatch(url.searchParams.get('body'), /Confidential/);
    assert.equal(url.hash, '');
    assert.deepEqual([...url.searchParams.keys()], ['title', 'body']);
  });
}

for (const [index, count] of [0,1,2,3,5,6,10,12,23,24].entries()) {
  check('Print · ' + (count + 6) + ' topics', async page => {
    const data = review();
    for (let i = 0; i < count; i++) {
      data.items[custom.slice(0, -2) + String(i).padStart(2, '0')] = { ...item('Follow up', 'Sam', 'Private task'), label: 'Task ' + i };
    }
    data.items.headers = item('Not applicable', 'Rae', 'Private reason');
    await open(page, data);
    await page.getByText('PDF report settings').click();
    await page.getByLabel('Executive summary').fill('Public overview');
    if (index % 2) await page.getByLabel('Omit topic notes and exclusion reasons').check();
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.evaluate(() => Array.from(document.querySelectorAll('fieldset .paper')).filter(el => el.getClientRects().length).length), count + 6);
    const body = await page.locator('body').innerText();
    assert(body.includes('Public overview'));
    assert.equal(body.includes('Private'), index % 2 === 0);
  });
}

for (const [index, length] of [1,2,3,9,59,60,89,90,99,100].entries()) {
  check('Snapshot · project length ' + length, async page => {
    const name = 'A'.repeat(length);
    await project(page).fill(name);
    await rows(page).nth(index % 6).locator('textarea').fill('N'.repeat(1000));
    await click(page, 'Local history');
    await click(page, 'Save snapshot');
    await page.reload();
    await click(page, 'Local history');
    await click(page, 'Open');
    assert.equal(await project(page).inputValue(), name);
    assert.equal(await rows(page).nth(index % 6).locator('textarea').inputValue(), 'N'.repeat(1000));
  });
}

for (const [index, status] of ['Reviewed','Not applicable','Unreviewed','Follow up','Reviewed'].entries()) {
  for (const carry of [false,true]) check('Next release · ' + index + ' ' + status + ' carry=' + carry, async page => {
    const data = review();
    data.items.headers = { ...item('Follow up','Rae','Pending'), due: '2028-02-29' };
    data.items[custom] = { ...item(status,'Sam','Current'), label: 'Custom' };
    if (index === 4) data.items[custom].owner = '';
    await open(page, data);
    if (carry) await page.getByLabel('Carry open follow-ups into next release').check();
    if (!safari) page.once('dialog', d => d.accept());
    await click(page, 'Start next release');
    if (safari) await page.request('/alert/accept', {});
    const next = await save(page);
    assert.equal(next.project, '');
    assert.deepEqual(next.items.headers, carry ? data.items.headers : item('Unreviewed','Rae'));
    assert.deepEqual(next.items[custom], carry && status === 'Follow up' ? data.items[custom] :
      { ...item('Unreviewed', data.items[custom].owner), label: 'Custom' });
  });
}

const dates = JSON.parse(await readFile(new URL('./wpt/dates.json', import.meta.url), 'utf8'));
for (const [value, expected] of dates) check('WPT date · ' + value, async page => {
  const data = review();
  data.items.headers = { ...item('Follow up'), due: value };
  await upload(page, data);
  if (expected) {
    await page.getByRole('heading', { name: 'April' }).waitFor();
  } else {
    await page.getByRole('alert').waitFor();
    assert.equal(await project(page).inputValue(), '');
    await rows(page).first().locator('select').selectOption('Follow up');
  }
  const field = rows(page).first().locator('input[type=date]');
  assert.equal(await field.inputValue(), expected);
  assert.equal(await field.evaluate((el, date) => {
    el.value = date;
    return el.value;
  }, value), expected);
});

check('WPT dialog · restore focus after modal blur', async page => {
  const trigger = page.getByRole('button', { name: 'Export follow-ups (0)' });
  await trigger.focus();
  await trigger.press('Enter');
  const modal = page.getByRole('dialog');
  await modal.waitFor();
  assert(await modal.evaluate(el => {
    document.activeElement.blur();
    const blurred = document.activeElement === document.body;
    el.close();
    return blurred;
  }));
  assert(await trigger.evaluate(el => el === document.activeElement));
});

for (const [language, title] of [['Français', 'Revue manuelle'], ['Português', 'Revisão manual']]) {
  check('Language · ' + language, async page => {
    await project(page).fill('Café');
    await click(page, language);
    assert.equal(await page.locator('.toolbar .eyebrow').innerText().then(s => s.toLowerCase()), title.toLowerCase());
    await click(page, 'English');
    assert.equal(await project(page).inputValue(), 'Café');
  });
}
for (const width of [320, 1024]) check('Light theme · ' + width, async page => {
  await page.setViewportSize({ width, height: 760 });
  await click(page, 'Light theme');
  assert(await page.evaluate(() => getComputedStyle(document.body).backgroundColor === 'rgb(244, 247, 251)' && document.documentElement.scrollWidth <= innerWidth));
  await click(page, 'Dark theme');
  assert(await page.evaluate(() => !document.documentElement.classList.contains('light')));
});
for (const [starter, count] of [['Core checklist', 6], ['Open-source release', 8], ['Store launch', 8]]) {
  check('Starter · ' + starter, async page => {
    await click(page, 'Sample');
    await click(page, starter);
    assert.equal(await rows(page).count(), count);
    await click(page, 'Next unreviewed topic');
    assert(await page.evaluate(() => document.activeElement.id === 'headers'));
  });
}
for (const count of [0, 3, 6]) check('Trend · ' + count, async page => {
  const data = review();
  Object.values(data.items).slice(0, count).forEach(row => row.status = 'Reviewed');
  await open(page, data);
  await click(page, 'Local history');
  await click(page, 'Save snapshot');
  await page.getByText('Completion trends').click();
  assert((await page.locator('.trend').innerText()).includes((count / 6 * 100) + '% (' + count + '/6)'));
  await page.getByLabel('Filter snapshot names').fill('unrelated');
  assert.equal(await page.locator('.trend').count(), 0);
});

for (const [starter, expected] of [
  ['Store launch', ['Paiement', 'E-mails de commande']],
  ['Open-source release', ['Notes de version', 'Guide d’installation']],
]) check('Starter comparison · ' + starter, async page => {
  await click(page, 'Sample');
  await click(page, starter);
  await click(page, 'Local history');
  await click(page, 'Save snapshot');
  await click(page, 'Sample');
  await click(page, starter);
  await click(page, 'Compare');
  assert.match(await page.locator('.comparison').innerText(), /No changes or open follow-ups/);
  await rows(page).nth(6).locator('select').selectOption('Follow up');
  await click(page, 'Français');
  for (const [i, name] of expected.entries()) {
    assert.equal(await rows(page).nth(6 + i).locator('legend').innerText(), name);
  }
  assert((await page.locator('.comparison').innerText()).includes(expected[0]));
  await page.getByText('File de suivi (1)').click();
  assert.equal(await page.locator('.report-options[open] .entry strong').innerText(), expected[0]);
  await click(page, 'Exporter les suivis (1)');
  assert((await page.locator('dialog[open] textarea').inputValue()).includes(expected[0]));
});

function health(name, run) {
  check('Health · ' + name, async page => {
    await page.locator('.hp-hero + .hp-line button').click();
    await page.locator('.hp-paper').waitFor();
    await run(page);
  }, '');
}

for (const [index, lang] of ['en','es','fr','pt-BR','de','hi','te','ja','ar'].entries()) {
  health('375px ' + lang, async page => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.locator('.hp-hero select').selectOption(String(index));
    assert.equal(await page.locator('.hp').getAttribute('lang'), lang);
    assert.equal(await page.locator('.hp').getAttribute('dir'), lang === 'ar' ? 'rtl' : 'ltr');
    assert.equal(await page.locator('.hp-paper section').count(), 3);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  });
}

for (const [field, label] of [['summary','Client summary · included in PDF and Markdown'], ['branding','Organization']]) {
  health('protect unsaved ' + field + ' after saving plan', async page => {
    await page.getByText('Agency branding · PDF').click();
    await page.getByLabel(label).fill('Example Client');
    await click(page, 'Save locally');
    await page.evaluate(() => { window.confirm = () => { window.prompted = true; return false; }; });
    await click(page, 'Clear view');
    assert(await page.evaluate(() => window.prompted));
    assert.match(await page.locator('.hp-paper').innerText(), /Example Client/);
  });
}

health('CSV marks fictional data and omits private fields', async page => {
  await page.locator('.hp-task input[maxlength="60"]').first().fill('Example Owner');
  await page.locator('.hp-task input[type=date]').first().fill('2030-05-07');
  await page.evaluate(() => {
    HTMLAnchorElement.prototype.click = async function () {
      window.csv = await (await fetch(this.href)).text();
    };
  });
  await click(page, 'CSV');
  for (let i = 0; i < 50 && !await page.evaluate(() => window.csv); i++) await new Promise(r => setTimeout(r, 40));
  const text = await page.evaluate(() => window.csv);
  assert.match(text, /Fictional example/);
  assert.doesNotMatch(text, /Example Owner|2030-05-07|Maple Studio/);
  assert.equal(text.trim().split('\n').length, 4);
});

health('print only the selected report', async page => {
  await page.locator('.hp-task input[maxlength="60"]').first().fill('Example Owner');
  await page.emulateMedia({ media: 'print' });
  const text = await page.locator('body').innerText();
  assert.match(text, /82\/100/);
  assert.doesNotMatch(text, /Example Owner|store\.example|86 \/ 100/);
});

health('transfer three tasks with consent', async page => {
  await page.locator('.hp-task input[maxlength="60"]').first().fill('Example Owner');
  await page.getByLabel('Include names and dates').check();
  await click(page, 'Send open tasks to Review Board (3)');
  await page.locator('#review fieldset').first().waitFor();
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('#review fieldset select')].filter(n => n.value === 'Follow up').length), 3);
  assert.equal(await page.locator('#cookies').evaluate(el => el.closest('fieldset').querySelector('input').value), 'Example Owner');
});

for (const action of ['delete','expire']) health('remove comparison on ' + action, async page => {
  await click(page, 'Save locally');
  await page.locator('.hp-hero + .hp-line button').click();
  await page.locator('.hp-box summary').nth(1).click();
  await click(page, 'Compare');
  assert.match(await page.locator('.hp-paper').innerText(), /Compare/);
  if (action === 'delete') await page.evaluate(() => localStorage.removeItem('siteguard:health:v1'));
  else await page.evaluate(() => {
    const key = 'siteguard:health:v1';
    const entries = JSON.parse(localStorage.getItem(key));
    entries[0].expires = Date.now() - 1;
    localStorage.setItem(key, JSON.stringify(entries));
  });
  await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', {key:'siteguard:health:v1'})));
  for (let i = 0; i < 50 && await page.locator('.hp-row').count(); i++) await new Promise(r => setTimeout(r, 40));
  assert.equal(await page.locator('.hp-row').count(), 0);
  assert.doesNotMatch(await page.locator('.hp-paper').innerText(), /Compare/);
});

for (const [index, status, expected] of [[2,'Healthy',2],[3,'Degraded',1],[4,'Offline',1],[5,'Missing',1],[6,'Maintenance',1]]) {
  check('Sentinel · ' + status, async page => {
    await page.locator('.metrics button').nth(index).click();
    assert.equal(await page.locator('.list button').count(), expected);
    assert.equal(await page.locator('.detail .badge').innerText(), status);
  }, 'sentinel/');
}

check('Sentinel · acknowledgment keeps incident open', async page => {
  await click(page, 'Acknowledge');
  assert.match(await page.locator('.case').first().innerText(), /Acknowledged/);
  assert.equal(await page.locator('.detail .badge').innerText(), 'Offline');
  assert.match(await page.locator('.list button[aria-pressed=true]').innerText(), /Open/);
}, 'sentinel/');

const savedHealth = page => page.evaluate(() => JSON.parse(localStorage.getItem('siteguard:health:v1') || '[]'));
async function saveHealth(page) {
  await click(page, 'Save locally');
  for (let i=0; i<50 && !(await savedHealth(page)).length; i++) await new Promise(r => setTimeout(r,40));
}
health('keep absolute expiry after reopening', async page => {
  const period = page.locator('#health .hp-fields select').first();
  await period.selectOption('1');
  await saveHealth(page);
  const [saved] = await savedHealth(page);
  assert(Math.abs(saved.expires - Date.now() - 86400000) < 60000);
  await page.locator('.hp-box summary').nth(1).click();
  await click(page, 'Open');
  assert.equal(await period.inputValue(), '0');
  await saveHealth(page);
  assert.equal((await savedHealth(page))[0].expires, saved.expires);
});

for (const action of ['edit','delete','expire']) health('block stale save after ' + action, async page => {
  await saveHealth(page);
  if (action === 'delete') await page.evaluate(() => localStorage.removeItem('siteguard:health:v1'));
  if (action === 'expire') await page.evaluate(() => {
    const key = 'siteguard:health:v1', entries = JSON.parse(localStorage.getItem(key));
    entries[0].expires = Date.now()-1;
    localStorage.setItem(key, JSON.stringify(entries));
  });
  if (action === 'edit') await page.evaluate(() => {
    const key = 'siteguard:health:v1', entries = JSON.parse(localStorage.getItem(key));
    entries[0].data.name = 'Newer';
    localStorage.setItem(key, JSON.stringify(entries));
  });
  await click(page, 'Save locally');
  await page.getByRole('button', {name:'Save separate copy'}).waitFor();
  const stored = await savedHealth(page);
  if (action === 'edit') assert.equal(stored[0].data.name, 'Newer');
  else assert.equal(stored.length, 0);
  await page.locator('#health .hp-fields select').first().selectOption('7');
  await click(page, 'Save separate copy');
  for (let i=0; i<50 && (await savedHealth(page)).length === stored.length; i++) await new Promise(r => setTimeout(r,40));
  assert.equal((await savedHealth(page)).length, stored.length + 1);
});

for (const choice of ['merge','cancel']) health('preview transfer and ' + choice, async page => {
  await click(page,'Send open tasks to Review Board (3)');
  await project(page).fill('Keep this project');
  await page.locator('#cookies').evaluate(el => {
    const input = el.closest('fieldset').querySelector('input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Rae');
    input.dispatchEvent(new Event('input',{ bubbles:true }));
    location.hash = 'health';
  });
  await click(page,'Send open tasks to Review Board (3)');
  await page.locator('#merge-plan').waitFor();
  assert.match(await page.locator('#merge-plan').innerText(), /Rae/);
  assert.equal(await page.locator('#merge-plan input:checked').count(),0);
  if (choice === 'merge') await page.locator('#merge-plan input').first().check();
  await click(page,choice === 'merge' ? 'Merge selected tasks' : 'Cancel transfer');
  assert.equal(await project(page).inputValue(),'Keep this project');
  assert.equal(await page.locator('#cookies').evaluate(el => el.closest('fieldset').querySelector('input').value),'Rae');
});

async function serviceFile(page) {
  await page.evaluate(() => {
    const input = document.querySelector('.controls input[type=file]');
    const files = new DataTransfer();
    const data = {format:'siteguard-sentinel-v1',services:[{id:'store',name:'Store',slowMs:800,staleMinutes:10,samples:[],incidents:[]}]};
    files.items.add(new File([JSON.stringify(data)],'service.json',{type:'application/json'}));
    input.files = files.files;
    input.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await page.locator('.import-preview').waitFor();
}
for (const choice of ['append','duplicate','cancel']) check('Sentinel · preview ' + choice, async page => {
  await click(page,'New portfolio');
  await serviceFile(page);
  if (choice === 'cancel') await click(page,'Cancel import');
  else await click(page,'Add new services');
  if (choice === 'duplicate') {
    await serviceFile(page);
    assert.match(await page.locator('.import-preview').innerText(),/1 existing IDs skipped/);
    assert(await page.getByRole('button',{name:'Add new services'}).evaluate(el => el.disabled));
  }
  assert.equal(await page.locator('.list button').count(),choice === 'cancel' ? 0 : 1);
},'sentinel/');

function projectCase(name, run) {
  check('Projects · ' + name, async page => {
    await click(page,'Explore example');
    await page.locator('.project').waitFor();
    await run(page);
  }, 'projects/');
}
for (const width of [320,375,1024]) projectCase('dashboard width '+width, async page=>{
  await page.setViewportSize({width,height:720});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
});
projectCase('switch between projects', async page=>{
  await page.getByLabel('Website or project alias').fill('Store');
  await click(page,'Create project');
  assert.equal(await page.locator('.tiles button').count(),2);
  assert.match(await page.locator('.project').innerText(),/Store/);
  await page.locator('.tiles button').last().click();
  assert.match(await page.locator('.project').innerText(),/Maple Studio/);
});
projectCase('timeline across three sources', async page=>{
  const text = await page.locator('.events').innerText();
  for (const term of ['Website Health','Example release','Incident opened','Recovered']) assert(text.includes(term));
});
projectCase('differentiate improvements and regressions', async page=>{
  const text = await page.locator('.comparison').innerText();
  for (const term of ['Improved','Regressed','Needs evidence','76 → 82']) assert(text.includes(term));
});
projectCase('reminders include overdue work, reviews and expiry', async page=>{
  const text = await page.locator('.project').innerText();
  for (const term of ['Overdue · Security headers','Review due','Report expires']) assert(text.includes(term));
});
projectCase('verification requires evidence', async page=>{
  await click(page,'Mark completed');
  assert(await page.getByRole('button',{name:'Record verification'}).evaluate(el=>el.disabled));
  await page.getByLabel('Evidence or decision note').fill('Rae checked ticket 17');
  await click(page,'Record verification');
  assert.match(await page.locator('.events').innerText(),/Verified · Security headers · Rae/);
  await click(page,'Reopen task');
  assert.match(await page.locator('.verification').innerText(),/Reopened/);
});
projectCase('monthly print omits personal data', async page=>{
  await page.getByLabel('Evidence or decision note').fill('Private fixture');
  await click(page,'Mark completed');
  await page.emulateMedia({media:'print'});
  const text = await page.locator('body').innerText();
  assert.match(text,/Completed decisions · 1/);
  assert.doesNotMatch(text,/Private fixture|Rae|Maple Studio|Back up all/);
});
projectCase('monthly period changes totals', async page=>{
  await page.getByLabel('Report month').fill('2000-01');
  assert.match(await page.locator('.monthly article').innerText(),/Reports · 0/);
});
projectCase('portable backup retains evidence', async page=>{
  await page.getByLabel('Evidence or decision note').fill('Fixture 42');
  await click(page,'Mark completed');
  await page.evaluate(()=>{HTMLAnchorElement.prototype.click=async function(){window.backup = await (await fetch(this.href)).json();};});
  await click(page,'Back up all projects');
  for (let i=0; i<50 && !await page.evaluate(()=>window.backup); i++) await new Promise(r=>setTimeout(r,40));
  const data=await page.evaluate(()=>window.backup);
  assert.equal(data.projects[0].checks[0].evidence,'Fixture 42');
  assert.equal(data.projects[0].services[0].incidents.length,1);
});
for (const mode of ['duplicate','replace','cancel','invalid']) projectCase('restore '+mode, async page=>{
  if (mode==='invalid') await page.evaluate(()=>{window.invalidProject=true;});
  await page.evaluate(()=>{
    const input = document.querySelector('input[type=file]');
    const files = new DataTransfer();
    const data = JSON.parse(localStorage['siteguard:projects:v1']);
    data.projects[0].name='Incoming';
    if (window.invalidProject) data.projects[0].reviews=null;
    files.items.add(new File([JSON.stringify(data)],'backup.json',{type:'application/json'}));
    input.files=files.files;
    input.dispatchEvent(new Event('change',{bubbles:true}));
  });
  if (mode==='invalid') {
    for(let i=0;i<50 && !(await page.locator('[role=status]').innerText()).includes('Invalid file');i++) await new Promise(r=>setTimeout(r,40));
    assert.match(await page.locator('[role=status]').innerText(),/Invalid file/);
  } else {
    await page.locator('.preview').waitFor();
    assert.equal(await page.locator('.preview input:checked').count(),0);
    if(mode==='cancel') await click(page,'Cancel import');
    if(mode==='replace') {
      await page.locator('.preview input').check();
      await click(page,'Apply selected');
    }
  }
  assert.equal(await page.locator('.tiles button').count(),1);
  assert.equal(await page.locator('.project h2').first().innerText(),mode==='replace'?'Incoming':'Maple Studio');
});

const evidenceField = page => page.getByLabel('Evidence or decision note');
async function updateProject(page, action) {
  await page.evaluate(() => {
    const key = 'siteguard:projects:v1';
    const data = JSON.parse(localStorage.getItem(key));
    const p = data.projects[0];
    const now = Date.now();
    delete p.cycleStart;
    p.reports[0].data.time = now - 50000;
    p.reviews[0].at = now - 40000;
    p.checks = [{key:'headers',at:now-30000,state:'Verified',evidence:'Previous release'}];
    p.reports[1].data.time = now - 20000;
    Object.assign(p.reports[1].data.tasks[0],{owner:'Sam',due:'2099-12-31'});
    localStorage.setItem(key, JSON.stringify(data));
    window.dispatchEvent(new StorageEvent('storage',{key}));
  });
  for(let i=0;i<50 && !(await page.locator('.events').innerText()).includes('Previous release');i++) await new Promise(r=>setTimeout(r,40));
  assert.match(await page.locator('.events').innerText(), /Previous release/);
  if (action==='expire') await page.evaluate(()=>{
    const key='siteguard:projects:v1', data=JSON.parse(localStorage.getItem(key));
    data.projects[0].reports[1].expires = Date.now()-1;
    localStorage.setItem(key,JSON.stringify(data));
    window.dispatchEvent(new StorageEvent('storage',{key}));
  });
}
projectCase('expiry keeps previous verification inactive',async page=>{
  await updateProject(page,'expire');
  for(let i=0;i<50 && !(await page.locator('.comparison').innerText()).includes('Attach two');i++) await new Promise(r=>setTimeout(r,40));
  assert.match(await page.locator('.comparison').innerText(), /Attach two/);
  assert.match(await page.locator('.verification').innerText(), /Security headers · Open/);
  assert.match(await page.locator('.events').innerText(), /Previous release/);
});
projectCase('current assignment drives reminders',async page=>{
  await updateProject(page);
  assert.match(await page.locator('.verification').innerText(), /Security headers · Open · Sam · 2099-12-31/);
  assert.doesNotMatch(await page.locator('.project').innerText(), /Overdue · Security headers/);
});
projectCase('cleared assignment stays blank',async page=>{
  await updateProject(page);
  await page.evaluate(()=>{
    const key='siteguard:projects:v1', data=JSON.parse(localStorage.getItem(key));
    Object.assign(data.projects[0].reports[1].data.tasks[0],{owner:'',due:''});
    localStorage.setItem(key,JSON.stringify(data));
    window.dispatchEvent(new StorageEvent('storage',{key}));
  });
  for(let i=0;i<50 && (await page.locator('.verification').innerText()).includes('Sam');i++) await new Promise(r=>setTimeout(r,40));
  assert.doesNotMatch(await page.locator('.verification').innerText(),/Sam|Rae|2099/);
  assert.doesNotMatch(await page.locator('.project').innerText(),/Overdue · Security headers/);
});
projectCase('draft survives review scheduling',async page=>{
  await evidenceField(page).fill('Retain draft');
  await page.getByLabel('Next review').fill('2031-05-20');
  assert.equal(await page.getByLabel('Next review').inputValue(),'2031-05-20');
  assert.equal(await evidenceField(page).inputValue(),'Retain draft');
});
projectCase('draft survives storage refresh',async page=>{
  await evidenceField(page).fill('Retain draft');
  await updateProject(page);
  assert.equal(await evidenceField(page).inputValue(),'Retain draft');
});
projectCase('draft follows its task only',async page=>{
  const select=page.locator('.verification select');
  await evidenceField(page).fill('Header draft');
  await select.selectOption('cookies');
  assert.equal(await evidenceField(page).inputValue(),'');
  await evidenceField(page).fill('Cookie draft');
  await select.selectOption('headers');
  assert.equal(await evidenceField(page).inputValue(),'Header draft');
});
projectCase('private draft stays out of storage and clears on decision',async page=>{
  await evidenceField(page).fill('Draft 52');
  assert(!await page.evaluate(()=>localStorage['siteguard:projects:v1'].includes('Draft 52')));
  await click(page,'Mark completed');
  assert.equal(await evidenceField(page).inputValue(),'');
  assert.match(await page.locator('.events').innerText(),/Draft 52/);
});
projectCase('expiry survives storage round trip',async page=>{
  await updateProject(page,'expire');
  for(let i=0;i<50 && !(await page.locator('.comparison').innerText()).includes('Attach two');i++) await new Promise(r=>setTimeout(r,40));
  const kept = await page.evaluate(()=>JSON.parse(localStorage['siteguard:projects:v1']).projects[0]);
  assert.equal(kept.reports.length,1);
  assert(kept.cycleStart>kept.checks[0].at);
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await page.getByLabel('Next review').fill('2031-05-20');
  assert.match(await page.locator('.verification').innerText(),/Security headers · Open/);
  await click(page,'Mark completed');
  await evidenceField(page).fill('New proof');
  await click(page,'Record verification');
  assert.match(await page.locator('.verification').innerText(),/Security headers · Verified/);
});
projectCase('draft follows project identity',async page=>{
  await evidenceField(page).fill('First project only');
  await click(page,'Explore example');
  assert.equal(await evidenceField(page).inputValue(),'');
  await page.locator('.tiles button').last().click();
  assert.equal(await evidenceField(page).inputValue(),'First project only');
  await evidenceField(page).fill('');
});
projectCase('newer review owns the full assignment',async page=>{
  await updateProject(page);
  await page.evaluate(()=>{
    const key='siteguard:projects:v1', data=JSON.parse(localStorage.getItem(key));
    const review = data.projects[0].reviews[0];
    review.at=Date.now();
    Object.assign(review.review.items.headers,{owner:'Alex',due:undefined});
    localStorage.setItem(key,JSON.stringify(data));
    window.dispatchEvent(new StorageEvent('storage',{key}));
  });
  for(let i=0;i<50 && !(await page.locator('.verification').innerText()).includes('Alex');i++) await new Promise(r=>setTimeout(r,40));
  const text=await page.locator('.verification').innerText();
  assert.match(text,/Security headers · Open · Alex/);
  assert.doesNotMatch(text,/2099-12-31/);
});
