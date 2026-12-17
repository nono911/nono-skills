---
name: fix-findings
description: Use when validated review, audit, QA, or security findings are the primary work queue and must be corrected and verified; use implement for a general requirement or feature.
---

# Fix Findings

## Purpose

Resolve accepted findings at their root cause, preserve intended behavior, and produce evidence that each fix closes the reported failure.

## Workspace protocol

Fast path: skip workspace files for one-shot work. Batch independent reads; avoid duplicate checks. Read `references/workspaces.md` once before durable workflow decisions or when scope or authority changes or is unclear. Ask before creating unrequested durable state.

## Inputs

- Findings with evidence, severity, and expected outcome
- Current code, tests, applicable instructions, and related decisions
- The user's authorized fix scope

## Outputs

- Minimal fixes and regression coverage
- Finding dispositions with verification evidence returned to the caller
- Updated plan or handoff for unresolved items

## Rules

- For standalone fixes, validate the supplied claims together against the affected path. Use focused failing regression tests as reproduction where practical. For managed batches, severity disputes or tracked findings, read `references/finding-rubric.md` before triage. Fix only supported, in-scope actionable defects; never fix residual, low or unvalidated items in a batch.
- Check each claim against the current revision and contract. If the evidence contradicts it, return the counterexample and disposition instead of editing to satisfy a preference. Escalate unresolved material disputes.
- Fix the causal path, not only the visible symptom.
- Handle findings in risk order unless dependencies require another sequence.
- Keep unrelated refactors separate.
- Return `not-reproducible`, `out-of-scope`, or `accepted-risk` only with supporting evidence or human approval; never close by assertion.
- When called by an orchestrating loop, handle one supplied finding batch and return dispositions and verification. Never invoke or request `review`, `end-to-end-feature-delivery`, `end-to-end-bug-resolution`, or another fix loop; only the parent decides the next phase.
- When standalone, recommend re-review when warranted but do not start another workflow without explicit authorization.

## Decision-log updates

Record chosen remediations when alternatives have meaningful compatibility, security, performance, or operational tradeoffs. Link the decision to finding IDs and record any accepted residual risk.
When durable state is approved, update the selected work item's findings.md with status and verification evidence, and append material remediation tradeoffs to decisions.md; otherwise report state changes and decisions in the final response.

## Escalate to the human

Escalate when a finding is disputed and evidence is inconclusive, remediation changes a public contract, fixes conflict, the safe fix requires migration or downtime, or residual risk needs acceptance.
