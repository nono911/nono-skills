# Engineering loops

Choose by the responsibility requested, not file count or complexity. A tiny reversible edit needs focused proof. Scoped product work goes to `implement`; diagnosis alone goes to `debug` without edits. Adding a test or requesting a commit alone never opts into managed delivery.

Name the loop or request ownership in plain language. “Own waitlist signups through verified handoff” asks for `end-to-end-feature-delivery`. “Take the duplicate-charge defect through root cause, verified repair and recurrence prevention” asks for `end-to-end-bug-resolution`. Neither requires spelling out workflow mechanics. If intent is unclear, stay within the explicit scope.

Standalone `implement` or `debug` can transfer that request once, before editing, with existing evidence and restrictions. A child never starts a loop. Choosing a skill does not override its approval gates. Host discovery varies; the optional project template adds a short routing hint.

## Local defaults and authority

An explicit request to execute `end-to-end-feature-delivery`, by name or equivalent full-workflow intent, includes task worktrees, up to two local commits, and native subagents without another setup confirmation. The agent announces its base, branch, and worktree path, then proceeds. A host-managed task worktree is reused without nesting or renaming; otherwise the requested base or current committed HEAD is used with a contextual branch and unused path. Unrelated uncommitted work is preserved, not silently copied or committed.

User, repository, and host restrictions override these defaults. Discussing the skill, planning-only requests, and ordinary implementation do not grant this local authority. Ambiguous scope or base, missing reviewer capability, Git identity/remote restrictions, and explicitly prohibited local actions still require resolution. Optional durable documents retain their workspace-consent gate; mandatory controller records need no separate setup approval.

`end-to-end-bug-resolution` is unchanged: invoking it alone does not grant worktree or commit authority. Unless already authorized, the agent proposes the base, branch, worktree path, and up to two local commits for one approval.

Host-managed branch names are preserved. For a CLI-created branch, repository conventions and explicit user choices take precedence; otherwise the loop derives a host-neutral prefix from the primary change, such as `feature/`, `fix/`, `hotfix/`, `docs/`, or `refactor/`. An agent-name prefix such as `codex/` is never the default.

The two commits are:

1. The implementation or bugfix commit, amendable before first review.
2. One optional unpushed review-fix commit, amendable across later fix cycles.

Push, merge, release, deploy, production mutation, external execution, worktree removal, and branch deletion remain separately authorized. Only loop-owned unpushed commits may be amended; the implementation commit is amendable only before review.

## End-to-End Feature Delivery

1. Inspect acceptance outcomes, risks, and repository rules; apply the local defaults without a setup approval or provider menu.
2. Before isolation, use `plan` to split broad work into the smallest independently verifiable slices and ask which slice to deliver.
3. Start or resume a managed delivery run.
4. Activate `implement`, prefer red-green-refactor when the behavior has a viable deterministic harness, map acceptance outcomes to proof, and record the exact HEAD.
5. Acquire a review lease for that HEAD and use a fresh read-only reviewer with `review`.
6. Triage findings without changing their claimed impact severity. Activate `fix-findings` only for evidence-supported actionable findings; retain non-blocking, deferred, accepted, and unvalidated items in the residual ledger.
7. Verify the new HEAD and review it under a fresh lease.
8. Stop early when no actionable findings remain; after final verification lead with the outcome, report the compact acceptance-to-proof mapping, print `CLEAN` or `CLEAN_WITH_RESIDUALS` from the controller, and always list residuals.

If startup finds an active schema-v1 run, the loop reports its ID and pauses for
human approval. Approval permits one linked v2 successor at the current HEAD;
the controller preserves the legacy run unchanged and never purges it as an
upgrade shortcut.

## End-to-End Bug Resolution

1. Define observed versus expected behavior and safe reproduction evidence.
2. Start or resume a managed bugfix run.
3. Activate `debug` to support a causal chain before changing production code.
4. Activate `test` for the smallest stable regression proof and confirm it fails for the expected reason.
5. Activate `implement` for the minimal compatible root-cause fix.
6. Verify, commit, review the exact HEAD, triage, and remediate as in `end-to-end-feature-delivery`.

If the symptom cannot be reproduced safely or no pre-fix failure can be demonstrated, the agent reports the evidence gap instead of claiming a proven fix.

## Sequential review budget

A review batch covers one exact HEAD and includes the general reviewer plus any risk-required security, architecture, or migration specialists. Findings are triaged and, when valid, fixed and verified before the next batch.

```text
batch 1 -> triage -> fix 1 -> verify -> batch 2 -> ... -> batch 5
```

The fixed run budget is five review batches, four fix cycles, and one retry for a reviewer that returns no usable verdict. A clean batch stops early. An actionable batch-five finding produces `BUDGET_EXHAUSTED` and a recovery record; it does not receive another fix inside the exhausted run.

## Reviewer independence

The reviewer must be a fresh project-scoped read-only agent or subagent, receive the complete diff and relevant evidence, and be unable to mutate the worktree or delegate. Read-only review may execute existing safe, non-destructive checks but may not change reviewed source. If the host cannot provide that boundary, the named loop stops. The agent may offer ordinary implementation with disclosed self-review, but that path cannot report independent `CLEAN`.

## Native and external execution

Native agents or subagents from the active host are the default. `end-to-end-feature-delivery` does not ask the user to select a mode or present an unsolicited External/Hybrid menu. In native mode, an unavailable fresh read-only reviewer stops the loop rather than triggering a provider switch. External or Hybrid execution is used only after explicit selection and per-run consent. External results must echo the task identity, role, source scope, snapshot, and result contract. A provider that implemented a change cannot be the sole general reviewer for that change.

The human and orchestrator retain business behavior, UX direction, architecture or public-contract choices, and unresolved ambiguity. Delegated work must be separable and receive a compact self-contained packet with accepted decisions, bounded scope, applicable acceptance IDs, required proof, and forbidden actions. Selection is based on required capabilities, risk, ambiguity, proof quality, and coordination cost rather than provider prestige; when comparable cost or speed is available, the lowest-cost eligible option is preferred without weakening the contract.

## Test-first boundary

General implementation is TDD-preferred, not blindly TDD-mandatory. When changed behavior is deterministic through a viable automated harness, the agent demonstrates the intended failing test before production edits, implements the minimum passing change, and keeps the proof green through refactoring. Documentation, generated output, exploratory prototypes, already-covered behavior, and work without a meaningful deterministic harness use the strongest safe alternative with the limitation disclosed.

An explicit user request for TDD or test-first development is a requirement. If no meaningful red phase can be demonstrated, the agent stops and reports the blocker instead of silently claiming TDD.

## Journey board

At handoff, `end-to-end-feature-delivery` calls `journey-board` once for an implemented multi-step UI change or consequential branch (including error recovery within one screen). Skip backend, cosmetic and single-state work. Reuse current sanitized captures from `browser-qa` at choice and outcome points. A missing companion or capture is a reporting gap, never a reason to invent screenshots, reset budgets or change a QA verdict.

Ask “Show the checkout and retry paths from the tested build” for an offline map. To teach users, ask “Walk new customers through checkout with the verified screenshots”. Share only the reviewed `guide.html` export; the review board retains internal data even in walkthrough mode. For proposed screens use `design-mockup`; for a manual use `write-guide`.

For a private [offline team walkthrough](../plugin/skills/journey-board/SKILL.md#offline-team-walkthrough), set `"start":"walk"` and build with `--html`. The team can click through both successful and failed paths without modifying the viewer. The printed counts check structure, not actual clicks.

With a compatible local FigCraft CLI, the review opens as a numbered `review.figcraft` prototype with native comments. `index.html` remains the fallback and provides coverage and comparison, including optional design vs capture pairs. Comments do not sync between formats. Live replies require explicit opt-in and the `design-mockup` companion's evidence-only `watch-journey` mode. No listener starts on build.

## Verification reuse and retrospectives

Final verification may reuse accessible passing results only when the tested snapshot, dependencies, configuration, environment, and coverage remain valid and policy permits reuse. A shared HEAD alone is insufficient if relevant uncommitted inputs changed. Required controller events still bind evidence to the current HEAD, and each review remains independent. Disclose reuse instead of claiming a fresh execution.

The orchestrator invokes `retrospective` at most once automatically per run: a check, reviewer, or user must observe the same failure again after an attempted fix for that symptom. Ordinary completion, a duplicate report on the same snapshot, a different defect, or budget exhaustion alone does not qualify. The original fixer may add or strengthen a regression test in an authorized fix phase without further approval. If the controller has stopped the run, report the gap without edits. Ask before changing shared rules; never reopen the run or extend its budget.
