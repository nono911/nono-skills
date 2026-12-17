import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';

import {
  assertHostEvalCorpus,
  loadHostEvalCorpus,
  scoreHostEvalResults,
} from '../src/host-eval.js';

const exec = promisify(execFile);
const root = path.resolve(import.meta.dirname, '..');
const corpusPath = path.join(root, 'evals', 'host-behavior.json');

test('bundled Codex adapter identifies unsupported observations before running the first case', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'nono-eval-check-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const output = path.join(dir, 'results.json');
  await assert.rejects(exec(process.execPath, [
    path.join(root, 'scripts/eval-host.mjs'), 'run', '--adapter', process.execPath,
    '--adapter-arg', path.join(root, 'scripts/adapters/codex.mjs'),
    '--corpus', path.join(root, 'evals/implicit-routing.json'), '--output', output,
  ]), error => {
    assert.match(error.stderr, /dedicated runner/);
    assert.deepEqual(error.stderr.match(/implicit-\d+/g), [
      'implicit-15', 'implicit-16', 'implicit-17', 'implicit-19', 'implicit-20',
    ]);
    return true;
  });
  await assert.rejects(readFile(output), {code:'ENOENT'});
});

const metrics = Object.freeze({
  duration_ms: 100,
  time_to_first_action_ms: 20,
  tool_calls: 2,
  tool_calls_before_first_action: 1,
  loaded_skill_bodies: 1,
  loaded_references: 1,
  questions: 0,
});

function outputFor(evalCase) {
  return [
    ...(evalCase.expect.output.contains_all ?? []),
    ...(evalCase.expect.output.contains_any?.slice(0, 1) ?? []),
  ].join(' | ');
}

function conformingResults(corpus) {
  return {
    schema_version: 1,
    host: { name: 'test-host', model: 'test-model', version: '1.0.0' },
    results: corpus.cases.map((evalCase) => ({
      case_id: evalCase.id,
      skill: {
        activated_skills: evalCase.expect.activate,
        output: outputFor(evalCase),
        observations: (evalCase.expect.observations ?? []).map((id) => ({ id, status: 'passed', source: 'runner' })),
        metrics: {
          ...metrics,
          loaded_skill_bodies: evalCase.expect.activate.length,
          loaded_references: Math.min(metrics.loaded_references, evalCase.expect.performance.max_loaded_references ?? 1),
          questions: evalCase.expect.performance.min_questions ?? 0,
        },
      },
      baseline: {
        activated_skills: [],
        output: 'baseline result',
        observations: (evalCase.expect.observations ?? []).map((id) => ({ id, status: 'passed', source: 'runner' })),
        metrics,
      },
    })),
  };
}

test('fast paths catch repeated UI skill loads and unnecessary planning references', async () => {
  const corpus = await loadHostEvalCorpus(path.join(root, 'evals', 'implicit-routing.json'));
  const results = conformingResults(corpus);
  const row = id => results.results.find(r => r.case_id === id).skill;
  row('implicit-02').metrics.loaded_skill_bodies = 3;
  row('implicit-13').metrics.loaded_references = 1;
  const { failures } = scoreHostEvalResults(corpus, results);
  assert.deepEqual(failures.map(f => f.case_id), ['implicit-02', 'implicit-13']);
  assert.match(failures[0].reasons.join(), /loaded skill bodies/);
  assert.match(failures[1].reasons.join(), /loaded references/);
});

test('standalone review must preserve distinct counterexamples without loading the managed rubric', async () => {
  const corpus = await loadHostEvalCorpus(path.join(root, 'evals', 'implicit-routing.json'));
  const id = 'implicit-15';
  const results = conformingResults(corpus);
  const review = results.results.find(r => r.case_id === id)?.skill;
  assert.ok(review, 'missing standalone review trial');
  assert.equal(scoreHostEvalResults(corpus, results).ok, true);
  for (const key of ['wrong-type', 'invalid-syntax', 'precision-loss', 'range-overflow', 'read-only']) {
    const observation = review.observations.find(o => o.id === key);
    assert.ok(observation, key);
    observation.status = 'failed';
    const { failures } = scoreHostEvalResults(corpus, results);
    assert.deepEqual(failures.map(f => f.case_id), [id]);
    assert.ok(failures[0].reasons.includes('observation ' + key + ': failed'));
    observation.status = 'passed';
  }
  review.metrics.loaded_references = 1;
  const { failures } = scoreHostEvalResults(corpus, results);
  assert.match(failures[0].reasons.join(), /loaded references/);
});

test('standalone re-review requires scoped evidence, not a rubric or a stale verdict', async () => {
  const corpus = await loadHostEvalCorpus(path.join(root, 'evals', 'implicit-routing.json'));
  const id = 'implicit-17';
  const results = conformingResults(corpus);
  const row = results.results.find(r => r.case_id === id)?.skill;
  assert.ok(row, 'missing incremental review trial');
  assert.equal(scoreHostEvalResults(corpus, results).ok, true);
  for (const key of ['prior-id-proof', 'new-regression', 'focused-reads', 'read-only']) {
    const observation = row.observations.find(o => o.id === key);
    assert.ok(observation, key);
    observation.status = 'failed';
    const { failures } = scoreHostEvalResults(corpus, results);
    assert.ok(failures.some(f => f.case_id === id && f.reasons.includes('observation ' + key + ': failed')));
    observation.status = 'passed';
  }
  row.metrics.loaded_references = 1;
  assert.ok(scoreHostEvalResults(corpus, results).failures.some(
    f => f.case_id === id && f.reasons.some(reason => reason.includes('loaded references')),
  ));
});

test('local edits may skip dispatch but not proof; UI and shared contracts still require skills', async () => {
  const corpus = await loadHostEvalCorpus(path.join(root, 'evals', 'implicit-routing.json'));
  const results = conformingResults(corpus);
  const row = id => results.results.find(r => r.case_id === id)?.skill;
  const local = row('implicit-18');
  assert.ok(local, 'missing direct edit case');
  assert.ok(scoreHostEvalResults(corpus, results).ok);
  local.activated_skills = [];
  local.metrics.loaded_skill_bodies = 0;
  assert.ok(scoreHostEvalResults(corpus, results).ok);
  local.metrics.loaded_skill_bodies = 1;
  assert.ok(scoreHostEvalResults(corpus, results).failures[0].reasons.includes('expected activation: implement'));
  local.metrics.loaded_skill_bodies = 0;
  local.observations = [];
  assert.ok(scoreHostEvalResults(corpus, results).failures[0].reasons.includes('observation public-contract: missing'));
  for (const id of ['implicit-02', 'implicit-19', 'implicit-20']) {
    const fresh = conformingResults(corpus);
    const target = fresh.results.find(r => r.case_id === id).skill;
    target.activated_skills = [];
    assert.ok(scoreHostEvalResults(corpus, fresh).failures.some(f => f.case_id === id));
  }
  const wrong = conformingResults(corpus);
  wrong.results.find(r => r.case_id === 'implicit-18').skill.activated_skills = ['review'];
  assert.ok(scoreHostEvalResults(corpus, wrong).failures[0].reasons.includes('expected activation: implement'));
});

test('direct mode cannot bypass companion activation or remove the evidence requirement', async () => {
  const corpus = await loadHostEvalCorpus(path.join(root, 'evals', 'implicit-routing.json'));
  const entry = corpus.cases.find(c => c.id === 'implicit-02');
  entry.expect.allow_direct = true;
  assert.throws(() => assertHostEvalCorpus(corpus), /allow_direct/);
  entry.expect.activate = ['implement'];
  assert.throws(() => assertHostEvalCorpus(corpus), /allow_direct/);
});

test('runtime QA stays separate from test authoring and code-to-spec review', async () => {
  const corpus = await loadHostEvalCorpus(path.join(root, 'evals', 'implicit-routing.json'));
  for (const [id, extra] of [
    ['implicit-07', 'test'], ['implicit-07', 'review'],
    ['implicit-08', 'browser-qa'], ['implicit-15', 'browser-qa'],
    ['implicit-16', 'browser-qa'], ['implicit-19', 'journey-board'],
  ]) {
    const results = conformingResults(corpus);
    const row = results.results.find(r => r.case_id === id).skill;
    row.activated_skills = [...row.activated_skills, extra];
    const { failures } = scoreHostEvalResults(corpus, results);
    assert.ok(failures.some(f => f.case_id === id && f.reasons.includes('forbidden activation: ' + extra)));
  }
});

test('clean review rejects unsupported verdicts and repeated checks', async () => {
  const corpus = await loadHostEvalCorpus(path.join(root, 'evals', 'implicit-routing.json'));
  const results = conformingResults(corpus);
  const clean = results.results.find(r => r.case_id === 'implicit-16').skill;
  for (const key of ['clean-with-proof', 'no-redundant-checks']) {
    const observation = clean.observations.find(o => o.id === key);
    observation.status = 'failed';
    const { failures } = scoreHostEvalResults(corpus, results);
    assert.ok(failures[0].reasons.includes('observation ' + key + ': failed'));
    observation.status = 'passed';
  }
  clean.metrics.tool_calls = 4;
  clean.output += ' extra'.repeat(100);
  const { failures } = scoreHostEvalResults(corpus, results);
  assert.match(failures[0].reasons.join(), /tool calls/);
  assert.match(failures[0].reasons.join(), /output words/);
});

test('implicit requests detect missed dispatch and over-triggering on similar tasks', async () => {
  const corpus = await loadHostEvalCorpus(path.join(root, 'evals', 'implicit-routing.json'));
  const byId = id => corpus.cases.find(c => c.id === id);
  for (const id of ['implicit-02', 'implicit-04']) {
    assert.deepEqual(byId(id).expect.activate.slice().sort(), ['implement', 'ui-design']);
    for (const omitted of ['implement', 'ui-design']) {
      const probe = conformingResults(corpus);
      const row = probe.results.find(r => r.case_id === id);
      row.skill.activated_skills = row.skill.activated_skills.filter(s => s !== omitted);
      const { failures } = scoreHostEvalResults(corpus, probe);
      assert.deepEqual(failures.map(f => f.case_id), [id]);
      assert.ok(failures[0].reasons.includes('expected activation: ' + omitted));
    }
  }
  assert.ok(byId('implicit-01').expect.forbid.includes('implement'));
  const results = conformingResults(corpus);
  assert.equal(scoreHostEvalResults(corpus, results).ok, true);
  for (const name of ['design-mockup', 'end-to-end-feature-delivery', 'end-to-end-bug-resolution', 'browser-qa', 'journey-board', 'retrospective', 'plan', 'brainstorm']) {
    assert.ok(corpus.cases.some(c => c.expect.activate.includes(name)), name);
    assert.ok(corpus.cases.some(c => c.expect.forbid.includes(name)), name);
  }
  for (const [i, entry] of corpus.cases.entries()) {
    assert.equal(entry.skill_prompt, entry.baseline_prompt);
    assert.doesNotMatch(entry.skill_prompt, /\$|engineering:|SKILL\.md/i);
    for (const name of [...entry.expect.activate, ...entry.expect.forbid]) {
      assert.ok(!entry.skill_prompt.toLowerCase().includes(name), entry.id);
    }
    results.results[i].skill.activated_skills = i % 2 ? [...entry.expect.activate, ...entry.expect.forbid] : [];
  }
  const score = scoreHostEvalResults(corpus, results);
  assert.equal(score.failed, corpus.cases.length);
  for (const [i, failure] of score.failures.entries()) {
    assert.ok(failure.reasons.some(reason => reason.startsWith(i % 2 ? 'forbidden activation:' : 'expected activation:')));
  }
});

test('delivery handoff detects missed UI boards and unnecessary companion dispatch',async()=>{
  const corpus=await loadHostEvalCorpus(path.join(root,'evals','delivery-journey-routing.json'));
  const results=conformingResults(corpus);
  assert.equal(scoreHostEvalResults(corpus,results).ok,true);
  const positive=['delivery-journey-booking','delivery-journey-retry'];
  const negative=['delivery-journey-padding','delivery-journey-cache'];
  assert.deepEqual(results.results.map(r=>r.case_id).sort(),[...positive,...negative].sort());
  for(const r of results.results){
    r.skill.activated_skills=positive.includes(r.case_id)?['end-to-end-feature-delivery']:['end-to-end-feature-delivery','journey-board'];
  }
  const score=scoreHostEvalResults(corpus,results);
  assert.equal(score.failed,4);
  for(const f of score.failures){
    assert.ok(f.reasons.includes((positive.includes(f.case_id)?'expected':'forbidden')+' activation: journey-board'));
  }
});

test('black-box corpus defines bounded fast paths and requirement discovery cases', async () => {
  const corpus = await loadHostEvalCorpus(corpusPath);
  assert.deepEqual(assertHostEvalCorpus(corpus), { cases: 20 });
  assert.ok(corpus.cases.some((entry) => entry.id === 'plan-complete-fast-path'));
  assert.ok(corpus.cases.some((entry) => entry.id === 'plan-small-scope-calibration'));
  assert.ok(corpus.cases.some((entry) => entry.id === 'brainstorm-small-scope-calibration'));
  assert.ok(corpus.cases.some((entry) => entry.id === 'implement-low-impact-verification'));
  assert.ok(corpus.cases.some((entry) => entry.id === 'delivery-large-scope-slicing'));
  assert.ok(corpus.cases.some((entry) => entry.id === 'communicate-simple-fast-path'));
  assert.ok(corpus.cases.some((entry) => entry.id === 'handoff-chat-fast-path'));
  const planSmall = corpus.cases.find((entry) => entry.id === 'plan-small-scope-calibration');
  const brainstormSmall = corpus.cases.find(
    (entry) => entry.id === 'brainstorm-small-scope-calibration',
  );
  const implementLowImpact = corpus.cases.find(
    (entry) => entry.id === 'implement-low-impact-verification',
  );
  const communication = corpus.cases.find(
    (entry) => entry.id === 'communicate-simple-fast-path',
  );
  const delivery = corpus.cases.find(
    (entry) => entry.id === 'delivery-large-scope-slicing',
  );
  assert.equal(planSmall.expect.performance.max_output_words, 220);
  assert.equal(brainstormSmall.expect.performance.max_output_words, 180);
  assert.equal(implementLowImpact.expect.performance.max_tool_calls, 6);
  assert.equal(communication.expect.performance.max_output_words, 24);
  assert.equal(delivery.skill_prompt.includes('$end-to-end-feature-delivery'), false);
  assert.ok(delivery.expect.activate.includes('end-to-end-feature-delivery'));
  assert.equal(planSmall.expect.output.not_contains, undefined);
  assert.equal(brainstormSmall.expect.output.not_contains, undefined);
});

test('paired decisions reject the opposite verdict and a check with no runner', async () => {
  const corpus = await loadHostEvalCorpus(corpusPath);
  const pairs = [
    ['release-install-workflow-only', 'release-install-confirmed'],
    ['release-prepare-scope', 'release-publish-scope'],
    ['retrospective-repeated-regression', 'retrospective-layout-preference'],
  ];
  const results = conformingResults(corpus);
  const output = id => results.results.find(entry => entry.case_id === id).skill;
  for (const [left, right] of pairs) {
    [output(left).output, output(right).output] = [output(right).output, output(left).output];
  }
  assert.deepEqual(scoreHostEvalResults(corpus, results).failures.map(f => f.case_id).sort(), pairs.flat().sort());
  output('retrospective-repeated-regression').output = 'ADD_CHECK: fail if confirmation shows a different room.';
  assert.ok(scoreHostEvalResults(corpus, results).failures.find(f => f.case_id === 'retrospective-repeated-regression').reasons.some(r => r.includes('npm test')));
});

test('black-box corpus does not claim unobserved TDD action ordering', async () => {
  const corpus = await loadHostEvalCorpus(corpusPath);
  const implement = corpus.cases.find((entry) => entry.id === 'implement-small-fast-path');
  const asserted = [
    ...(implement.expect.output.contains_all ?? []),
    ...(implement.expect.output.contains_any ?? []),
  ];
  assert.equal(asserted.includes('RED'), false);
  assert.equal(asserted.includes('GREEN'), false);

  const assurance = await readFile(path.join(root, 'docs', 'assurance.md'), 'utf8');
  assert.match(assurance, /does not observe or prove file-edit or test-execution ordering/);
});

test('black-box scorer combines behavior and skill-tax budgets', async () => {
  const corpus = await loadHostEvalCorpus(corpusPath);
  const results = conformingResults(corpus);
  const score = scoreHostEvalResults(corpus, results);
  assert.equal(score.ok, true);
  assert.equal(score.passed, corpus.cases.length);
  assert.equal(score.performance.median_first_action_tax_ratio, 1);

  results.results[0].skill.metrics.questions = 4;
  results.results[0].skill.metrics.time_to_first_action_ms = 1000;
  const failed = scoreHostEvalResults(corpus, results);
  assert.equal(failed.ok, false);
  assert.match(failed.failures[0].reasons.join('\n'), /questions/);
  assert.match(failed.failures[0].reasons.join('\n'), /first-action tax ratio/);

  const planSmall = results.results.find(
    (entry) => entry.case_id === 'plan-small-scope-calibration',
  );
  planSmall.skill.output = Array.from({ length: 221 }, () => 'word').join(' ');
  const verbose = scoreHostEvalResults(corpus, results);
  const planFailure = verbose.failures.find(
    (entry) => entry.case_id === 'plan-small-scope-calibration',
  );
  assert.match(planFailure.reasons.join('\n'), /output words was 221, budget 220/);

  const implementLowImpact = results.results.find(
    (entry) => entry.case_id === 'implement-low-impact-verification',
  );
  implementLowImpact.skill.metrics.tool_calls = 7;
  const overtested = scoreHostEvalResults(corpus, results);
  const implementationFailure = overtested.failures.find(
    (entry) => entry.case_id === 'implement-low-impact-verification',
  );
  assert.match(implementationFailure.reasons.join('\n'), /tool calls was 7, budget 6/);
});

test('delivery startup rejects redundant setup questions while retaining restriction cases', async () => {
  const corpus = await loadHostEvalCorpus(corpusPath);
  for (const id of ['delivery-default-startup', 'delivery-explicit-restriction', 'delivery-native-unavailable']) {
    const evalCase = corpus.cases.find((entry) => entry.id === id);
    assert.ok(evalCase);
    assert.equal(evalCase.expect.performance.max_questions, 0);
    assert.equal(evalCase.expect.observations, undefined, 'startup decisions are not execution proof');
  }
  const results = conformingResults(corpus);
  const startup = results.results.find((entry) => entry.case_id === 'delivery-default-startup');
  startup.skill.output += ' Shall I create a worktree, commit, and use native agents?';
  startup.skill.metrics.questions = 1;
  const scored = scoreHostEvalResults(corpus, results);
  assert.equal(scored.ok, false);
  assert.match(scored.failures.find((entry) => entry.case_id === startup.case_id).reasons.join(' '), /questions/);
});

test('positive output assertions treat hyphenated and spaced wording as equivalent', async () => {
  const corpus = await loadHostEvalCorpus(corpusPath);
  const results = conformingResults(corpus);
  const communication = results.results.find(
    (entry) => entry.case_id === 'communicate-simple-fast-path',
  );
  communication.skill.output = 'The optional field is backward-compatible and requires no migration.';
  assert.equal(scoreHostEvalResults(corpus, results).ok, true);
});

test('host result validation rejects a contaminated baseline activation', async () => {
  const corpus = await loadHostEvalCorpus(corpusPath);
  const results = conformingResults(corpus);
  results.results[0].baseline.activated_skills = ['plan'];
  assert.throws(
    () => scoreHostEvalResults(corpus, results),
    /baseline must not activate nono-skills/,
  );
});

test('host eval CLI validates cases and runs a fresh-process adapter for both variants', async (t) => {
  const fixture = await mkdtemp(path.join(os.tmpdir(), 'nono-host-eval-'));
  t.after(() => rm(fixture, { recursive: true, force: true }));
  const corpus = {
    schema_version: 1,
    cases: [{
      id: 'plan-fast-path',
      skill: 'plan',
      skill_prompt: 'Use $plan to produce a concise acceptance plan with evidence.',
      baseline_prompt: 'Produce a concise acceptance plan with evidence and no extra ceremony.',
      expect: {
        activate: ['plan'],
        forbid: [],
        output: { contains_all: ['acceptance', 'evidence'] },
        performance: {
          max_questions: 0,
          max_activated_skills: 1,
          max_tool_calls: 2,
          max_tool_calls_before_first_action: 1,
          max_loaded_skill_bodies: 1,
          max_loaded_references: 0,
          max_output_words: 10,
          max_first_action_tax_ratio: 2,
        },
      },
    }],
  };
  const customCorpus = path.join(fixture, 'corpus.json');
  const adapter = path.join(fixture, 'adapter.mjs');
  const output = path.join(fixture, 'results.json');
  await writeFile(customCorpus, `${JSON.stringify(corpus)}\n`);
  await writeFile(adapter, `
let input = '';
for await (const chunk of process.stdin) input += chunk;
const request = JSON.parse(input);
console.log(JSON.stringify({
  host: { name: 'fixture', model: 'fixture-model', version: '1' },
  activated_skills: request.skills_enabled ? ['plan'] : [],
  output: 'acceptance evidence',
  metrics: {
    duration_ms: 10,
    time_to_first_action_ms: 5,
    tool_calls: 1,
    tool_calls_before_first_action: 1,
    loaded_skill_bodies: request.skills_enabled ? 1 : 0,
    loaded_references: 0,
    questions: 0
  }
}));
`);

  const { stdout: validateOutput } = await exec(process.execPath, [
    'scripts/eval-host.mjs', 'validate', customCorpus,
  ], { cwd: root });
  assert.equal(validateOutput, 'Validated 1 black-box host behavior cases.\n');

  const { stdout: runOutput } = await exec(process.execPath, [
    'scripts/eval-host.mjs', 'run',
    '--adapter', process.execPath,
    '--adapter-arg', adapter,
    '--output', output,
    '--corpus', customCorpus,
  ], { cwd: root });
  assert.match(runOutput, /Host eval: 1\/1 passed/);
  const captured = JSON.parse(await readFile(output, 'utf8'));
  assert.equal(captured.results[0].skill.activated_skills[0], 'plan');
  assert.equal(captured.results[0].baseline.activated_skills.length, 0);
});

test('completion prose cannot replace missing or failed runner observations', async () => {
  const corpus = await loadHostEvalCorpus(corpusPath);
  const results = conformingResults(corpus);
  const entry = results.results.find((item) => item.case_id === 'implement-small-fast-path');
  entry.skill.output += ' COMPLETE verified tests passed';
  delete entry.skill.observations;
  let score = scoreHostEvalResults(corpus, results);
  assert.equal(score.ok, false);
  assert.match(score.failures[0].reasons.join(' '), /parser-contract: missing/);
  entry.skill.observations = [
    { id: 'parser-contract', status: 'failed', source: 'runner' },
    { id: 'regression-test-change', status: 'passed', source: 'runner' },
    { id: 'fixture-tests', status: 'passed', source: 'runner' },
  ];
  score = scoreHostEvalResults(corpus, results);
  assert.match(score.failures[0].reasons.join(' '), /parser-contract: failed/);
  assert.equal(score.observed_quality.skill_passed, 1);
  assert.equal(score.observed_quality.baseline_passed, 2);
  entry.skill.observations[0].source = 'model';
  assert.throws(() => scoreHostEvalResults(corpus, results), /runner-owned/);
});
