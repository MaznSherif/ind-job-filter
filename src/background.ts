import { librarySnapshot } from './catalogue';
import { dbGet, dbSet, storageReady, resetStorage } from './storage';
import { settings, SOURCE, type Query, type Registry, type Status } from './common';
import { readRegister, buildMatcher, verify } from './register';
import { configure, research, haltResearch, dailyResults, maintainCompanies } from './research';

let ready: Promise<Registry> | undefined;
let match: ReturnType<typeof buildMatcher> | undefined;
let updating: Promise<Status> | undefined;
const DAY = 86400000;

let fallback: Promise<Registry> | undefined;
function bundledRegister() {
  return (fallback ??= fetch(chrome.runtime.getURL('data/work.json'))
    .then((r) => r.json())
    .then((v) => verify(v)));
}
async function load() {
  const [bundled, local] = await Promise.all([bundledRegister(), dbGet(['register', 'libraryReview'])]);
  let current = bundled;
  if (local.register) {
    try {
      current = verify(local.register, bundled);
    } catch {
      /* Use the validated bundle. */
    }
  }
  if (local.register && current === bundled) await dbSet({ register: bundled });
  match = buildMatcher(current);
  if (local.libraryReview?.version !== 1 || local.libraryReview.date !== current.date)
    await maintainCompanies(match, current.date);
  return current;
}
function get() {
  return (ready ??= load().catch((e) => {
    ready = undefined;
    throw e;
  }));
}
async function status(): Promise<Status> {
  const [reg, { lastCheck, error }] = await Promise.all([get(), dbGet(['lastCheck', 'error'])]);
  return { date: reg.date, count: reg.rows.length, checked: lastCheck, error };
}
async function update() {
  const prev = await get();
  try {
    const response = await fetch(SOURCE, {
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(22000),
    });
    if (!response.ok) throw Error('IND unavailable');
    const data = readRegister(await response.text(), prev);
    const same =
      data.date === prev.date &&
      data.rows.length === prev.rows.length &&
      data.rows.every(([name, kvk], i) => prev.rows[i][0] === name && prev.rows[i][1] === kvk);
    if (same) {
      await dbSet({ lastCheck: Date.now(), error: null });
      await maintainCompanies(match!, prev.date);
      return status();
    }
    const nextMatcher = buildMatcher(data);
    await dbSet({ register: data, lastCheck: Date.now(), error: null });
    ready = Promise.resolve(data);
    match = nextMatcher;
    await dbSet({ revision: Date.now() });
    await maintainCompanies(nextMatcher, data.date);
  } catch {
    await dbSet({
      lastCheck: Date.now(),
      error: 'Update failed. Using the last verified copy.',
    });
  }
  return status();
}
function refresh() {
  return (updating ??= update().finally(() => {
    updating = undefined;
  }));
}
async function maintain() {
  const state = await status();
  const { libraryReview } = await dbGet('libraryReview');
  if (!libraryReview || Date.now() - libraryReview.at >= DAY * 0.9)
    await maintainCompanies(match!, state.date);
  if (
    state.date.slice(0, 7) < new Date().toISOString().slice(0, 7) &&
    Date.now() - (state.checked || 0) > DAY * 0.9
  )
    await refresh();
}
async function schedule() {
  if (!(await chrome.alarms.get('register')))
    await chrome.alarms.create('register', { periodInMinutes: 24 * 60, delayInMinutes: 1 });
  void maintain().catch(() => {});
}
chrome.runtime.onInstalled.addListener(schedule);
chrome.runtime.onStartup.addListener(schedule);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings?.newValue?.enabled === false) haltResearch();
});
chrome.permissions.onAdded.addListener(({ permissions }) => {
  if (permissions?.includes('nativeMessaging')) {
    resetStorage();
    ready = undefined;
  }
});
chrome.permissions.onRemoved.addListener(({ permissions }) => {
  if (permissions?.includes('nativeMessaging')) {
    haltResearch();
    resetStorage();
    ready = undefined;
    void chrome.storage.local
      .set({ sqliteRevoked: true })
      .then(() => chrome.storage.local.remove('aiPrefs'));
  }
});
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === 'register') void maintain().catch(() => {});
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id || msg.type === 'previewStats') return;
  const popup = sender.url === chrome.runtime.getURL('popup.html');
  const options = sender.url === chrome.runtime.getURL('plan.html');
  async function respond() {
    // Keep the full local history private to the extension's own library page.
    if (msg.type === 'library' && sender.url === chrome.runtime.getURL('library.html')) {
      const reg = await get();
      return librarySnapshot(reg, match!);
    }
    if (msg.type === 'plan' && options && msg.action === 'dailyResults') {
      const reg = await get();
      const receipt = await storageReady();
      return { ...(await dailyResults(match!)), date: reg.date, sqlite: !!receipt };
    }
    if (msg.type === 'plan' && options) return configure(msg);
    if (msg.type === 'filters' && popup) {
      await dbSet({ settings: settings(msg.settings) });
      return { ok: true };
    }
    if (msg.type === 'status' && popup) return status();
    if (msg.type === 'refresh' && popup) return refresh();
    if (msg.type === 'lookup' && Array.isArray(msg.entries) && msg.entries.length <= 200) {
      const active = await get().catch(() => null);
      const reg = active ?? (await bundledRegister());
      const resolve = active ? match! : buildMatcher(reg);
      const results = msg.entries.map((q: Query) => {
        if (typeof q.name !== 'string' || q.name.length > 240 || (q.kvk && !/^\d{8}$/.test(q.kvk)))
          throw Error('Unknown input');
        return resolve(q);
      });
      const jobs = /^https:\/\/(?:(?:www|nl)\.)?linkedin\.com\//.test(sender.url || '');
      if (!jobs) return { date: reg.date, matches: results };
      if (active) {
        try {
          const matches = await research(
            msg.entries,
            results,
            resolve,
            !!sender.tab?.active && msg.visible === true
          );
          return { date: reg.date, matches };
        } catch {
          /* No research budget may be assumed while the database is unavailable. */
        }
      }
      return {
        date: reg.date,
        matches: results.map((m: ReturnType<typeof resolve>) => ({
          ...m,
          why: 'SQLite unavailable. Showing register results only. ' + m.why,
        })),
      };
    }
    throw Error('Unknown action');
  }
  respond().then(reply, () => reply({ failed: true, error: 'database' }));
  return true;
});
