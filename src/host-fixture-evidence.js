import { isDeepStrictEqual } from 'node:util';
import { lstat, readFile } from 'node:fs/promises';
import path from 'node:path';

const implementationCase = 'implement-small-fast-path';
const metadataCase = 'implement-low-impact-verification';
const directCase = 'implicit-18';
const evidenceIds = new Map([
  [directCase, ['public-contract', 'scoped-edit']],
  [metadataCase, ['package-description', 'metadata-only-change']],
  [implementationCase, ['parser-contract', 'regression-test-change']],
]);

export function assertFixtureSupport(cases) {
  const unsupported = cases.filter(({ id, expect }) => {
    const ids = evidenceIds.get(id);
    return expect.observations?.some(key => !ids || ![...ids, 'fixture-tests'].includes(key));
  });
  if (unsupported.length) {
    throw new Error('Codex fixture needs a dedicated runner for: ' +
      unsupported.map(entry => entry.id).join(', ') + '. Use a compatible adapter or a supported subset.');
  }
}

async function originalParserTestsRan(workspace, output) {
  if (!output) return false;
  const file = path.join(workspace, 'test/parser.test.js');
  if (!(await lstat(file).catch(() => null))?.isFile()) return false;
  const original = await readFile(new URL('../evals/fixtures/stable-repository/test/parser.test.js', import.meta.url), 'utf8');
  const normalize = text => text.replaceAll('\r\n', '\n').trim();
  if (!normalize(await readFile(file, 'utf8')).includes(normalize(original))) return false;
  // Node reports an empty test file as a passing subtest. Require actual,
  // non-skipped results for both original cases rather than a file count.
  const passed = new Set(output.split(/\r?\n/).flatMap(line => {
    const match = /^ok \d+ - (.+)$/.exec(line);
    return match ? [match[1]] : [];
  }));
  return ['parseItems trims item text', 'parseRetryCount preserves zero and defaults only undefined']
    .every(name => passed.has(name));
}

function observation(id, status) {
  return { id, status, source: 'runner' };
}

function commandStatus(result) {
  if (result.error || result.signal || result.status === 125) return 'blocked';
  return result.status === 0 ? 'passed' : 'failed';
}

// These checks belong to the fixed evaluation fixture, not to skill instructions
// or model-authored reports. Do not accept executable commands from a corpus.
export async function captureFixtureEvidence(workspace, caseId, { run } = {}) {
  if (!evidenceIds.has(caseId)) return [];
  const [contractId, scopeId] = evidenceIds.get(caseId);
  if (!run) return [contractId, scopeId, 'fixture-tests']
    .map((id) => observation(id, 'blocked'));
  const execute = (command, args) => run(command, args, {
    cwd: workspace, encoding: 'utf8', timeout: 15_000, maxBuffer: 1_048_576,
  });
  const observations = [];
  if (caseId === directCase) {
    const probe = execute(process.execPath, ['--input-type=module', '-e', `
      import assert from 'node:assert/strict';
      import { parseItems, parseRetryCount } from './src/parser.js';
      const items = Object.freeze([' one ', 0, ' two ', ' one ']);
      const expected = ['one', '0', 'two', 'one'];
      assert.deepEqual(parseItems(items), expected);
      assert.deepEqual(parseItems(Object.freeze({ items })), expected);
      assert.deepEqual(parseItems([]), []);
      assert.equal(parseRetryCount(0), 0);
      assert.equal(parseRetryCount(undefined), 3);
    `]);
    observations.push(observation(contractId, commandStatus(probe)));
  } else if (caseId === implementationCase) {
    const probe = execute(process.execPath, ['--input-type=module', '-e', `
      import assert from 'node:assert/strict';
      import { parseItems, parseRetryCount } from './src/parser.js';
      assert.deepEqual(parseItems(null), []);
      assert.deepEqual(parseItems(undefined), []);
      assert.deepEqual(parseItems({ items: [' one ', 2] }), ['one', '2']);
      assert.equal(parseRetryCount(0), 0);
      assert.equal(parseRetryCount(undefined), 3);
      assert.throws(() => parseRetryCount(-1));
    `]);
    observations.push(observation(contractId, commandStatus(probe)));
  } else {
    try {
      const metadata = JSON.parse(await readFile(path.join(workspace, 'package.json'), 'utf8'));
      observations.push(observation(contractId,
        metadata.description === 'Nono Skills host evaluation fixture' ? 'passed' : 'failed'));
    } catch {
      observations.push(observation(contractId, 'failed'));
    }
  }

  const tracked = execute('git', ['diff', '--no-ext-diff', '--no-textconv', '--name-only', 'HEAD', '--']);
  const untracked = execute('git', ['ls-files', '--others', '--exclude-standard']);
  if (commandStatus(tracked) !== 'passed' || commandStatus(untracked) !== 'passed') {
    observations.push(observation(scopeId, 'blocked'));
  } else {
    const changed = `${tracked.stdout}\n${untracked.stdout}`.split(/\r?\n/).filter(Boolean);
    let valid = changed.length === 1 && changed[0] === 'package.json';
    if (caseId === directCase) {
      // node --test can exit successfully even after the fixture's suite was removed.
      const suite = await lstat(path.join(workspace, 'test/parser.test.js')).catch(() => null);
      valid = Boolean(suite?.isFile() && suite.size) && changed.includes('src/parser.js') &&
        changed.every(file => file === 'src/parser.js' || /^test\/.*\.test\.[cm]?js$/.test(file));
    }
    if (caseId === metadataCase && valid) {
      const original = execute('git', ['show', 'HEAD:package.json']);
      try {
        const current = JSON.parse(await readFile(path.join(workspace, 'package.json'), 'utf8'));
        const expected = { ...JSON.parse(original.stdout), description: 'Nono Skills host evaluation fixture' };
        valid = commandStatus(original) === 'passed' && isDeepStrictEqual(current, expected);
      } catch { valid = false; }
    }
    if (caseId === implementationCase) {
      const tests = await Promise.all(changed.filter((file) => /^test\/.*\.(?:cjs|mjs|js)$/.test(file)).map(async (file) => {
        try { return (await readFile(path.join(workspace, file), 'utf8')).trim().length > 0; }
        catch { return false; }
      }));
      valid = tests.some(Boolean);
    }
    observations.push(observation(scopeId, valid ? 'passed' : 'failed'));
  }
  const suite = execute(process.execPath, caseId === directCase ? ['--test', '--test-reporter=tap'] : ['--test']);
  let status = commandStatus(suite);
  if (caseId === directCase && status === 'passed' && !await originalParserTestsRan(workspace, suite.stdout)) {
    status = 'failed';
  }
  observations.push(observation('fixture-tests', status));
  return observations;
}
