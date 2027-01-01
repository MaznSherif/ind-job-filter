import { dbSet, dbGet, reserve } from './storage';
import type { Match, Query, Row } from './common';
import { companyKey } from './names';
import {
  type Evidence,
  type Company,
  type Hit,
  current,
  clearCompanies,
  readCompanies,
  saveCompany,
  sweepCompanies,
} from './companies';
type Model = { id: string; title: string };
type Prefs = {
  enabled: boolean;
  connected: boolean;
  error: string;
  model: string;
  models: Model[];
  cap: number;
};
type Answer = { ok: boolean; error?: string; hits?: Hit[]; models?: Model[]; revoked?: boolean };
const host = 'com.ind_job_filter.research';
const blank: Prefs = { enabled: false, connected: false, error: '', model: '', models: [], cap: 5 };
const currentDay = () => new Date().toDateString();
const jobs = new Map<string, string>();
let active: chrome.runtime.Port | undefined,
  running = false,
  changing = false,
  epoch = 0;
let interrupt: (() => void) | undefined;
const fail = (error: string): Answer => ({ ok: false, error });
const label = {
  alias: 'Name linked',
  parent: 'Parent listed',
  subsidiary: 'Subsidiary',
  group: 'Group listed',
};
const description = {
  alias: 'a legal name for this brand',
  parent: 'a parent company',
  subsidiary: 'a subsidiary',
  group: 'a company in the same group',
};
const paused = (prefs: Prefs) => !prefs.connected || !prefs.enabled || !prefs.model || !!prefs.error;
function cleanName(name: string) {
  return (
    name.length >= 2 &&
    name.length <= 120 &&
    /\p{L}/u.test(name) &&
    !/[\u0000-\u001f@<>]|https?:|www\.|\d{7}|^(confidential|unknown|stealth|employer|vacancy|recruiter|private company)$/i.test(
      name
    )
  );
}
function invoke(action: string, data: object = {}): Promise<Answer> {
  return new Promise((resolve) => {
    const signingIn = action === 'connect' || action === 'connectNew';
    if (active || !chrome.runtime.connectNative)
      return resolve(fail(active ? 'busy' : 'permission_native'));
    let port: chrome.runtime.Port;
    try {
      port = chrome.runtime.connectNative(host);
    } catch {
      return resolve(fail('cannot_start'));
    }
    active = port;
    let finished = false;
    let authTab: number | undefined,
      verified = false;
    function closed(id: number) {
      if (id === authTab && !verified) finish(fail('denied'));
    }
    function finish(a: Answer) {
      if (finished) return;
      finished = true;
      if (authTab !== undefined) chrome.tabs.onRemoved.removeListener(closed);
      if (active === port) {
        active = undefined;
        interrupt = undefined;
      }
      port.disconnect();
      resolve(a);
    }
    interrupt = () => finish(fail('cancelled'));
    port.onDisconnect.addListener(() => {
      const reason = chrome.runtime.lastError?.message || '';
      finish(
        fail(
          /not found/i.test(reason)
            ? 'missing'
            : /forbidden|denied|access/i.test(reason)
            ? 'origin'
            : /exited/i.test(reason)
            ? 'exited'
            : /start|launch/i.test(reason)
            ? 'cannot_start'
            : /communicat/i.test(reason)
            ? 'transport'
            : 'helper'
        )
      );
    });
    port.onMessage.addListener((msg) => {
      if (signingIn && msg.verified === true) {
        verified = true;
      } else if (signingIn && typeof msg.authorize === 'string') {
        if (!msg.authorize.startsWith('https://auth.openai.com/api/accounts/authorize?'))
          return finish(fail('identity'));
        void chrome.tabs
          .create({ url: msg.authorize, active: true })
          .then((tab) => {
            if (finished || tab.id === undefined) return;
            authTab = tab.id;
            chrome.tabs.onRemoved.addListener(closed);
          })
          .catch(() => finish(fail('network')));
      } else finish(msg);
    });
    port.postMessage({ action, ...data });
  });
}
function cancel() {
  jobs.clear();
  epoch++;
  interrupt?.();
}
const usedToday = (counter: any) => (counter?.date === currentDay() ? Number(counter.used) || 0 : 0);
async function storePrefs(aiPrefs: Prefs) {
  await dbSet({ aiPrefs });
  return aiPrefs;
}
const preference = (s: any): Prefs => ({ ...blank, ...s.aiPrefs });
export async function configure(msg: any) {
  if (msg.action === 'status') {
    const state = await dbGet(['aiPrefs', 'aiUse']);
    return { prefs: preference(state), used: usedToday(state.aiUse), pending: jobs.size };
  }
  if (msg.action === 'profiles') return changing ? fail('busy') : invoke('profiles');
  if (changing) return { error: 'busy' };
  changing = true;
  try {
    const state = await dbGet(['aiPrefs', 'aiUse']);
    const prefs = preference(state);
    if (msg.action === 'ping') return await invoke('ping');
    if (msg.action === 'clear') {
      cancel();
      await storePrefs({ ...prefs, enabled: false });
      const cleared = await clearCompanies();
      await dbSet({ libraryCleared: Date.now(), libraryReview: null });
      return { cleared };
    }
    if (msg.action === 'update') {
      if (
        !prefs.connected ||
        !prefs.models.some((m) => m.id === msg.model) ||
        ![1, 5, 10, 25, 100].includes(msg.cap)
      )
        return fail('model');
      cancel();
      return await storePrefs({
        ...prefs,
        model: msg.model,
        cap: msg.cap,
        enabled: !!msg.enabled,
        error: '',
      });
    }
    if (!['connect', 'connectNew', 'logout', 'models'].includes(msg.action))
      return fail('invalid_request');
    cancel();
    await storePrefs({ ...prefs, enabled: false, error: '' });
    const answer = await invoke(
      msg.action,
      msg.action === 'connect' && Number.isSafeInteger(msg.profile) ? { profile: msg.profile } : {}
    );
    if (msg.action === 'logout')
      return await storePrefs({ ...blank, error: answer.revoked ? '' : 'revoke' });
    if (!answer.ok || !answer.models?.length) {
      return await storePrefs({
        ...prefs,
        enabled: false,
        connected: false,
        error: answer.error || 'model',
      });
    }
    const models = answer.models;
    const model =
      models.find((m) => m.id === prefs.model) ??
      models.find((m) => m.id === 'gpt-6-luna') ??
      models.find((m) => /mini|luna/i.test(m.id)) ??
      models[0];
    return await storePrefs({
      model: model.id,
      models,
      enabled: true,
      connected: true,
      cap: prefs.cap,
      error: '',
    });
  } finally {
    changing = false;
  }
}
// Research may arrive in any order, including from an earlier extension version.
// Only a complete registry identity can back a relationship. In particular,
// never chain a domain abbreviation or another research result into a proof.
export function registeredEntity(hit: Hit, match: Matcher): Row | undefined {
  const legal = match({ name: hit.legalName });
  if (legal.kind !== 'listed' || legal.basis || legal.total !== 1) return undefined;
  const row = legal.rows[0];
  if (!row[1] || (hit.kvk && hit.kvk !== row[1])) return undefined;
  if (!hit.kvk && row[0].toLowerCase() !== hit.legalName.toLowerCase()) return undefined;
  return row;
}
export function backed(local: Match, q: Query, e: Evidence, match: (q: Query) => Match): Match {
  if (q.kvk || (local.kind === 'listed' && !local.basis) || local.basis === 'conflict') return local;
  const live = current(e);
  if (!live) return local;
  const candidates: { hit: Hit; row: Row }[] = [];
  for (const hit of live.hits) {
    const row = registeredEntity(hit, match);
    if (!row) continue;
    candidates.push({ hit, row });
  }
  // Prefer a documented trading name over an indirect link, regardless of
  // source order. Conflicting same-entity records require a human check.
  const aliases = candidates.filter((c) => c.hit.type === 'alias');
  const unique = new Map(aliases.map((c) => [c.row[1], c.row]));
  if (unique.size > 1) {
    return {
      kind: 'possible',
      label: 'Unclear',
      basis: 'ambiguous',
      why: 'The research linked this employer to several registered names. Check the KVK number before relying on a match.',
      total: unique.size,
      rows: [...unique.values()].slice(0, 4),
    };
  }
  const direct = aliases.find((c) => c.hit.kvk) ?? aliases[0];
  if (
    local.basis === 'ambiguous' &&
    (!direct || !direct.hit.kvk || !local.rows.some((row) => row[1] === direct.row[1]))
  )
    return local;
  if (!direct && (local.kind === 'listed' || local.kind === 'related')) return local;
  if (local.basis === 'domain' && direct && direct.row[1] !== local.rows[0][1] && !direct.hit.kvk)
    return local;
  const best =
    direct ??
    candidates.find((c) => c.hit.type === 'parent') ??
    candidates.find((c) => c.hit.type === 'subsidiary') ??
    candidates.find((c) => c.hit.type === 'group');
  if (!best) return local;
  const { hit, row } = best;
  const when = new Date(hit.at ?? e.at).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return {
    kind: hit.type === 'alias' ? 'listed' : 'related',
    label: label[hit.type],
    rows: [row],
    total: 1,
    source: hit.url,
    why:
      'ChatGPT found evidence of ' +
      description[hit.type] +
      ' on ' +
      when +
      '. The IND lists the entity below. Verify the link and the contracting employer.',
    research: true,
    evidenceIndex: e.hits.indexOf(hit),
  };
}
function eligible(q: Query, m: Match) {
  return (
    !q.kvk && m.basis !== 'conflict' && (m.kind === 'none' || m.kind === 'possible') && cleanName(q.name)
  );
}

type Matcher = (q: Query) => Match;

// IND status is always derived from the current register. It is never an
// attribute of the saved relationship, even when rechecked in bulk.
function review(records: Company[], match: Matcher) {
  let listed = 0,
    related = 0;
  for (const record of records) {
    const query = { name: record.name };
    const result = backed(match(query), query, record, match);
    if (result.kind === 'listed') listed++;
    if (result.kind === 'related') related++;
  }
  return { total: records.length, listed, related };
}
export async function maintainCompanies(match: Matcher, date: string) {
  const records = await sweepCompanies();
  const summary = review(records, match);
  await dbSet({ libraryReview: { version: 1, date, at: Date.now(), ...summary } });
  return summary;
}
export async function dailyResults(match: Matcher) {
  const today = currentDay();
  const { records, use } = await readCompanies();
  const saved = records
    .filter((r) => new Date(r.at).toDateString() === today)
    .sort((a, b) => a.at - b.at);
  let added = 0,
    beyond = 0;
  const baseline = blank.cap;
  saved.forEach((record, index) => {
    const query = { name: record.name };
    const local = match(query);
    if (local.kind !== 'none' && local.kind !== 'possible') return;
    if (!backed(local, query, record, match).research) return;
    added++;
    if (index >= baseline) beyond++;
  });
  // Failed attempts consume budget but leave no result to put in time order.
  const comparable =
    saved.length === usedToday(use) &&
    saved.length > baseline &&
    saved[baseline - 1].at < saved[baseline].at;
  return {
    saved: saved.length,
    added,
    baseline,
    beyond: comparable ? beyond : null,
    library: review(records, match),
  };
}
export async function research(
  entries: Query[],
  matches: Match[],
  match: (q: Query) => Match,
  allow: boolean
) {
  const state = await dbGet(['aiPrefs', 'aiUse', ...new Set(entries.map((q) => companyKey(q.name)))]);
  const prefs = preference(state);
  const budget = prefs.cap - usedToday(state.aiUse);
  const answers = matches.map((m, i) => {
    const q = entries[i];
    if (q.kvk || (m.kind === 'listed' && !m.basis)) return m;
    const key = companyKey(q.name),
      cached = current(state[key]);
    if (cached) return backed(m, q, cached, match);
    if (!eligible(q, m) || (!allow && !jobs.has(key)) || changing || paused(prefs)) return m;
    if (!jobs.has(key) && jobs.size < budget) jobs.set(key, q.name);
    if (!jobs.has(key)) return m;
    return {
      ...m,
      label: 'Checking',
      why: 'Checking public company records with your ChatGPT plan. ' + m.why,
    };
  });
  if (!running && jobs.size) void drain();
  return answers;
}
async function drain() {
  running = true;
  try {
    while (jobs.size) {
      const token = epoch;
      const [key, name] = jobs.entries().next().value!;
      const state = await dbGet(['aiPrefs', 'aiUse', 'settings', key]);
      const prefs = preference(state),
        used = usedToday(state.aiUse);
      if (token !== epoch) continue;
      if (current(state[key])) {
        jobs.delete(key);
        continue;
      }
      if (changing || paused(prefs) || used >= prefs.cap || state.settings?.enabled === false) {
        jobs.clear();
        break;
      }
      if (!(await reserve(currentDay(), used, prefs.model))) {
        jobs.clear();
        break;
      }
      if (token !== epoch) continue;
      const answer = await invoke('lookup', { name, model: prefs.model });
      if (token !== epoch) continue;
      if (!answer.ok || !Array.isArray(answer.hits)) {
        jobs.clear();
        await storePrefs({ ...prefs, enabled: false, error: answer.error || 'network' });
        break;
      }
      await saveCompany(name, answer.hits, () => token === epoch);
      if (token === epoch) jobs.delete(key);
    }
  } catch {
    jobs.clear();
    // A failed DB write is not a reason to repeat a web search.
    try {
      const p = preference(await dbGet('aiPrefs'));
      await storePrefs({ ...p, enabled: false, error: 'database' });
    } catch {
      /* The next lookup must read and reserve in SQLite before proceeding. */
    }
  } finally {
    running = false;
    await dbSet({ aiRevision: Date.now() }).catch(() =>
      chrome.storage.local.set({ aiRevision: Date.now() })
    );
  }
}
export function haltResearch() {
  if (!changing) cancel();
}
