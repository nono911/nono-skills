# Installation and maintenance

Nono Skills supports two installation paths. Use the native plugin for Codex and
the universal Agent Skills installer for other supported hosts. Use one path for
the same host and scope to avoid duplicate skill names.

### Moving to 0.24.0

Update saved prompts, explicit `$engineering:` calls and project instructions using the [rename list](../CHANGELOG.md#0240). For standalone installs, replace the old skill folders instead of keeping both sets. Restart the host or open a fresh task to refresh discovery.

Existing board pins do not need migration. Keep the same board ID, browser profile and origin (including the port), and keep local files at the same path. Export notes before moving a board or changing browsers.

## Native Codex plugin

Requirements: Node.js 20 or newer and Codex plugin support.

```bash
npx nono-skills install
```

For repeatable environments, pin an exact npm version:

```bash
npx nono-skills@0.15.0 install
```

Start a new Codex task after install or update so refreshed definitions are loaded. Diagnose or maintain the installation with:

```bash
npx nono-skills doctor
npx nono-skills update
npx nono-skills uninstall
```

The installer owns only its plugin registration and checksum-recorded source files. Install, update and uninstall share an exclusive lock. Retry a busy operation after the first process exits. After a crash, confirm that the PID in the reported lock file no longer owns a running installer before removing only that stale lock. Previews never acquire it.

On registration failure the installer checks for replacement registrations and local file changes before rollback. If it detects a conflict it stops, leaves the changed installation intact and reports any retained backup path. Inspect the installation with `npx nono-skills doctor` before retrying. Uninstall preserves project files.

Starting with v0.24.0, `install --dry-run` and `update --dry-run` check local ownership and show the target without writing files or invoking Codex. They do not verify runtime availability. **Do not use these previews with v0.23.0 or earlier**: those versions may perform a real installation. Only `install`, `update` and `init` support `--dry-run`; other commands reject it.

Installation and `doctor` use `codex plugin list --marketplace <name> --json` to check the exact plugin ID, installed and enabled flags, and full version including the Codex cache suffix. Each Codex command has a 30-second timeout. A disabled plugin must be enabled before updating.

If registration times out, the installer checks whether Codex already changed its cache. It restores the previous files and attempts to restore and verify the original registration. Marketplace rollback changes only the installer’s own entry, preserving unrelated edits. If recovery cannot be verified, check the reported rollback error and run `npx nono-skills doctor` before retrying.

## Universal Agent Skills

```bash
npx skills@latest add nono911/nono-skills
```

The open `skills` CLI selects skills, supported agents, project or global scope, and copy or symlink mode. Install the complete pack when using `end-to-end-feature-delivery` or `end-to-end-bug-resolution` so every technical companion is available; `communicate-clearly` and `handoff` remain optional in a partial installation.

Maintain this installation with:

```bash
npx skills list
npx skills update
npx skills remove
```

## Optional project initialization

```bash
npx nono-skills init
```

Without a path, initialization targets the current Git repository root. It proposes:

- `AGENTS.md` for repository facts, commands, conventions, and durable-workspace policy.
- `.codex/agents/engineering-reviewer.toml` for a project-scoped read-only reviewer.

Preview or target another repository:

```bash
npx nono-skills init --dry-run
npx nono-skills init ../my-project
```

Existing differing files are conflicts and are not written. `--force` creates timestamped backups before replacement. Initialization does not create feature specs or plans; those are proposed only when the work needs durable state or the user requests them.

For an existing project, merge just the [Skills section](../templates/AGENTS.md#skills) into the repository guidance your host reads. Keep your own rules. Updating the plugin does not update project guidance. This is especially useful on hosts that initially show only skill names: testing a flow calls for QA, while a map made from screenshots is a separate deliverable.

## External local agents

External CLIs are optional collaborators, not an installation requirement and not the default.

```bash
npx nono-skills agents list
npx nono-skills agents setup
npx nono-skills agents doctor
npx nono-skills agents policy qwen isolated-writer
```

Setup records detected compatible providers as preferred and defaults them to `review-only`. It does not run an agent or share repository content. Every external execution still requires explicit provider, role, data-scope, worktree, timeout, and call-bound consent. Native agents or subagents remain the default when no external choice is made.

## Moving away from Superpowers

Install Nono Skills, start a new task, and verify the expected skills first. In Codex, disable Superpowers reversibly from the plugin browser before uninstalling it. Do not remove plugin cache directories manually.
