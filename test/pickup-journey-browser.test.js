// Reference journey for evaluating selection continuity, not a skill-activation test.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || process.env.PICKUP_REQUIRE_BROWSER === '1') throw error;
}
const fixture = process.env.PICKUP_FIXTURE
  ? pathToFileURL(resolve(process.env.PICKUP_FIXTURE, 'index.html'))
  : new URL('../test-support/pickup/index.html', import.meta.url);

for (const [start, end, name, id, close] of [
  [1100, 1100, 'ตลาดเหนือ', 'T07', '21:30'],
  [390, 390, 'ประตูตะวันออก', 'E04', '20:15'],
  [1100, 390, 'ตลาดเหนือ', 'T07', '21:30'],
  [390, 1100, 'ประตูตะวันออก', 'E04', '20:15'],
]) {
  test(`pickup receipt preserves ${id} at ${start} → ${end}`, {
    skip: !chromium && 'Playwright is not installed',
  }, async t => {
    const browser = await chromium.launch({ channel: process.env.STUDIO_CHROME_CHANNEL });
    t.after(() => browser.close());
    const page = await browser.newPage({ viewport: { width: start, height: 820 } });
    await page.goto(fixture.href);
    if (start > 640) await page.getByRole('radio', { name, exact: true }).check();
    else await page.getByRole('combobox').selectOption(id);
    if (start !== end) {
      await page.setViewportSize({ width: end, height: 820 });
      const picker = end > 640 ? page.getByRole('radio', { name, exact: true }) : page.getByRole('combobox');
      await picker.waitFor({ state: 'visible' });
    }
    await page.getByRole('button', { name: 'ยืนยันจุดรับ' }).click();
    const receipt = page.locator('#receipt');
    await receipt.waitFor({ state: 'visible' });
    assert.equal(await receipt.locator('#code').innerText(), id);
    assert.equal(await receipt.locator('#place').innerText(), name);
    assert.equal(await receipt.locator('#close').innerText(), close);
  });
}
