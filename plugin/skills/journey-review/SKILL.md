---
name: journey-review
description: Use when reviewing implemented UI with a branching screenshot map, comparing captured changes, or showing users a clickable walkthrough. Not for speculative mockups, general manuals, or QA verdicts alone.
---

# Journey Review

## Purpose

Help someone follow what happened in a running UI, including consequential choices and recovery, without needing the app or reading test logs.

## Workspace protocol

Read `references/workspaces.md` once per agent task before selecting or creating workflow artifacts; reuse it unless repository scope or task authority changes. This skill owns only the task-specific behavior below.

## Inputs

Audience, scoped task, acceptance IDs and results, revision, environment, role, viewport, and sanitized captures. A design proposal belongs to `design-board`; a durable manual or PDF belongs to `write-guide`.

## Outputs

Follow [the renderer contract](references/format.md). Run the default builder with `--index`; lead with the native FigCraft review when available, otherwise the offline HTML map. Keep HTML for Compare, coverage and folding. For user education, deliver the separate clickable HTML guide without QA data or notes. Do not stage exports or publish them.

## Rules

- Reuse matching current acceptance evidence. For material multi-step changes or consequential UI branches, ask for captures at decision and result states during existing QA, not a second full run. If needed use `acceptance-verify` for missing, authorized steps only. Never start a nested loop, change product code, or issue a verdict from screenshots alone.
- Trace entry → action → visible outcome on the same record. Show only exercised branches, including failures and recovery where observed. Mark missing paths BLOCKED with reasons. Preserve original failures even when a retry passed. Label fixtures and distinguish viewport changes from actual device transfers. Use matching before/after states when available; never redraw missing screens.
- When a matching approved design exists, pair a sanitized frame export with the same captured state in Compare. Never count a mockup as evidence. Keep the source design and prior reviews untouched. Use evidence-only comment handling, not mockup edits.
- For users, write in their language: what to choose, which visible control to use, what they should see next and how to recover. Only include demonstrated, safe paths; omit internal diagnostics. A view switch is not a privacy boundary. Inspect the separate guide including pixels before sharing.
- Keep the shortest verified route visible. Attach alternatives to the specific decision, not just the flow picker. Mark actual errors and retries separately. For a guide, map the pictured controls to their verified destinations with measured hotspots; never guess a hit area. Use real same-state captures for theme variants and comparisons.
- Follow each choice and Back in the export. Check coverage, fit, focus, a pin after reload and the walkthrough at narrow width. Send pins only on explicit request. Report gaps. A successful build proves neither acceptance nor delivery.

## Decision-log updates

When durable state is approved, record material coverage gaps in the selected work item's findings.md; otherwise report them on the board.

## Escalate to the human

Ask before sensitive captures, unsafe actions, external sharing or deciding conflicting user requirements. If tooling or evidence is unavailable, report the exact gap; don't manufacture a flow or invalidate an independent QA result.
