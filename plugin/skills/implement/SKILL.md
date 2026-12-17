---
name: implement
description: Use for scoped product changes, UI edits, API work and local fixes. Not full delivery or review remediation.
---

# Implement

## Purpose

Make the smallest compatible change.

## Workspace protocol

Fast path: skip workspace files for one-shot work. Batch independent reads; avoid duplicate checks. Read `references/workspaces.md` once before durable workflow decisions or when scope or authority changes or is unclear. Ask before creating unrequested durable state.

## Inputs

Request, criteria, constraints, code and tests.

## Outputs

Scoped edits and acceptance evidence. Update active plans; hand off remaining work.

## Rules

- Standalone only, once before edits: for requested end-to-end ownership, transfer existing evidence and restrictions to the matching loop. Never nest, restart, or infer authority from complexity.
- Verified feature handoff → `end-to-end-feature-delivery`; full defect closure → `end-to-end-bug-resolution`. Otherwise stay scoped. Review fixes → `fix-findings`.
- Tiny edits: batch changes and checks.
- Use contrasting fixtures: bypassing each material business rule must change an asserted result.
- Shared contracts or persisted data: trace callers; check new, legacy and failing inputs at public boundaries.
- When blocked, try another safe in-scope method. Ask before substituting a different result.
- Before edits, map changed behaviors and criteria to practical proof. Use a Behavior-to-Proof table only for multiple criteria or material risk.
- Prefer red-green-refactor for deterministic behavior: run a small test, confirm the intended failure, implement minimally, refactor while green.
- Explicit TDD requires test-first sequencing. If meaningful red is impossible, stop and explain.
- If red is inapplicable, explain why and provide the strongest safe evidence.
- Test behavior, not implementation details.
- Run focused checks; broaden or repeat only for failures, subsequent edits, repository requirements or unresolved risk.
- Claim completion only after scope and proof pass. Report gaps and next action; preserve required statuses.
- When considering reuse of earlier verification, read `references/verification.md`.
- Exercise changed user journeys safely through the final result. For cross-view selections, pick a non-default item, switch views before submitting, then verify its identity and requested details. Report unobserved steps.
- For visible UI edits, load `ui-design` once unless already active. Share one implementation and verification pass. If absent, inspect the rendered screen and details, correct imbalance and re-render. Report gaps. Use `browser-qa` for material journey QA.
- Never weaken checks, security, typing or error handling to pass.

## Decision-log updates

Record consequential choices, assumptions, deviations and verification impact.
When durable state is approved, append the decision to the selected work item's `decisions.md` and update its plan or handoff when applicable; otherwise include it in the final response.

## Escalate to the human

Ask for conflicts, breaking changes, destructive actions, credentials, production data or scope expansion.
