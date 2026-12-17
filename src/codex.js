import { execFile } from 'node:child_process';

export function runCodex(args, {
  env = process.env, cwd = process.cwd(), executable = 'codex', timeoutMs = 30_000,
} = {}) {
  return new Promise((resolve) => {
    const child = execFile(executable, args, { env, cwd, timeout: timeoutMs, killSignal: 'SIGKILL' },
      (error, stdout, stderr) => {
        if (error?.killed) {
          resolve({ code: 124, stdout, stderr: `Codex ${args.slice(0, 2).join(' ')} timed out after ${timeoutMs} ms` });
          return;
        }
        const code = error ? (Number.isInteger(error.code) ? error.code : 127) : 0;
        resolve({ code, stdout, stderr: stderr || error?.message || '' });
      });
    child.stdin?.end();
  });
}

export async function readRegistration(run, marketplaceName) {
  const result = await run(['plugin', 'list', '--marketplace', marketplaceName, '--json']);
  if (result.code !== 0) throw new Error(result.stderr || 'Codex plugin list failed');
  let data;
  try {
    data = JSON.parse(result.stdout);
  } catch {
    throw new Error('Invalid JSON from Codex plugin list');
  }
  if (!Array.isArray(data?.installed)) throw new Error('Invalid Codex plugin list');
  const matches = data.installed.filter(item => item?.pluginId === `engineering@${marketplaceName}`);
  if (matches.length > 1) throw new Error('Ambiguous Codex plugin registration');
  return matches[0];
}

export async function checkRegistration(run, marketplaceName, expectedVersion) {
  try {
    const entry = await readRegistration(run, marketplaceName);
    if (entry?.installed !== true) throw new Error(`engineering@${marketplaceName} not installed`);
    if (entry.enabled !== true) throw new Error(`engineering@${marketplaceName} not enabled`);
    if (!expectedVersion || entry.version !== expectedVersion) {
      throw new Error(`expected ${expectedVersion}, found ${entry.version}`);
    }
    return { registered: true };
  } catch (error) {
    return { registered: false, error: `Codex plugin verification failed: ${error.message}` };
  }
}
