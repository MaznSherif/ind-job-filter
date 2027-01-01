import { account, check, PlanError } from './plan-auth.mjs';
import { readResponse, researchBody, getModels } from './plan-search.mjs';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = dirname(fileURLToPath(import.meta.url));
const lock = join(dir, 'active.lock');
process.umask(0o077);
function emit(msg) {
  const body = Buffer.from(JSON.stringify(msg));
  const header = Buffer.alloc(4);
  header.writeUInt32LE(body.length);
  process.stdout.write(Buffer.concat([header, body]));
}
function acquire() {
  try {
    writeFileSync(lock, String(process.pid), { flag: 'wx', mode: 0o600 });
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
    const old = Number(readFileSync(lock, 'utf8'));
    if (!Number.isInteger(old) || old < 1) throw new PlanError('busy');
    try {
      process.kill(old, 0);
      throw new PlanError('busy');
    } catch (err) {
      if (err.code !== 'ESRCH') throw new PlanError('busy');
    }
    unlinkSync(lock);
    writeFileSync(lock, String(process.pid), { flag: 'wx', mode: 0o600 });
  }
}
let owned = false;
function release() {
  if (owned) {
    owned = false;
    try {
      unlinkSync(lock);
    } catch {}
  }
}
process.on('exit', release);
process.once('SIGTERM', () => process.exit(0));
process.stdin.once('end', () => process.stdout.end(() => process.exit(0)));
process.stdout.on('error', () => process.exit(0));
async function action(msg) {
  check(process.argv[2] === readFileSync(join(dir, 'origin'), 'utf8'), 'origin');
  if (msg.action === 'ping') return { version: '0.5.0' };
  // Database operations have their own transactions, independent of ongoing web searches.
  if (msg.action === 'database') {
    try {
      const { database } = await import('./sqlite.mjs');
      const result = database(dir, msg);
      const encoded = JSON.stringify(result);
      // Keep each reply below the native message limit even for large registers.
      for (let i = 0; i < encoded.length; i += 96000) emit({ chunk: encoded.slice(i, i + 96000) });
      return { complete: true };
    } catch {
      throw new PlanError('database');
    }
  }
  acquire();
  owned = true;
  const connecting = msg.action === 'connect' || msg.action === 'connectNew';
  const selection =
    msg.action === 'connectNew'
      ? 'new'
      : msg.action === 'connect' && Number.isSafeInteger(msg.profile)
      ? msg.profile
      : 'active';
  const user = account(dir, selection);
  if (msg.action === 'profiles') return { profiles: user.profiles() };
  if (msg.action === 'logout') return { revoked: await user.logout() };
  if (connecting)
    await user.login(
      (url) => emit({ authorize: url }),
      () => emit({ verified: true })
    );
  if (connecting || msg.action === 'models') {
    check(user.connected(), 'reconnect');
    return { models: await getModels(user) };
  }
  if (msg.action === 'lookup') {
    const result = await user.request('/responses', researchBody(msg.name, msg.model));
    return { hits: await readResponse(result) };
  }
  throw new PlanError('invalid_request');
}
let chunks = [],
  received = 0,
  expected = 0,
  started = false;
process.stdin.on('data', async (chunk) => {
  if (started) return;
  chunks.push(chunk);
  received += chunk.length;
  if (received < 4) return;
  if (!expected) expected = Buffer.concat(chunks, 4).readUInt32LE(0);
  if (!expected || expected > 16 * 1024 * 1024) return process.exit(1);
  if (received < expected + 4) return;
  const bytes = Buffer.concat(chunks, expected + 4);
  chunks = [];
  started = true;
  let response;
  try {
    const msg = JSON.parse(bytes.subarray(4).toString('utf8'));
    check(expected <= 4096 || msg.action === 'database', 'invalid_request');
    response = { ok: true, ...(await action(msg)) };
  } catch (e) {
    response = { ok: false, error: e instanceof PlanError ? e.code : 'network' };
  }
  release();
  emit(response);
});
