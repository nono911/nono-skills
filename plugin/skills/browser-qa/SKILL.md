---
name: browser-qa
description: Use for checking actual results in a running app or build (ลองใช้เว็บ เช็กผลตรงกับที่เลือกไหม, browser testing, UAT). Use alone for runtime QA. Excludes code-to-spec reviews, isolated function probes and unit tests.
---

# Browser QA

## Purpose

Runtime QA alone, no boards; use test when the primary goal is to author automated tests.

## Workspace protocol

Fast path: skip workspace files for one-shot work. Batch independent reads; avoid duplicate checks. Read `references/workspaces.md` once before durable workflow decisions or when scope or authority changes or is unclear. Ask before creating unrequested durable state.

## Inputs

Criteria, build, role, fixtures, viewports, tools.

## Outputs

- Target, build if known, role, viewport and execution time
- Scenario matrix with stable acceptance ID, user flow, one of `PASSED`, `FAILED`, or `BLOCKED`, and concise evidence
- Steps, expected vs actual, impact, gaps and risks
- No source edits, staging, commits, worktree creation, or fix loop

## Authority and safety

- Missing safe target? Report `BLOCKED` before probing browsers.
- On user-designated nonproduction targets, requested scenarios permit reversible testing with disposable data and least privilege.
- Require explicit authority for production, charges, outbound messages, destructive or bulk actions, permission changes, irreversible transitions and sensitive data.
- Reuse authorized sessions. Never expose secrets or personal data.
- Stay in scope. Never bypass controls.
- Stop for unexpected target, account, cost or mutation risk.

## Workflow

1. Check all required cases. For small sets test each choice directly and each non-default across relevant transitions; sample larger sets by risk.
2. Batch safe steps, reset between scenarios.
3. Use a real browser for UI assertions. Harnesses may prepare the app, not replace observation.
   Browser denied? Lead with `BLOCKED`. No retries or simulations. Label code diagnoses separately.
4. After switching views, compare the visible selection with the final outcome.
5. Inspect the rendered interface visually at key checkpoints. Correlate relevant DOM, navigation, console and network events.
6. Reuse evidence of decisions and outcomes.
7. When safe, replay the first failure of each distinct defect once from clean state with the same input and steps. Keep `FAILED` even if the retry passes; report intermittent results with observed counts.
8. Same transition and wrong outcome across equivalent inputs? Check each, replay only the first. Separate different or uncertain failures. Finish unless unsafe or blocked.

## Status rules

- Mark `PASSED` only when every required observable assertion was exercised at the correct boundary and no collected evidence contradicts it.
- Mark `FAILED` when any required assertion is false, an observed intermittent defect violates the criterion, or a material console or network failure breaks the journey.
- Mark `BLOCKED` when setup, access, fixtures, environment health, tooling, or missing criteria prevent a meaningful verdict. Never convert an unexecuted or partially observed scenario into `PASSED`.
- Set the overall verdict to `FAILED` when any scenario failed; otherwise `BLOCKED` when any scenario is blocked; otherwise `PASSED`.

## Evidence rules

- Report impact and counts. Only load `references/finding-rubric.md` for required grading or structured findings. Low findings are non-blocking.
- Link sanitized observations to scenario IDs. Label inferences and untested cases.
- Do not claim UI acceptance from API success, source inspection, automated test output, or reviewer opinion alone.

## Composition

- Even when fixes are authorized, finish or safely stop QA and return evidence to the original orchestrator. Never start nested delivery, bugfix, review or fix loops.

## Decision-log updates

When durable state is approved, update the selected work item's findings.md with scenario status, sanitized reproduction evidence, and verification gaps and append material environment, test-boundary, or accepted-risk decisions to decisions.md; otherwise report them in the final response.

## Escalate to the human

Escalate conflicting criteria, unclear authority, missing access, unsafe actions or suspected incidents.
