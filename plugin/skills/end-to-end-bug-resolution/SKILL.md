---
name: end-to-end-bug-resolution
description: "Use only for end-to-end defect ownership through verified repair and recurrence prevention. Diagnosis uses debug; scoped fixes use implement even with regression tests."
---

# End-to-End Bug Resolution

## Purpose

Verified defect closure only. Diagnosis alone uses `debug`. Scoped edits use `implement`. Never nest loops.

## Workspace protocol

Fast path: skip workspace files for one-shot work. Batch independent reads; avoid duplicate checks. Read `references/workspaces.md` once before durable workflow decisions or when scope or authority changes or is unclear. Ask before creating unrequested durable state.

## Isolation

- Check criteria, authority, base, worktrees, HEAD and changes. Preserve unrelated work; check identity and remote before every commit.
- Reuse host isolation without nesting/renaming; otherwise follow `references/branch-naming.md`. Never move detached tasks or reuse checked-out branches.
- Invocation grants no worktree or commit authority. Propose base, branch and path; request one approval for creation and two local commits unless authorized. In existing isolation ask only for missing permissions. Stop if declined.
- User, repository and host restrictions prevail. Push, merge, release, deploy, external mutation, worktree removal and branch deletion require separate authority.
- Require isolated read-only review capability before edits. Default Native without asking. Before delegation read `references/delegation-selection.md`. For external requests read `references/exceptions.md` before probing; require per-run consent.
- Original agent owns diagnosis, fixes and Git. Delegate only read-only reviews or specialist checks.

## Evidence control

- After authorized isolation, before diagnosis, read `references/evidence-contract.md`; start or resume one mandatory v2 controller run. Record phases, blockers, verified commits and completion without prompts, source, logs or secrets.
- Never edit state or bypass rejection. On control failure, legacy runs or exhaustion stop and follow `references/exceptions.md`.

## Reproduce and prove

- Use read-only `browser-qa` for runnable journeys. Activate `debug`; reproduce, challenge alternatives and ingest causal proof. Activate `test`; require regression failure through that cause, not setup error. Stop without safe pre-fix proof.
- Activate `implement` for the smallest repair. Verify regression, reproduction and adjacent checks. Commit scoped changes; amend that unpushed commit only before review.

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
- Disclose regression limits.

## Decision-log updates

When durable state is approved, update the selected work item's findings.md with reproduction, root-cause, regression, review-round, and verification evidence and append material remediation or accepted-risk decisions to decisions.md; otherwise report loop state and decisions in the final response.

## Escalate to the human

Escalate unclear ownership, safety, authority, contract changes or exhaustion.
