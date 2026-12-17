import assert from 'node:assert/strict';

export const workspaceSection = `## Workspace protocol

Fast path: skip workspace files for one-shot work. Batch independent reads; avoid duplicate checks. Read \`references/workspaces.md\` once before durable workflow decisions or when scope or authority changes or is unclear. Ask before creating unrequested durable state.`;

export const expectedDurableEndings = Object.freeze({
  'design-mockup': "When durable state is approved, record accepted design decisions in the selected work item's decisions.md; otherwise keep open questions on the board.",
  'journey-board': "When durable state is approved, record material coverage gaps in the selected work item's findings.md; otherwise report them on the board.",
  'browser-qa': "When durable state is approved, update the selected work item's findings.md with scenario status, sanitized reproduction evidence, and verification gaps and append material environment, test-boundary, or accepted-risk decisions to decisions.md; otherwise report them in the final response.",
  'api-design': "When durable state is approved, append contract choices and compatibility consequences to the selected work item's decisions.md; otherwise include them in the final response.",
  'architecture-review': "When durable state is approved, append structural tradeoffs or accepted architecture risk to the selected work item's decisions.md and track actionable defects in findings.md; otherwise report them in the final response.",
  brainstorm: "When durable state is approved, append the accepted direction, recurring tradeoffs, assumptions, and next experiment to the selected work item's decisions.md; otherwise include them in the final response.",
  'end-to-end-bug-resolution': "When durable state is approved, update the selected work item's findings.md with reproduction, root-cause, regression, review-round, and verification evidence and append material remediation or accepted-risk decisions to decisions.md; otherwise report loop state and decisions in the final response.",
  'communicate-clearly': "When durable state is approved, append only communication choices that change scope, ownership, acceptance, or stakeholder action to the selected work item's decisions.md; otherwise return the communication in the final response.",
  'database-design': "When durable state is approved, append invariant, consistency, migration, and operational choices to the selected work item's decisions.md; otherwise include them in the final response.",
  debug: "When durable state is approved, append the validated root cause, rejected material hypotheses, and consequential fix choices to the selected work item's decisions.md and create handoff.md only when work remains; for a selected approved durable work item with an existing plan.md, update only relevant plan-item status and verification evidence for the performed debugging scope, never invent unrelated work, and do not mark the work completed unless the workspace lifecycle criteria are satisfied; otherwise include material decisions and performed-scope verification in the final response.",
  'end-to-end-feature-delivery': "When durable state is approved, update the selected work item's findings.md with review-round status and verification evidence and append material remediation or accepted-risk decisions to decisions.md; otherwise report loop state and decisions in the final response.",
  estimate: "When durable state is approved, append scope interpretations, estimation model changes, and accepted schedule tradeoffs to the selected work item's decisions.md; otherwise include them in the final response.",
  'fix-findings': "When durable state is approved, update the selected work item's findings.md with status and verification evidence, and append material remediation tradeoffs to decisions.md; otherwise report state changes and decisions in the final response.",
  handoff: "When durable state is approved and work remains or ownership changes, update the selected work item's handoff.md with the continuation packet; otherwise return the packet in the final response.",
  implement: "When durable state is approved, append the decision to the selected work item's `decisions.md` and update its plan or handoff when applicable; otherwise include it in the final response.",
  migration: "When durable state is approved, append compatibility, sequencing, rollback, and point-of-no-return choices to the selected work item's decisions.md; otherwise include them in the final response.",
  plan: "When durable state is approved, append the decision to the selected work item's `decisions.md`; otherwise include it in the final response.",
  refactor: "When durable state is approved, append boundary changes, compatibility assumptions, and accepted tradeoffs to the selected work item's decisions.md; for a selected approved durable work item with an existing plan.md, update only relevant plan-item status and verification evidence for the performed refactoring scope, never invent unrelated work, and do not mark the work completed unless the workspace lifecycle criteria are satisfied; otherwise include material decisions and performed-scope verification in the final response.",
  'release-readiness': "When durable state is approved, append only accepted release risk, waivers, rollback choices, and readiness-scope decisions to the selected work item's decisions.md; otherwise include them in the final response.",
  retrospective: "When durable state is approved, append accepted environment changes, supporting evidence, and follow-up measurements to the selected work item's decisions.md; otherwise return recommendations in chat.",
  review: "When durable state is approved, track defects and their lifecycle in the selected work item's findings.md and append only review-scope or accepted-risk decisions to decisions.md; otherwise report them in the final response.",
  'security-review': "When durable state is approved, track sanitized vulnerabilities in the selected work item's findings.md and append accepted security tradeoffs, threat assumptions, compensating controls, or risk acceptance to decisions.md; otherwise report them in the final response.",
  test: "When durable state is approved, append material test-boundary, fidelity, or coverage-risk decisions to the selected work item's decisions.md; for a selected approved durable work item with an existing plan.md, update only relevant plan-item status and verification evidence for the performed testing scope, never invent unrelated work, and do not mark the work completed unless the workspace lifecycle criteria are satisfied; otherwise include material decisions and performed-scope verification in the final response.",
  'ui-design': "When durable state is approved, append material visual tradeoffs or unresolved design decisions to the selected work item's decisions.md; otherwise report them in the final response.",
  'write-guide': "When durable state is approved, append material audience, scope, version, verification-boundary, or accepted-documentation-risk decisions to the selected work item's decisions.md; otherwise include them in the final response.",
});

export const expectedSkillWordBudgets = Object.freeze({
  'browser-qa': 700,
  'end-to-end-bug-resolution': 600,
  'communicate-clearly': 650,
  'end-to-end-feature-delivery': 600,
  'design-mockup': 900,
  implement: 450,
  plan: 500,
  'ui-design': 650,
  handoff: 550,
  retrospective: 600,
  'write-guide': 850,
});

const recurrenceRule = "- Orchestrator: invoke `retrospective` once per run only on fresh evidence of the same symptom after its attempted fix. Add scoped regression tests during authorized fixes without asking. Stop for repeated findings, conflict or product decisions.";
const standaloneRouting = "- Standalone only, once before edits: for requested end-to-end ownership, transfer existing evidence and restrictions to the matching loop. Never nest, restart, or infer authority from complexity.";

const controlledLoopRules = Object.freeze([
  "- Check criteria, authority, base, worktrees, HEAD and changes. Preserve unrelated work; check identity and remote before every commit.",
  "- Reuse host isolation without nesting/renaming; otherwise follow `references/branch-naming.md`. Never move detached tasks or reuse checked-out branches.",
  "- User, repository and host restrictions prevail. Push, merge, release, deploy, external mutation, worktree removal and branch deletion require separate authority.",
  "- Require isolated read-only review capability before edits. Default Native without asking. Before delegation read `references/delegation-selection.md`. For external requests read `references/exceptions.md` before probing; require per-run consent.",
  "- Never edit state or bypass rejection. On control failure, legacy runs or exhaustion stop and follow `references/exceptions.md`.",
  "- Lease exact HEAD and matched capabilities. Activate `review` on a fresh project-scoped read-only reviewer. Require CLEAN or structured findings; no self-certification.",
  "- Orchestrator alone transitions. Children: one leased bounded pass without mutation, delegation or recursion.",
  "- Read `references/finding-rubric.md` before triage. Ingest findings; preserve severity and disputes. Record dispositions before edits. Exclude low, unrelated and unsupported items.",
  "- Validate scope; activate `fix-findings` once per actionable batch. Commit verified fixes once; amend only that unpushed fix commit thereafter. Ingest HEAD and proof before fresh review.",
  "- Sequential only: five batches, four fix cycles, one no-verdict retry. Never repeat HEAD except that retry (same batch, fresh lease). Persist counters across resumes, permissions and providers.",
  recurrenceRule,
  "- After clean review follow `references/verification.md`; refresh missing or stale checks. Re-review changes within budget or stop. Complete via controller only after final proof passes.",
  "- Preserve worktrees. Report CLEAN or CLEAN_WITH_RESIDUALS, commits, proof, budgets, checks, delegation, risks and residuals with severity, disposition, reason code and location.",
]);

const recoveryRules = Object.freeze([
  "- Use host-native frontmatter names; never assume a literal invocation prefix. Load companions by phase and specialists only for changed risk. Capability plans are advisory; limits never expand.",
  "- If independent review is unavailable, stop without switching providers or claiming CLEAN.",
  "- For active v1, show its ID and request approval for a linked v2 successor. Never purge evidence or offload controller operation.",
  "- If strict control cannot execute or persist, stop. Ordinary fallback requires consent; never claim bounded independent completion.",
  "- Controller counters are monotonic and non-renewable. Preserve IDs, events, leases and snapshots. Never start future reviews in advance.",
  "- If fifth-batch triage confirms an actionable defect, accept the controller's `BUDGET_EXHAUSTED` transition. Stop mutations; report recovery. A narrower linked run requires approval and cannot clean this run.",
]);

export const loopExceptionRules = Object.freeze({
  'end-to-end-feature-delivery': Object.freeze([
    ...recoveryRules,
    "- Probe or invoke external providers only after External, Hybrid, named provider or options requests. Read `references/agent-delegation.md`; require explicit per-run consent before sharing source; never invoke the current host externally. Respect approved external call limits.",
    "- Match enforceable capabilities; isolate writers, one writer per file boundary. Orchestrator owns integration, verification and Git.",
  ]),
  'end-to-end-bug-resolution': Object.freeze([
    ...recoveryRules,
    "- Original agent owns diagnosis, fixes and Git. Delegate only independent read-only review or justified specialist checks. Match enforceable capabilities. External providers require explicit consent.",
  ]),
});

export function assertLoopExceptions(name, content) {
  const lines = authoritativeLines(content.replace(/\r\n?/g, '\n'));
  for (const rule of loopExceptionRules[name]) {
    assert.equal(lines.filter(({ text }) => text.trim() === rule).length, 1,
      `${name} must preserve each exception and recovery rule exactly once`);
  }
}

export const expectedRequiredResponsibilityLines = Object.freeze({
  brainstorm: Object.freeze([
    '- Inspect available user statements and in-scope evidence before questioning. Repository evidence shows current behavior, not desired user intent.',
    '- Establish the affected user or operator, problem or outcome, success signal, must-have and must-not behavior, and material constraints before ranking options.',
    '- Ask only when an unknown would change user-visible outcomes or option ranking. Ask one to three highest-leverage questions per round; never ask for facts safely discoverable from the repository.',
    '- State a reversible low-impact assumption and proceed when it cannot materially change the recommendation. Do not recommend while the core user, outcome, or success signal remains unknown.',
    '- Default to the smallest sufficient direction that satisfies the confirmed outcome and constraints; prefer reuse of existing product and technical paths before proposing new machinery.',
    '- Scale the option set to the decision. Do not invent alternatives to fill a quota; for a small reversible choice, one recommendation and one brief materially different alternative are enough.',
    '- Every recommended component must map to a confirmed requirement, in-scope evidence, or material current risk. Reject platform-building, generalized frameworks, and future-proofing justified only by hypothetical scale or unspecified reuse.',
    '- Keep optional enhancements and future possibilities outside the recommendation. Mention them only as `Not now` with a concrete signal that would justify reconsideration.',
  ]),
  'browser-qa': Object.freeze([
    '- No source edits, staging, commits, worktree creation, or fix loop',
    '- Scenario matrix with stable acceptance ID, user flow, one of `PASSED`, `FAILED`, or `BLOCKED`, and concise evidence',
    "- On user-designated nonproduction targets, requested scenarios permit reversible testing with disposable data and least privilege.",
    "- Require explicit authority for production, charges, outbound messages, destructive or bulk actions, permission changes, irreversible transitions and sensitive data.",
    "3. Use a real browser for UI assertions. Harnesses may prepare the app, not replace observation.",
    '7. When safe, replay the first failure of each distinct defect once from clean state with the same input and steps. Keep `FAILED` even if the retry passes; report intermittent results with observed counts.',
    '- Mark `PASSED` only when every required observable assertion was exercised at the correct boundary and no collected evidence contradicts it.',
    '- Mark `FAILED` when any required assertion is false, an observed intermittent defect violates the criterion, or a material console or network failure breaks the journey.',
    '- Mark `BLOCKED` when setup, access, fixtures, environment health, tooling, or missing criteria prevent a meaningful verdict. Never convert an unexecuted or partially observed scenario into `PASSED`.',
    '- Set the overall verdict to `FAILED` when any scenario failed; otherwise `BLOCKED` when any scenario is blocked; otherwise `PASSED`.',
    '- Do not claim UI acceptance from API success, source inspection, automated test output, or reviewer opinion alone.',
    "- Even when fixes are authorized, finish or safely stop QA and return evidence to the original orchestrator. Never start nested delivery, bugfix, review or fix loops.",
  ]),
  'release-readiness': Object.freeze([
    '- For a selected work item, read its acceptance criteria, current plan state, findings, and verification evidence when available before judging readiness; reading this state neither authorizes release nor by itself requires artifact mutation.',
  ]),
  'communicate-clearly': Object.freeze([
    '- Lead with the answer, outcome, or requested decision. Follow with only decision-relevant evidence, uncertainty, blockers, and a next action that actually exists.',
    '- Default to concise paragraphs. Keep simple answers to a sentence or short paragraph; use headings, lists, tables, examples, or nested structure only when they materially improve comprehension.',
    '- Preserve the owning workflow\'s evidence and status. Never rewrite partial, blocked, unverified, failed, or residual work as complete, resolved, passed, clean, or ready.',
    '- Use established repository or domain vocabulary when available. Define an ambiguous term once rather than replacing it with invented jargon. Avoid canned transitions, invented labels, unrequested contrast framing, and repeated conclusions.',
    '- External creation or mutation requires the user\'s scoped request and a capable connector. Without both, produce a draft and state that no external item changed.',
    '- Compose with the technical skill that owns implementation, review, testing, or debugging. This skill owns human-facing communication, not the underlying engineering operation.',
  ]),
  handoff: Object.freeze([
    '- Reference specs, plans, decisions, issues, commits, diffs, and evidence by path, identifier, or URL. Do not duplicate content already authoritative elsewhere.',
    '- Redact secrets, credentials, tokens, personal data, raw prompts, private reasoning, environment values, and unnecessary logs. Preserve only the minimum sanitized evidence needed to continue.',
    '- Do not edit production source, stage, commit, push, merge, deploy, change external work items, or alter workflow status as part of preparing the handoff.',
  ]),
  'write-guide': Object.freeze([
    '- An established-format update or copyable guide; a new standalone guide with unspecified format defaults to editable source plus visually verified PDF when supported',
    '- Never invent commands, paths, UI labels, permissions, prerequisites, screenshots, or successful outcomes.',
    '- Do not ask the user to enumerate discoverable features, routes, controls, or viewports; inspect the repository and runnable surface first.',
    '3. For a UI guide or multi-feature surface, read `references/ui-guides.md`; autonomously discover the runnable surface, routes, roles, visible actions, and layout evidence before asking, then map material outcomes to guides, captures, and verification.',
    '5. Use `browser-qa` when a runnable user journey or rendered UI is material; keep unexecuted or partially observed behavior explicitly unverified or blocked.',
    '7. When producing a file, read `references/output-formats.md`; preserve established documentation, select contextual defaults, and activate an available format-specific skill or host capability for each derivative.',
    '8. Capture actual rendered UI at material decision points or state changes using the repository\'s supported layout ranges; embed only useful, sanitized images with accessible text.',
    '- A request to create or update a local guide authorizes only the in-scope documentation change, not product-code changes, external publishing, or product decisions.',
    '- For UI guides, capture actual rendered states at material checkpoints rather than every click; when many controls share one surface, prefer one contextual capture plus a concise action table.',
    '- A PDF or other paginated deliverable is incomplete until every rendered page passes visual inspection after the latest meaningful change.',
  ]),
  debug: Object.freeze([standaloneRouting]),
  implement: Object.freeze([
    "- Use contrasting fixtures: bypassing each material business rule must change an asserted result.",
    standaloneRouting,
    "- When blocked, try another safe in-scope method. Ask before substituting a different result.",
    "- Exercise changed user journeys safely through the final result. For cross-view selections, pick a non-default item, switch views before submitting, then verify its identity and requested details. Report unobserved steps.",
    "- For visible UI edits, load `ui-design` once unless already active. Share one implementation and verification pass. If absent, inspect the rendered screen and details, correct imbalance and re-render. Report gaps. Use `browser-qa` for material journey QA.",
    "- Before edits, map changed behaviors and criteria to practical proof. Use a Behavior-to-Proof table only for multiple criteria or material risk.",
    "- Prefer red-green-refactor for deterministic behavior: run a small test, confirm the intended failure, implement minimally, refactor while green.",
    "- Explicit TDD requires test-first sequencing. If meaningful red is impossible, stop and explain.",
    "- Test behavior, not implementation details.",
    "- Run focused checks; broaden or repeat only for failures, subsequent edits, repository requirements or unresolved risk.",
    "- Claim completion only after scope and proof pass. Report gaps and next action; preserve required statuses.",
  ]),
  test: Object.freeze([
    "- Isolate each material condition with positive and negative cases. Give competing records distinct observable values so the wrong record cannot pass by coincidence. Check that omitting the condition changes the expected result.",
    '- Map each applicable acceptance criterion or changed observable behavior to the test boundary that proves it; keep a trivial single outcome artifact-light.',
    "- Prefer red-green-refactor for deterministic behavior: run a small test, confirm the intended failure, implement minimally, refactor while green.",
    '- Treat an explicit request for TDD or test-first development as a sequencing requirement. If the behavior already passes, refine the proof or report that no meaningful red phase exists; never break production code to manufacture failure.',
    '- Stop when the smallest reliable set proves the requested behavior and required checks pass. Broaden or repeat only when a failure, subsequent edit, or uncovered material risk justifies it.',
  ]),
  plan: Object.freeze([
    "- Separate observed behavior from intent. Identify user, outcome, musts, exclusions, constraints and success signal.",
    "- Ask one to three plain-language questions only about unresolved choices changing scope, behavior, compatibility, acceptance or irreversible risk. Discover repository facts yourself.",
    "- Keep the contract provisional until resolved; use `brainstorm` for genuinely open directions.",
    "- State low-impact reversible assumptions and proceed.",
    "- Prefer the smallest sufficient change using established paths.",
    "- Tie every component and step to a current need, criterion, repository fact or material risk; cut speculative reuse.",
    "- Small reversible change: one to three outcome steps with direct proof unless risk requires more.",
    "- Preserve existing IDs. Use stable `AC-<number>` for durable, delegated, multi-outcome, risky or controlled work; otherwise outcome and proof suffice.",
    "- Give each criterion an observable result, verification boundary, method and expected evidence.",
    "- For multiple criteria or material risk, show a compact Behavior-to-Proof map by ID.",
    "- Link steps to applicable IDs; enabling work needs no artificial criterion.",
    "- If outcomes or risks cannot be verified together, propose coherent slices and ask once before creating artifacts.",
    "- Include negative, compatibility, rollout or rollback checks only for material risks.",
    "- Defer optional work. Mention `Not now` only with a concrete reconsideration trigger.",
    "- Require current evidence before adding infrastructure, abstractions or dependencies.",
    "- For approved delegation, include outcome, decisions, boundaries, relevant IDs, proof and escalation triggers without relying on chat history.",
  ]),
  'fix-findings': Object.freeze([
    '- When called by an orchestrating loop, handle one supplied finding batch and return dispositions and verification. Never invoke or request `review`, `end-to-end-feature-delivery`, `end-to-end-bug-resolution`, or another fix loop; only the parent decides the next phase.',
    '- When standalone, recommend re-review when warranted but do not start another workflow without explicit authorization.',
  ]),
  review: Object.freeze([
    "3. Challenge accepted and rejected inputs, representation limits and state transitions even with green tests. Batch public probes and any coverage probe in one call where practical; print counts and counterexamples. Reuse a trusted suite pass only for identical inputs, environment, snapshot and coverage. Cite reuse; rerun required or uncertain checks. Never reuse a managed verdict.",
    "- For material changed guards, would removing one leave tests green? A distinguishing fixture and assertion suffice. If unclear, probe the riskiest gap in memory or isolated scratch when safe. Never edit reviewed files. Separate supported coverage gaps from defects; no blanket mutations.",
    '- When called by an orchestrating loop, perform one bounded review pass and return. Never invoke or request another review, fix, delivery, bugfix, or delegated workflow; only the parent decides the next phase.',
  ]),
  'end-to-end-feature-delivery': Object.freeze([
    ...controlledLoopRules,
    "- Explicit full delivery authorizes task worktrees, up to two local commits and Native without reconfirmation. Announce base, contextual branch and unused path. Stop on conflicting restrictions.",
    "- If oversized, select one slice via `plan` before artifacts, isolation or controller state.",
    "- Orchestrator owns integration, verification and Git; one writer per file boundary.",
    "- After authorized isolation, before implementation, read `references/evidence-contract.md`; start or resume one mandatory v2 controller run. Record phases, blockers, verified commits and completion without prompts, source, logs or secrets.",
    "- Multi-step: `plan` first. Orchestrator uses `implement` (prefer TDD); verify acceptance and delegated work.",
    "- For material runnable journeys use read-only `browser-qa`; capture consequential branches, fix validated failures and recheck. Commit scoped changes; amend that unpushed commit only before review.",
    "- After QA invoke `journey-board` once only for changed multi-step or consequential branching UI. Reuse captures; link board or gaps.",
  ]),
  'end-to-end-bug-resolution': Object.freeze([
    ...controlledLoopRules,
    "- Invocation grants no worktree or commit authority. Propose base, branch and path; request one approval for creation and two local commits unless authorized. In existing isolation ask only for missing permissions. Stop if declined.",
    "- Original agent owns diagnosis, fixes and Git. Delegate only read-only reviews or specialist checks.",
    "- After authorized isolation, before diagnosis, read `references/evidence-contract.md`; start or resume one mandatory v2 controller run. Record phases, blockers, verified commits and completion without prompts, source, logs or secrets.",
    "- Use read-only `browser-qa` for runnable journeys. Activate `debug`; reproduce, challenge alternatives and ingest causal proof. Activate `test`; require regression failure through that cause, not setup error. Stop without safe pre-fix proof.",
    "- Activate `implement` for the smallest repair. Verify regression, reproduction and adjacent checks. Commit scoped changes; amend that unpushed commit only before review.",
    "- Disclose regression limits.",
  ]),
});

const planDurableOutput = '- For approved durable work, updated `spec.md` and `plan.md` in the selected work-item directory';

export const allowedArtifactLines = Object.freeze(Object.fromEntries(
  Object.entries(expectedDurableEndings).map(([name, ending]) => [
    name,
    Object.freeze(name === 'plan' ? [ending, planDurableOutput] : [ending]),
  ]),
));

export const workspaceBody = workspaceSection.slice(workspaceSection.indexOf('\n\n') + 2);
const legacySingletonReference = /\bdecision-log\.md\b|\bdocs\/agent\/(?:spec|plan|decisions|decision-log|findings|handoff)\.md\b/i;
const workflowArtifactReference = /\b(?:spec|plan|decisions|findings|handoff)\.md\b/i;

function openingFence(line) {
  const match = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
  if (!match || (match[1][0] === '`' && match[2].includes('`'))) return null;
  return { character: match[1][0], length: match[1].length };
}

function closesFence(line, fence) {
  const match = line.match(/^ {0,3}(`+|~+)[ \t]*$/);
  return Boolean(
    match
      && match[1][0] === fence.character
      && match[1].length >= fence.length,
  );
}

function stripHtmlComments(line, commentOpen) {
  let cursor = 0;
  let text = '';
  let hadComment = commentOpen;

  while (cursor < line.length) {
    if (commentOpen) {
      const close = line.indexOf('-->', cursor);
      if (close === -1) return { commentOpen: true, hadComment: true, text };
      cursor = close + 3;
      commentOpen = false;
      hadComment = true;
    } else {
      const open = line.indexOf('<!--', cursor);
      if (open === -1) {
        text += line.slice(cursor);
        break;
      }
      text += line.slice(cursor, open);
      cursor = open + 4;
      commentOpen = true;
      hadComment = true;
    }
  }

  return { commentOpen, hadComment, text };
}

function authoritativeLines(content) {
  const sourceLines = content.split('\n');
  const lines = [];
  let fence = null;
  let htmlCommentOpen = false;
  let start = 0;

  for (let index = 0; index < sourceLines.length; index += 1) {
    const text = sourceLines[index];
    const hasLineEnding = index < sourceLines.length - 1;
    const end = start + text.length + (hasLineEnding ? 1 : 0);

    if (fence) {
      if (closesFence(text, fence)) fence = null;
    } else {
      const visible = stripHtmlComments(text, htmlCommentOpen);
      htmlCommentOpen = visible.commentOpen;
      if (!(visible.hadComment && visible.text.trim() === '')) {
        if (/^(?: {4}|\t)/.test(visible.text)) {
          start = end;
          continue;
        }
        const openedFence = openingFence(visible.text);
        if (openedFence) {
          fence = openedFence;
        } else {
          lines.push({
            text: visible.text,
            start,
            end,
          });
        }
      }
    }
    start = end;
  }

  return lines;
}

function normalizedLevelTwoHeading(line) {
  const match = line.match(/^ {0,3}##(?!#)(?:[ \t]+(.*))?[ \t]*$/);
  if (!match) return null;
  const name = (match[1] ?? '')
    .trimEnd()
    .replace(/[ \t]+#+$/, '')
    .trim();
  return name || null;
}

function markdownSections(lines) {
  const sections = [];
  for (const line of lines) {
    const name = normalizedLevelTwoHeading(line.text);
    if (name) sections.push({ name, start: line.start, bodyStart: line.end });
  }
  return sections;
}

function uniqueSectionIndex(name, sections, skillName) {
  const indexes = sections
    .map((section, index) => (section.name === name ? index : -1))
    .filter((index) => index !== -1);
  assert.equal(
    indexes.length,
    1,
    `${skillName} must define exactly one normalized ${name} section`,
  );
  return indexes[0];
}

function sectionBody(content, sections, index) {
  const end = sections[index + 1]?.start ?? content.length;
  return content.slice(sections[index].bodyStart, end);
}

function normalizeInlineMarkdown(text) {
  return text
    .replace(/!?\[([^\]\n]*)\]\(((?:\\.|[^\\)\n])*)\)/g, '$1 $2')
    .replace(/\\([\\`*_{}\[\]()#+\-.!])/g, '$1')
    .replace(/[`*_~]/g, '');
}

function assertArtifactLines(name, lines) {
  const allowedLines = allowedArtifactLines[name];
  const normalizedLines = lines.map(({ text }) => ({
    normalized: normalizeInlineMarkdown(text),
    text,
  }));

  for (const { normalized } of normalizedLines) {
    assert.doesNotMatch(
      normalized,
      legacySingletonReference,
      `${name} must not reference legacy singleton workflow artifacts`,
    );
  }

  for (const { normalized, text } of normalizedLines) {
    if (workflowArtifactReference.test(normalized)) {
      assert.ok(
        allowedLines.includes(text.trim()),
        `${name} must use only allowed authoritative workflow artifact lines`,
      );
    }
  }

  for (const allowedLine of allowedLines) {
    assert.equal(
      normalizedLines.filter(({ text }) => text.trim() === allowedLine).length,
      1,
      `${name} must include each allowed authoritative workflow artifact line exactly once`,
    );
  }
}

function assertRequiredResponsibilityLines(name, lines) {
  for (const requiredLine of expectedRequiredResponsibilityLines[name] ?? []) {
    assert.equal(
      lines.filter(({ text }) => text.trim() === requiredLine).length,
      1,
      `${name} must include each required responsibility line exactly once`,
    );
  }
}

function finalAuthoritativeSectionLine(lines, sections, index) {
  const start = sections[index].bodyStart;
  const end = sections[index + 1]?.start ?? Number.POSITIVE_INFINITY;
  return lines
    .filter((line) => line.start >= start && line.start < end && line.text.trim() !== '')
    .at(-1)?.text.trim();
}

export function assertSkillWorkspaceContract(name, content) {
  const expectedEnding = expectedDurableEndings[name];
  assert.ok(expectedEnding, `${name} must be in the expected skill inventory`);

  // Markdown semantics do not change with the host operating system's line
  // endings, so validate a canonical representation.
  const normalizedContent = content.replaceAll('\r\n', '\n').replaceAll('\r', '\n');
  const lines = authoritativeLines(normalizedContent);
  const sections = markdownSections(lines);
  const purposeIndex = uniqueSectionIndex('Purpose', sections, name);
  const workspaceIndex = uniqueSectionIndex('Workspace protocol', sections, name);
  const decisionIndex = uniqueSectionIndex('Decision-log updates', sections, name);
  assert.equal(
    workspaceIndex,
    purposeIndex + 1,
    `${name} must place the Workspace protocol section immediately after Purpose`,
  );
  assert.equal(
    sectionBody(normalizedContent, sections, workspaceIndex).replace(/\n+$/, ''),
    `\n${workspaceBody}`,
    `${name} must use the exact Workspace protocol section`,
  );

  assert.equal(
    finalAuthoritativeSectionLine(lines, sections, decisionIndex),
    expectedEnding,
    `${name} must end Decision-log updates with its durable-state contract`,
  );

  assertArtifactLines(name, lines);
  assertRequiredResponsibilityLines(name, lines);

  const wordBudget = expectedSkillWordBudgets[name];
  if (wordBudget) {
    const wordCount = normalizedContent.trim().split(/\s+/).length;
    assert.ok(
      wordCount <= wordBudget,
      `${name} must stay within its ${wordBudget}-word progressive-disclosure budget`,
    );
  }
}
