---
name: end-to-end-feature-delivery
description: "Use only when asked to own a feature through verified handoff or independent review and remediation. Use implement for scoped changes, even with tests or commits."
---

# End-to-End Feature Delivery

## Purpose

Verified handoff only; planning and discussion never authorize execution. Scoped edits use `implement`. Never nest loops.

## Workspace protocol

Fast path: skip workspace files for one-shot work. Batch independent reads; avoid duplicate checks. Read `references/workspaces.md` once before durable workflow decisions or when scope or authority changes or is unclear. Ask before creating unrequested durable state.

## Isolation

- Check criteria, authority, base, worktrees, HEAD and changes. Preserve unrelated work; check identity and remote before every commit.
- Reuse host isolation without nesting/renaming; otherwise follow `references/branch-naming.md`. Never move detached tasks or reuse checked-out branches.
- Explicit full delivery authorizes task worktrees, up to two local commits and Native without reconfirmation. Announce base, contextual branch and unused path. Stop on conflicting restrictions.
- If oversized, select one slice via `plan` before artifacts, isolation or controller state.
- User, repository and host restrictions prevail. Push, merge, release, deploy, external mutation, worktree removal and branch deletion require separate authority.
- Require isolated read-only review capability before edits. Default Native without asking. Before delegation read `references/delegation-selection.md`. For external requests read `references/exceptions.md` before probing; require per-run consent.
- Orchestrator owns integration, verification and Git; one writer per file boundary.

## Evidence control

- After authorized isolation, before implementation, read `references/evidence-contract.md`; start or resume one mandatory v2 controller run. Record phases, blockers, verified commits and completion without prompts, source, logs or secrets.
- Never edit state or bypass rejection. On control failure, legacy runs or exhaustion stop and follow `references/exceptions.md`.

## Implement and commit

- Multi-step: `plan` first. Orchestrator uses `implement` (prefer TDD); verify acceptance and delegated work.
- For material runnable journeys use read-only `browser-qa`; capture consequential branches, fix validated failures and recheck. Commit scoped changes; amend that unpushed commit only before review.

## Review and fix

- Lease exact HEAD and matched capabilities. Activate `review` on a fresh project-scoped read-only reviewer. Require CLEAN or structured findings; no self-certification.
- Orchestrator alone transitions. Children: one leased bounded pass without mutation, delegation or recursion.
- Read `references/finding-rubric.md` before triage. Ingest findings; preserve severity and disputes. Record dispositions before edits. Exclude low, unrelated and unsupported items.
- Validate scope; activate `fix-findings` once per actionable batch. Commit verified fixes once; amend only that unpushed fix commit thereafter. Ingest HEAD and proof before fresh review.
- Sequential only: five batches, four fix cycles, one no-verdict retry. Never repeat HEAD except that retry (same batch, fresh lease). Persist counters across resumes, permissions and providers.
- Orchestrator: invoke `retrospective` once per run only on fresh evidence of the same symptom after its attempted fix. Add scoped regression tests during authorized fixes without asking. Stop for repeated findings, conflict or product decisions.

## Finalize

- After clean review follow `references/verification.md`; refresh missing or stale checks. Re-review changes within budget or stop. Complete via controller only after final proof passes.
- Preserve worktrees. Report CLEAN or CLEAN_WITH_RESIDUALS, commits, proof, budgets, checks, delegation, risks and residuals with severity, disposition, reason code and location.
- After QA invoke `journey-board` once only for changed multi-step or consequential branching UI. Reuse captures; link board or gaps.

## Decision-log updates

When durable state is approved, update the selected work item's findings.md with review-round status and verification evidence and append material remediation or accepted-risk decisions to decisions.md; otherwise report loop state and decisions in the final response.

## Escalate to the human

Escalate unclear ownership, safety, authority, contract changes or exhaustion.
