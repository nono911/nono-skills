# Nono Skills

[![CI](https://github.com/nono911/nono-skills/actions/workflows/ci.yml/badge.svg)](https://github.com/nono911/nono-skills/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/nono-skills)](https://www.npmjs.com/package/nono-skills)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/nono911/nono-skills/blob/main/LICENSE)
[![Skills: 25](https://img.shields.io/badge/skills-25-5c6ac4.svg)](#skills)

A reusable software-engineering skill pack for Codex and other Agent Skills hosts. It gives capable coding agents concise intent, evidence requirements, and escalation rules without forcing every task through a large workflow.

> **Project status:** experimental (`0.x`). Pin exact versions in repeatable setups and review release notes before updating.

## Quick start

- **Using Codex?** Install the native plugin: `npx nono-skills install`
- **Using Claude Code, Cursor, Windsurf, Kiro, OpenCode, Gemini CLI, or another Agent Skills host?** Use the universal installer: `npx skills@latest add nono911/nono-skills`

Choose one installation path for the same host and scope to avoid duplicate skill names.
## Requirements

- Node.js 20 or newer for the native installer and `nono-skills` maintenance CLI.
- A Codex release with plugin support for native installation, or a host supported by the open [`skills` CLI](https://github.com/vercel-labs/skills) for universal installation.

## Why Nono Skills

Standalone prompts and small skill collections are often enough for focused tasks. Nono Skills is for work that also benefits from shared engineering intent, explicit human escalation, independently reviewed changes, and bounded review-fix execution.

The 23 ordinary skills remain lightweight and model-directed. A scoped change, even with tests, stays scoped. Ask for ownership through verified handoff to request a managed loop without naming its mechanics. `end-to-end-feature-delivery` then defaults to task worktrees, up to two local commits, and native subagents without another setup confirmation; explicit restrictions still win. `end-to-end-bug-resolution` retains its isolation and commit approval gate. See [how routing works](docs/engineering-loops.md).

## What it provides

- 25 focused skills spanning discovery, implementation, review, testing, communication, product guides, handoff, design, migration, QA, and release readiness.
- `end-to-end-feature-delivery` for features and `end-to-end-bug-resolution` for proven defects.
- Native Codex packaging under the `engineering` namespace and portable Agent Skills folders.
- Deterministic contract validation plus paired black-box scenarios for measuring host behavior and workflow overhead.

```mermaid
flowchart LR
    Request --> Plan["Plan when warranted"]
    Plan --> Build["Implement and verify"]
    Build --> Review["Independent review"]
    Review -->|findings| Fix["Triage, fix, verify"]
    Fix --> Review
    Review -->|clean| Complete["Final verification"]
```

## Install

### Native Codex plugin

```bash
npx nono-skills@0.24.0 install
```

Start a new Codex task after installation or update. Skills appear as `$engineering:<name>`. Optional repository scaffolding is available through `npx nono-skills init`; existing differing files are not overwritten unless `--force` is explicit.

### Universal Agent Skills

```bash
npx skills@latest add nono911/nono-skills
```

Select the skills, agents, scope, and copy or symlink mode interactively. Install the complete pack when using either managed loop so every companion skill is available.

## Host support

| Host group | Installation | Evidence published by this project |
|---|---|---|
| Codex | Native plugin or universal | Installer, package contracts, OS/Node CI matrix, and a bundled black-box adapter |
| Claude Code, Cursor, Windsurf, Kiro, OpenCode, Gemini CLI | Universal | Installation targets provided by the open `skills` CLI; no Nono Skills behavioral scorecard published yet |
| Other Agent Skills hosts | Universal when listed by `skills` | Compatibility depends on the host; untested here unless a versioned scorecard is published |

Portable installation is not a claim that every host activates or follows skills identically. See [development and evaluation policy](https://github.com/nono911/nono-skills/blob/main/docs/development.md) for the evidence required before a host is promoted to behavior-tested.

## Use

For ordinary work, ask naturally. You can request `retrospective` for session feedback. Managed loops also call it once if the same symptom is observed again after a fix; clean runs skip it.

```text
Implement user authentication and verify the affected behavior.
```

Communication can activate when explaining or shaping human-readable work is the primary task. Handoff remains explicit:

```text
$engineering:communicate-clearly
Turn this release status into a concise stakeholder update.
$engineering:write-guide
Discover this web app's user actions and create a verified onboarding guide with useful screenshots.

$engineering:handoff
Prepare a continuation packet for the next agent; do not write files.
```

Request `end-to-end-feature-delivery` for default worktree isolation, local commits, native subagents, bounded sequential review, and verified remediation. No execution-mode question is needed. Invoke it by name or describe the same complete workflow:

```text
$engineering:end-to-end-feature-delivery

Add booking cancellation. Only owners may cancel before the start.
Return not found for unknown bookings. Add regression tests. Do not push.
```

Universal installations use the skill names shown by their host; do not assume the Codex `$engineering:` prefix. Native subagents are the default. External or Hybrid execution requires explicit selection and per-run consent. When no documentation system or output format exists, a new standalone guide defaults to editable source plus a visually verified PDF. Managed loops preserve host-managed branches; CLI-created branches follow repository conventions or a context-derived prefix such as `feature/`, `fix/`, `docs/`, or `refactor/`.

## What the output looks like

The packaged corpus can be checked without making a model call:

```console
$ npx nono-skills eval
Validated 125 behavioral cases across 25 skills and 5 categories.
This validates the corpus only. Use eval cases with a host adapter, then eval score on captured results.
```

A completed managed run writes a redacted `summary.json` outside tracked source. Its stable shape includes the outcome, consumed budgets, review observations, and residual findings:

```json
{
  "outcome": "COMPLETE",
  "completion_kind": "clean_with_residuals",
  "budgets_used": { "review_batches": 2, "fix_cycles": 1, "no_verdict_retries": 0 },
  "residual_findings": [
    {
      "id": "REVIEW-3", "severity": "low", "category": "maintainability",
      "location": "src/parser.js", "disposition": "non-blocking",
      "reason_code": "LOW_SEVERITY"
    }
  ]
}
```

## Skills

| Intent | Skill |
|---|---|
| Explore a product or technical direction | `brainstorm` |
| Turn defined work into acceptance-linked steps | `plan` |
| Build a general software change | `implement` |
| Inspect, correct and recheck the rendered screen during UI implementation | `ui-design` |
| Preview a feature before implementation as a clickable board of screens and role handoffs | `design-mockup` |
| Show an implemented UI as a [screenshot journey](https://github.com/nono911/nono-skills/blob/main/docs/engineering-loops.md#journey-board) or a user walkthrough | `journey-board` |
| Explain, summarize, report, or shape human-readable work items | `communicate-clearly` |
| Create or update a verified user, onboarding, setup, or operator guide | `write-guide` |
| Prepare a safe continuation packet for another owner | `handoff` |
| Improve future runs from session evidence | `retrospective` |
| Review a diff without editing it | `review` |
| Correct validated findings | `fix-findings` |
| QA a runnable user journey without changing source | `browser-qa` |
| Deliver a feature through bounded review | `end-to-end-feature-delivery` |
| Prove and fix an existing defect | `end-to-end-bug-resolution` |
| Find a runtime root cause | `debug` |
| Add focused behavioral or regression tests | `test` |
| Review security as the primary objective | `security-review` |
| Review architecture and change cost | `architecture-review` |
| Improve structure without changing behavior | `refactor` |
| Check readiness without releasing | `release-readiness` |
| Estimate effort and uncertainty | `estimate` |
| Design a reversible transition | `migration` |
| Design a stable consumer contract | `api-design` |
| Design persistent data around invariants | `database-design` |

## Assurance and loop limits

| Layer | Guarantee |
|---|---|
| Skill text | Model-interpreted guidance; activation, completion labels, and compliance are host-dependent. |
| Loop controller | Validates transitions, fixed budgets, exact-HEAD leases, evidence, dispositions, and residual completion after a managed run starts. |
| Evidence records | Local, snapshot-bound, and hash-chained for tamper evidence. They are not tamper-proof and are not a security boundary. |
| Evaluation | Measures asserted corpus boundaries; it does not prove identical behavior on every host. |

The controller cannot force a model to activate a skill or call the controller. Reviewer independence and supplied evidence still depend on the host and execution environment.

Review is sequential, not five reviews launched at once: `review HEAD -> triage -> fix -> verify -> review new HEAD`. One run permits at most five review batches, four fix cycles, and one no-verdict retry. See [assurance boundaries](https://github.com/nono911/nono-skills/blob/main/docs/assurance.md) and [engineering loops](https://github.com/nono911/nono-skills/blob/main/docs/engineering-loops.md).

## Maintenance

```bash
npx nono-skills doctor
npx nono-skills agents doctor
npx nono-skills eval
npx nono-skills update
npx nono-skills uninstall
```

Inspect managed evidence with `npx nono-skills runs list`, `npx nono-skills runs show <run-id>`, and `npx nono-skills runs supersede <legacy-run-id> --confirm`. Universal installations use `npx skills list`, `npx skills update`, and `npx skills remove`.

## Documentation and contributing

1. [Installation and maintenance](https://github.com/nono911/nono-skills/blob/main/docs/installation.md)
2. [Feature delivery and bug fixes](https://github.com/nono911/nono-skills/blob/main/docs/engineering-loops.md)
3. [Assurance boundaries](https://github.com/nono911/nono-skills/blob/main/docs/assurance.md)
4. [Development and evaluation](https://github.com/nono911/nono-skills/blob/main/docs/development.md)
5. [Changelog](https://github.com/nono911/nono-skills/blob/main/CHANGELOG.md)

Report defects or propose changes through [GitHub Issues](https://github.com/nono911/nono-skills/issues). See [CONTRIBUTING.md](https://github.com/nono911/nono-skills/blob/main/CONTRIBUTING.md) before opening a pull request.

## License

[MIT](https://github.com/nono911/nono-skills/blob/main/LICENSE)
