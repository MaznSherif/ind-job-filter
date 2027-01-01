import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { SignJWT, generateKeyPair } from 'jose';
import { buildSync } from 'esbuild';
import { parseCallback, verifyId, canUse, httpFailure, hostUrn } from '../src/plan-auth.mjs';
import { researchBody, parseResearch, readResponse } from '../src/plan-search.mjs';
const query = (s) => new URLSearchParams(s);
const host = hostUrn();
assert.match(host, /^urn:uuid:[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
assert.equal(hostUrn(host), host);
assert.equal(hostUrn(host.slice(9)), host);
assert.throws(() => hostUrn('invalid'));
assert.deepEqual(parseCallback(query('code=example&state=test&client_id=oaiapp_a'), 'test'), {
  code: 'example',
  client: 'oaiapp_a',
});
for (const q of [
  'state=other&code=a',
  'state=test&state=test&code=a',
  'state=test&code=a&client_id=unexpected',
  'state=test&error=access_denied',
])
  assert.throws(() => parseCallback(query(q), 'test', 'oaiapp_a'));
assert.throws(() => parseCallback(query('state=test&code=a&client_id=dynamic_agent_client'), 'test'));
assert.equal(canUse({ access: 'example', scopes: ['resource.invoke'] }), false);
assert.equal(
  canUse({ access: 'example', scopes: ['chatgpt.tokens.use.direct', 'resource.invoke'] }),
  true
);
assert.equal(httpFailure(429).code, 'limit');
assert.equal(httpFailure(403).code, 'ineligible');
const { privateKey, publicKey } = await generateKeyPair('RS256');
const id = await new SignJWT({ nonce: 'example' })
  .setIssuedAt()
  .setExpirationTime('1h')
  .setIssuer('https://auth.openai.com')
  .setSubject('test-account')
  .setAudience('oaiapp_a')
  .setProtectedHeader({ alg: 'RS256' })
  .sign(privateKey);
assert.equal(await verifyId(id, 'oaiapp_a', 'example', null, publicKey), 'test-account');
await assert.rejects(verifyId(id, 'oaiapp_a', 'other', null, publicKey));
await assert.rejects(verifyId(id, 'oaiapp_b', 'example', null, publicKey));
await assert.rejects(verifyId(id, 'oaiapp_a', 'example', 'other', publicKey));
const input = Buffer.from(JSON.stringify({ action: 'ping' })),
  header = Buffer.alloc(4);
header.writeUInt32LE(input.length);
const unauthorized = spawnSync(process.execPath, ['native/host.mjs', 'chrome-extension://wrong/'], {
  input: Buffer.concat([header, input]),
});
assert.ok(unauthorized.stdout.length > 4);
assert.equal(JSON.parse(unauthorized.stdout.subarray(4)).ok, false);
assert.doesNotMatch(
  readFileSync('native/host.mjs', 'utf8'),
  /OPENAI_API_KEY|api\.openai\.com\/v1\/chat\/completions|backend-api/
);
console.log('PASS OAuth state, identity, scope, native framing and no API key path');
const body = researchBody('Sample Co', 'gpt-test');
assert.equal(body.store, false);
assert.equal(body.stream, true);
assert.equal(body.tool_choice, 'required');
assert.equal(body.tools[0].type, 'web_search');
assert.deepEqual(JSON.parse(body.input[0].content), { employer: 'Sample Co', country: 'Netherlands' });
assert.throws(() => researchBody('Jane@private.example', 'gpt-test'));
const hit = {
  legalName: 'Teqplay B.V.',
  kvk: '61880213',
  url: 'https://company.example/acquisition',
  type: 'parent',
};
const search = { type: 'web_search_call', status: 'completed', action: { sources: [{ url: hit.url }] } };
const message = { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(hit) }] };
assert.equal(parseResearch([search, message])[0].url, hit.url);
assert.deepEqual(parseResearch([{ ...search, action: {} }, message]), []);
assert.throws(() => parseResearch([message]));
const stream =
  'data: ' +
  JSON.stringify({ type: 'response.completed', response: { output: [search, message] } }) +
  '\n\n';
assert.equal((await readResponse(new Response(stream)))[0].kvk, hit.kvk);
await assert.rejects(readResponse(new Response('data: {"type":"response.created"}\n\n')));
const compiled = buildSync({
  entryPoints: ['src/research.ts'],
  bundle: true,
  platform: 'node',
  write: false,
}).outputFiles[0].text;
const mod = { exports: {} };
new Function('module', compiled)(mod);
const { backed, research } = mod.exports;
const registryModule = { exports: {} };
new Function(
  'module',
  buildSync({
    entryPoints: ['src/register.ts'],
    bundle: true,
    platform: 'node',
    write: false,
  }).outputFiles[0].text
)(registryModule);
const reg = JSON.parse(readFileSync('extension/data/work.json', 'utf8'));
const lookup = registryModule.exports.buildMatcher(reg);
const holding = {
  ...hit,
  legalName: 'Koninklijke Ahold Delhaize N.V.',
  kvk: '35000363',
  url: 'https://holding.example/report',
};
const trading = {
  ...hit,
  legalName: 'MobielWerkt B.V.',
  kvk: '02093714',
  type: 'alias',
  url: 'https://brand.example/about',
};
const entity = { ...hit, type: 'alias' };
const decide = (name, hits, kvk) =>
  backed(lookup({ name, kvk }), { name, kvk }, { at: Date.now(), hits }, lookup);
for (const hits of [
  [holding, trading],
  [trading, holding],
  [{ ...holding, type: 'group' }, holding, trading],
  [holding, { ...holding, type: 'subsidiary' }, trading],
]) {
  const win = decide('Fictional test brand', hits);
  assert.equal(win.kind, 'listed');
  assert.equal(win.label, 'Name linked');
  assert.equal(win.rows[0][1], '02093714');
  assert.equal(win.source, trading.url);
}
assert.equal(decide('Other', [holding, entity, trading]).label, 'Unclear');
assert.equal(decide('Other', [holding, { ...trading, kvk: '77777777' }]).label, 'Parent listed');
assert.equal(
  decide('Other', [holding, { ...trading, url: 'http://example.net' }]).label,
  'Parent listed'
);
assert.equal(decide('Eneco B.V.', [holding, trading]).label, 'Unclear');
assert.equal(decide('Alfen', [holding]).label, 'Unclear');
assert.equal(decide('ING', [holding, trading]).rows[0][1], trading.kvk);
assert.equal(decide('Other', [{ ...trading, legalName: 'bol', kvk: '32147382' }]).kind, 'none');
assert.equal(decide('bol', [holding]).rows[0][1], '32147382');
assert.equal(decide('Other', [trading, holding], '99999999').kind, 'none');
assert.equal(decide('Other', [trading, holding], '35000363').label, 'Listed');
let guarded = 0;
for (const [legalName, kvk] of reg.rows) {
  const initial = lookup({ name: legalName });
  if (initial.kind !== 'listed') continue;
  const win = backed(initial, { name: legalName }, { at: Date.now(), hits: [holding, trading] }, lookup);
  assert.equal(win.rows[0][1], kvk);
  assert.equal(win.label, 'Listed');
  guarded++;
}
const outOfOrder = [holding, { ...hit, type: 'group' }, hit, trading];
const allSources = { ...search, action: { sources: outOfOrder.map((h) => ({ url: h.url })) } };
assert.equal(
  parseResearch([
    allSources,
    ...outOfOrder.map((h) => ({
      type: 'message',
      content: [{ type: 'output_text', text: JSON.stringify(h) }],
    })),
  ])[0].kvk,
  trading.kvk
);
console.log('PASS', guarded, 'direct matches outrank parents and conflicting cached names');
const local = { kind: 'none', label: 'No match' };
const match = () => ({ kind: 'listed', total: 1, rows: [['Teqplay B.V.', '61880213']] });
const data = { at: Date.now(), hits: [hit] },
  q = { name: 'Sample Co' };
assert.equal(backed(local, q, data, match).label, 'Parent listed');
assert.equal(backed(local, q, { ...data, hits: [{ ...hit, kvk: '00000000' }] }, match), local);
assert.equal(
  backed(local, q, data, () => local),
  local
);
assert.equal(backed(local, { ...q, kvk: '00000000' }, data, match), local);
assert.equal(backed(local, q, { ...data, at: 0 }, match), local);
console.log('PASS web search, citation validation, expired evidence and rechecking KVK');
const store = { aiPrefs: { enabled: true, connected: true, model: 'gpt-test', cap: 1 } };
let calls = 0;
globalThis.chrome = {
  storage: {
    local: {
      get: async () => store,
      set: async (obj) => Object.assign(store, obj),
      remove: async (keys) => keys.forEach((k) => delete store[k]),
    },
  },
  runtime: {
    connectNative() {
      let receive;
      return {
        onMessage: {
          addListener(fn) {
            receive = fn;
          },
        },
        onDisconnect: { addListener() {} },
        disconnect() {},
        postMessage(req) {
          calls++;
          assert.equal(req.action, 'lookup');
          assert.deepEqual(Object.keys(req).sort(), ['action', 'model', 'name']);
          queueMicrotask(() => receive({ ok: true, hits: [hit] }));
        },
      };
    },
  },
};
const batch = [q, q, { name: 'Another Co' }];
const run = (flag) =>
  research(
    batch,
    batch.map(() => local),
    match,
    flag
  );
await run(false);
assert.equal(calls, 0);
await run(true);
await new Promise((r) => setImmediate(r));
assert.equal(calls, 1);
assert.equal(store.aiUse.used, 1);
assert.equal((await run(true))[0].kind, 'related');
assert.equal(calls, 1);
console.log('PASS inactive tabs, duplicate cards, cached results and daily cap');
const noon = new Date().setHours(12, 0, 0, 0);
const daily = {
  aiUse: { date: new Date().toDateString(), used: 25 },
  'employer:old example': { at: noon - 86400000, hits: [hit] },
  'employer:bol': { at: noon, hits: [holding] },
};
// Reverse the saved order to verify chronological counting. The old parent for
// bol and the incorrect KVK should never count as extra matches.
for (let i = 24; i > 0; i--) {
  daily['employer:sample employer ' + i] = {
    at: noon + i,
    hits: [3, 5, 9].includes(i) ? [trading] : i === 6 ? [{ ...hit, kvk: '00000000' }] : [],
  };
}
chrome.storage.local.get = async () => daily;
const addedToday = () => mod.exports.dailyResults(lookup);
assert.deepEqual(await addedToday(), {
  saved: 25,
  added: 3,
  baseline: 5,
  beyond: 2,
  library: { total: 26, listed: 4, related: 1 },
});
daily.aiUse.used++;
assert.equal((await addedToday()).beyond, null);
assert.equal(calls, 1);
console.log(
  'PASS chronological comparison of saved results beyond the original cap without new lookups'
);

// Simulate an upgrade after today's first 25 checks. Only 75 more may start.
chrome.storage.local.get = async () => store;
store.aiPrefs.models = [{ id: 'gpt-test', title: 'Test' }];
store.aiPrefs.cap = 25;
store.aiUse = { date: new Date().toDateString(), used: 25 };
const setCap = (cap) =>
  mod.exports.configure({ action: 'update', model: 'gpt-test', cap, enabled: true });
assert.equal((await setCap(100)).cap, 100);
assert.equal((await setCap(101)).ok, false);
assert.equal(store.aiPrefs.cap, 100);
assert.equal(store.aiUse.used, 25);
const more = Array.from({ length: 90 }, (_, i) => ({ name: 'Test employer ' + i }));
const employers = [q, ...more, more[0]];
const check = () =>
  research(
    employers,
    employers.map(() => local),
    match,
    true
  );
const before = calls;
const pending = await check();
assert.equal(pending[0].kind, 'related');
assert.equal(pending[75].label, 'Checking');
assert.equal(pending[76].kind, 'none');
await new Promise((resolve) => setImmediate(resolve));
assert.equal(calls - before, 75);
assert.equal(store.aiUse.used, 100);
const atCap = await check();
await new Promise((resolve) => setImmediate(resolve));
assert.equal(atCap[75].kind, 'related');
assert.equal(atCap[76].kind, 'none');
assert.equal(calls - before, 75);
console.log('PASS raising 25 to 100 preserves usage, stops at 100 and keeps saved matches available');

// Legacy names can collide after normalization. Keep the original sources
// and ages, and recheck them without touching budget or re-running ChatGPT.
const day = 86400000,
  now = Date.now(),
  old = (days) => now - days * day;
const upgrade = {
  aiPrefs: store.aiPrefs,
  aiUse: store.aiUse,
  settings: { enabled: true, hideExcluded: true },
  'employer:b.v. amber–blue': { at: old(55), hits: [holding] },
  'employer:amber - blue bv': { at: old(92), hits: [trading, hit] },
  'employer:amber - blue nv': { at: old(12), hits: [] },
  'employer:amber - blue holding': { at: old(6), hits: [] },
  'employer:expired alias': { at: old(180), hits: [trading] },
  'employer:expired parent': { at: old(90), hits: [hit] },
  'employer:empty': { at: old(30), hits: [] },
  'employer:broken': { hits: [trading] },
  'employer:one brand ltd': { at: old(130), hits: [trading] },
  'employer:limited one brand': { at: old(12), hits: [entity] },
  'employer:recent': { at: old(29), hits: [] },
};
const api = chrome.storage.local;
api.get = async () => structuredClone(upgrade);
api.set = async (obj) => Object.assign(upgrade, structuredClone(obj));
api.remove = async (keys) => keys.forEach((k) => delete upgrade[k]);
const { maintainCompanies, configure } = mod.exports;
const previousCalls = calls;
const first = await maintainCompanies(lookup, reg.date);
assert.deepEqual(first, { total: 5, listed: 1, related: 0 });
assert.equal(
  Object.keys(upgrade).some((k) => k.startsWith('employer:')),
  false
);
const original = structuredClone(upgrade['company:bv:amber-blue']);
assert.equal(original.hits.length, 2);
assert.equal(original.hits.find((h) => h.type === 'alias').at, old(92));
assert.equal(original.hits.find((h) => h.type === 'parent').at, old(55));
const savedFor = async (name, matcher = lookup) =>
  (await research([{ name }], [matcher({ name })], matcher, true))[0];
assert.equal((await savedFor('Amber-Blue B.V.')).source, trading.url);
assert.equal((await savedFor('AMBER–BLUE NV')).research, undefined);
assert.equal((await savedFor('One Brand Ltd')).label, 'Unclear');
const withoutAlias = registryModule.exports.buildMatcher({
  ...reg,
  rows: reg.rows.filter((row) => row[1] !== trading.kvk),
});
assert.deepEqual(await maintainCompanies(withoutAlias, '2027-02-01'), {
  total: 5,
  listed: 1,
  related: 1,
});
assert.equal((await savedFor('Amber-Blue B.V.', withoutAlias)).source, holding.url);
const withoutBoth = registryModule.exports.buildMatcher({
  ...reg,
  rows: reg.rows.filter((row) => ![trading.kvk, holding.kvk].includes(row[1])),
});
assert.equal((await savedFor('Amber-Blue B.V.', withoutBoth)).research, undefined);
const newDirect = registryModule.exports.buildMatcher({
  ...reg,
  rows: [...reg.rows, ['Amber-Blue B.V.', '99999999'], ['Recent B.V.', '99999998']],
});
assert.equal((await savedFor('Amber-Blue B.V.', newDirect)).rows[0][1], '99999999');
assert.equal((await savedFor('Recent', newDirect)).rows[0][1], '99999998');
assert.deepEqual(await maintainCompanies(lookup, reg.date), first);
assert.deepEqual(upgrade['company:bv:amber-blue'], original);
assert.equal(calls, previousCalls);
assert.equal(upgrade.aiUse.used, 100);
assert.equal(upgrade.aiPrefs.cap, 100);
assert.equal((await configure({ action: 'clear' })).cleared, 5);
assert.equal(upgrade.aiPrefs.enabled, false);
assert.equal(upgrade.aiUse.used, 100);
assert.equal((await addedToday()).library.total, 0);
console.log(
  'PASS v0.3 migration, mixed 180/90/30 day expiry, safe merges, new IND matches and removals, revalidation and clearing without changing usage'
);
