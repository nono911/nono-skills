---
name: review
description: Use for read-only review of code, diffs, PRs or fixes, including local probes against a spec. Batch source, spec and tests. For targeted re-review, probe the change before reading unchanged modules. Excludes specialist audits.
---

# Review

## Purpose

Find supported defects without editing. Code-to-spec checks belong here; reserve `browser-qa` for a separately requested running user journey.

## Workspace protocol

Fast path: skip workspace files for one-shot work. Batch independent reads; avoid duplicate checks. Read `references/workspaces.md` once before durable workflow decisions or when scope or authority changes or is unclear. Ask before creating unrequested durable state.

## Inputs

Current target and baseline, contract, applicable rules, tests and prior findings.

## Outputs

Standalone: lead with findings by severity. One compact bullet per cause: location, impact, expected vs actual example per failure mode, remedy. Keep every defect and material gap; omit case tables and recaps.

Clean standalone verdict: two sentences, no headings, tables or test inventories unless requested. State no actionable findings in scope, then the strongest evidence and any limits. Missing essential proof means inconclusive, not clean.

## Workflow

1. Establish the exact baseline and inspect the complete requested diff or artifact. Batch spec, source, tests and any required rubric in the first read. Skip redundant inventory.
2. Standalone re-review with a known delta: inspect all changes since review. Reproduce prior IDs and probe regressions through affected public behavior. Don't sweep unchanged modules: follow specific callers or dependencies only to resolve an open impact question. Widen for shared contracts or uncertain impact. Unknown delta, explicit full review or managed loop: review the full requested scope afresh.
3. Challenge accepted and rejected inputs, representation limits and state transitions even with green tests. Batch public probes and any coverage probe in one call where practical; print counts and counterexamples. Reuse a trusted suite pass only for identical inputs, environment, snapshot and coverage. Cite reuse; rerun required or uncertain checks. Never reuse a managed verdict.
4. Standalone: no extra references for ID updates, duplicates or a CLEAN verdict. Map each ID to current proof; group duplicates by cause. Use inline severity (critical: severe harm; high: material contract breach; medium: localized edge failure; low: minor, nonblocking).
5. Read `references/finding-rubric.md` for managed reviews, required finding schemas or disputed/unclear severity only. Supply stable IDs, full schema and HEAD-bound evidence where required.

## Guardrails

- For material changed guards, would removing one leave tests green? A distinguishing fixture and assertion suffice. If unclear, probe the riskiest gap in memory or isolated scratch when safe. Never edit reviewed files. Separate supported coverage gaps from defects; no blanket mutations.
- Never edit code. Report only supported, in-scope defects. Separate insufficient evidence from actionable findings without lowering severity. Never mark fixed without proof.
- When called by an orchestrating loop, perform one bounded review pass and return. Never invoke or request another review, fix, delivery, bugfix, or delegated workflow; only the parent decides the next phase.

## Decision-log updates

When durable state is approved, track defects and their lifecycle in the selected work item's findings.md and append only review-scope or accepted-risk decisions to decisions.md; otherwise report them in the final response.

## Escalate to the human

Escalate when the baseline is ambiguous and changes the verdict, required evidence is inaccessible, a suspected critical issue could expose users or data, or the review requires live destructive testing. Otherwise complete the strongest safe review and disclose the gap.
