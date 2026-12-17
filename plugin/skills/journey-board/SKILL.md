---
name: journey-board
description: Use only to build a clickable board or visual guide from real screenshots (บอร์ดจากภาพหน้าจอจริง), on request or delivery handoff. Not for trying a website or checking results.
---

# Journey Board

## Purpose

Produce a map or guide only on request or delivery handoff. Formal QA belongs to `browser-qa`.

If opened first for a simple check on a safe disposable test site, stop routing here. No second skill, board, edits, real transactions or repeated QA. Use existing matching proof or the real browser; if denied, report BLOCKED without retry or simulation. Batch safe steps with independent resets. For small sets check each choice directly and each non-default across relevant view changes. Compare the visible selection with the final result and inspect key frames. Replay the first failure once from clean state with identical inputs and steps, not once per equivalent choice. Separate distinct or uncertain defects. Report observed impact, counts and gaps; a passing retry never erases a failure. Skip export instructions below.

## Workspace protocol

Fast path: skip workspace files for one-shot work. Batch independent reads; avoid duplicate checks. Read `references/workspaces.md` once before durable workflow decisions or when scope or authority changes or is unclear. Ask before creating unrequested durable state.

## Inputs

Audience, scoped task, acceptance IDs and results, revision, environment, role, viewport, and sanitized captures. A design proposal belongs to `design-mockup`; a durable manual or PDF belongs to `write-guide`.

## Outputs

For an offline team walkthrough from captures, the Builder contract below is sufficient. For a default review map (`--index`, prefer FigCraft when available), comparisons, pins or a separate public guide (`--guide`), use [advanced exports](references/format.md). Never stage or publish exports.

### Offline team walkthrough

Inspect the sanitized images, then supply **data only**. Run the bundled Builder as a tool; don't read scripts, assets or generated HTML, write a viewer, or patch its output. In a fresh working folder put PNG/JPEGs beside `journey.json`. Example (replace all values):

```json
{"id":"cart","lang":"en","title":"Checkout","context":"Test account","source":"Test run · Chrome","start":"walk","flows":[
 {"id":"buy","title":"Pay now","ac":"Total","status":"PASSED","steps":[
  {"id":"cart","title":"Cart","text":"Pay or edit.","image":"a.png","viewport":"400x800","observed":"$20","next":"Pay","rect":[0.5,0.8,0.4,0.1],"branches":[{"label":"Edit","flow":"edit","step":"qty","rect":[0.1,0.2,0.2,0.1]}]},
  {"id":"paid","title":"Receipt","text":"Check total.","image":"b.png","viewport":"400x800","observed":"$20 charged"}]},
 {"id":"edit","title":"Edit order","ac":"Quantity","status":"FAILED","steps":[
  {"id":"qty","title":"Editor","text":"Quantity changed.","image":"c.png","viewport":"400x800","observed":"Expected 2, saw 1"}]}]}
```

- Use the user's language (`lang:"th"` for Thai). IDs: letters A–Z/a–z, digits, hyphen, underscore. Use supplied results, or label visible comparisons as capture-only, not formal QA. `BLOCKED` needs `gap`; empty steps stay on the map. Preserve failures.
- `next` goes to the following step; omit it and its rect on the last. Put branches at the decision, targeting the actual destination, not another copy of the start. Measure each clickable rect as [left/width, top/height, width fraction, height fraction] of the full image.
- Run `node <skill>/scripts/build.mjs <folder>/journey.json --html` (Node 20+, <skill> contains this SKILL.md). Deliver only the resulting self-contained **index.html** to the team. It opens on the first captured step at all widths, includes failed paths, hotspots, Back, restart, map and Compare. No FigCraft, server or network needed. This private file is **not** a public guide.
- Check the printed image, step, branch and hotspot counts. Try each path and Back at desktop and narrow widths if authorized. If the browser is unavailable, report that gap and stop at structural checks; don't simulate clicks or inspect source as a substitute.

## Rules

- Reuse matching current acceptance evidence. For material multi-step changes or consequential UI branches, ask for captures at decision and result states during existing QA, not a second full run. If needed use `browser-qa` for missing, authorized steps only. Never start a nested loop, change product code, or issue a verdict from screenshots alone.
- Trace the same record from choice to outcome. Never redraw missing screens or treat a build as proof of acceptance.

## Decision-log updates

When durable state is approved, record material coverage gaps in the selected work item's findings.md; otherwise report them on the board.

## Escalate to the human

Ask before sensitive captures, unsafe actions, external sharing or deciding conflicting user requirements. If tooling or evidence is unavailable, report the exact gap; don't manufacture a flow or invalidate an independent QA result.
