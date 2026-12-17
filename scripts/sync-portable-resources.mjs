import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { canonicalSkillNames } from '../src/plugin-contract.js';
import { workspaceBody as portableWorkspaceInstruction } from '../src/skill-contract.js';

const root = path.resolve(import.meta.dirname, '..');
const skillsRoot = path.join(root, 'plugin', 'skills');
const canonicalWorkspacePath = path.join(root, 'plugin', 'references', 'workspaces.md');
const canonicalFindingRubricPath = path.join(root, 'plugin', 'references', 'finding-rubric.md');
const canonicalBranchNamingPath = path.join(root, 'plugin', 'references', 'branch-naming.md');
const canonicalDelegationSelectionPath = path.join(root, 'plugin', 'references', 'delegation-selection.md');
const canonicalLoopControllerPath = path.join(root, 'plugin', 'runtime', 'loop-controller.mjs');
const canonicalEvidenceContractPath = path.join(root, 'plugin', 'runtime', 'evidence-contract.md');
const legacyWorkspaceInstruction = 'Read `../../references/workspaces.md` once per Codex task before selecting or creating workflow artifacts; reuse it unless repository scope or task authority changes. This skill owns only the task-specific behavior below.';
const previousWorkspaceInstruction = 'Read `references/workspaces.md` once per agent task before selecting or creating workflow artifacts; reuse it unless repository scope or task authority changes. This skill owns only the task-specific behavior below.';

const canonicalDurableWorkspace = await readFile(path.join(root, 'plugin', 'references', 'durable-workspaces.md'), 'utf8');
const canonicalWorkspace = await readFile(canonicalWorkspacePath, 'utf8');
const canonicalFindingRubric = await readFile(canonicalFindingRubricPath, 'utf8');
const canonicalBranchNaming = await readFile(canonicalBranchNamingPath, 'utf8');
const canonicalDelegationSelection = await readFile(canonicalDelegationSelectionPath, 'utf8');
const canonicalLoopController = await readFile(canonicalLoopControllerPath, 'utf8');
const canonicalEvidenceContract = await readFile(canonicalEvidenceContractPath, 'utf8');
const verification = await readFile(path.join(root, 'plugin', 'references', 'verification.md'), 'utf8');
const verificationSkills = new Set(['implement', 'test', 'release-readiness', 'end-to-end-feature-delivery', 'end-to-end-bug-resolution']);
const skillNames = [...canonicalSkillNames].sort();

for (const skillName of skillNames) {
  const skillRoot = path.join(skillsRoot, skillName);
  const skillPath = path.join(skillRoot, 'SKILL.md');
  const referencePath = path.join(skillRoot, 'references', 'workspaces.md');
  let content = await readFile(skillPath, 'utf8');

  content = content.replace(legacyWorkspaceInstruction, portableWorkspaceInstruction)
    .replace(previousWorkspaceInstruction, portableWorkspaceInstruction);
  if (content.split(portableWorkspaceInstruction).length - 1 !== 1) {
    throw new Error(`${skillName} must include the portable workspace instruction exactly once`);
  }

  await writeFile(skillPath, content);
  await mkdir(path.dirname(referencePath), { recursive: true });
  if (verificationSkills.has(skillName)) {
    await writeFile(path.join(skillRoot, 'references', 'verification.md'), verification);
  }
  await writeFile(referencePath, canonicalWorkspace);
  await writeFile(path.join(skillRoot, 'references', 'durable-workspaces.md'), canonicalDurableWorkspace);
}

const findingSkillNames = [
  'browser-qa',
  'architecture-review',
  'end-to-end-bug-resolution',
  'end-to-end-feature-delivery',
  'fix-findings',
  'release-readiness',
  'review',
  'security-review',
];

for (const skillName of findingSkillNames) {
  const rubricPath = path.join(skillsRoot, skillName, 'references', 'finding-rubric.md');
  await mkdir(path.dirname(rubricPath), { recursive: true });
  await writeFile(rubricPath, canonicalFindingRubric);
}

for (const skillName of ['end-to-end-bug-resolution', 'end-to-end-feature-delivery']) {
  const skillRoot = path.join(skillsRoot, skillName);
  const controllerPath = path.join(skillRoot, 'scripts', 'loop-controller.mjs');
  const evidencePath = path.join(skillRoot, 'references', 'evidence-contract.md');
  const branchNamingPath = path.join(skillRoot, 'references', 'branch-naming.md');
  const delegationSelectionPath = path.join(skillRoot, 'references', 'delegation-selection.md');
  await mkdir(path.dirname(controllerPath), { recursive: true });
  await mkdir(path.dirname(evidencePath), { recursive: true });
  await mkdir(path.dirname(branchNamingPath), { recursive: true });
  await mkdir(path.dirname(delegationSelectionPath), { recursive: true });
  await writeFile(controllerPath, canonicalLoopController, { mode: 0o755 });
  await writeFile(evidencePath, canonicalEvidenceContract);
  await writeFile(branchNamingPath, canonicalBranchNaming);
  await writeFile(delegationSelectionPath, canonicalDelegationSelection);
}

// Keep the standalone journey export compatible with Studio's camera and pin format.
for (const asset of ['canvas-camera.js', 'review-notes.js']) {
  const target = path.join(skillsRoot, 'journey-board', 'assets');
  await mkdir(target, { recursive: true });
  await writeFile(path.join(target, asset), await readFile(path.join(skillsRoot, 'design-mockup', 'assets', asset)));
}

process.stdout.write(`Synchronized portable resources for ${skillNames.length} skills, ${findingSkillNames.length} finding consumers, and 2 controlled loops.\n`);
