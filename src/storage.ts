// Only the service worker imports this module. The helper accepts a fixed
// operation vocabulary. No SQL, paths or plan credentials cross this port.
import { verify } from './register';

type Values = Record<string, any>;
type Receipt = { id: string; verified: true; companies: number; evidence: number; sponsors: number };
const local = () => chrome.storage.local;
const host = 'com.ind_job_filter.research';
const libraryKey = (k: string) => k.startsWith('company:') || k.startsWith('employer:');
const bulk = (k: string) => k === 'register' || libraryKey(k);
let opening: Promise<Receipt | null> | undefined;
function request(id: string, op: string, params: Values = {}): Promise<any> {
  return new Promise((resolve, reject) => {
    const port = chrome.runtime.connectNative(host);
    let finished = false;
    const chunks: string[] = [];
    const timer = setTimeout(fail, 30000);
    function finish() {
      finished = true;
      clearTimeout(timer);
      port.disconnect();
    }
    function fail() {
      if (finished) return;
      finish();
      reject(Error('SQLite unavailable'));
    }
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      fail();
    });
    port.onMessage.addListener((msg) => {
      if (finished) return;
      if (typeof msg.chunk === 'string') {
        chunks.push(msg.chunk);
        return;
      }
      if (!msg.ok || msg.complete !== true || !chunks.length) return fail();
      try {
        const value = JSON.parse(chunks.join(''));
        finish();
        resolve(value);
      } catch {
        fail();
      }
    });
    try {
      port.postMessage({ action: 'database', id, op, ...params });
    } catch {
      fail();
    }
  });
}
async function cleanup() {
  const store = local() as chrome.storage.StorageArea & { getKeys?: () => Promise<string[]> };
  const keys = store.getKeys ? await store.getKeys() : Object.keys(await store.get(null));
  const old = keys.filter(bulk);
  if (old.length) await store.remove(old);
  await store.remove('sqlitePending');
}
async function open(): Promise<Receipt | null> {
  const { sqliteStore, sqlitePending, sqliteRevoked } = await local().get([
    'sqliteStore',
    'sqlitePending',
    'sqliteRevoked',
  ]);
  if (!(await chrome.permissions.contains({ permissions: ['nativeMessaging'] }))) {
    if (sqliteStore || sqlitePending) throw Error('Native access unavailable');
    return null;
  }
  if (sqliteStore?.verified) {
    // Restore the small UI mirror from the authoritative SQLite values on
    // worker restart. A missing database is an error, never a new budget.
    const mirror = await request(sqliteStore.id, 'get', { keys: ['aiPrefs', 'aiUse', 'settings'] });
    if (sqliteRevoked) {
      if (mirror.aiPrefs) {
        mirror.aiPrefs = {
          ...mirror.aiPrefs,
          enabled: false,
          connected: false,
          error: 'permission_native',
        };
        await request(sqliteStore.id, 'write', { values: { aiPrefs: mirror.aiPrefs } });
      }
      await local().remove('sqliteRevoked');
    }
    if (Object.keys(mirror).length) await local().set(mirror);
    if (sqlitePending) await cleanup();
    return sqliteStore;
  }
  const id = sqlitePending || crypto.randomUUID();
  if (!sqlitePending) await local().set({ sqlitePending: id });
  const values = await local().get(null);
  delete values.sqlitePending;
  delete values.sqliteStore;
  delete values.sqliteRevoked;
  if (!values.register)
    values.register = verify(await (await fetch(chrome.runtime.getURL('data/work.json'))).json());
  else verify(values.register);
  const result = await request(id, 'migrate', { values });
  if (
    result?.verified !== true ||
    result.sponsors !== values.register.rows.length ||
    result.companies !== Object.keys(values).filter(libraryKey).length
  )
    throw Error('Migration incomplete');
  const receipt: Receipt = { ...result, id };
  // Commit to SQLite only after the helper has compared every field against
  // both the live DB and the independent, point-in-time migration copy.
  await local().set({ sqliteStore: receipt });
  await cleanup();
  return receipt;
}
export function resetStorage() {
  opening = undefined;
}
export function storageReady() {
  if (!chrome.permissions?.contains) return Promise.resolve(null);
  return (opening ??= open().catch((e) => {
    opening = undefined;
    throw e;
  }));
}
export async function dbGet(keys: string | string[]): Promise<Values> {
  if (!chrome.permissions?.contains) return local().get(keys);
  const db = await storageReady();
  return db ? request(db.id, 'get', { keys: Array.isArray(keys) ? keys : [keys] }) : local().get(keys);
}
export async function dbLibrary(): Promise<Values> {
  const db = await storageReady();
  if (db) return request(db.id, 'library');
  const store = local() as chrome.storage.StorageArea & { getKeys?: () => Promise<string[]> };
  return store.getKeys
    ? store.get((await store.getKeys()).filter((k) => k === 'aiUse' || libraryKey(k)))
    : store.get(null);
}
let writing = Promise.resolve();
function serial<T>(job: () => Promise<T>) {
  const next = writing.then(job);
  writing = next.then(
    () => {},
    () => {}
  );
  return next;
}
async function change(values: Values, remove: string[]) {
  const db = await storageReady();
  if (!db) {
    if (Object.keys(values).length) await local().set(values);
    if (remove.length) await local().remove(remove);
    return;
  }
  await request(db.id, 'write', { values, remove });
  const mirror = Object.fromEntries(Object.entries(values).filter(([k]) => !bulk(k)));
  const keys = [...Object.keys(values), ...remove].filter(libraryKey);
  if (keys.length) mirror.companyChange = { keys, nonce: crypto.randomUUID() };
  if (Object.keys(mirror).length) await local().set(mirror);
  const removed = remove.filter((k) => !bulk(k));
  if (removed.length) await local().remove(removed);
}
export const dbSet = (values: Values) => serial(() => change(values, []));
export const dbRemove = (remove: string[]) => serial(() => change({}, remove));
export const reserve = (date: string, used: number, model: string) =>
  serial(async () => {
    const db = await storageReady();
    const aiUse = db ? await request(db.id, 'reserve', { date, used, model }) : { date, used: used + 1 };
    if (!aiUse) return false;
    await local().set({ aiUse });
    return true;
  });
