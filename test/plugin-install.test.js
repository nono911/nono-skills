import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { installPlugin, updatePlugin } from '../src/plugin-install.js';
import { uninstallPlugin } from '../src/uninstall.js';
import { run } from '../src/cli.js';
import { createHandlers } from '../src/commands.js';
import { runCodex } from '../src/codex.js';

async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'engineering-install-'));
  const home = path.join(root, 'home');
  const packageRoot = path.join(root, 'package');
  await mkdir(path.join(packageRoot, 'plugin', '.codex-plugin'), { recursive: true });
  await mkdir(path.join(packageRoot, 'plugin', 'skills', 'plan'), { recursive: true });
  await writeFile(path.join(packageRoot, 'plugin', '.codex-plugin', 'plugin.json'), JSON.stringify({ name: 'engineering', version: '0.1.0' }));
  await writeFile(path.join(packageRoot, 'plugin', 'skills', 'plan', 'SKILL.md'), 'plan-v1\n');
  return { root, home, packageRoot };
}

function successfulCodex(calls, home) {
  let plugin;
  return async (args) => {
    calls.push(args);
    if (args[0] === '--version') return { code: 0, stdout: 'codex-cli 0.144.4\n', stderr: '' };
    if (args[1] === 'add') {
      const state = JSON.parse(await readFile(path.join(home, 'plugins', 'engineering', '.installer-state.json')));
      plugin = { pluginId: args[2], version: state.pluginVersion, installed: true, enabled: true };
    }
    if (args[1] === 'remove') plugin = undefined;
    if (args[1] === 'list') {
      const stdout = JSON.stringify({ installed: plugin ? [plugin] : [] });
      return { code: 0, stdout, stderr: '' };
    }
    return { code: 0, stdout: 'installed\n', stderr: '' };
  };
}

test('overlapping writers cannot replace an install during verification', async t => {
  const { root, home, packageRoot } = await fixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const codex = successfulCodex([], home);
  const ctx = { home, packageRoot, packageVersion: '0.1.0', clock: () => 'two', runCodex: codex };
  let checks = 0;
  await installPlugin({ ...ctx, clock: () => 'one', runCodex: async args => {
    if (args[1] === 'list' && ++checks === 2) {
      for (const operation of [updatePlugin, installPlugin, uninstallPlugin]) {
        await assert.rejects(operation(ctx), /installer lock/);
      }
    }
    return codex(args);
  } });
  assert.equal(checks, 2);
  assert.equal((await updatePlugin(ctx)).status, 'updated');
});

test('rollback leaves a replacement registration and marketplace intact', async t => {
  const { root, home, packageRoot } = await fixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const calls = [];
  const codex = successfulCodex(calls, home);
  await assert.rejects(installPlugin({ home, packageRoot, packageVersion: '0.1.0', clock: () => 'one',
    runCodex: async args => {
      const res = await codex(args);
      if (args[1] === 'list') res.stdout = res.stdout.replace('codex.one','codex.two');
      return res;
    },
  }), /verification failed/);
  assert.equal(calls.some(args => args[1] === 'remove'), false);
  await stat(path.join(home, '.agents', 'plugins', 'marketplace.json'));
});

test('rollback preserves changed source during a registration failure', async t => {
  const { root, home, packageRoot } = await fixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const codex = successfulCodex([], home);
  const file = path.join(home, 'plugins', 'engineering', 'skills', 'plan', 'SKILL.md');
  await assert.rejects(installPlugin({ home, packageRoot, packageVersion: '0.1.0', clock: () => 'one',
    runCodex: async args => {
      if (args[1] !== 'add') return codex(args);
      await writeFile(file, 'concurrent edits');
      return { code: 124, stderr: 'timeout' };
    },
  }), /timeout/);
  assert.equal(await readFile(file, 'utf8'), 'concurrent edits');
});

test('an add timeout after the cache changes restores the previous registration', async t => {
  const { root, home, packageRoot } = await fixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const calls = [];
  const codex = successfulCodex(calls, home);
  const ctx = { home, packageRoot, packageVersion: '0.1.0', clock: () => 'old', runCodex: codex };
  const previous = await installPlugin(ctx);
  const list = async () => JSON.parse((await codex(['plugin', 'list', '--marketplace', 'personal', '--json'])).stdout).installed;
  let timeout = true;
  await assert.rejects(updatePlugin({ ...ctx, clock: () => 'new', runCodex: async args => {
    const result = await codex(args);
    if (args[1] === 'add' && timeout) {
      timeout = false;
      return { code: 124, stdout: '', stderr: 'add timed out' };
    }
    return result;
  } }), /add timed out/);
  assert.equal((await list())[0].version, previous.pluginVersion);
  assert.equal(JSON.parse(await readFile(path.join(home, 'plugins', 'engineering', '.installer-state.json'))).pluginVersion, previous.pluginVersion);
});

test('rollback preserves concurrent marketplace changes when creating, updating or reusing the entry', async t => {
  for (const mode of ['create', 'update', 'reuse']) {
    const { root, home, packageRoot } = await fixture();
    t.after(() => rm(root, { recursive: true, force: true }));
    const market = path.join(home, '.agents', 'plugins', 'marketplace.json');
    const codex = successfulCodex([], home);
    const ctx = { home, packageRoot, packageVersion: '0.1.0', clock: () => 'old', runCodex: codex };
    if (mode !== 'create') await installPlugin(ctx);
    const previous = mode === 'create' ? null : JSON.parse(await readFile(market));
    if (mode === 'update') {
      previous.plugins[0].category = 'Legacy';
      await writeFile(market, JSON.stringify(previous));
    }
    const other = { name: 'parallel-plugin' };
    let checks = 0;
    const operation = mode === 'create' ? installPlugin : updatePlugin;
    await assert.rejects(operation({ ...ctx, clock: () => 'new', runCodex: async args => {
      if (args[1] === 'list' && ++checks === 2) {
        const current = JSON.parse(await readFile(market));
        current.plugins.push(other);
        current.interface.displayName = 'Changed during update';
        await writeFile(market, JSON.stringify(current));
        return { code: 124, stdout: '', stderr: 'list timed out' };
      }
      return codex(args);
    } }), /list timed out/);
    const after = JSON.parse(await readFile(market));
    assert.deepEqual(after.plugins, [...(previous?.plugins ?? []), other], mode);
    assert.equal(after.interface.displayName, 'Changed during update');
  }
});

test('an unrelated entry added during the preflight list survives installation and rollback', async t => {
  const { root, home, packageRoot } = await fixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const market = path.join(home, '.agents', 'plugins', 'marketplace.json');
  const codex = successfulCodex([], home);
  const other = { name: 'personal', plugins: [{ name: 'parallel-plugin' }] };
  let first = true;
  await assert.rejects(installPlugin({ home, packageRoot, packageVersion: '0.1.0', clock: () => 'new',
    runCodex: async args => {
      if (args[1] === 'list' && first) {
        first = false;
        await mkdir(path.dirname(market), { recursive: true });
        await writeFile(market, JSON.stringify(other));
      }
      if (args[1] === 'add') {
        assert.deepEqual(JSON.parse(await readFile(market)).plugins[0], other.plugins[0]);
        return { code: 124, stdout: '', stderr: 'add timed out' };
      }
      assert.notEqual(args[1], 'remove');
      return codex(args);
    },
  }), /add timed out/);
  assert.deepEqual(JSON.parse(await readFile(market)), other);
});

test('an update recovers a changed cache when the first timeout probe also fails', async t => {
  const { root, home, packageRoot } = await fixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const codex = successfulCodex([], home);
  const ctx = { home, packageRoot, packageVersion: '0.1.0', clock: () => 'old', runCodex: codex };
  const previous = await installPlugin(ctx);
  let adds = 0;
  await assert.rejects(updatePlugin({ ...ctx, clock: () => 'new', runCodex: async args => {
    const result = await codex(args);
    if (args[1] === 'add') adds++;
    return adds === 1 ? { code: 124, stdout: '', stderr: args[1] + ' timed out' } : result;
  } }), /add timed out/);
  const { stdout } = await codex(['plugin', 'list', '--marketplace', 'personal', '--json']);
  assert.equal(JSON.parse(stdout).installed[0].version, previous.pluginVersion);
});

test('installs plugin source, marketplace entry, and ownership manifest', async () => {
  const { home, packageRoot } = await fixture();
  const calls = [];
  const result = await installPlugin({ home, packageRoot, runCodex: successfulCodex(calls, home), clock: () => '20260716-120000', packageVersion: '0.1.0' });
  assert.equal(result.status, 'installed');
  const plugin = JSON.parse(await readFile(path.join(home, 'plugins', 'engineering', '.codex-plugin', 'plugin.json'), 'utf8'));
  assert.equal(plugin.version, '0.1.0+codex.20260716-120000');
  const marketplace = JSON.parse(await readFile(path.join(home, '.agents', 'plugins', 'marketplace.json'), 'utf8'));
  assert.equal(marketplace.plugins[0].name, 'engineering');
  assert.equal(JSON.parse(await readFile(path.join(home, 'plugins', 'engineering', '.installer-state.json'), 'utf8')).packageVersion, '0.1.0');
  assert.deepEqual(calls.at(-1), ['plugin', 'list', '--marketplace', 'personal', '--json']);
});

test('install and update previews never invoke Codex or change the home directory', async (t) => {
  const { root, home, packageRoot } = await fixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const calls = [];
  let output = '';
  const stream = { write(chunk) { output += chunk; } };
  const base = { home, packageRoot, packageVersion: '0.2.0', runCodex: successfulCodex(calls, home),
    stdout: stream, stderr: stream, clock: () => 'new' };
  const preview = async command => {
    output = '';
    calls.length = 0;
    const code = await run([command, '--dry-run'], { ...base, handlers: createHandlers(base) });
    assert.deepEqual(calls, []);
    return code;
  };
  assert.equal(await preview('install'), 0);
  assert.match(output, /would install.*engineering@personal.*0\.2\.0/i);
  assert.equal(await preview('update'), 1);
  assert.match(output, /not installed/);
  await assert.rejects(stat(home), { code: 'ENOENT' });

  await installPlugin({ ...base, clock: () => 'old', packageVersion: '0.1.0' });
  const state = path.join(home, 'plugins', 'engineering', '.installer-state.json');
  const market = path.join(home, '.agents', 'plugins', 'marketplace.json');
  const before = await readFile(state);
  await rm(market);
  await writeFile(path.join(packageRoot, 'plugin', 'skills', 'plan', 'SKILL.md'), 'plan-v2');
  assert.equal(await preview('update'), 0);
  assert.match(output, /would update.*engineering@personal.*0\.2\.0/i);
  assert.deepEqual(await readFile(state), before);
  await assert.rejects(stat(market), { code: 'ENOENT' });
  const skill = path.join(home, 'plugins', 'engineering', 'skills', 'plan', 'SKILL.md');
  assert.equal(await readFile(skill, 'utf8'), 'plan-v1\n');
  await writeFile(skill, 'my edits');
  assert.equal(await preview('update'), 1);
  assert.match(output, /not owned safely/);
  assert.equal(await readFile(skill, 'utf8'), 'my edits');
});

test('update only checks the configured marketplace and rolls back a wrong registration', async (t) => {
  const { root, home, packageRoot } = await fixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const market = path.join(home, '.agents', 'plugins', 'marketplace.json');
  await mkdir(path.dirname(market), { recursive: true });
  await writeFile(market, JSON.stringify({ name: 'team', plugins: [] }));
  const calls = [];
  const codex = successfulCodex(calls, home);
  let wrongId = false;
  const ctx = { home, packageRoot, packageVersion: '0.1.0', clock: () => 'old',
    runCodex: async args => {
      const result = await codex(args);
      if (args[1] === 'list') {
        assert.deepEqual(args, ['plugin', 'list', '--marketplace', 'team', '--json']);
        if (wrongId && result.stdout.includes('codex.new')) {
          result.stdout = result.stdout.replace('engineering@team', 'engineering@team-other');
        }
      }
      return result;
    } };
  await installPlugin(ctx);
  await installPlugin(ctx);
  const next = { ...ctx, packageVersion: '0.2.0', clock: () => 'new' };
  wrongId = true;
  await assert.rejects(updatePlugin(next), /verification failed/);
  assert.deepEqual(calls.at(-2), ['plugin', 'add', 'engineering@team']);
  const state = path.join(home, 'plugins', 'engineering', '.installer-state.json');
  assert.equal(JSON.parse(await readFile(state)).packageVersion, '0.1.0');
  wrongId = false;
  assert.equal((await updatePlugin(next)).status, 'updated');
});

test('a stuck registration check times out and restores the previous plugin', { timeout: 10000 }, async (t) => {
  const { root, home, packageRoot } = await fixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const calls = [];
  const ok = successfulCodex(calls, home);
  await installPlugin({ home, packageRoot, packageVersion: '0.1.0', clock: () => 'old', runCodex: ok });
  const state = path.join(home, 'plugins', 'engineering', '.installer-state.json');
  const before = await readFile(state);
  calls.length = 0;
  await assert.rejects(updatePlugin({
    home, packageRoot, packageVersion: '0.2.0', clock: () => 'new',
    runCodex: args => args[1] === 'list' && calls.filter(call => call[1] === 'add').length === 1
      ? runCodex(['-e', 'setTimeout(() => {}, 3000)'], {
        executable: process.execPath, cwd: root, env: { ...process.env, PATH: root }, timeoutMs: 200,
      })
      : ok(args),
  }), /timed out/i);
  assert.deepEqual(await readFile(state), before);
  assert.equal(calls.filter(args => args[1] === 'add').length, 2);
});

test('owned reinstall is idempotent', async () => {
  const { home, packageRoot } = await fixture();
  const runCodex = successfulCodex([], home);
  await installPlugin({ home, packageRoot, runCodex, clock: () => 'same', packageVersion: '0.1.0' });
  const result = await installPlugin({ home, packageRoot, runCodex, clock: () => 'same', packageVersion: '0.1.0' });
  assert.equal(result.status, 'unchanged');
});

test('owned reinstall repairs missing marketplace registration', async () => {
  const { home, packageRoot } = await fixture();
  const calls = [];
  const runCodex = successfulCodex(calls, home);
  await installPlugin({ home, packageRoot, runCodex, clock: () => 'same', packageVersion: '0.1.0' });
  await rm(path.join(home, '.agents', 'plugins', 'marketplace.json'));
  calls.length = 0;
  const result = await installPlugin({ home, packageRoot, runCodex, clock: () => 'same', packageVersion: '0.1.0' });
  assert.equal(result.status, 'repaired');
  assert.equal(JSON.parse(await readFile(path.join(home, '.agents', 'plugins', 'marketplace.json'), 'utf8')).plugins[0].name, 'engineering');
  assert.deepEqual(calls.map((args) => args.slice(0, 2)), [['--version'], ['plugin', 'list'], ['plugin', 'add'], ['plugin', 'list']]);
});

test('refuses unrecognized files added to an owned plugin', async () => {
  const { home, packageRoot } = await fixture();
  const runCodex = successfulCodex([], home);
  await installPlugin({ home, packageRoot, runCodex, clock: () => 'same', packageVersion: '0.1.0' });
  await writeFile(path.join(home, 'plugins', 'engineering', 'foreign.txt'), 'mine');
  await assert.rejects(
    installPlugin({ home, packageRoot, runCodex, clock: () => 'same', packageVersion: '0.1.0' }),
    /foreign.txt/,
  );
});

test('refuses an existing plugin without installer ownership', async () => {
  const { home, packageRoot } = await fixture();
  await mkdir(path.join(home, 'plugins', 'engineering'), { recursive: true });
  await writeFile(path.join(home, 'plugins', 'engineering', 'foreign.txt'), 'mine');
  await assert.rejects(
    installPlugin({ home, packageRoot, runCodex: successfulCodex([], home), clock: () => 'now', packageVersion: '0.1.0' }),
    /not owned/,
  );
});

test('failed Codex registration restores source and marketplace', async () => {
  const { home, packageRoot } = await fixture();
  const marketplacePath = path.join(home, '.agents', 'plugins', 'marketplace.json');
  await mkdir(path.dirname(marketplacePath), { recursive: true });
  await writeFile(marketplacePath, JSON.stringify({ name: 'personal', plugins: [{ name: 'other' }] }));
  const runCodex = async (args) => {
    if (args[0] === '--version') return { code: 0, stdout: 'codex', stderr: '' };
    if (args[1] === 'list') return { code: 0, stdout: '{"installed":[]}', stderr: '' };
    return { code: 1, stdout: '', stderr: 'registration failed' };
  };
  await assert.rejects(installPlugin({ home, packageRoot, runCodex, clock: () => 'now', packageVersion: '0.1.0' }), /registration failed/);
  await assert.rejects(stat(path.join(home, 'plugins', 'engineering')), { code: 'ENOENT' });
  assert.deepEqual(JSON.parse(await readFile(marketplacePath, 'utf8')).plugins, [{ name: 'other' }]);
});

test('failed verification removes a newly registered plugin', async () => {
  const { home, packageRoot } = await fixture();
  const calls = [];
  const codex = successfulCodex(calls, home);
  const runCodex = async (args) => {
    const result = await codex(args);
    if (args[1] === 'list') result.stdout = result.stdout.replace('"enabled":true', '"enabled":false');
    return result;
  };
  await assert.rejects(installPlugin({ home, packageRoot, runCodex, clock: () => 'now', packageVersion: '0.1.0' }), /verification failed/);
  assert.deepEqual(calls.at(-2), ['plugin', 'remove', 'engineering@personal']);
  await assert.rejects(stat(path.join(home, 'plugins', 'engineering')), { code: 'ENOENT' });
});

test('missing Codex fails before filesystem mutation', async () => {
  const { home, packageRoot } = await fixture();
  const runCodex = async () => ({ code: 127, stdout: '', stderr: 'not found' });
  await assert.rejects(installPlugin({ home, packageRoot, runCodex, clock: () => 'now', packageVersion: '0.1.0' }), /Codex CLI/);
  await assert.rejects(stat(path.join(home, 'plugins')), { code: 'ENOENT' });
});

test('update replaces an owned plugin and cachebuster', async () => {
  const { home, packageRoot } = await fixture();
  const runCodex = successfulCodex([], home);
  await installPlugin({ home, packageRoot, runCodex, clock: () => 'first', packageVersion: '0.1.0' });
  await writeFile(path.join(packageRoot, 'plugin', 'skills', 'plan', 'SKILL.md'), 'plan-v2\n');
  const result = await updatePlugin({ home, packageRoot, runCodex, clock: () => 'second', packageVersion: '0.2.0' });
  assert.equal(result.status, 'updated');
  const plugin = JSON.parse(await readFile(path.join(home, 'plugins', 'engineering', '.codex-plugin', 'plugin.json'), 'utf8'));
  assert.equal(plugin.version, '0.1.0+codex.second');
  assert.equal(await readFile(path.join(home, 'plugins', 'engineering', 'skills', 'plan', 'SKILL.md'), 'utf8'), 'plan-v2\n');
});
