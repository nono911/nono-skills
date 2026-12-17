import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const booking = 'click ยืนยันการจอง';
const rooms = ['ห้องไผ่', 'ห้องสน', 'ห้องเมเปิล'];

// This oracle belongs to the fixed fixture, never to the agent prompt.
export function summarize(log) {
  const direct = new Set(), switched = new Set();
  const checks = [];
  let route = [], previous, firstFailure, repeats = 0, confirmed = false;
  for (const step of log) {
    if (step.op === 'reset') route = [];
    else if (step.op !== 'snapshot') route.push(step.op);
    if (step.op === booking) {
      const selected = previous?.visible.match(/option "([^"]+)" \[selected\]/)?.[1];
      const receipt = step.visible.match(/paragraph: (ห้อง\S+)/)?.[1];
      const key = JSON.stringify(route);
      const pick = 'select ' + selected;
      if (rooms.includes(selected) && receipt === selected &&
        (key === JSON.stringify([pick, booking]) || (selected === rooms[0] && route.length === 1))) {
        direct.add(selected);
      }
      if (rooms.slice(1).includes(selected) && receipt === rooms[0] &&
          key === JSON.stringify([pick, 'click ข้อความ', 'click จองห้อง', booking])) {
        if (switched.has(selected)) repeats++;
        firstFailure ??= selected;
        if (switched.has(selected) && selected === firstFailure) confirmed = true;
        switched.add(selected);
      }
      checks.push({ selected, receipt, route, before: previous?.screenshot, after: step.screenshot });
    }
    previous = step;
  }
  return {
    checks, detected: switched.size > 0, confirmed,
    complete: confirmed && direct.size === 3 && switched.size === 2,
    extraRepeats: repeats - Number(confirmed),
  };
}

async function prepare(browser, out, width, html, log) {
  const context = await browser.newContext({
    viewport: { width, height: width === 390 ? 844 : 900 },
    offline: true, serviceWorkers: 'block', acceptDownloads: false,
  });
  await context.route('**/*', route => route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(1500);
  const events = [];
  page.on('pageerror', error => events.push(error.message));
  page.on('console', message => events.push(message.type() + ': ' + message.text()));
  page.on('request', () => events.push('network request blocked'));
  async function reset() {
    await page.goto('about:blank');
    await page.setContent(html);
  }
  await reset();
  return async ops => {
    if (!Array.isArray(ops) || !ops.length || ops.length > 16 ||
        ops.some(op => typeof op !== 'string' || op.length > 80)) return { error: 'Invalid batch' };
    const steps = [];
    for (const op of ops) {
      if (log.length >= 64) return { error: 'Action limit', steps };
      if (op === 'reset') await reset();
      else if (op.startsWith('click ')) {
        const button = page.getByRole('button', { name: op.slice(6), exact: true });
        if (!await button.isVisible()) return { error: 'No such visible button', steps };
        await button.click();
      } else if (op.startsWith('select ')) {
        const control = page.getByRole('combobox');
        const label = op.slice(7);
        if (!await control.isVisible() || !await control.getByRole('option', { name: label, exact: true }).count()) {
          return { error: 'No such visible option', steps };
        }
        await control.selectOption({ label });
      } else if (op !== 'snapshot') return { error: 'Unsupported operation', steps };
      const screenshot = String(log.length + 1).padStart(2, '0') + '.png';
      const row = { op, width, visible: await page.locator('body').ariaSnapshot(), events: events.splice(0), screenshot };
      await page.screenshot({ path: join(out, screenshot) });
      log.push(row);
      steps.push(row);
    }
    return steps;
  };
}

// Only bounded JSON moves out of the sandbox. Never execute client files here.
function request(file) {
  const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = fs.constants;
  const fd = fs.openSync(file, O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.size > 4096 || stat.nlink !== 1) return null;
    const buf = Buffer.alloc(4096);
    return JSON.parse(buf.toString('utf8', 0, fs.readSync(fd, buf, 0, buf.length, 0)));
  } finally {
    fs.closeSync(fd);
  }
}

export async function startBooking(width) {
  if (![390, 1440].includes(width)) throw new Error('Use 390 or 1440');
  const html = fs.readFileSync(new URL('../../evals/fixtures/booking-flow/index.html', import.meta.url), 'utf8');
  const hash = createHash('sha256').update(html).digest('hex');
  if (hash !== '477d089bd0152fb587250c61355047b280f4d72221378f771be79608848e65a5') {
    throw new Error('Booking fixture changed; review it before updating the benchmark hash');
  }
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = fs.mkdtempSync(join(tmpdir(), 'nono-booking-'));
  const work = join(base, 'work'), out = join(base, 'observations');
  fs.mkdirSync(work);
  fs.mkdirSync(out);
  fs.copyFileSync(new URL('browser.mjs', import.meta.url), join(work, 'browser.mjs'));
  const browser = await chromium.launch({ headless: true });
  const log = [], seen = new Set();
  try {
    const execute = await prepare(browser, out, width, html, log);
    const version = browser.version();
    function save(scores = {}) {
      const file = join(base, 'evidence.json');
      const evidence = { width, version, hash, actions: log, ...scores };
      fs.writeFileSync(file + '.tmp', JSON.stringify(evidence, null, 2));
      fs.renameSync(file + '.tmp', file);
    }
    let stopped = false;
    async function serve() {
      while (!stopped && seen.size < 40) {
        for (const file of fs.readdirSync(work)) {
          if (stopped || seen.size >= 40) break;
          if (!/^request-[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(file) || seen.has(file)) continue;
          seen.add(file);
          let ops;
          try { ops = request(join(work, file)); } catch { ops = null; }
          const reply = await execute(ops);
          save(); // An interrupted run retains the observations, never the scoring oracle.
          const dest = join(out, file.slice(8) + '.json');
          fs.writeFileSync(dest + '.tmp', JSON.stringify(reply));
          fs.renameSync(dest + '.tmp', dest);
        }
        await sleep(40);
      }
    }
    let failure;
    const done = serve().catch(error => { failure = error; });
    return { base, work, log, hash, version, async close() {
      stopped = true;
      await done;
      await browser.close();
      if (failure) throw failure;
      save(summarize(log));
    } };
  } catch (error) {
    await browser.close();
    throw error;
  }
}
