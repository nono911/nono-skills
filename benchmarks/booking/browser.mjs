// The only file placed in the agent workspace. All Playwright calls live outside it.
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const id = randomUUID();
const file = 'request-' + id;
writeFileSync(file + '.tmp', JSON.stringify(process.argv.slice(2)), { flag: 'wx' });
renameSync(file + '.tmp', file);
const reply = '../observations/' + id + '.json';
for (let i = 0; i < 400; i++) {
  if (existsSync(reply)) break;
  await sleep(50);
}
if (!existsSync(reply)) throw new Error('No browser reply within 20 seconds');
console.log(readFileSync(reply, 'utf8'));
