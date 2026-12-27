import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { writeFile } from 'node:fs/promises';

export async function launchSafari(base) {
  if (process.platform !== 'darwin') throw new Error('Safari requires macOS with Remote Automation enabled');
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  const driver = spawn('/usr/bin/safaridriver', ['-p', String(port)], { stdio: 'inherit' });
  let session = '';
  async function request(path, body, method = 'POST') {
    const result = await fetch('http://127.0.0.1:' + port + session + path, {
      method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    const { value } = await result.json();
    if (!result.ok) throw new Error(path + ': ' + value.error + ' ' + value.message);
    return value;
  }
  const close = async () => {
    try { if (session) await request('', undefined, 'DELETE'); }
    finally { driver.kill(); }
  };
  try {
    for (let i = 0; i < 50; i++) {
      try { await request('/status', undefined, 'GET'); break; }
      catch { await delay(100); }
    }
    const { sessionId, capabilities } = await request('/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } });
    session = '/session/' + sessionId;
    await request('/window/rect', { x: 0, y: 0, width: 1380, height: 900 });
    await writeFile('node_modules/.matrix-dist/viewport.html', '<!doctype html><style>*{border:0;margin:0}</style><iframe></iframe>');
    await request('/url', { url: base + 'viewport.html' });
    const execute = (script, ...args) => request('/execute/sync', { script, args });
    return {
      close, version: () => capabilities.browserVersion,
      async newPage({ route = '#review' } = {}) {
        await request('/frame', { id: null });
        await execute(`
          for (const key of Object.keys(localStorage)) {
            if (key.startsWith('siteguard:')) localStorage.removeItem(key);
          }
          document.querySelector('iframe').replaceWith(document.createElement('iframe'));
        `);
        await execute("Object.assign(document.querySelector('iframe'), {width:768,height:540,src:arguments[0]})", base + route);
        await waitFor(() => execute("return !!document.querySelector('iframe').contentDocument?.querySelector('astro-island:not([ssr])')"), 'hydration');
        await request('/frame', { id: 0 });
        const page = new SafariPage(execute, request);
        await page.ready(route);
        return page;
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
}

async function waitFor(read, description) {
  const end = Date.now() + 5000;
  do {
    const value = await read();
    if (value) return value;
    await delay(30);
  } while (Date.now() < end);
  throw new Error('Timed out waiting for ' + description);
}

function find(steps) {
  let elements = [document];
  for (const { selector, text, index, exact } of steps) {
    if (index !== undefined) {
      elements = [elements.at(index)].filter(Boolean);
      continue;
    }
    elements = elements.flatMap(root => Array.from(root.querySelectorAll(selector)));
    if (text !== undefined) elements = elements.filter(el => {
      const name = (el.getAttribute('aria-label') || el.textContent).trim();
      return exact ? name === text : name.includes(text);
    });
    if (selector === 'label') elements = elements.map(el => el.control).filter(Boolean);
  }
  return elements;
}

class Query {
  constructor(execute, request, steps = []) {
    this.execute = execute;
    this.request = request;
    this.steps = steps;
  }
  next(step) { return new Query(this.execute, this.request, [...this.steps, step]); }
  locator(selector) { return this.next({ selector }); }
  getByLabel(text) { return this.next({ selector: 'label', text }); }
  getByText(text) { return this.next({ selector: 'strong, summary, a', text, exact: true }); }
  getByRole(role, { name, exact } = {}) {
    const selector = { button: 'button', dialog: 'dialog[open]', heading: 'h1,h2,h3', alert: '[role=alert]' }[role];
    return this.next({ selector, text: name instanceof RegExp ? name.source : name, exact });
  }
  first() { return this.nth(0); }
  last() { return this.nth(-1); }
  nth(index) { return this.next({ index }); }
  read(fn) { return this.execute('return (' + fn + ')((' + find + ')(arguments[0]))', this.steps); }
  count() { return this.read(nodes => nodes.length); }
  isVisible() { return this.read(nodes => !!nodes[0]?.getClientRects().length); }
  waitFor() { return waitFor(() => this.isVisible(), JSON.stringify(this.steps)); }
  async element() {
    await this.waitFor();
    const nodes = await this.read(nodes => nodes);
    if (nodes.length !== 1) throw new Error('Ambiguous selection: ' + JSON.stringify(this.steps));
    return nodes[0];
  }
  async evaluate(fn, arg = null) {
    return this.execute('return (' + fn + ')(arguments[0], arguments[1])', await this.element(), arg);
  }
  async command(path, data) {
    const id = (await this.element())['element-6066-11e4-a52e-4f735466cecf'];
    return this.request('/element/' + id + path, data);
  }
  // Use WebDriver keyboard activation because pointer clicks can miss iframe controls.
  async click() {
    await this.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'center' }));
    await this.focus();
    await this.press('Enter');
  }
  press(key) {
    if (key !== 'Enter') throw new Error('Unsupported key');
    return this.command('/value', { text: '\uE007' });
  }
  focus() { return this.evaluate(el => el.focus()); }
  innerText() { return this.evaluate(el => el.innerText); }
  inputValue() { return this.evaluate(el => el.value); }
  getAttribute(name) { return this.evaluate((el, key) => el.getAttribute(key), name); }
  async check() {
    if (!await this.evaluate(el => el.checked)) {
      await this.focus();
      await this.command('/value', { text: ' ' });
    }
    if (!await this.evaluate(el => el.checked)) throw new Error('Checkbox was not selected');
  }
  fill(value) {
    return this.evaluate((el, text) => {
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, text);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);
  }
  selectOption(value) { return this.fill(value); }
}

class SafariPage extends Query {
  async ready(route = '#review') {
    if (route === '#review') await this.getByRole('button', { name: 'Start a review' }).waitFor();
    await this.execute(`
      window.testErrors = [];
      window.addEventListener('error', e => testErrors.push(e.message));
      window.addEventListener('unhandledrejection', e => testErrors.push(String(e.reason)));
    `);
  }
  errors() { return this.execute('return window.testErrors'); }
  evaluate(fn) { return this.execute('return (' + fn + ')()'); }
  async reload() {
    await this.execute("location.reload()");
    await waitFor(() => this.execute('return !window.testErrors'), 'reload');
    await this.ready();
  }
  async setViewportSize({ width, height }) {
    await this.execute('Object.assign(window.frameElement, arguments[0])', { width, height });
    await waitFor(() => this.execute('return innerWidth === arguments[0] && innerHeight === arguments[1]', width, height), 'viewport');
  }
  async upload(action, data) {
    await this.execute(`
      const input = document.querySelector('.toolbar input[type=file]');
      const files = new DataTransfer();
      files.items.add(new File([arguments[0]], 'review.json', {type:'application/json'}));
      input.onclick = e => {
        e.preventDefault();
        input.onclick = null;
        input.files = files.files;
        input.dispatchEvent(new Event('change', { bubbles:true }));
      };
    `, JSON.stringify(data));
    await this.getByRole('button', { name: action, exact: true }).click();
  }
  // Read the actual download target without writing to the user's Downloads folder.
  async save() {
    await this.execute(`
      window.exportText = null;
      const click = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = async function () {
        HTMLAnchorElement.prototype.click = click;
        if (this.download !== 'siteguard-review.json' || this.protocol !== 'blob:') throw new Error('Unexpected export');
        window.exportText = await (await fetch(this.href)).text();
      };
    `);
    await this.getByRole('button', { name: 'Save JSON' }).click();
    return JSON.parse(await waitFor(() => this.execute('return window.exportText'), 'exported JSON'));
  }
  async emulateMedia({ media }) {
    if (media !== 'print') throw new Error('Unsupported medium');
    await this.execute(`
      for (const sheet of document.styleSheets) for (const rule of sheet.cssRules) {
        if (!(rule instanceof CSSMediaRule)) continue;
        if (rule.conditionText === 'print') rule.media.mediaText = 'all';
        else if (rule.conditionText.startsWith('screen')) rule.media.mediaText = 'not all';
      }
    `);
  }
}
