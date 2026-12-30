// Runs every browser flow at once, each against its own server and empty in-memory database.
// Needs a built web app (npm run build) and Chrome; set CHROME=/path/to/chrome if it isn't found.
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { createApp, loadConfig } from '../server/src/app.js';

const run = async (file, port) => {
  const base = `http://localhost:${port}`;
  const { server, realtime } = createApp({ ...loadConfig({ NODE_ENV: 'test', PUBLIC_URL: base }), dbFile: ':memory:', rateLimits: false });
  await new Promise((ok, fail) => server.once('error', fail).listen(port, ok));
  const child = spawn(process.execPath, [join(import.meta.dirname, file), base], { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  const timer = setTimeout(() => { out += '\nTimed out.'; child.kill(); }, 60_000);
  const code = await new Promise((r) => child.on('close', r));
  clearTimeout(timer);
  realtime.io.close();
  console.log(`\n${file}: ${code === 0 ? 'passed' : 'FAILED'}\n${out.trim()}`);
  return code === 0;
};

const results = await Promise.all([run('flow.mjs', 8191), run('community.mjs', 8192)]);
process.exit(results.every(Boolean) ? 0 : 1);
