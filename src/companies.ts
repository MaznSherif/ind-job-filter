import { dbSet, dbRemove, dbLibrary as readAll } from './storage';
import { companyKey } from './names';

export type Hit = {
  legalName: string;
  type: 'alias' | 'parent' | 'subsidiary' | 'group';
  kvk: string;
  url: string;
  at?: number; // Only needed if two earlier research records were merged.
};
export type Evidence = { at: number; hits: Hit[] };
export type Company = Evidence & { name: string };
const day = 86400000;
const legacy = 'employer:';
const isRecord = (key: string) => key.startsWith('company:') || key.startsWith(legacy);

export function current(e: Evidence | undefined, now = Date.now()): Evidence | undefined {
  if (!e || !Number.isFinite(e.at) || e.at > now + day || !Array.isArray(e.hits)) return;
  if (!e.hits.length) return now - e.at < 30 * day ? e : undefined;
  const hits = e.hits.filter((h) => {
    if (
      !h ||
      !['alias', 'parent', 'group', 'subsidiary'].includes(h.type) ||
      typeof h.legalName !== 'string' ||
      !h.legalName.trim() ||
      typeof h.url !== 'string' ||
      !/^https:\/\/[^/]+/i.test(h.url) ||
      (h.kvk && !/^\d{8}$/.test(h.kvk))
    )
      return false;
    const at = h.at ?? e.at;
    return Number.isFinite(at) && at <= e.at && now - at < (h.type === 'alias' ? 180 : 90) * day;
  });
  if (hits.length) return { at: e.at, hits };
}

// Keep both sides of conflicting evidence. The matcher must be able to
// report ambiguity. Never renew a source's date by merging or rechecking it.
function combine(a: Company, b: Company): Company {
  const newer = a.at > b.at ? a : b;
  const unique = new Map<string, Hit>();
  for (const record of [a, b]) {
    for (const hit of record.hits) {
      const identity = JSON.stringify([hit.type, hit.legalName, hit.kvk, hit.url]);
      const at = hit.at ?? record.at;
      if ((unique.get(identity)?.at ?? -1) < at) unique.set(identity, { ...hit, at });
    }
  }
  return { ...newer, hits: [...unique.values()] };
}

// All mutations go through this queue, including clear and writes after a
// native lookup. The queue never holds the lock across a network request.
let writing: Promise<void> = Promise.resolve();
function serial<T>(action: () => Promise<T>) {
  const next = writing.then(action);
  writing = next.then(
    () => {},
    () => {}
  );
  return next;
}
function collect(state: Record<string, any>) {
  const records = new Map<string, Company>();
  const discard: string[] = [];
  const now = Date.now();
  for (const [key, raw] of Object.entries(state)) {
    if (!isRecord(key)) continue;
    const name = key.startsWith(legacy) ? key.slice(legacy.length) : raw?.name;
    const valid = current(raw, now);
    if (typeof name !== 'string' || !name.trim() || !valid) {
      discard.push(key);
      continue;
    }
    const id = companyKey(name);
    if (id !== key) discard.push(key);
    const record = { name, at: valid.at, hits: valid.hits };
    const other = records.get(id);
    records.set(id, other ? combine(other, record) : record);
  }
  return { records, discard };
}
export function sweepCompanies() {
  return serial(async () => {
    const state = await readAll();
    const { records, discard } = collect(state);
    const changes: Record<string, Company> = {};
    for (const [id, record] of records) {
      const old = state[id];
      if (
        !old ||
        old.at !== record.at ||
        old.name !== record.name ||
        JSON.stringify(old.hits) !== JSON.stringify(record.hits)
      )
        changes[id] = record;
    }
    // Write first so an interrupted upgrade can safely run again.
    if (Object.keys(changes).length) await dbSet(changes);
    if (discard.length) await dbRemove(discard);
    return [...records.values()];
  });
}
export function readCompanies() {
  return serial(async () => {
    const state = await readAll();
    return { records: [...collect(state).records.values()], use: state.aiUse };
  });
}
export function saveCompany(name: string, hits: Hit[], valid: () => boolean) {
  return serial(async () => {
    if (!valid()) return;
    const company: Company = { name, at: Date.now(), hits };
    await dbSet({ [companyKey(name)]: company });
  });
}
export function clearCompanies() {
  return serial(async () => {
    const keys = Object.keys(await readAll()).filter(isRecord);
    if (keys.length) await dbRemove(keys);
    return keys.length;
  });
}
