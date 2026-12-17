import { startBooking } from './runner.mjs';

const runner = await startBooking(Number(process.argv[2]));
console.log('Agent workspace:', runner.work);
console.log('Press Enter to finish and score. Automatic stop after 10 minutes.');
await new Promise(resolve => {
  const timer = setTimeout(resolve, 600_000);
  function stop() { clearTimeout(timer); resolve(); }
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  if (process.stdin.isTTY) process.stdin.once('data', stop);
});
process.stdin.pause();
await runner.close();
console.log('Evidence and screenshots:', runner.base);
