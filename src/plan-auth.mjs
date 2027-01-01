// Sign in with ChatGPT for local personal tools. The only credential source
// is this app's own OAuth grant. No Platform key, browser cookies or CLI auth.
import { randomBytes, randomUUID, createHash, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const issuer = 'https://auth.openai.com';
export const resource = 'https://api.openai.com/v1';
const tokenEndpoint = issuer + '/api/accounts/oauth/token';
const planScope = 'chatgpt.tokens.use.direct';
const firstClient = 'dynamic_agent_client';
const keys = createRemoteJWKSet(new URL(issuer + '/.well-known/jwks.json'));
const random = () => randomBytes(32).toString('base64url');
export function hostUrn(id = randomUUID()) {
  const uuid = id.replace(/^urn:uuid:/, '');
  check(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(uuid), 'identity');
  return 'urn:uuid:' + uuid;
}
export class PlanError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}
export function check(condition, error = 'invalid_response') {
  if (!condition) throw new PlanError(error);
}
export function httpFailure(status, code) {
  if (status === 429 || code === 'subscription_sharing_usage_limit_exceeded')
    return new PlanError('limit');
  if (status === 401) return new PlanError('reconnect');
  if (status === 403) return new PlanError('ineligible');
  if (status === 400) return new PlanError('unsupported');
  return new PlanError('network');
}
export async function send(url, options = {}, timeout = 20000) {
  return fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(timeout) });
}
export async function verifyId(token, client, nonce, sub, keySet = keys) {
  const { payload } = await jwtVerify(token, keySet, {
    issuer,
    audience: client,
    algorithms: ['RS256'],
    requiredClaims: ['exp', 'iat', 'sub'],
  });
  check(
    typeof payload.sub === 'string' &&
      payload.sub &&
      (!sub || sub === payload.sub) &&
      (!nonce || payload.nonce === nonce) &&
      (!payload.azp || payload.azp === client),
    'identity'
  );
  return payload.sub;
}
export function parseCallback(query, state, previous) {
  const incoming = Buffer.from(query.get('state') || '');
  check(
    query.getAll('state').length === 1 &&
      incoming.length === Buffer.byteLength(state) &&
      timingSafeEqual(incoming, Buffer.from(state)),
    'state'
  );
  if (query.has('error')) throw new PlanError('denied');
  const code = query.get('code');
  const client = query.get('client_id') ?? previous;
  check(
    code &&
      query.getAll('code').length === 1 &&
      query.getAll('client_id').length <= 1 &&
      typeof client === 'string' &&
      /^[a-zA-Z0-9_-]{3,300}$/.test(client) &&
      client !== firstClient &&
      (!previous || previous === client),
    'identity'
  );
  return { code, client };
}
function save(file, value) {
  const tmp = file + '.' + randomUUID();
  writeFileSync(tmp, JSON.stringify(value), { flag: 'wx', mode: 0o600 });
  renameSync(tmp, file);
}
const noTokens = (s) => ({ client: s.client, sub: s.sub });
export const canUse = (s) =>
  !!(s.access && s.scopes?.includes(planScope) && s.scopes.includes('resource.invoke'));
// A Mac has one host ID. Each ChatGPT account/workspace has its own
// registration. Never send the previous client's ID on "use a different account".
export function account(dir, selection = 'active', keySet = keys) {
  const file = join(dir, 'session.json');
  let store;
  try {
    store = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    store = { host: hostUrn() };
  }
  if (!('profiles' in store)) {
    // Upgrade the original registration even if its first exchange failed.
    const { host, ...legacy } = store;
    store = {
      host: hostUrn(host),
      active: legacy.client ? 0 : null,
      profiles: legacy.client ? [legacy] : [],
    };
    save(file, store);
  }
  check(store.host && hostUrn(store.host) === store.host && Array.isArray(store.profiles), 'identity');
  let slot = selection === 'new' ? null : selection === 'active' ? store.active : selection;
  check(slot === null || (Number.isSafeInteger(slot) && store.profiles[slot]?.client), 'identity');
  let s = slot === null ? {} : store.profiles[slot];
  function profiles() {
    // No OAuth identifiers, tokens or email addresses are exposed to Chrome.
    return store.profiles.map((p, index) => ({
      index,
      current: index === store.active,
      state: canUse(p) ? 'connected' : p.sub ? 'signed out' : 'setup incomplete',
    }));
  }
  function replace(next, activate = false) {
    if (slot === null) {
      check(next.client && !store.profiles.some((p) => p.client === next.client), 'identity');
      slot = store.profiles.length;
    }
    check(!store.profiles[slot] || store.profiles[slot].client === next.client, 'identity');
    store.profiles[slot] = next;
    if (activate) store.active = slot;
    save(file, store);
    s = next;
  }
  async function exchange(grant, nonce) {
    const response = await send(tokenEndpoint, {
      method: 'POST',
      body: new URLSearchParams({ ...grant, client_id: s.client, resource }),
    });
    const data = await response.json();
    if (!response.ok) {
      const code = typeof data.error === 'string' ? data.error : data.error?.code;
      if (
        [
          'invalid_grant',
          'invalid_refresh_token',
          'token_expired',
          'refresh_token_expired',
          'refresh_token_invalidated',
          'refresh_token_reused',
        ].includes(code)
      ) {
        if (!nonce) replace(noTokens(s));
        throw new PlanError('reconnect');
      }
      throw httpFailure(response.status, code);
    }
    let sub = s.sub;
    if (nonce || data.id_token) {
      try {
        sub = await verifyId(data.id_token, s.client, nonce, sub, keySet);
      } catch {
        throw new PlanError('identity');
      }
    }
    const scopes = typeof data.scope === 'string' ? data.scope.split(/\s+/) : nonce ? [] : s.scopes;
    if (!scopes.includes(planScope) || !scopes.includes('resource.invoke')) {
      replace({ ...noTokens(s), sub, declined: true });
      throw new PlanError('permission');
    }
    check(
      sub &&
        data.token_type?.toLowerCase() === 'bearer' &&
        typeof data.access_token === 'string' &&
        data.access_token.length > 0 &&
        Number.isFinite(data.expires_in) &&
        data.expires_in > 0 &&
        (!nonce || data.refresh_token),
      'identity'
    );
    replace(
      {
        ...noTokens(s),
        sub,
        scopes,
        access: data.access_token,
        refresh: data.refresh_token || s.refresh,
        expires: Date.now() + data.expires_in * 1000,
      },
      true
    );
  }
  async function login(open, verified = () => {}) {
    const state = random(),
      nonce = random(),
      verifier = random();
    let redirect,
      done = false;
    // Only the callback is served. No persistent HTTP interface to credentials or research.
    await new Promise((resolve, reject) => {
      const server = createServer(async (req, res) => {
        const html = (status, body) => {
          res.writeHead(status, {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
            'Referrer-Policy': 'no-referrer',
            'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
            Connection: 'close',
          });
          res.end(
            '<!doctype html><title>IND Job Filter</title><body style="font:18px system-ui;max-width:540px;margin:12vh auto;color:#203747"><h2>IND Job Filter</h2><p>' +
              body +
              '</p><p>You can close this tab and return to the extension.</p></body>'
          );
        };
        if (
          done ||
          req.method !== 'GET' ||
          req.headers.host !== new URL(redirect).host ||
          !req.url?.startsWith('/auth/callback?')
        )
          return html(404, 'Unknown callback.');
        try {
          const { code, client } = parseCallback(
            new URL(req.url, redirect).searchParams,
            state,
            s.client
          );
          done = true;
          clearTimeout(timer);
          if (!s.client) replace({ ...s, client });
          await exchange(
            { grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: redirect },
            nonce
          );
          verified();
          html(200, 'ChatGPT plan connected. The paid API fallback is disabled.');
          finish();
        } catch (err) {
          if (err.code === 'state') return html(400, 'This sign-in attempt could not be verified.');
          done = true;
          html(400, 'Sign-in did not finish. See the extension for details.');
          finish(err);
        }
      });
      const timer = setTimeout(() => finish(new PlanError('timeout')), 15 * 60 * 1000);
      function finish(err) {
        clearTimeout(timer);
        server.close();
        if (err) reject(err);
        else resolve();
      }
      server.on('error', finish);
      server.listen(0, '127.0.0.1', () => {
        redirect = 'http://127.0.0.1:' + server.address().port + '/auth/callback';
        const params = new URLSearchParams({
          response_type: 'code',
          redirect_uri: redirect,
          client_id: s.client || firstClient,
          ...(!s.client ? { agent_name_hint: 'IND Job Filter' } : {}),
          ...(s.declined ? { prompt: 'consent' } : {}),
          ext_agent_host_id: store.host,
          resource,
          scope: 'openid profile email offline_access resource.invoke ' + planScope,
          state,
          nonce,
          code_challenge_method: 'S256',
          code_challenge: createHash('sha256').update(verifier).digest('base64url'),
        });
        open(issuer + '/api/accounts/authorize?' + params);
      });
    });
  }
  async function logout() {
    if (!s.client) return true;
    let revoked = !s.refresh;
    if (s.refresh) {
      for (let i = 0; i < 2 && !revoked; i++) {
        if (i) await new Promise((r) => setTimeout(r, 650));
        try {
          const r = await send(
            issuer + '/api/accounts/oauth/revoke',
            {
              method: 'POST',
              body: new URLSearchParams({
                token: s.refresh,
                token_type_hint: 'refresh_token',
                client_id: s.client,
              }),
            },
            6000
          );
          revoked = r.status === 200;
          if (r.status < 500) break;
        } catch {}
      }
    }
    replace(noTokens(s));
    return revoked;
  }
  async function request(path, body) {
    check(canUse(s), 'reconnect');
    if (s.expires < Date.now() + 90000) {
      check(s.refresh, 'reconnect');
      await exchange({ grant_type: 'refresh_token', refresh_token: s.refresh });
    }
    check(canUse(s) && ['/models', '/responses'].includes(path), 'permission');
    const r = await send(
      resource + path,
      {
        method: body ? 'POST' : 'GET',
        headers: {
          authorization: 'Bearer ' + s.access,
          ...(body ? { 'content-type': 'application/json', accept: 'text/event-stream' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      },
      body ? 145000 : 20000
    );
    if (!r.ok) {
      const data = await r.json().catch(() => null);
      throw httpFailure(r.status, data?.error?.code);
    }
    return r;
  }
  return { login, logout, request, profiles, connected: () => canUse(s) };
}
