import assert from 'node:assert/strict';
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  copyFileSync,
  readFileSync,
  existsSync,
  statSync,
  renameSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { buildSync } from 'esbuild';
import { randomUUID } from 'node:crypto';
import { database } from '../src/sqlite.mjs';
const dir = mkdtempSync(join(tmpdir(), 'ind-sqlite-'));
const origin = 'chrome-extension://' + 'b'.repeat(32) + '/';
const reg = JSON.parse(readFileSync('extension/data/work.json', 'utf8'));
const code = buildSync({
  stdin: {
    contents:
      "export * from './src/catalogue';export * from './src/storage'; export * from './src/research';export * from './src/register';",
    resolveDir: process.cwd(),
  },
  platform: 'node',
  bundle: true,
  write: false,
}).outputFiles[0].text;
const module = { exports: {} };
new Function('module', code)(module);
const {
  dbGet,
  dbSet,
  dbLibrary,
  storageReady,
  resetStorage,
  reserve,
  buildMatcher,
  configure,
  research,
  dailyResults,
} = module.exports;
const hit = {
  type: 'alias',
  legalName: 'MobielWerkt B.V.',
  kvk: '02093714',
  url: 'https://example.com/évidence',
  at: Date.now() - 1000,
};
const date = new Date().toDateString();
const state = {
  register: reg,
  settings: { enabled: true, show: { listed: true, related: true, none: false, possible: true } },
  aiPrefs: {
    enabled: true,
    connected: true,
    model: 'test',
    cap: 100,
    models: [{ id: 'test', title: 'Test' }],
    error: '',
  },
  aiUse: { date, used: 99 },
  lastCheck: Date.now(),
  error: null,
  'company::sample': {
    name: 'Sample',
    at: Date.now(),
    hits: [hit, { ...hit, type: 'parent', kvk: '' }],
  },
  'company::absent employer': { name: 'Absent Employer', at: Date.now(), hits: [] },
  libraryReview: { version: 1, at: Date.now(), date: reg.date },
};
const seed = structuredClone(state);
let failOnce = true,
  researchCalls = 0;
function localGet(keys) {
  if (keys === null) return structuredClone(state);
  const result = {};
  for (const k of [keys].flat()) if (Object.hasOwn(state, k)) result[k] = structuredClone(state[k]);
  return result;
}
function request(msg) {
  const body = Buffer.from(JSON.stringify(msg)),
    header = Buffer.alloc(4);
  header.writeUInt32LE(body.length);
  const result = spawnSync(process.execPath, [join(dir, 'host.mjs'), origin], {
    input: Buffer.concat([header, body]),
    maxBuffer: 24 * 1024 * 1024,
  });
  assert.equal(result.status, 0, result.stderr.toString());
  const frames = [];
  for (let pos = 0; pos < result.stdout.length; ) {
    const len = result.stdout.readUInt32LE(pos);
    assert.ok(len > 0 && len < 1024 * 1024);
    frames.push(JSON.parse(result.stdout.subarray(pos + 4, pos + 4 + len).toString('utf8')));
    pos += len + 4;
  }
  assert.ok(frames.length, msg.op);
  return frames;
}
globalThis.chrome = {
  permissions: { contains: async () => true },
  storage: {
    local: {
      get: async (keys) => localGet(keys),
      set: async (values) => {
        if (failOnce && values.sqliteStore) {
          failOnce = false;
          throw Error('Simulated interruption before Chrome acknowledgement');
        }
        Object.assign(state, structuredClone(values));
      },
      remove: async (keys) => [keys].flat().forEach((k) => delete state[k]),
    },
  },
  runtime: {
    connectNative() {
      let deliver;
      return {
        onMessage: {
          addListener(fn) {
            deliver = fn;
          },
        },
        onDisconnect: { addListener() {} },
        disconnect() {},
        postMessage(msg) {
          if (msg.action === 'lookup') {
            researchCalls++;
            return queueMicrotask(() => deliver({ ok: true, hits: [hit] }));
          }
          assert.equal(msg.action, 'database');
          let frames;
          try {
            frames = request(msg);
          } catch (e) {
            console.error(msg.op, e.message.slice(0, 220));
            throw e;
          }
          queueMicrotask(() => frames.forEach(deliver));
        },
      };
    },
  },
};
const live = join(dir, 'ind.sqlite'),
  backup = join(dir, 'ind-migration.sqlite');
try {
  copyFileSync('native/host.mjs', join(dir, 'host.mjs'));
  writeFileSync(join(dir, 'origin'), origin);
  await assert.rejects(storageReady(), /Simulated interruption/);
  assert.ok(state.sqlitePending);
  assert.deepEqual(localGet(Object.keys(seed)), seed);
  assert.equal(state.sqliteStore, undefined);
  assert.ok(existsSync(backup));
  assert.equal(statSync(live).mode & 0o777, 0o600);
  assert.equal(statSync(backup).mode & 0o777, 0o600);
  const receipt = await storageReady();
  assert.equal(receipt.sponsors, reg.rows.length);
  assert.equal(receipt.companies, 2);
  assert.equal(receipt.evidence, 2);
  assert.equal(state.sqlitePending, undefined);
  assert.equal(state.register, undefined);
  assert.equal(state['company::sample'], undefined);
  assert.deepEqual(await dbGet(Object.keys(seed)), seed);
  assert.equal(researchCalls, 0);
  const id = receipt.id;
  assert.throws(() => database(dir, { id: randomUUID(), op: 'get', keys: ['aiUse'] }));
  assert.throws(() =>
    database(dir, { id, op: 'migrate', values: { ...seed, aiUse: { date, used: 0 } } })
  );
  assert.throws(() => database(dir, { id, op: 'write', values: { aiUse: { date, used: 0 } } }));
  assert.throws(() =>
    database(dir, {
      id,
      op: 'write',
      values: { settings: { enabled: false }, 'company::sample': { name: 'broken', hits: [] } },
    })
  );
  assert.deepEqual(await dbGet(Object.keys(seed)), seed);
  console.log(
    'PASS SQLite full-field import, verified backup, multi-frame register, interrupted migration, database identity, rollback and permissions'
  );
  const lookup = buildMatcher(reg);
  const listing = await module.exports.librarySnapshot(reg, lookup);
  assert.equal(listing.sqlite, true);
  assert.deepEqual(listing.rows, reg.rows);
  assert.equal(listing.employers.length, 2);
  assert.deepEqual(Object.keys(listing).sort(), ['date', 'employers', 'rows', 'sqlite']);
  const sample = listing.employers.find((e) => e.name === 'Sample');
  assert.equal(sample.match.label, 'Name linked');
  assert.equal(sample.sources.length, 2);
  assert.equal(sample.sources[0].url, hit.url);
  assert.deepEqual(
    sample.sources.map((s) => s.used),
    [true, false]
  );
  assert.equal(listing.employers.find((e) => e.name === 'Absent Employer').match.kind, 'none');
  assert.equal(researchCalls, 0);
  assert.deepEqual(await dbGet(Object.keys(seed)), seed);
  console.log(
    'PASS browsing SQLite includes every employer, source and sponsor without altering data or reserving checks'
  );
  const run = async (names) => {
    const q = names.map((name) => ({ name }));
    return research(q, q.map(lookup), lookup, true);
  };
  assert.equal((await run(['Sample', 'Absent Employer']))[0].label, 'Name linked');
  assert.equal(researchCalls, 0);
  const batch = await run(['New Sample', 'New Sample', 'Beyond Cap']);
  assert.equal(batch[0].label, 'Checking');
  assert.equal(batch[1].label, 'Checking');
  assert.notEqual(batch[2].label, 'Checking');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(researchCalls, 1);
  assert.equal(state.aiUse.used, 100);
  assert.equal((await dbLibrary())['company::new sample'].hits[0].kvk, hit.kvk);
  assert.equal(state['company::new sample'], undefined);
  assert.deepEqual(state.companyChange.keys, ['company::new sample']);
  assert.equal(await reserve(date, 99, 'test'), false);
  assert.equal(await reserve(date, 100, 'test'), false);
  assert.equal((await run(['New Sample', 'Exhausted']))[0].label, 'Name linked');
  assert.equal(researchCalls, 1);
  state.aiUse.used = 0;
  resetStorage();
  await storageReady();
  assert.equal(state.aiUse.used, 100);
  assert.equal((await dailyResults(lookup)).library.total, 3);
  const updated = structuredClone(reg);
  updated.rows.push(['Example New Entity', '98765432']);
  await dbSet({ register: updated });
  assert.deepEqual((await dbGet('register')).register, updated);
  assert.equal((await configure({ action: 'clear' })).cleared, 3);
  assert.equal((await dbLibrary()).aiUse.used, 100);
  assert.equal((await dbGet('aiPrefs')).aiPrefs.enabled, false);
  const db = new DatabaseSync(backup, { readOnly: true });
  assert.equal(db.prepare('SELECT count(*) AS n FROM sponsors').get().n, reg.rows.length);
  assert.equal(db.prepare('SELECT count(*) AS n FROM companies').get().n, 2);
  assert.equal(
    JSON.parse(db.prepare("SELECT value FROM settings WHERE key='aiUse'").get().value).used,
    99
  );
  db.close();
  renameSync(live, join(dir, 'offline.sqlite'));
  resetStorage();
  await assert.rejects(storageReady(), /SQLite unavailable/);
  assert.equal(existsSync(live), false);
  assert.equal(researchCalls, 1);
  console.log(
    'PASS real native SQLite port, no repeated calls, 99 to 100, no budget reset on restart, register update, clear, immutable migration copy and missing DB fail-closed'
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
