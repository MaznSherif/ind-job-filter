// The caller supplies typed operations and data, never SQL or a filesystem path.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, chmodSync, linkSync, unlinkSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const company = (key) => key.startsWith('company:') || key.startsWith('employer:');
function requireValid(ok) {
  if (!ok) throw Error('Database verification failed');
}
const schema = `
  CREATE TABLE identity(id TEXT PRIMARY KEY, created_ms INTEGER NOT NULL) STRICT;
  CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL CHECK(json_valid(value))) STRICT;
  CREATE TABLE companies(key TEXT PRIMARY KEY, name TEXT, checked_ms INTEGER NOT NULL) STRICT;
  CREATE TABLE evidence(
    company_key TEXT NOT NULL REFERENCES companies(key) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    legal_name TEXT NOT NULL, relationship TEXT NOT NULL,
    kvk TEXT, source_url TEXT NOT NULL, checked_ms INTEGER,
    PRIMARY KEY(company_key,position)
  ) STRICT;
  CREATE INDEX evidence_kvk ON evidence(kvk);
  CREATE TABLE publication(date TEXT NOT NULL) STRICT;
  CREATE TABLE sponsors(position INTEGER PRIMARY KEY, legal_name TEXT NOT NULL, kvk TEXT NOT NULL) STRICT;
  CREATE INDEX sponsor_kvk ON sponsors(kvk);
  CREATE INDEX sponsor_names ON sponsors(legal_name COLLATE NOCASE);
  PRAGMA user_version=1;
`;
function write(db, values, remove = []) {
  const set = db.prepare('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)');
  const forget = db.prepare('DELETE FROM companies WHERE key=?');
  const add = db.prepare('INSERT INTO companies VALUES(?,?,?)');
  const hit = db.prepare('INSERT INTO evidence VALUES(?,?,?,?,?,?,?)');
  for (const key of remove) {
    if (company(key)) forget.run(key);
    else {
      requireValid(!['aiUse', 'register'].includes(key));
      db.prepare('DELETE FROM settings WHERE key=?').run(key);
    }
  }
  for (const [key, value] of Object.entries(values)) {
    if (company(key)) {
      forget.run(key);
      add.run(key, value.name ?? null, value.at);
      value.hits.forEach((h, i) =>
        hit.run(key, i, h.legalName, h.type, h.kvk ?? null, h.url, h.at ?? null)
      );
    } else if (key === 'register') {
      requireValid(value.rows.length >= 10000 && value.rows.length <= 60000);
      db.exec('DELETE FROM sponsors; DELETE FROM publication');
      db.prepare('INSERT INTO publication VALUES(?)').run(value.date);
      const item = db.prepare('INSERT INTO sponsors VALUES(?,?,?)');
      value.rows.forEach(([name, kvk], i) => item.run(i, name, kvk));
    } else {
      set.run(key, JSON.stringify(value));
    }
  }
}
function read(db, keys = null, library = false) {
  const out = {};
  const meta = db.prepare('SELECT value FROM settings WHERE key=?');
  const item = db.prepare('SELECT name,checked_ms FROM companies WHERE key=?');
  const hits = db.prepare('SELECT * FROM evidence WHERE company_key=? ORDER BY position');
  if (!keys) {
    keys = db
      .prepare('SELECT key FROM companies')
      .all()
      .map((r) => r.key);
    if (library) keys.push('aiUse');
    else {
      keys.push(
        ...db
          .prepare('SELECT key FROM settings')
          .all()
          .map((r) => r.key)
      );
      keys.push('register');
    }
  }
  for (const key of keys) {
    if (company(key)) {
      const data = item.get(key);
      if (!data) continue;
      const record = {
        at: data.checked_ms,
        hits: hits.all(key).map((h) => ({
          legalName: h.legal_name,
          type: h.relationship,
          url: h.source_url,
          ...(h.kvk !== null ? { kvk: h.kvk } : {}),
          ...(h.checked_ms !== null ? { at: h.checked_ms } : {}),
        })),
      };
      if (data.name !== null) record.name = data.name;
      out[key] = record;
    } else if (key === 'register') {
      const publication = db.prepare('SELECT date FROM publication').get();
      if (publication)
        out.register = {
          date: publication.date,
          rows: db
            .prepare('SELECT legal_name,kvk FROM sponsors ORDER BY position')
            .all()
            .map((r) => [r.legal_name, r.kvk]),
        };
    } else {
      const row = meta.get(key);
      if (row)
        Object.defineProperty(out, key, {
          value: JSON.parse(row.value),
          enumerable: true,
          configurable: true,
        });
    }
  }
  return out;
}
function transaction(db, operation, writing = true) {
  db.exec(writing ? 'BEGIN IMMEDIATE' : 'BEGIN');
  try {
    const result = operation();
    db.exec('COMMIT');
    return result;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
function checkIdentity(db, id) {
  requireValid(
    db.prepare('PRAGMA user_version').get().user_version === 1 &&
      db.prepare('SELECT id FROM identity').get()?.id === id
  );
}
function verifySnapshot(db, id, values) {
  checkIdentity(db, id);
  requireValid(db.prepare('PRAGMA integrity_check').get().integrity_check === 'ok');
  requireValid(db.prepare('PRAGMA foreign_key_check').all().length === 0);
  requireValid(isDeepStrictEqual(read(db), values));
}
function secureFile(path) {
  const info = lstatSync(path);
  requireValid(info.isFile() && info.uid === process.getuid() && !(info.mode & 0o077));
}
// Publish complete snapshots with no overwrite. An interruption before Chrome
// acknowledges the import can be retried against the exact same snapshot.
function migrate(dir, dbPath, id, values) {
  const backup = join(dir, 'ind-migration.sqlite');
  if (!existsSync(dbPath)) {
    const tmp = join(dir, 'ind-import-' + process.pid + '.sqlite');
    requireValid(!existsSync(tmp));
    const fresh = new DatabaseSync(tmp);
    try {
      chmodSync(tmp, 0o600);
      transaction(fresh, () => {
        fresh.exec(schema);
        fresh.prepare('INSERT INTO identity VALUES(?,?)').run(id, Date.now());
        write(fresh, values);
      });
      verifySnapshot(fresh, id, values);
    } finally {
      fresh.close();
    }
    try {
      linkSync(tmp, dbPath);
    } finally {
      unlinkSync(tmp);
    }
  }
  secureFile(dbPath);
  const db = new DatabaseSync(dbPath);
  try {
    verifySnapshot(db, id, values);
    if (!existsSync(backup)) {
      const temp = join(dir, 'ind-copy-' + process.pid + '.sqlite');
      requireValid(!existsSync(temp));
      db.prepare('VACUUM INTO ?').run(temp);
      chmodSync(temp, 0o600);
      try {
        linkSync(temp, backup);
      } finally {
        unlinkSync(temp);
      }
    }
    secureFile(backup);
    const copy = new DatabaseSync(backup, { readOnly: true });
    try {
      verifySnapshot(copy, id, values);
    } finally {
      copy.close();
    }
    const count = (table) => db.prepare('SELECT COUNT(*) AS n FROM ' + table).get().n;
    return {
      verified: true,
      companies: count('companies'),
      evidence: count('evidence'),
      sponsors: count('sponsors'),
    };
  } finally {
    db.close();
  }
}
export function database(dir, msg) {
  const path = join(dir, 'ind.sqlite');
  const { id, op } = msg;
  requireValid(typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id));
  if (op === 'migrate') return migrate(dir, path, id, msg.values);
  // Never recreate a missing database with an empty daily counter.
  secureFile(path);
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA busy_timeout=4000; PRAGMA foreign_keys=ON; PRAGMA trusted_schema=OFF');
    checkIdentity(db, id);
    if (op === 'get' || op === 'library')
      return transaction(db, () => read(db, msg.keys, op === 'library'), false);
    if (op === 'write') {
      requireValid(!Object.hasOwn(msg.values, 'aiUse'));
      return transaction(db, () => {
        write(db, msg.values, msg.remove);
        return true;
      });
    }
    if (op === 'reserve')
      return transaction(db, () => {
        const { aiPrefs: p, aiUse: u, settings } = read(db, ['aiPrefs', 'aiUse', 'settings']);
        requireValid(msg.date === new Date().toDateString());
        const used = u?.date === msg.date ? u.used : 0;
        requireValid(Number.isInteger(used) && used >= 0);
        if (
          !p?.connected ||
          !p.enabled ||
          p.error ||
          !p.model ||
          p.model !== msg.model ||
          settings?.enabled === false ||
          ![1, 5, 10, 25, 100].includes(p.cap) ||
          used >= p.cap ||
          used !== msg.used
        )
          return null;
        const aiUse = { date: msg.date, used: used + 1 };
        write(db, { aiUse });
        return aiUse;
      });
    throw Error('Unknown operation');
  } finally {
    db.close();
  }
}
