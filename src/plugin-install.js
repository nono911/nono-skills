import { cp, mkdir, readFile, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';

import { checkRegistration, readRegistration } from './codex.js';
import { listFiles } from './fs-safe.js';
import {
  createOwnershipManifest, readMarketplace, restoreMarketplaceEntry, upsertMarketplaceEntry,
  verifyOwnership, withInstallerLock, writeJsonAtomic,
} from './plugin-state.js';

const PLUGIN_NAME = 'engineering';
const MARKETPLACE_ENTRY = {
  name: PLUGIN_NAME,
  source: { source: 'local', path: './plugins/engineering' },
  policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' },
  category: 'Developer Tools',
};

async function exists(file) {
  try { await stat(file); return true; }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}

async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}

function withCachebuster(version, cachebuster) {
  return `${version.split('+')[0]}+codex.${cachebuster}`;
}

async function needsRegistrationRestore(run, marketplace, previous, attemptedVersion) {
  let current;
  try {
    current = await readRegistration(run, marketplace);
  } catch (error) {
    // A timed-out update can be repaired from a known previous installation.
    // Never remove an unknown registration after a first install.
    if (!previous) throw error;
    return true;
  }
  if (!current) return Boolean(previous);
  if (previous && current.installed === true && current.version === previous.version &&
      current.enabled === previous.enabled) return false;
  if (current.version !== attemptedVersion) throw new Error('Unexpected registration version');
  return true;
}

async function restoreRegistration(run, marketplace, previous) {
  const id = `${PLUGIN_NAME}@${marketplace}`;
  const result = await run(['plugin', previous ? 'add' : 'remove', id]);
  if (result.code !== 0) throw new Error(result.stderr || 'registration restore failed');
  if (previous) {
    const restored = await checkRegistration(run, marketplace, previous.version);
    if (!restored.registered) throw new Error(restored.error);
  } else if (await readRegistration(run, marketplace)) {
    throw new Error(`${id} still registered after removal`);
  }
}

async function transact(context, requireExisting) {
  if (context.dryRun) return applyPlugin(context, requireExisting);
  const preflight = await context.runCodex(['--version']);
  if (preflight.code !== 0) throw new Error(`Codex CLI is unavailable: ${preflight.stderr || 'version check failed'}`);
  return withInstallerLock(context.home, () => applyPlugin(context, requireExisting));
}

async function applyPlugin(context, requireExisting) {
  const { home, packageRoot, runCodex, packageVersion } = context;
  const pluginsRoot = path.join(home, 'plugins');
  const destination = path.join(pluginsRoot, PLUGIN_NAME);
  const statePath = path.join(destination, '.installer-state.json');
  const marketplacePath = path.join(home, '.agents', 'plugins', 'marketplace.json');
  const oldMarketplace = await readMarketplace(marketplacePath);
  const destinationExists = await exists(destination);
  if (requireExisting && !destinationExists) throw new Error('Engineering plugin is not installed');

  let oldState;
  if (destinationExists) {
    if (!await exists(statePath)) throw new Error('Existing engineering plugin is not owned by this installer');
    oldState = await readJson(statePath);
    const ownership = await verifyOwnership(oldState, destination);
    if (!ownership.valid) throw new Error(`Existing engineering plugin is not owned safely; changed files: ${ownership.mismatches.join(', ')}`);
  }

  const marketplaceName = upsertMarketplaceEntry(oldMarketplace, MARKETPLACE_ENTRY).marketplace.name;
  const pluginId = `${PLUGIN_NAME}@${marketplaceName}`;
  if (context.dryRun) {
    return { action: destinationExists ? 'update' : 'install', pluginId, destination };
  }

  const previous = await readRegistration(runCodex, marketplaceName);
  if (previous && (!oldState || previous.installed !== true || previous.enabled !== true)) {
    throw new Error(`Cannot safely replace unowned or disabled registration ${pluginId}`);
  }
  const cachebuster = context.clock();
  await mkdir(pluginsRoot, { recursive: true });
  const stage = path.join(pluginsRoot, `.engineering-stage-${process.pid}-${Date.now()}`);
  const backup = path.join(pluginsRoot, `.engineering-backup-${process.pid}-${Date.now()}`);
  let movedExisting = false;
  let installedStage = false;
  let marketEdit;
  let attemptedVersion;
  let manifest;
  try {
    await cp(path.join(packageRoot, 'plugin'), stage, { recursive: true, errorOnExist: true });
    const pluginJsonPath = path.join(stage, '.codex-plugin', 'plugin.json');
    const plugin = await readJson(pluginJsonPath);
    plugin.version = withCachebuster(plugin.version, cachebuster);
    await writeJsonAtomic(pluginJsonPath, plugin);
    const files = await listFiles(stage);
    manifest = await createOwnershipManifest({
      packageVersion,
      pluginVersion: plugin.version,
      marketplaceName,
      root: stage,
      files,
    });
    await writeJsonAtomic(path.join(stage, '.installer-state.json'), manifest);

    const unchanged = oldState && JSON.stringify(oldState.files) === JSON.stringify(manifest.files)
      && oldState.packageVersion === manifest.packageVersion;
    if (unchanged) {
      await rm(stage, { recursive: true, force: true });
    } else {
      if (destinationExists) {
        await rename(destination, backup);
        movedExisting = true;
      }
      await rename(stage, destination);
      installedStage = true;
    }

    // The preflight and staging can take time. Merge into the latest file, not
    // the initial snapshot. Stop if another writer changed our target.
    const before = await readMarketplace(marketplacePath);
    const { marketplace, change } = upsertMarketplaceEntry(before, MARKETPLACE_ENTRY);
    const entry = market => market?.plugins?.find(item => item.name === PLUGIN_NAME);
    if (marketplace.name !== marketplaceName || !isDeepStrictEqual(entry(before), entry(oldMarketplace))) {
      throw new Error('Engineering marketplace entry changed during installation');
    }
    if (change !== 'unchanged') {
      await writeJsonAtomic(marketplacePath, marketplace);
      marketEdit = { before, written: marketplace };
    }
    attemptedVersion = plugin.version;
    const registration = await runCodex(['plugin', 'add', pluginId]);
    if (registration.code !== 0) throw new Error(registration.stderr || 'Codex plugin registration failed');
    const verification = await checkRegistration(runCodex, marketplaceName, plugin.version);
    if (!verification.registered) throw new Error(verification.error);
    if (unchanged) return { status: change === 'unchanged' ? 'unchanged' : 'repaired', pluginVersion: plugin.version };
    await rm(backup, { recursive: true, force: true });
    return { status: destinationExists ? 'updated' : 'installed', pluginVersion: plugin.version };
  } catch (error) {
    await rm(stage, { recursive: true, force: true });
    let restore = false;
    try {
      if (attemptedVersion) {
        restore = await needsRegistrationRestore(runCodex, marketplaceName, previous, attemptedVersion);
      }
      if (installedStage || attemptedVersion) {
        const expected = installedStage ? manifest : oldState;
        if (!isDeepStrictEqual(await readJson(statePath), expected) ||
            !(await verifyOwnership(expected, destination)).valid) {
          throw new Error('Plugin source changed during installation');
        }
      }
    } catch (conflict) {
      const recovery = movedExisting ? `; backup retained at ${backup}` : '';
      throw new Error(`${error.message}; rollback stopped: ${conflict.message}${recovery}`);
    }
    if (installedStage) await rm(destination, { recursive: true, force: true });
    if (movedExisting && await exists(backup)) await rename(backup, destination);
    const failures = [];
    if (restore) {
      try {
        await restoreRegistration(runCodex, marketplaceName, previous);
      } catch (failure) {
        failures.push(`Codex rollback failed: ${failure.message}`);
      }
    }
    if (marketEdit) {
      try {
        await restoreMarketplaceEntry(marketplacePath, marketEdit.before, marketEdit.written, PLUGIN_NAME);
      } catch (failure) {
        failures.push(`Marketplace rollback failed: ${failure.message}`);
      }
    }
    if (failures.length) throw new Error([error.message, ...failures].join('; '));
    throw error;
  }
}

export function installPlugin(context) {
  return transact(context, false);
}

export function updatePlugin(context) {
  return transact(context, true);
}
