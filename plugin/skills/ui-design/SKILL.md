---
name: ui-design
description: Use when designing a user-facing screen, implementing visible layout or controls, or correcting visual imbalance in a rendered interface. Not for backend-only work or functional QA alone.
---

# UI Design

## Purpose

For working UI code, including standalone HTML, load `implement` before editing unless already active. Use one pass: it owns code and proof, this skill owns visuals. If unavailable, implement within scope and verify behavior directly. Advice, mockups, design-mockup previews and read-only reviews never trigger implementation.

## Workspace protocol

Fast path: skip workspace files for one-shot work. Batch independent reads; avoid duplicate checks. Read `references/workspaces.md` once before durable workflow decisions or when scope or authority changes or is unclear. Ask before creating unrequested durable state.

## Inputs

Task, realistic content, states, approved design, current product patterns and tokens.

## Outputs

For advice, recommend without editing. For implementation, report rendered sizes, states, corrections and evidence gaps.

## Rules

- Inspect an existing screen and match its visual language. For new work, choose type, spacing, imagery, color and density for the audience and task. Borrow why a reference works, not its palette or layout.
- Use real content to decide what belongs together. Align shared attributes for comparison, lead with the work for visual browsing, put help near its input. For competing triage and lookup see [project triage](references/project-triage.md).
- Compose each width for the same job. Keep cross-referenced details together on wide screens. On phones, bind details to their item and leave room for action. Reserve persistent navigation for frequent destination switches and restore the previous place.
- Mobile comparisons: at normal zoom, can you read and compare decisive values across options without scrolling back to remember? Tie each to its option. Condense secondary details before shrinking key values; no fixed layout or single-viewport requirement.
- For whole screens, inspect the first viewport at each intended width before acting. If decorative copy, headers or accents distract from deciding content, reduce their emphasis and recheck. Keep local fixes local.
- With realistic content, pick a specific item, identify its details without relying on color, and perform the primary task. Try the switch and return when the task depends on it.
- Use an available preview directly. Combine the browser capability check with the first render. On an explicit host denial, don't retry the same blocked capability across engines. Use an independent permitted preview if available; otherwise verify behavior safely and report visual proof missing.
- Inspect the rendered screen at applicable desktop and phone widths in one session. Check reading order, grouping, alignment, whitespace and weight. Balance need not mean equal columns.
- Inspect the affected cluster closely: compare control edges, text baselines, perceived heights and gaps. Correct accidental differences, not deliberate hierarchy.
- For dropdowns read [the optical check](references/dropdown.md): judge label-to-chevron and chevron-to-edge gaps from painted strokes, not the SVG box.
- Try the most fragile width and state. Check usable targets, keyboard operation and visible focus for changed interactions.
- Correct in-scope imbalance automatically, render again at the same width and state, and stop once resolved. Reuse valid evidence.
- DOM metrics and passing tests cannot prove balance; screenshots alone cannot prove usability. Disclose any view you could not render.

## Decision-log updates

When durable state is approved, append material visual tradeoffs or unresolved design decisions to the selected work item's decisions.md; otherwise report them in the final response.

## Escalate to the human

Ask when a correction changes the approved design, primary task or product behavior. Routine spacing, alignment and optical corrections within the agreed direction do not need approval.
