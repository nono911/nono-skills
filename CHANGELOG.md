# Changelog

Notable user-visible changes are recorded here. Nono Skills is experimental
software: minor `0.x` releases may change workflow contracts, so repeatable
installations should pin an exact version.

## Unreleased

## 0.24.0

Released 2026-12-17.

- Keep the two delivery workflows compact. Load exception and recovery guidance on demand. Implementation and test fixtures now distinguish competing outcomes; review checks whether critical guards can disappear unnoticed.

- Route full feature handoffs and defect closure by requested ownership. Standalone implementation and diagnosis can transfer once before editing. A small change, test or commit alone does not trigger a managed loop. Existing approval gates still apply.

- Journey Board can open a private offline walkthrough directly from screenshots and a JSON spec. The team sees failed branches and observed results, and Back restores the visited path after reload when browser history is available. Public guides still exclude unapproved paths.

- Breaking skill renames: `acceptance-verify` → `browser-qa`, `journey-review` → `journey-board`, `design-board` → `design-mockup`, `delivery-loop` → `end-to-end-feature-delivery`, `bugfix-loop` → `end-to-end-bug-resolution`, `retro` → `retrospective`. Update explicit calls, saved prompts and project guidance. For standalone installs, replace the old folders rather than installing duplicate copies. Existing board comments keep the same storage key and thread IDs. Score historical captures with the matching old checkout; pin 0.23.0 to roll back.

- Browser QA replays one representative failure per distinct defect while retaining first-pass coverage. Simple disposable-site checks avoid nested board/QA loads. The source checkout includes an offline booking benchmark with screenshots and independent replay checks.

- Local non-UI edits can go straight to focused verification. Shared APIs and persisted data require compatibility checks. The optional project template separates QA from captured walkthroughs and mockups; a denied browser is not a successful UI test.

- One-shot tasks skip workspace references unless authority or scope needs clarification. Working UI changes pair `implement` with `ui-design` once in either direction. Advice and mockups remain separate. A denied browser capability must be disclosed rather than repeatedly probed.

- Shorter planning, implementation, review-loop, QA and design instructions. Studio controls and dropdown checks load only for the relevant task. Review budgets are unchanged.
- Plan detail follows risk and handoff needs. Reviewers challenge claims independently; fixes require evidence. A blocked method does not authorize a different deliverable.
- New Thai implicit-routing cases pair similar tasks without naming skills. The optional project guidance distinguishes mockups, real screens, captured journeys and QA.
- The Codex evaluation adapter flags unsupported cases before model calls. The direct-edit benchmark checks that the original parser tests actually ran.
- Installer previews no longer invoke Codex or write installation state. Install, update and uninstall share a lock. Updates check the target marketplace, bound Codex calls and check for conflicts before rollback. Avoid install/update previews on 0.23.0 and earlier.

## 0.23.0 — 2026-12-16

- New `journey-review` turns sanitized screenshots from a running UI into a branching review map. Compare matching states, follow retries and export a separate clickable user guide. Missing paths stay visible as gaps; screenshots alone do not establish a QA verdict.
- `delivery-loop` now requests one journey review after final QA for changed multi-step UI or consequential branches. Cosmetic, single-state and non-UI changes skip it.
- Design Studio supports replies on the original pinned message and protects pending follow-ups across reloads and tabs. Compatible FigCraft installations can open native mockups and reviews; HTML remains available. Live comments are opt-in, and journey evidence is read-only.
- Export existing notes and preserve artboards before rebuilding Studio projects with the updated builder. No controller migration is required. To roll back, pin `0.22.0` and rebuild the viewer with that version.

## 0.22.0 — 2026-12-09

- Delivery and bugfix loops now call `retro` once per run when a fresh observation confirms the same symptom after an attempted fix. Clean runs, different findings, and budget exhaustion alone do not trigger it. A scoped regression test needs no new approval during an authorized fix; changes to shared rules still do.
- `implement` checks the final user-visible result across view changes. When remediation is authorized, `retro` turns repeatable mistakes into checks that fail on the defect and pass on the fix. A browser CI job exercises the pickup journey in both directions.
- Host evaluation adds cases for post-fix recurrence, consumer install evidence, and the difference between preparing and authorizing publication.
- No controller migration is required. To roll back the workflow guidance, reinstall the pack pinned to `0.21.0`.

## 0.21.0 — 2026-12-04

- Launch a trusted local Design Studio from its originating Codex chat with `node start.mjs --chat`. Send a single pin immediately, or save several and queue only the checked pins. Offline boards still do not send feedback.
- Follow-ups written while sending remain pending. Long conversations can be sent in consecutive ranges without losing replies. Local receipts distinguish queued feedback from an uncertain send across restarts; queued does not mean read or applied.
- Rebuild existing boards with the updated Studio builder to get the new controls. No controller migration is required. To roll back, pin `0.20.0` and rebuild the viewer with that version; preserve the artboards and export review notes before switching.

## 0.20.0 — 2026-12-04

- Local mockups now open in an editable Design Studio canvas. Share the artboards and canvas manifest between editors; pan, zoom, try the prototype, or comment without operating the product.
- Select a visible label, icon, control, or parent layer. Pins preserve the selected record and layer when it can be identified; an unverified replacement is not silently selected. Direct Comment and Select → Comment address the same layer.
- Review threads stay local and can be exported. Only an explicit Ask Codex action in the running local Studio sends the thread to the signed-in CLI; the offline viewer does not invoke it.
- No controller migration is required. Pin `0.19.2` to restore the previous skill; retain the Studio project and export threads before switching viewers.

## 0.19.2 — 2026-12-03

- Design boards can link a numbered comment to its proposed, agreed, or changed-in-mockup outcome without replacing the original feedback. The overview and pin share that outcome; existing notes without outcomes still import. A simple single-screen preview does not need a dashboard.
- For a whole-screen draft, `ui-design` now checks whether the first thing that draws attention helps the user make their next decision at each intended width. Local control fixes stay local.
- No controller migration is required. Pin `0.19.1` to return to the previous skill guidance.

## 0.19.1 — 2026-12-03

- Clarified when to use `design-board`: asking to see a mockup first can produce a separate preview even for a single screen. Asking to apply an approved mockup to the actual app still belongs to `implement` with `ui-design`. Skill selection depends on the host and model.
- Updated the routing evaluation cases for both intents. No application or controller data migration is required; pin `0.19.0` to roll back.

## 0.19.0 — 2026-12-03

- Added `design-board` for reviewing a feature as a local, clickable flow with desktop and mobile previews and numbered comments. Device switches should preserve the selected item and workflow step; preview guidance is not a runtime guarantee.
- Updated `ui-design` to choose visual direction from the product's audience, content and task. Review tools remain visually separate from the product.
- No controller or evidence migration is needed. To roll back, pin `0.18.2` using the same installation path.

## 0.18.2 — 2026-11-19

- An explicit delivery-loop execution request now covers an isolated worktree, up to two local commits, and native independent review without a second setup prompt. User and repository restrictions still apply. External execution, push, merge, and cleanup remain separately authorized; bugfix-loop is unchanged.

## 0.18.1 — 2026-11-19

- Updated `ui-design` to choose first-draft components and layouts around the user's decision. Mobile comparisons prioritize legible differences without requiring people to scroll back to recall values. Includes a visual example; no specific layout is prescribed.

## 0.18.0 — 2026-11-18

- Added `ui-design` for rendered-screen refinement during UI implementation. `implement` now directs agents to inspect changed screens, correct visual imbalance, and recheck the result, including visible spacing around dropdown chevrons.
- Visual verification depends on host rendering capabilities; skill guidance does not guarantee activation or a visual pass. No controller or evidence migration is required. Pin `0.17.0` to restore the previous behavior.

## 0.17.0 — 2026-11-05

### Added

- Added `retro` for evidence-backed session improvements, scoped remediation when
  requested, and follow-up measurement without automatic memory or policy edits.

### Changed

- Split shared entry rules from conditionally loaded durable workspace details.
- Calibrated plan detail to uncertainty and risk; small transient work can use a
  direct outcome and proof without formal acceptance IDs.
- Aligned test-first preferences and exceptions across implementation and testing.
- Added snapshot-aware verification reuse without weakening required checks,
  independent reviews, or controller transitions.
- Routed material UI implementation through available design and browser skills.
- Kept ordinary reports concise and natural while preserving machine-facing
  finding schemas and specialist outcomes.
- Expanded behavioral evaluation for retrospectives and observable work outcomes.

### Compatibility

- Controller evidence schemas and the five-review/four-fix budgets are unchanged;
  existing run records need no migration.
- Older host-evaluation captures without the new runner observations cannot pass
  the updated implementation cases. Executable probes require a supported Codex
  sandbox and fail closed when unavailable; normal skill use does not require it.
- Upgrade or roll back by installing the intended pinned pack version through
  the same installation path. Retain existing run records and project artifacts.
- Smaller instruction text is not a measured claim of token or latency savings.

## 0.16.0 — 2026-09-07

### Changed

- Aligned shared skill behavior with current GPT-6 Astra guidance while keeping
  the pack model- and host-neutral: explicit user instructions outrank skill
  defaults, routine details are inferred from context, and already-authorized
  work proceeds before a material question pauses it.
- Calibrated `implement` and `test` to avoid implementation-mirroring tests and
  repeated broad verification for reversible low-impact work once meaningful
  required checks pass.
- Tightened `communicate-clearly` and repository guidance around concise prose,
  purposeful formatting, direct language, and one conclusion.
- Extended paired host evaluation with total tool-call budgets, an Astra-relevant
  low-impact implementation case, and a concise-output budget for simple
  communication.
- Added guided `COMPLETE`, `PARTIAL`, and `BLOCKED` task outcomes so ordinary
  implementation cannot treat source edits, skipped checks, or partial proof as
  verified completion.
- Made managed loops discoverable from explicit natural-language workflow intent
  while preserving ordinary implementation and bug-fix boundaries plus all
  worktree, commit, and external-provider approval gates.
- Added capability-aware delegation packets and routing criteria that retain
  product, UX, architecture, and public-contract decisions with the human or
  orchestrator and prefer the lowest-cost eligible agent only when proof and
  capability requirements remain intact.

## 0.15.3 — 2026-08-29

### Changed

- `brainstorm` and `plan` now default to the smallest sufficient direction,
  require every proposed component or plan item to map to current evidence,
  acceptance, or material risk, and keep hypothetical future work outside the
  active scope with explicit reconsideration triggers.
- Small reversible decisions no longer require an artificial option quota or
  oversized execution map; new abstractions and operational machinery require
  a present, evidence-backed reason.
- Black-box host evaluation now measures output-word budgets for small planning
  and brainstorming tasks instead of rejecting brittle technology or section
  keywords, so concise scope is tested without penalizing valid explanations.

## 0.15.2 — 2026-08-20

### Changed

- New standalone guides with no established destination or format now default
  to editable source plus a visually verified PDF when the host has a suitable
  PDF capability, without requiring the user to invoke that capability.
  Existing documentation systems and explicit output choices still take
  precedence; unavailable export capability is reported as blocked.
- Managed loops now preserve host-managed branch names while CLI-created
  branches follow repository conventions or derive a host-neutral prefix from
  the actual change context, such as feature, fix, hotfix, docs, or refactor.
  This naming policy loads automatically before the branch approval request.

## 0.15.1 — 2026-08-18

### Added

- Added `write-guide` for audience-focused user, onboarding, setup, admin,
  operator, tutorial, and help-center documentation grounded in current product
  behavior. UI guides autonomously discover routes, roles, accessible controls,
  safe actions, and layout evidence before asking; they organize coverage by
  outcome, capture sanitized layout-aware states, and compose runnable journeys
  with `acceptance-verify`. Canonical source stays editable while optional PDF,
  DOCX, or HTML exports receive page-level render inspection, controlled page
  breaks, and regeneration until clean. Unobserved steps remain unverified or
  blocked.
- Added five activation-boundary cases for guide creation and its boundary with
  one-off communication, expanding the corpus to 105 cases across 21 skills.

## 0.15.0 — 2026-08-07

### Added

- Added `communicate-clearly` for direct, audience-aware explanations, status
  reports, decision requests, and platform-neutral project work items. Detailed
  work-item shaping loads only when that output is requested.
- Added explicit-only `handoff` packets that reference authoritative state,
  redact sensitive data, and identify the next executable action without
  mutating source or Git state.
- Added compact Behavior-to-Proof mapping for multi-criterion or material-risk
  plans and implementations.

### Changed

- Made general implementation TDD-preferred when deterministic behavior has a
  viable automated harness. Explicit TDD requests now require a demonstrated
  red phase or a disclosed blocker.
- Connected delivery-loop scope slicing, test-first feedback, acceptance-linked
  proof, and outcome-first final reporting without changing controller budgets.
- Added concise repository communication defaults and expanded the behavioral
  corpus to 100 cases across 20 skills.
- Kept host scoring within its observable boundary: semantic phrase assertions
  normalize hyphenated wording, while final `RED` and `GREEN` labels are not
  treated as proof of TDD execution order.

## 0.14.1 — 2026-08-04

### Changed

- Reworked the README around a host-aware quick start, top-level requirements,
  a concise product rationale, and a recommended documentation path.
- Added an evidence-calibrated host support matrix that distinguishes native
  validation from universal installer compatibility and unpublished behavior.
- Added a loop composition diagram and representative evaluation and managed-run
  output so new users can see the workflow and evidence shape before installing.
- Added contribution guidance, license and skill-count badges, and clearer issue
  reporting links without adding runtime behavior or new skills.

## 0.14.0 — 2026-08-03

### Changed

- Evidence and managed-run state use schema version 2. Review findings now carry
  structured evidence bound to the exact reviewed HEAD.
- Severity remains an impact judgment and is never automatically lowered when
  evidence is incomplete.
- Finding triage uses exact disposition reason codes and disposition-specific
  proof. Only supported, in-scope critical, high, or medium findings enter a fix
  cycle.
- Managed completion is now `clean` or `clean_with_residuals`; unresolved
  non-actionable findings remain in a visible residual ledger.
- External review providers use the same structured finding evidence contract
  as native reviewers.

### Added

- `npx nono-skills runs supersede <v1-run-id> --confirm` creates an idempotent,
  linked v2 successor while preserving the v1 evidence chain unchanged.
- Canonical finding reason-code documentation and copyable disposition payload
  examples.
- A Codex host-evaluation adapter and stable repository fixture for paired
  skill-on/skill-off capture.

### Compatibility

- Schema-v1 runs remain available to `runs list` and `runs show` but cannot be
  resumed or mutated.
- An active v1 run must be explicitly superseded before its worktree can start a
  managed v2 run. Supersession inherits its kind, acceptance IDs, and risk
  signals but starts at the current committed HEAD.
- No v1 run is migrated, deleted, or silently replaced.

See [Upgrading from v0.13 to v0.14](docs/upgrading-to-0.14.md) for the migration
procedure and integration changes.

[Unreleased]: https://github.com/nono911/nono-skills/compare/v0.24.0...HEAD
[0.17.0]: https://github.com/nono911/nono-skills/compare/v0.16.0...v0.17.0
[0.16.0]: https://github.com/nono911/nono-skills/compare/v0.15.3...v0.16.0
[0.15.3]: https://github.com/nono911/nono-skills/compare/v0.15.2...v0.15.3
[0.15.2]: https://github.com/nono911/nono-skills/compare/v0.15.1...v0.15.2
[0.15.1]: https://github.com/nono911/nono-skills/compare/v0.15.0...v0.15.1
[0.15.0]: https://github.com/nono911/nono-skills/compare/v0.14.1...v0.15.0
[0.14.1]: https://github.com/nono911/nono-skills/compare/v0.14.0...v0.14.1
[0.14.0]: https://github.com/nono911/nono-skills/compare/v0.13.1...v0.14.0
