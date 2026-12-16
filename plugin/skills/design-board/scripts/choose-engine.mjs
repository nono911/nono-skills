// Non-mutating capability probe. MCP discovery belongs to the host, not this process.
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

function readCatalog() {
  return execFileSync('figcraft-cli', ['commands', '--json'], {
    encoding:'utf8', timeout:5000, killSignal:'SIGKILL', maxBuffer:4*1024*1024,
    windowsHide:true, stdio:['ignore','pipe','ignore']
  });
}

export function chooseEngine(flags, read = readCatalog) {
  const requirements = {
    '--native': [],
    '--prototype': ['proto.interaction.add'],
    '--comments': ['comment.list','comment.add','comment.reply']
  };
  const needed = ['node.create','node.get','node.set','text.set'];
  for (const flag of flags) {
    if (!Object.hasOwn(requirements,flag)) throw Error('Unknown option: '+flag);
    needed.push(...requirements[flag]);
  }
  const fallback = flags.includes('--native') ? 'blocked' : 'studio';
  try {
    const ids = new Set(JSON.parse(read()).map(command => command.id));
    const missing = needed.filter(id => !ids.has(id));
    if (missing.length) return {engine:fallback, missing};
    return {engine:'figcraft-cli'};
  } catch (err) {
    return {engine:fallback, reason:err.code === 'ENOENT' ? 'not installed on PATH' : 'CLI probe failed'};
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = chooseEngine(process.argv.slice(2));
  console.log(JSON.stringify(result));
  if (result.engine === 'blocked') process.exitCode = 1;
}
