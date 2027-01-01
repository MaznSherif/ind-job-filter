// Use a temporary profile, a loopback listener, test signing keys and a stub token endpoint.
// No real account, OpenAI request, or browser credentials are involved.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, statSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { SignJWT, generateKeyPair } from 'jose';
import { account, hostUrn } from '../src/plan-auth.mjs';

const dir = mkdtempSync(join(tmpdir(), 'ind-accounts-'));
const path = join(dir, 'session.json');
const host = hostUrn();
const { privateKey, publicKey } = await generateKeyPair('RS256');
const read = () => JSON.parse(readFileSync(path, 'utf8'));
const realFetch = globalThis.fetch;
const open = (selection) => account(dir, selection, publicKey);
const simulated = { nonce: '', client: '', sub: '', fail: false };
let exchanges = 0;
globalThis.fetch = async (url, options) => {
  if (url === 'https://auth.openai.com/api/accounts/oauth/revoke') {
    assert.equal(options.body.get('client_id'), 'oaiapp_two');
    return new Response(null, { status: 200 });
  }
  assert.equal(url, 'https://auth.openai.com/api/accounts/oauth/token');
  exchanges++;
  assert.equal(options.body.get('client_id'), simulated.client);
  assert.equal(options.body.get('resource'), 'https://api.openai.com/v1');
  if (simulated.fail) return Response.json({ error: 'invalid_grant' }, { status: 400 });
  const id = await new SignJWT({ nonce: simulated.nonce })
    .setIssuedAt()
    .setExpirationTime('5m')
    .setIssuer('https://auth.openai.com')
    .setSubject(simulated.sub)
    .setAudience(simulated.client)
    .setProtectedHeader({ alg: 'RS256' })
    .sign(privateKey);
  return Response.json({
    scope: 'offline_access resource.invoke chatgpt.tokens.use.direct',
    token_type: 'bearer',
    access_token: 'test-' + simulated.sub,
    refresh_token: 'test-refresh',
    id_token: id,
    expires_in: 3600,
  });
};

async function signIn(
  selection,
  { client, sub = 'second', cancel = false, fail = false, error, expected }
) {
  const user = open(selection);
  let opened;
  const openedPromise = new Promise((resolve) => {
    opened = resolve;
  });
  const outcome = user.login(opened).then(
    () => 'ok',
    (err) => err.code
  );
  const url = new URL(await openedPromise);
  const params = url.searchParams;
  const target = new URL(params.get('redirect_uri'));
  assert.equal(target.hostname, '127.0.0.1');
  target.searchParams.set('state', params.get('state'));
  if (cancel) target.searchParams.set('error', 'access_denied');
  else {
    target.searchParams.set('code', 'test-code');
    if (client) target.searchParams.set('client_id', client);
  }
  Object.assign(simulated, { client: client || expected, nonce: params.get('nonce'), sub, fail });
  const result = await realFetch(target, { redirect: 'error' });
  await result.text();
  assert.equal(await outcome, error || 'ok');
  assert.equal(params.get('client_id'), expected);
  assert.equal(params.get('ext_agent_host_id'), host);
  assert.equal(
    params.get('agent_name_hint'),
    expected === 'dynamic_agent_client' ? 'IND Job Filter' : null
  );
  assert.equal(params.has('login_hint'), false);
  assert.equal(params.has('id_token_hint'), false);
  assert.equal(params.get('code_challenge_method'), 'S256');
  return params;
}
try {
  // Reproduce the exact upgrade from the first, incompletely registered workspace.
  writeFileSync(path, JSON.stringify({ host, client: 'oaiapp_one' }), { mode: 0o600 });
  const fresh = 'dynamic_agent_client';
  const first = await signIn('new', { expected: fresh, cancel: true, error: 'denied' });
  assert.equal(exchanges, 0);
  assert.equal(read().profiles[0].client, 'oaiapp_one');
  const second = await signIn('new', { expected: fresh, client: 'oaiapp_two' });
  for (const key of ['state', 'nonce', 'code_challenge'])
    assert.notEqual(first.get(key), second.get(key));
  assert.equal(read().active, 1);
  assert.equal(read().profiles[1].sub, 'second');
  assert.equal(read().profiles[0].sub, undefined);
  assert.equal(statSync(path).mode & 0o777, 0o600);
  assert.deepEqual(open().profiles(), [
    { index: 0, current: false, state: 'setup incomplete' },
    { index: 1, current: true, state: 'connected' },
  ]);
  const stable = read();
  await signIn('new', { expected: fresh, cancel: true, error: 'denied' });
  await signIn('new', { expected: fresh, client: 'oaiapp_one', error: 'identity' });
  await signIn(1, { expected: 'oaiapp_two', sub: 'wrong-account', error: 'identity' });
  assert.deepEqual(read(), stable);
  await signIn('new', { expected: fresh, client: 'oaiapp_three', fail: true, error: 'reconnect' });
  assert.equal(read().active, 1);
  assert.deepEqual(read().profiles[1], stable.profiles[1]);
  assert.equal(read().profiles[2].client, 'oaiapp_three');
  assert.throws(() => open(42));
  await signIn(0, { expected: 'oaiapp_one', sub: 'first' });
  assert.equal(read().active, 0);
  assert.equal(read().profiles[0].sub, 'first');
  assert.equal(read().profiles[1].sub, 'second');
  await signIn(1, { expected: 'oaiapp_two' });
  assert.equal(read().active, 1);
  assert.equal(await open().logout(), true);
  assert.equal(read().profiles[1].access, undefined);
  assert.equal(read().profiles[1].client, 'oaiapp_two');
  assert.equal(read().profiles[0].access, 'test-first');
  console.log(
    'PASS fresh registration, stable host, cancellation, failed exchange, identity isolation, switching and sign-out'
  );
} finally {
  globalThis.fetch = realFetch;
  unlinkSync(path);
  rmdirSync(dir);
}
