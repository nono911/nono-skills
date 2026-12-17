# Repository Guidance

Replace placeholders with repository facts.

## Repository facts

- Setup:
- Lint:
- Typecheck:
- Test:
- Build:
- Important directories:

## Durable rules

- Treat a request for action as authority for in-scope reversible repository work and non-destructive validation. Continue to a verified outcome instead of stopping at acknowledgement or a plan.
- Explicit task instructions override default skill recommendations. Infer routine details from context and repository evidence; ask only when a missing choice materially changes behavior, scope, compatibility, or irreversible risk.
- Treat executable code, configuration, tests, migrations, and observed behavior as stronger evidence than stale prose.
- Preserve unrelated behavior and backward compatibility unless the requirement changes it.
- Verify changed behavior with required checks proportionate to risk. Reuse valid execution evidence; rerun affected checks when inputs change or policy requires it. Report what ran, what was reused, and what remains unverified.

## Communication defaults

- Lead with the outcome or needed decision in the user's language and requested depth. Keep updates brief and final answers self-contained.
- Separate evidence from inference and unknowns. Surface material risks and costs.
- Report completion only when scope and proof are satisfied; otherwise name blockers or next steps. Keep required statuses.
- Prefer concise paragraphs and repository terms. Skip filler and routine tool narration.

## Durable task state

Keep simple, one-shot work artifact-free; ask before creating a new durable workspace unless the user explicitly requested durable artifacts or named an existing work item.

Approved work lives under `docs/agent/work/<work-id>/`. Keep each feature isolated, let its `spec.md` define scope and status, record only material decisions, and never select another work item by recency alone. Repository-specific instructions override the default location.

## Definition of done

- The requested outcome and acceptance criteria are satisfied.
- Relevant targeted checks pass, followed by broader checks in proportion to risk.
- Compatibility, migration, security, and operational effects are addressed when applicable.
- Remaining risks, blockers, and unverified assumptions are explicit.

## Project conventions

Add confirmed architecture, ownership and release rules here.

## Skills

Select the smallest applicable set or invoke `$engineering:<skill>` explicitly.

- Tiny reversible non-UI edits → focused checks. Scoped changes → `implement`; check compatibility. Diagnosis only → `debug`, no edits.
- Full ownership only: feature through verified handoff (ทำจนพร้อมส่งมอบ) → `end-to-end-feature-delivery`; defect through verified closure and prevention → `end-to-end-bug-resolution`. Never infer from size, tests or commits. Never nest or bypass approvals.
- Testing a flow on a safe target (ลองใช้งาน เช็กผล): open only `browser-qa`. If browser access is denied, report BLOCKED without retrying the same capability.
- A clickable map from real captures (บอร์ดจากภาพหน้าจอจริง): start with `journey-board`, not `design-mockup`. Reuse QA evidence. Keep the delivery workflow's post-QA handoff.
- Proposed screens (ภาพจำลอง): `design-mockup`. Real app edits: `implement` with `ui-design`.
- Manuals: `write-guide`.
- Use `engineering_reviewer` for independent review when available.
