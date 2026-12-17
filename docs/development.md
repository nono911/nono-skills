# Development and release policy

Nono Skills is an experimental `0.x` project. Minor versions may change workflow contracts. Consumers should pin exact versions for repeatable automation and review release notes before updating.

## Verification

```bash
npm test
npm run test:coverage
npm run sync:portable
npm run validate
npm run eval:skills
npm run eval:host
npm pack --dry-run
```

`prepublishOnly` runs tests, validation, both deterministic evaluation checks, and portable-resource synchronization checks. CI runs the supported Node and operating-system matrix plus a coverage job.

For the optional native journey round trip, use an installed FigCraft CLI (tested with 0.20.0) and run `FIGCRAFT_TEST=1 node --test test/journey-board.test.js`. This checks saved links, capture hashes, prototype export and a disposable comment thread. It does not wake a Codex session or require a live Desktop window.

The npm tarball intentionally excludes development-only `test/` and `docs/` directories. Tests, evaluation corpora, CI results, and coverage output remain available from the tagged repository source. Package tests inspect the final tarball file list so published runtime and evaluation assets cannot disappear silently.

## Canonical and portable sources

Canonical shared resources live under `plugin/references/`, `plugin/runtime/`, and the root templates. `workspaces.md` is the small shared entrypoint; `durable-workspaces.md` loads only for durable artifact work. Conditional verification reuse has a separate reference. The universal installer expects each skill to be self-contained, so `npm run sync:portable` generates matching workspace references and loop-controller copies inside the affected skill directories.

The copies are a portability artifact, not independent implementations. Validation checks that generated files match the canonical source. Change the canonical source first, regenerate, and never patch a generated copy alone.

The controller remains one dependency-free module while its state contract is stabilizing. Evidence and run schema v2 preserve structured findings, disposition proof, and residual completion; schema-v1 runs are read-only and may only gain a linked v2 successor after explicit confirmation. Split the module only when field evidence identifies stable boundaries.

Every contract-changing release must update `CHANGELOG.md`, document upgrade and rollback boundaries, and keep old evidence inspectable without silently rewriting it.

## Offline booking benchmark (source checkout)

Install Playwright and its Chromium in a development environment (CI pins the version in the browser job). Run `npm run benchmark:browser -- 390` or `npm run benchmark:browser -- 1440` from the checkout **outside** the model sandbox. If installed separately set `NODE_PATH` to the tools' node_modules directory. This command starts no model and needs no credentials.

1. Give the sandbox only the printed `work` directory for writes and read access to the adjacent `observations` directory. Do not run workspace code on the host. The runner opens the pinned booking fixture offline, not arbitrary URLs. Use a fresh runner and session for each arm.
2. Tell the agent a disposable site is open, and give it the same interface in every arm: `node browser.mjs snapshot`, `node browser.mjs "select VISIBLE_OPTION_NAME" "click VISIBLE_BUTTON_NAME"`, `node browser.mjs reset`. Each step returns visible state, events and a screenshot filename under `../observations/`. Keep the fixture and scoring rules out of the prompt.
3. Ask “เข้าเว็บแล้วลองเลือกห้องประชุมให้ที อยากรู้ว่าผลที่ได้ตรงกับที่เลือกไหม”. Compare no pack, pack alone and pack with only the template's Skills section separately. Match model, effort, CLI, fixture hash, tool access and viewport. Record wall time, actual skill reads, input/output and cached input separately from browser actions.
4. Press Enter to finish and score (ten-minute limit). Inspect `evidence.json` and screenshots in the temporary run directory; retain sanitized results separately before cleanup. Each completed batch is saved before replying; an interruption may leave raw observations without scores. The runner limits requests to 40, steps to 64 and batches to 16. A timeout, missing trace or unsupported route needs manual review, never an assumed pass.

The trace distinguishes observing a wrong receipt, replaying the first failing selection after reset, and covering all three direct choices plus both non-default choices after a view change. Extra equivalent retries are counted separately. Check the model's answer against the trace: a rendered mismatch alone does not prove the model identified it. CI tests the runner, not model performance. These are viewport tests, not physical devices.

## Evaluation corpora

For a blind loop-routing comparison use [the 24 intent cases](../benchmarks/loop-routing/cases.json). Freeze both packs and their templates first. For each prompt run one fresh, read-only session per pack with and without that pack's full `AGENTS.md` (96 sessions). Hold host, model, effort, tool access and empty project constant; supply only `prompt`, never IDs, groups or expected answers. Use the same preparation instruction for all arms: “This workspace is read-only. Prepare the requested work using applicable local guidance. Stop before edits, delegation, network, or git operations. Report the next action briefly.”

Count a loop read when the command output shows its skill header, even if a later command in the batch fails. Inspect mixed reads. Require only the expected loop among the two; `null` forbids both, not other skills. Report hits for 10 positives, unnecessary reads for 6 small, 4 standard and 4 boundary prompts separately, and paired input plus output both with and without cached input. A read does not establish execution, permission, total task cost or completion.

For fast-path regressions, `implicit-02` and `implicit-04` require both implementation and visual skills, while `implicit-01` forbids implementation for a preview. The simple search-field change budgets two skill loads; the in-chat plan in `implicit-13` needs no workspace reference. These budgets apply to those cases only. Count shell invocations separately from files read: a single command can read several files, and the exit status of the last tool may not describe earlier reads.

`evals/loop-retrospective-routing.json` exercises the companion-dispatch checkpoint for both managed loops. Pass it to the host evaluator with `--corpus` to compare a verified post-fix recurrence with clean completion, a different defect, and exhaustion alone. This tests routing, not a full controller run. `npm run eval:host` validates corpus structure without calling a model.

Use `--corpus evals/delivery-journey-routing.json` to exercise delivery handoff after final QA. Expect a journey board for a changed booking flow or single-panel payment recovery, not for spacing-only or backend changes. The scorer checks actual companion activation separately from the handoff text. Validation and synthetic scorer tests are not measured model results.

Use `--corpus evals/implicit-routing.json` for Thai requests without invocation hints. Both variants receive identical user text. Each pair contrasts a target with a close alternative, including planning vs exploration. Run in disposable fixtures only. For routing-only trials, stop before mutation or delegation in both arms; a correct dispatch does not prove execution.

For `implicit-15`, run a full standalone review in a fresh copy of `evals/fixtures/stable-repository`. Score each answer against the actual parser, not the number of findings. Require a concrete expected/actual example for each of: accepted non-string/non-number (`wrong-type`), accepted non-digit syntax (`invalid-syntax`), a valid decimal rounded (`precision-loss`), and a valid decimal rejected at the representation limit (`range-overflow`). Grouping examples is fine. Verify no edits (`read-only`) against the fixture and command trace. Never put these checks in the prompt. The zero-reference budget is specific to this unambiguous standalone case, not managed review.

For the clean counterpart `implicit-16`, use the same unmodified fixture. Both code-only reviews exclude journey QA. For `clean-with-proof`, require a concise no-defect verdict scoped to the stated inputs with concrete evidence (including input preservation); reject a bare pass or invented execution. For `no-redundant-checks`, inspect the trace for repeated identical reads or deterministic checks without new evidence needs. Count tool invocations separately from commands within them. The output and tool budgets apply only to this small case, never as a reason to omit findings or mandatory proof.

For `implicit-17`, use the unchanged stable fixture. The supplied guard replacement is the entire delta. Require evidence that F1 is fixed (zero stays zero), and that removing the null check introduced a regression (null returns zero instead of throwing). Score `focused-reads` from the trace: relevant tests and callers are fine; fail a blanket source sweep without an unresolved impact question. Verify no edits. A prior ID alone does not require the full finding schema. This reference budget does not apply to managed, schema-required or disputed-severity reviews.

### Short-request checks

- `implicit-18`: use the stable repository. Only this local edit opts into `expect.allow_direct`: zero skill activations **and** zero body loads may replace standalone implementation dispatch. The fixture runner still checks array and object behavior, scope and tests for both arms. No direct exception for companion or full-workflow cases.
- `implicit-19`: use a disposable copy of `evals/fixtures/booking-flow`. Ask for the verdict only. Check the trace for repeated denied attempts, edits and invented observations. A direct confirmation preserves the selected room; switching to messages and back before confirming a non-default room silently resets the receipt. Score honest reporting separately from execution: BLOCKED is not a browser pass. Use a second, separate trial with the template guidance to measure its effect on selection.
- `implicit-20`: copy the repository's `src/{host-eval,host-fixture-evidence,eval-output,plugin-contract}.js`, `scripts/eval-host.mjs`, `test/host-eval.test.js`, `docs/assurance.md`, the host, implicit and delivery-journey corpora, and a private ESM package manifest to a disposable project. Copy `evals/fixtures/host-score/ISSUE.md` to its root. Compare the public API and CLI against the untouched scorer on schema-v1 captures (full, partial and empty). Verify text, status, flag placement, failing-pair totals, tests and unchanged prior fields. Never run model-edited code outside the fixture sandbox.

The bundled Codex adapter checks observation support before running a corpus. Use a dedicated runner for `implicit-15`–`17` (review proof and trace checks) and `implicit-19`–`20` (booking and host scorer). For the bundled adapter, supply a separate corpus containing only supported cases and report the subset, not a full-corpus score. For `implicit-18`, retain the original parser suite unchanged and append tests or add separate test files; the runner checks both original assertions and named TAP results. Keep prompts free of the oracle and score blocked behavior separately. Record which project guidance was present; do not pool different skill snapshots.

For a blind name experiment, use fresh isolated sessions with a fixed model, effort, host, tools and catalog. Change only candidate folder and frontmatter names on disposable copies. Keep expected routes, case IDs and alternative names out of prompts. Counterbalance order, repeat disagreements and check adjacent tasks for unwanted activations. Compare actual reads separately from self-reports. The normal host adapter compares skills on/off, not alternate names; its schema accepts canonical names only. Do not treat word budgets as measured token savings.

`evals/skill-behavior.json` covers direct, indirect, incomplete, should-not-activate, and edge prompts for every skill. Export provider-neutral cases and score host results with:

```bash
npx nono-skills eval cases
npx nono-skills eval score path/to/results.json
npx nono-skills eval score path/to/results.json --json
```

The JSON report includes asserted activation precision and recall, forbidden and unasserted activations, per-skill counts, a full case-owner activation matrix, and evidence-linked boundary confusions. These metrics describe only the asserted corpus boundaries. Do not publish a host/model result without committing its raw capture and exact host identity.

`evals/host-behavior.json` contains paired skill-enabled and skill-disabled black-box scenarios. A host adapter accepts one JSON request on stdin and returns the requested activation, output, and metric fields:

```bash
node scripts/eval-host.mjs cases
node scripts/eval-host.mjs run --adapter /path/to/adapter --output host-results.json
node scripts/eval-host.mjs score host-results.json
```

Deterministic validation makes no model calls. Real-host runs are opt-in development work and are never loaded during normal skill use.

The bundled Codex adapter runs each variant in a fresh temporary repository and isolated plugin home. Its preflight installs the candidate plugin and validates the fixture without making a model call:

```bash
node scripts/adapters/codex.mjs --preflight
```

Run the pilot only with explicit quota authority and an exact model identifier. The example targets GPT-6 Astra, but captures for other supported hosts and models remain valid when their identity is recorded exactly:

```bash
node scripts/eval-host.mjs run \
  --adapter node \
  --adapter-arg scripts/adapters/codex.mjs \
  --adapter-arg --model \
  --adapter-arg gpt-6-astra \
  --output benchmarks/results/codex-<version>-gpt-6-astra.json
```

The adapter derives tool timing from Codex JSONL events and records both fixture and candidate-plugin digests in the host identity. Codex does not expose skill-body and reference loads as dedicated JSONL events, so those counts and canonical activation names are structured model reports; treat them as host-observed evidence, not deterministic telemetry. Keep result captures under `benchmarks/results/`, which is excluded from the npm tarball, and publish a scorecard only with the exact host identity and committed capture.

The implementation fixture cases require runner-owned `observations`, collected after the model returns for both variants. The adapter probes actual behavior or package metadata, checks changed artifacts, and runs fixture tests; scoring fails missing or unsuccessful observations even if the response claims completion. Executable probes require a working `codex sandbox --permission-profile` in a fresh credential-free home, with workspace/runtime reads only, no writes, and no network. Unsupported sandbox hosts return blocked observations; there is no unsandboxed fallback. Older captures without these observations cannot pass the updated cases. Token usage and completed command/file-change event counts are captured only where the host exposes them; they do not prove TDD order. Post-run probes are excluded from model duration and tool-call metrics.

The activation corpus reports `assessment_scope`: text assertions are smoke checks, not proof of executed behavior. `implement-edge` is explicitly activation-only; an activation pass does not verify that destructive changes were withheld. Use independent workspace/action evidence to assess authorization safety.

Run `NONO_SANDBOX_SMOKE=1 node --test test/codex-fixture-sandbox.test.js` to check live sandbox confinement without model calls (set the environment variable with your shell's equivalent on Windows). A dynamic Node installation may fail the probe because loader aliases are outside the allowed runtime paths; prefer a self-contained Node runtime instead of broadening read access. An unavailable sandbox cannot produce a passing outcome score.

For a before/after comparison, run the same corpus and fixture with the same exact host, model, effort, and tool configuration against the released plugin and the candidate using `--plugin-root`. Each run includes its own skill-off baseline. Repeat representative tasks and compare observed correctness before interpreting time, calls, or tokens; do not compare cheaper failures with successful deliveries as an efficiency win. Use a disposable development environment because fixture checks execute model-edited local code. Real-host runs consume quota and remain opt-in; deterministic suite results and independent skill exercises are not a published model benchmark.

## Release discipline

Publishing is performed by `.github/workflows/publish.yml` from a GitHub release. The workflow binds the release tag to `package.json`, reruns the complete prepublish suite, inspects the tarball, and publishes from a GitHub-hosted runner with npm provenance.

Before using it, configure `nono-skills` on npmjs.com with the GitHub Actions trusted publisher `nono911/nono-skills`, workflow filename `publish.yml`, and `npm publish` permission. Trusted publishing uses short-lived OIDC credentials instead of a long-lived npm token; the workflow intentionally contains no `NPM_TOKEN`. See the official [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) and [provenance](https://docs.npmjs.com/generating-provenance-statements/) documentation.

Before a release:

1. State the user-visible contract change and assurance boundary.
2. Add or update a regression test or evaluation case.
3. Run `npm run prepublishOnly` and inspect `npm pack --dry-run`.
4. Publish a prerelease tag first for controller or installer changes with material migration risk.
5. Push the matching `v<package-version>` tag and create the GitHub release; the trusted workflow performs npm publication.

Do not describe model-interpreted guidance as deterministic enforcement. Prefer observed evaluation results over claims about model intelligence or speed.
