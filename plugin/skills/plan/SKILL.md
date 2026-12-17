---
name: plan
description: Use for software planning with verifiable outcomes before coding. Use brainstorm when the direction is open.
---

# Plan

## Purpose

Define the smallest verifiable change. Planning alone never authorizes production edits.

## Workspace protocol

Fast path: skip workspace files for one-shot work. Batch independent reads; avoid duplicate checks. Read `references/workspaces.md` once before durable workflow decisions or when scope or authority changes or is unclear. Ask before creating unrequested durable state.

## Inputs

- Goal, constraints, repository guidance, live paths and tests
- The selected work item's spec, plan, and decisions when durable state is active

## Outputs

- Confirmed needs, assumptions, open decisions and an Acceptance Contract linked to execution steps.
- For approved durable work, updated `spec.md` and `plan.md` in the selected work-item directory

## Rules

- Read the relevant path and constraints together. Stop discovery once outcome and proof are clear. Run probes only if the result changes the plan.
- Separate observed behavior from intent. Identify user, outcome, musts, exclusions, constraints and success signal.
- Ask one to three plain-language questions only about unresolved choices changing scope, behavior, compatibility, acceptance or irreversible risk. Discover repository facts yourself.
- Keep the contract provisional until resolved; use `brainstorm` for genuinely open directions.
- State low-impact reversible assumptions and proceed.
- Prefer the smallest sufficient change using established paths.
- Tie every component and step to a current need, criterion, repository fact or material risk; cut speculative reuse.
- Small reversible change: one to three outcome steps with direct proof unless risk requires more.
- Preserve existing IDs. Use stable `AC-<number>` for durable, delegated, multi-outcome, risky or controlled work; otherwise outcome and proof suffice.
- Give each criterion an observable result, verification boundary, method and expected evidence.
- For multiple criteria or material risk, show a compact Behavior-to-Proof map by ID.
- Link steps to applicable IDs; enabling work needs no artificial criterion.
- If outcomes or risks cannot be verified together, propose coherent slices and ask once before creating artifacts.
- Include negative, compatibility, rollout or rollback checks only for material risks.
- Defer optional work. Mention `Not now` only with a concrete reconsideration trigger.
- Require current evidence before adding infrastructure, abstractions or dependencies.
- Scale detail to risk, recipient context and demonstrated gaps, not model names. Add an example or checkpoint only where needed.
- For approved delegation, include outcome, decisions, boundaries, relevant IDs, proof and escalation triggers without relying on chat history.

## Decision-log updates

Link material assumptions, tradeoffs and re-plans to the affected step.
When durable state is approved, append the decision to the selected work item's `decisions.md`; otherwise include it in the final response.

## Escalate to the human

Ask about business, design or architecture choices that change the contract, missing authority or unbounded risk. Leave routine technical decisions to the implementer.
