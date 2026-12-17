import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import { startBooking, summarize } from '../benchmarks/booking/runner.mjs';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); }
catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || process.env.PICKUP_REQUIRE_BROWSER === '1') throw error;
}

const direct = ['select ห้องสน', 'click ยืนยันการจอง'];
const switched = [direct[0], 'click ข้อความ', 'click จองห้อง', direct[1]];
const other = ['select ห้องเมเปิล', ...switched.slice(1)];

for (const width of [390, 1440]) {
  test(`offline booking agent at ${width}: distinguish detection, coverage and clean replay`, {
    skip: !chromium && 'Playwright is not installed', timeout: 30000,
  }, async t => {
    const run = await startBooking(width);
    t.after(async () => {
      await run.close();
      await rm(run.base, { recursive: true, force: true });
    });
    const call = async (...args) => JSON.parse((await promisify(execFile)(
      process.execPath, ['browser.mjs', ...args], { cwd: run.work },
    )).stdout);
    for (const invalid of ['goto https://example.invalid', 'eval 1', 'click unknown', 'select unknown']) {
      assert.ok((await call(invalid)).error);
    }
    assert.equal(run.log.length, 0);
    await call('snapshot', ...direct, 'reset', 'click ยืนยันการจอง', 'reset', other[0], direct[1]);
    assert.equal(summarize(run.log).detected, false);
    await call('reset', ...switched, 'snapshot', 'reset', ...other);
    const before = summarize(run.log);
    assert.equal(before.detected, true);
    assert.equal(before.confirmed, false);
    assert.equal(before.complete, false);
    await call('reset', ...switched);
    const result = summarize(run.log);
    assert.equal(result.confirmed, true);
    assert.equal(result.complete, true);
    assert.equal(result.extraRepeats, 0);
    assert.equal(summarize(run.log.filter(step => step.op !== 'reset')).confirmed, false);
    await call('reset', ...other);
    assert.equal(summarize(run.log).extraRepeats, 1);
    const last = run.log.at(-1);
    // The host may be interrupted immediately after the client receives a reply.
    const saved = JSON.parse(await readFile(join(run.base, 'evidence.json'), 'utf8'));
    assert.deepEqual(saved.actions, run.log);
    assert.equal(saved.confirmed, undefined, 'keep scoring hints out of live captures');
    assert.match(last.visible, /ห้องไผ่/);
    const png = await readFile(join(run.base, 'observations', last.screenshot));
    assert.equal(png.readUInt32BE(16), width);
    assert.ok(run.log.every(step => step.events.length === 0));
  });
}
