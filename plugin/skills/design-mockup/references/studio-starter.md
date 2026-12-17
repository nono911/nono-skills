# Editable design project

Hand off a directory both Codex and Claude Code can edit. **Artboards, not a generated viewer, are the source of truth.** Use the file layout observed in a Claude Design project export:

    repair-review/
      Main.dc.html          # actual editable starting artboard
      schedule.dc.html      # other screens/states when needed
      canvas.json           # artboard placement, labels, annotations
      _runtime/             # shared JS, CSS, local assets if needed
      README.md

Write each artboard as a complete, independently viewable HTML document (UTF-8, viewport, product styles, local interactions); never put the studio toolbar in the artboard. Plain HTML requires no vendor runtime. Put any shared assets under `./_runtime/`. Preserve existing Claude-specific x-dc markup, annotations, runtime files and unknown manifest fields when editing an export; do not invent or redistribute a proprietary runtime. This is a shared HTML source convention, not a promise of native Claude Design import.

Example `canvas.json`:

    {"title":"Repair desk","artboards":[{"file":"Main.dc.html","x":0,"y":0,"w":880,"h":720,"title":"01 · Queue"},{"file":"schedule.dc.html","x":960,"y":0,"w":390,"h":700,"title":"02 · Schedule"}],"annotations":[],"launch":{"view":"canvas"}}

Use a short project `title` for the floating switcher. Give each artboard a distinct human name: the inspector uses these names for navigation and links each `decision` to its own screen. Leave out fabricated questions or comments. The project title is optional and does not change existing board or pin IDs.

Choose actual sizes and positions for the task, not the example. Keep work reachable at native artboard size, separate desktop/phone views where needed; annotations can use x, y and text. Use a stable `data-key` on reviewable components, `data-label` for a human label, `data-record` on repeated items AND the detail pane/form (update it on selection), and `data-state` when necessary. Listen on the artboard document for `studio:restore` to restore a selected record/state synchronously when reopening a pin. Use links to sibling *.dc.html files for cross-artboard paths; keep shared journey state consistent. Material open choices may be recorded as `decision` on the affected manifest entry.

Run **`node <skill>/assets/build-project.mjs <project-directory> <stable-board-id>`**. For trusted authored artboards, start `node <project-directory>/start.mjs [port] --chat` inside the originating Codex chat and hand off the loopback URL. The server binds only that launcher's Codex thread UUID, not the last active chat. The UUID is not written into the exported project. Direct send and a checked batch use `codex queue`; “queued” is not “read”, “applied”, or a reply. The separate pin assistant still uses a temporary read-only CLI session. Without binding or CLI support, save and export remain available. Offline HTML never sends. The local Studio assumes trusted artboard scripts; do not run an untrusted export with a live bridge.

Keep the original server open for [same-chat replies](component-comments.md). A busy chat may process the turn later. Verify one send, then navigate away and reload: the answer must appear under the submitted question even if another message was saved on that pin in the meantime.

Pass the entire directory to the next agent. Edit a *.dc.html to change a screen, canvas.json to change placement; never maintain a second screens.html or edit index.html. Rebuild the offline snapshot with `node _runtime/nono-studio/build-project.mjs . <board-id>`. Explicitly export review feedback for another environment; browser-local notes do not automatically become Claude-native comments. Verify fit/zoom/drag at desktop and phone sizes, a non-default product journey and pin restoration before handoff.

In Select, hit the visible text, icon (one SVG, not a path), or button surface. Offer parent and child navigation from that hit without aiming again. Keep the chosen layer on reopen, including the record for repeated items; if it cannot be uniquely identified, do not attach the note to an ancestor instead. Give ambiguous repeated artwork explicit keys. Test both the inner layer and its parent after reload on pointer and touch.

Direct Comment must target the same layer as Select → Comment at the same point. Changing to another artboard clears the previous selection; zooming does not. If an unkeyed layer no longer matches the saved evidence, leave its thread intact and report the missing target.

## Opening and review checks

Open a fresh `index.html`: the designs, transitions and decisions must be visible before any click. Keep navigator and contextual inspector unobtrusive; collapse panels, not artboards, on phones. Only an explicitly isolated control or view-only request may omit the workspace.

- Start with the Select arrow first and active. Click or tap a component to outline it without running the product action; choosing Comment now opens a note on that exact component and record without another hit-test. Keep Hand (pan), Play (operate the prototype), and direct Comment distinct. Keep route labels outside the scaled artwork. Use recognizable icons, accessible names, visible focus and a clear active state.
- The builder bundles [review-notes.js](../assets/review-notes.js) and [canvas-camera.js](../assets/canvas-camera.js). Verify normalized screen pins, control anchors, local persistence and JSON export with stable board, screen and action IDs independent of labels and position.
- Allow board-wide questions without a selection. Pin and dashboard must share one numbered thread, target and replies. Test the same control on two records, reopen from a different state and verify restoration from both views.
- For chat handoff read [component comments](component-comments.md); support single and checked batch send. Never infer an offline destination. For decisions read [review context](review-context.md); don't invent feedback.
