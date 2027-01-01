"use strict";
(() => {
  // src/names.ts
  var byName = (s) => s.normalize("NFKC").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  var initials = ["bv", "nv", "cv", "vof", "ua", "ag", "sa", "se", "llc", "llp", "plc"];
  var designator = [
    ...initials.map((s) => s.split("").join("\\.? ?")),
    "besloten vennootschap",
    "naamloze vennootschap",
    "vennootschap onder firma",
    "commanditaire vennootschap",
    "stichting",
    "vereniging",
    "maatschap",
    "gmbh",
    "ltd",
    "limited",
    "inc",
    "incorporated"
  ].join("|");
  var marker = "(?:(" + designator + ")\\.?|\\((" + designator + ")\\.?\\))";
  var separator = "(?: ?, ?| )";
  var leadingForm = new RegExp("^" + marker + separator);
  var trailingForm = new RegExp(separator + marker + "$");
  var aliases = /* @__PURE__ */ new Map([
    ["beslotenvennootschap", "bv"],
    ["naamlozevennootschap", "nv"],
    ["vennootschaponderfirma", "vof"],
    ["commanditairevennootschap", "cv"],
    ["limited", "ltd"],
    ["incorporated", "inc"]
  ]);
  function splitLegalForm(key, leadingOnly = false) {
    const edge = (leadingOnly ? null : trailingForm.exec(key)) ?? leadingForm.exec(key);
    if (!edge) return { core: key, form: "" };
    const token = (edge[1] || edge[2]).replace(/[. ]/g, "");
    const form = aliases.get(token) ?? token;
    let core = edge.index ? key.slice(0, edge.index) : key.slice(edge[0].length);
    if (form === "ua") core = core.replace(/^co[oö]peratie /, "");
    return /[\p{L}\p{N}]/u.test(core) ? { core, form } : { core: key, form: "" };
  }
  function companyKey(name) {
    const { core, form } = splitLegalForm(byName(name));
    const brand = core.replace(/[‐‑‒–—]/g, "-").replace(/\s*-\s*/g, "-");
    return "company:" + form + ":" + brand;
  }

  // src/register.ts
  var entities = { amp: "&", quot: '"', apos: "'", nbsp: " ", lt: "<", gt: ">" };
  function untag(cell) {
    return cell.replace(/<[^>]*>/g, " ").replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (all, key) => {
      if (key.startsWith("#"))
        return String.fromCodePoint(key[1] === "x" ? parseInt(key.slice(2), 16) : Number(key.slice(1)));
      return entities[key] ?? all;
    }).replace(/\s+/g, " ").trim();
  }
  function readRegister(html, previous) {
    const match2 = html.match(/last updated on\s+(\d{1,2} [A-Za-z]+ \d{4})/i);
    if (!match2) throw Error("Could not verify the publication date.");
    const date = (/* @__PURE__ */ new Date(match2[1] + " 12:00 UTC")).toISOString().slice(0, 10);
    const tables = html.match(/<table\b[^>]*>[\s\S]*?<\/table>/gi) || [];
    const table = tables.find(
      (s) => /<th\b[^>]*>\s*Organisation\s*<\/th>/i.test(s) && /<th\b[^>]*>\s*KVK/i.test(s)
    );
    if (!table) throw Error("Unexpected register format.");
    const rows = [];
    for (const row of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
      if (!/<td\b/i.test(row[1])) continue;
      const cells = Array.from(row[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi), (m) => untag(m[1]));
      if (cells.length !== 2) throw Error("Unexpected register columns.");
      rows.push([cells[0], cells[1]]);
    }
    return verify({ rows, date }, previous);
  }
  function verify(data, previous) {
    if (!/^\d{4}-\d\d-\d\d$/.test(data.date) || !Number.isFinite(Date.parse(data.date)) || Date.parse(data.date) > Date.now() + 864e5 || previous && data.date < previous.date)
      throw Error("Unexpected register date.");
    const rows = data.rows;
    if (!Array.isArray(rows) || rows.length < Math.max(1e4, (previous?.rows.length || 0) * 0.9) || rows.length > 6e4 || rows.some(
      (r) => !Array.isArray(r) || r.length !== 2 || typeof r[0] !== "string" || !r[0].trim() || r[0].length > 350 || typeof r[1] !== "string" || r[1] && !/^\d{8}$/.test(r[1])
    ) || new Set(rows.map((r) => r[1])).size < rows.length * 0.96)
      throw Error("Incomplete register. Previous version retained.");
    return data;
  }
  var simplify = (s) => byName(s).normalize("NFKD").replace(new RegExp("\\p{M}", "gu"), "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  function add(map, name, row) {
    const values = map.get(name);
    if (values) values.push(row);
    else map.set(name, [row]);
  }
  function result(kind, label2, why, rows = [], source) {
    return { kind, label: label2, why, total: rows.length, rows: rows.slice(0, 4), source };
  }
  var nlSuffix = /(?: ?[-–—|,] ?| +)(?:the netherlands|netherlands|nederland|nl|\((?:the netherlands|netherlands|nederland|nl)\))$/;
  var generic = /^(the|van|group|international|global|stichting|nederland|dutch|company|new|confidential|unknown|jobs|recruitment|university|de|netherlands)$/;
  var domainName = /^([\p{L}\p{N}][\p{L}\p{N}-]{1,61}[\p{L}\p{N}])\.(?:com|nl|eu|org|net|io|ai|co|co\.uk|de|be|it|fr|nu|dev|app|biz|info|tv|pro|digital|online|global)$/u;
  function domainBrand(core) {
    const name = core.match(domainName)?.[1];
    if (!name || generic.test(name) || !new RegExp("\\p{L}", "u").test(name) || name.includes("--")) return;
    return name;
  }
  function regionalBrand(key) {
    const brand = key.replace(nlSuffix, "").trim();
    if (brand === key || brand.length < 3 || generic.test(brand) || splitLegalForm(brand).form)
      return void 0;
    return brand;
  }
  var links = [
    {
      brands: ["ofiniti"],
      kvks: ["61880213"],
      label: "Subsidiary",
      why: "Ofiniti acquired Rotterdam-based Teqplay in May 2026. The listed entity is Teqplay. Confirm which company would employ you.",
      source: "https://teqplay.com/blog/ofiniti-acquires-teqplay-press-release/"
    },
    {
      brands: ["ing", "ing group"],
      kvks: ["33031431", "27193847", "33231073"],
      label: "Group listed",
      why: "The IND lists sponsors in the ING group. The name on this card does not identify the legal employer. Ask which entity would sign your contract.",
      source: "https://ing.com/binaries/content/assets/documents/annual-reports/2025-ing-bank-nv-annual-report.pdf#page=228"
    }
  ];
  function buildMatcher(reg) {
    const legalNames = /* @__PURE__ */ new Map(), qualified = /* @__PURE__ */ new Map(), domains = /* @__PURE__ */ new Map(), stem = /* @__PURE__ */ new Map(), starts = /* @__PURE__ */ new Map(), numbers = /* @__PURE__ */ new Map();
    for (const row of reg.rows) {
      const [name, id] = row;
      const key = byName(name);
      if (id) add(numbers, id, row);
      const { core, form } = splitLegalForm(key);
      add(legalNames, core, row);
      const domain = domainBrand(core);
      if (domain) add(domains, domain, row);
      if (form) add(qualified, form + "\0" + core, row);
      const b = simplify(core);
      if (b) add(stem, b, row);
      const words = b.split(" ");
      for (let i = 1; i < Math.min(words.length, 5); i++) {
        const prefix = words.slice(0, i).join(" ");
        if (prefix.length >= 3) add(starts, prefix, row);
      }
    }
    return ({ name, kvk }) => {
      const key = byName(name);
      if (kvk) {
        const rows = numbers.get(kvk);
        if (rows?.length)
          return result(
            "listed",
            "Listed",
            "The employer KVK number matches the IND work register.",
            rows
          );
        return result("none", "No match", "No entry for this KVK number. Check the legal employer.");
      }
      const { core, form } = splitLegalForm(key);
      let compatible = form ? qualified.get(form + "\0" + core) : void 0;
      if (form && !compatible) {
        const prefix = splitLegalForm(key, true);
        if (prefix.form) compatible = qualified.get(prefix.form + "\0" + prefix.core);
      }
      const matches = compatible ?? legalNames.get(key);
      if (matches?.length === 1)
        return result(
          "listed",
          "Listed",
          byName(matches[0][0]) === key ? "The advertised name matches a registered organisation." : "The full name matches one IND entry after accounting for the legal form. Confirm the employer on your contract.",
          matches
        );
      if (matches?.length)
        return {
          ...result(
            "possible",
            "Unclear",
            "Several registered employers share this name. Confirm the KVK number.",
            matches
          ),
          basis: "ambiguous"
        };
      const conflict = form && legalNames.get(core);
      if (conflict)
        return {
          ...result(
            "possible",
            "Unclear",
            "The legal form could not be verified. Confirm the employer and KVK number.",
            conflict
          ),
          basis: "conflict"
        };
      const domainRows = !form ? domains.get(key) : void 0;
      if (domainRows?.length) {
        if (domainRows.length !== 1 || !domainRows[0][1] || numbers.get(domainRows[0][1])?.length !== 1)
          return {
            ...result(
              "possible",
              "Unclear",
              "This brand does not identify a unique registered website name and KVK number.",
              domainRows
            ),
            basis: "ambiguous"
          };
        return {
          ...result(
            "listed",
            "Brand match",
            "The complete brand matches one IND entry after removing its website suffix and legal form. Check the legal employer and KVK number on your contract.",
            domainRows
          ),
          basis: "domain"
        };
      }
      const brand = !form ? regionalBrand(key) : void 0;
      const relation = links.find((x) => x.brands.includes(brand ?? key));
      if (relation) {
        const linked = relation.kvks.flatMap((id) => numbers.get(id) ?? []);
        if (linked.length) return result("related", relation.label, relation.why, linked, relation.source);
      }
      const b = simplify(core);
      const candidates = stem.get(b) || [];
      const more = !generic.test(b) && !form ? starts.get(b) || [] : [];
      const possible = [.../* @__PURE__ */ new Set([...candidates, ...more])];
      if (possible.length)
        return result(
          "possible",
          possible.length === 1 ? "Possible" : "Unclear",
          possible.length === 1 ? "A similar registered name was found. Check the legal employer and KVK number." : "Several organisations could match this brand. Verify the legal employer.",
          possible
        );
      if (brand) {
        const base = simplify(brand);
        const regional = ["nederland", "netherlands", "the netherlands", "nl"].flatMap(
          (country) => legalNames.get(brand + " " + country) ?? []
        );
        const alternatives = regional.length ? regional : legalNames.get(brand) ?? stem.get(base) ?? (!generic.test(base) && starts.get(base));
        if (alternatives && alternatives.length)
          return result(
            "possible",
            alternatives.length === 1 ? "Possible" : "Unclear",
            "The Dutch country label differs from the registered name. Check the legal employer and KVK number.",
            alternatives
          );
      }
      return result(
        "none",
        "No match",
        "No match in the local work register or saved relationships. A trading name or different employing entity may be involved."
      );
    };
  }

  // src/storage.ts
  var local = () => chrome.storage.local;
  var host = "com.ind_job_filter.research";
  var libraryKey = (k) => k.startsWith("company:") || k.startsWith("employer:");
  var bulk = (k) => k === "register" || libraryKey(k);
  var opening;
  function request(id, op, params = {}) {
    return new Promise((resolve, reject) => {
      const port = chrome.runtime.connectNative(host);
      let finished = false;
      const chunks = [];
      const timer = setTimeout(fail2, 3e4);
      function finish() {
        finished = true;
        clearTimeout(timer);
        port.disconnect();
      }
      function fail2() {
        if (finished) return;
        finish();
        reject(Error("SQLite unavailable"));
      }
      port.onDisconnect.addListener(() => {
        void chrome.runtime.lastError;
        fail2();
      });
      port.onMessage.addListener((msg) => {
        if (finished) return;
        if (typeof msg.chunk === "string") {
          chunks.push(msg.chunk);
          return;
        }
        if (!msg.ok || msg.complete !== true || !chunks.length) return fail2();
        try {
          const value = JSON.parse(chunks.join(""));
          finish();
          resolve(value);
        } catch {
          fail2();
        }
      });
      try {
        port.postMessage({ action: "database", id, op, ...params });
      } catch {
        fail2();
      }
    });
  }
  async function cleanup() {
    const store = local();
    const keys = store.getKeys ? await store.getKeys() : Object.keys(await store.get(null));
    const old = keys.filter(bulk);
    if (old.length) await store.remove(old);
    await store.remove("sqlitePending");
  }
  async function open() {
    const { sqliteStore, sqlitePending, sqliteRevoked } = await local().get([
      "sqliteStore",
      "sqlitePending",
      "sqliteRevoked"
    ]);
    if (!await chrome.permissions.contains({ permissions: ["nativeMessaging"] })) {
      if (sqliteStore || sqlitePending) throw Error("Native access unavailable");
      return null;
    }
    if (sqliteStore?.verified) {
      const mirror = await request(sqliteStore.id, "get", { keys: ["aiPrefs", "aiUse", "settings"] });
      if (sqliteRevoked) {
        if (mirror.aiPrefs) {
          mirror.aiPrefs = {
            ...mirror.aiPrefs,
            enabled: false,
            connected: false,
            error: "permission_native"
          };
          await request(sqliteStore.id, "write", { values: { aiPrefs: mirror.aiPrefs } });
        }
        await local().remove("sqliteRevoked");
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
      values.register = verify(await (await fetch(chrome.runtime.getURL("data/work.json"))).json());
    else verify(values.register);
    const result2 = await request(id, "migrate", { values });
    if (result2?.verified !== true || result2.sponsors !== values.register.rows.length || result2.companies !== Object.keys(values).filter(libraryKey).length)
      throw Error("Migration incomplete");
    const receipt = { ...result2, id };
    await local().set({ sqliteStore: receipt });
    await cleanup();
    return receipt;
  }
  function resetStorage() {
    opening = void 0;
  }
  function storageReady() {
    if (!chrome.permissions?.contains) return Promise.resolve(null);
    return opening ??= open().catch((e) => {
      opening = void 0;
      throw e;
    });
  }
  async function dbGet(keys) {
    if (!chrome.permissions?.contains) return local().get(keys);
    const db = await storageReady();
    return db ? request(db.id, "get", { keys: Array.isArray(keys) ? keys : [keys] }) : local().get(keys);
  }
  async function dbLibrary() {
    const db = await storageReady();
    if (db) return request(db.id, "library");
    const store = local();
    return store.getKeys ? store.get((await store.getKeys()).filter((k) => k === "aiUse" || libraryKey(k))) : store.get(null);
  }
  var writing = Promise.resolve();
  function serial(job) {
    const next = writing.then(job);
    writing = next.then(
      () => {
      },
      () => {
      }
    );
    return next;
  }
  async function change(values, remove) {
    const db = await storageReady();
    if (!db) {
      if (Object.keys(values).length) await local().set(values);
      if (remove.length) await local().remove(remove);
      return;
    }
    await request(db.id, "write", { values, remove });
    const mirror = Object.fromEntries(Object.entries(values).filter(([k]) => !bulk(k)));
    const keys = [...Object.keys(values), ...remove].filter(libraryKey);
    if (keys.length) mirror.companyChange = { keys, nonce: crypto.randomUUID() };
    if (Object.keys(mirror).length) await local().set(mirror);
    const removed = remove.filter((k) => !bulk(k));
    if (removed.length) await local().remove(removed);
  }
  var dbSet = (values) => serial(() => change(values, []));
  var dbRemove = (remove) => serial(() => change({}, remove));
  var reserve = (date, used, model) => serial(async () => {
    const db = await storageReady();
    const aiUse = db ? await request(db.id, "reserve", { date, used, model }) : { date, used: used + 1 };
    if (!aiUse) return false;
    await local().set({ aiUse });
    return true;
  });

  // src/companies.ts
  var day = 864e5;
  var legacy = "employer:";
  var isRecord = (key) => key.startsWith("company:") || key.startsWith(legacy);
  function current(e, now = Date.now()) {
    if (!e || !Number.isFinite(e.at) || e.at > now + day || !Array.isArray(e.hits)) return;
    if (!e.hits.length) return now - e.at < 30 * day ? e : void 0;
    const hits = e.hits.filter((h) => {
      if (!h || !["alias", "parent", "group", "subsidiary"].includes(h.type) || typeof h.legalName !== "string" || !h.legalName.trim() || typeof h.url !== "string" || !/^https:\/\/[^/]+/i.test(h.url) || h.kvk && !/^\d{8}$/.test(h.kvk))
        return false;
      const at = h.at ?? e.at;
      return Number.isFinite(at) && at <= e.at && now - at < (h.type === "alias" ? 180 : 90) * day;
    });
    if (hits.length) return { at: e.at, hits };
  }
  function combine(a, b) {
    const newer = a.at > b.at ? a : b;
    const unique = /* @__PURE__ */ new Map();
    for (const record of [a, b]) {
      for (const hit of record.hits) {
        const identity = JSON.stringify([hit.type, hit.legalName, hit.kvk, hit.url]);
        const at = hit.at ?? record.at;
        if ((unique.get(identity)?.at ?? -1) < at) unique.set(identity, { ...hit, at });
      }
    }
    return { ...newer, hits: [...unique.values()] };
  }
  var writing2 = Promise.resolve();
  function serial2(action) {
    const next = writing2.then(action);
    writing2 = next.then(
      () => {
      },
      () => {
      }
    );
    return next;
  }
  function collect(state) {
    const records = /* @__PURE__ */ new Map();
    const discard = [];
    const now = Date.now();
    for (const [key, raw] of Object.entries(state)) {
      if (!isRecord(key)) continue;
      const name = key.startsWith(legacy) ? key.slice(legacy.length) : raw?.name;
      const valid = current(raw, now);
      if (typeof name !== "string" || !name.trim() || !valid) {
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
  function sweepCompanies() {
    return serial2(async () => {
      const state = await dbLibrary();
      const { records, discard } = collect(state);
      const changes = {};
      for (const [id, record] of records) {
        const old = state[id];
        if (!old || old.at !== record.at || old.name !== record.name || JSON.stringify(old.hits) !== JSON.stringify(record.hits))
          changes[id] = record;
      }
      if (Object.keys(changes).length) await dbSet(changes);
      if (discard.length) await dbRemove(discard);
      return [...records.values()];
    });
  }
  function readCompanies() {
    return serial2(async () => {
      const state = await dbLibrary();
      return { records: [...collect(state).records.values()], use: state.aiUse };
    });
  }
  function saveCompany(name, hits, valid) {
    return serial2(async () => {
      if (!valid()) return;
      const company = { name, at: Date.now(), hits };
      await dbSet({ [companyKey(name)]: company });
    });
  }
  function clearCompanies() {
    return serial2(async () => {
      const keys = Object.keys(await dbLibrary()).filter(isRecord);
      if (keys.length) await dbRemove(keys);
      return keys.length;
    });
  }

  // src/research.ts
  var host2 = "com.ind_job_filter.research";
  var blank = { enabled: false, connected: false, error: "", model: "", models: [], cap: 5 };
  var currentDay = () => (/* @__PURE__ */ new Date()).toDateString();
  var jobs = /* @__PURE__ */ new Map();
  var active;
  var running = false;
  var changing = false;
  var epoch = 0;
  var interrupt;
  var fail = (error) => ({ ok: false, error });
  var label = {
    alias: "Name linked",
    parent: "Parent listed",
    subsidiary: "Subsidiary",
    group: "Group listed"
  };
  var description = {
    alias: "a legal name for this brand",
    parent: "a parent company",
    subsidiary: "a subsidiary",
    group: "a company in the same group"
  };
  var paused = (prefs) => !prefs.connected || !prefs.enabled || !prefs.model || !!prefs.error;
  function cleanName(name) {
    return name.length >= 2 && name.length <= 120 && new RegExp("\\p{L}", "u").test(name) && !/[\u0000-\u001f@<>]|https?:|www\.|\d{7}|^(confidential|unknown|stealth|employer|vacancy|recruiter|private company)$/i.test(
      name
    );
  }
  function invoke(action, data = {}) {
    return new Promise((resolve) => {
      const signingIn = action === "connect" || action === "connectNew";
      if (active || !chrome.runtime.connectNative)
        return resolve(fail(active ? "busy" : "permission_native"));
      let port;
      try {
        port = chrome.runtime.connectNative(host2);
      } catch {
        return resolve(fail("cannot_start"));
      }
      active = port;
      let finished = false;
      let authTab, verified = false;
      function closed(id) {
        if (id === authTab && !verified) finish(fail("denied"));
      }
      function finish(a) {
        if (finished) return;
        finished = true;
        if (authTab !== void 0) chrome.tabs.onRemoved.removeListener(closed);
        if (active === port) {
          active = void 0;
          interrupt = void 0;
        }
        port.disconnect();
        resolve(a);
      }
      interrupt = () => finish(fail("cancelled"));
      port.onDisconnect.addListener(() => {
        const reason = chrome.runtime.lastError?.message || "";
        finish(
          fail(
            /not found/i.test(reason) ? "missing" : /forbidden|denied|access/i.test(reason) ? "origin" : /exited/i.test(reason) ? "exited" : /start|launch/i.test(reason) ? "cannot_start" : /communicat/i.test(reason) ? "transport" : "helper"
          )
        );
      });
      port.onMessage.addListener((msg) => {
        if (signingIn && msg.verified === true) {
          verified = true;
        } else if (signingIn && typeof msg.authorize === "string") {
          if (!msg.authorize.startsWith("https://auth.openai.com/api/accounts/authorize?"))
            return finish(fail("identity"));
          void chrome.tabs.create({ url: msg.authorize, active: true }).then((tab) => {
            if (finished || tab.id === void 0) return;
            authTab = tab.id;
            chrome.tabs.onRemoved.addListener(closed);
          }).catch(() => finish(fail("network")));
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
  var usedToday = (counter) => counter?.date === currentDay() ? Number(counter.used) || 0 : 0;
  async function storePrefs(aiPrefs) {
    await dbSet({ aiPrefs });
    return aiPrefs;
  }
  var preference = (s) => ({ ...blank, ...s.aiPrefs });
  async function configure(msg) {
    if (msg.action === "status") {
      const state = await dbGet(["aiPrefs", "aiUse"]);
      return { prefs: preference(state), used: usedToday(state.aiUse), pending: jobs.size };
    }
    if (msg.action === "profiles") return changing ? fail("busy") : invoke("profiles");
    if (changing) return { error: "busy" };
    changing = true;
    try {
      const state = await dbGet(["aiPrefs", "aiUse"]);
      const prefs = preference(state);
      if (msg.action === "ping") return await invoke("ping");
      if (msg.action === "clear") {
        cancel();
        await storePrefs({ ...prefs, enabled: false });
        const cleared = await clearCompanies();
        await dbSet({ libraryCleared: Date.now(), libraryReview: null });
        return { cleared };
      }
      if (msg.action === "update") {
        if (!prefs.connected || !prefs.models.some((m) => m.id === msg.model) || ![1, 5, 10, 25, 100].includes(msg.cap))
          return fail("model");
        cancel();
        return await storePrefs({
          ...prefs,
          model: msg.model,
          cap: msg.cap,
          enabled: !!msg.enabled,
          error: ""
        });
      }
      if (!["connect", "connectNew", "logout", "models"].includes(msg.action))
        return fail("invalid_request");
      cancel();
      await storePrefs({ ...prefs, enabled: false, error: "" });
      const answer = await invoke(
        msg.action,
        msg.action === "connect" && Number.isSafeInteger(msg.profile) ? { profile: msg.profile } : {}
      );
      if (msg.action === "logout")
        return await storePrefs({ ...blank, error: answer.revoked ? "" : "revoke" });
      if (!answer.ok || !answer.models?.length) {
        return await storePrefs({
          ...prefs,
          enabled: false,
          connected: false,
          error: answer.error || "model"
        });
      }
      const models = answer.models;
      const model = models.find((m) => m.id === prefs.model) ?? models.find((m) => m.id === "gpt-6-luna") ?? models.find((m) => /mini|luna/i.test(m.id)) ?? models[0];
      return await storePrefs({
        model: model.id,
        models,
        enabled: true,
        connected: true,
        cap: prefs.cap,
        error: ""
      });
    } finally {
      changing = false;
    }
  }
  function registeredEntity(hit, match2) {
    const legal = match2({ name: hit.legalName });
    if (legal.kind !== "listed" || legal.basis || legal.total !== 1) return void 0;
    const row = legal.rows[0];
    if (!row[1] || hit.kvk && hit.kvk !== row[1]) return void 0;
    if (!hit.kvk && row[0].toLowerCase() !== hit.legalName.toLowerCase()) return void 0;
    return row;
  }
  function backed(local2, q, e, match2) {
    if (q.kvk || local2.kind === "listed" && !local2.basis || local2.basis === "conflict") return local2;
    const live = current(e);
    if (!live) return local2;
    const candidates = [];
    for (const hit2 of live.hits) {
      const row2 = registeredEntity(hit2, match2);
      if (!row2) continue;
      candidates.push({ hit: hit2, row: row2 });
    }
    const aliases2 = candidates.filter((c) => c.hit.type === "alias");
    const unique = new Map(aliases2.map((c) => [c.row[1], c.row]));
    if (unique.size > 1) {
      return {
        kind: "possible",
        label: "Unclear",
        basis: "ambiguous",
        why: "The research linked this employer to several registered names. Check the KVK number before relying on a match.",
        total: unique.size,
        rows: [...unique.values()].slice(0, 4)
      };
    }
    const direct = aliases2.find((c) => c.hit.kvk) ?? aliases2[0];
    if (local2.basis === "ambiguous" && (!direct || !direct.hit.kvk || !local2.rows.some((row2) => row2[1] === direct.row[1])))
      return local2;
    if (!direct && (local2.kind === "listed" || local2.kind === "related")) return local2;
    if (local2.basis === "domain" && direct && direct.row[1] !== local2.rows[0][1] && !direct.hit.kvk)
      return local2;
    const best = direct ?? candidates.find((c) => c.hit.type === "parent") ?? candidates.find((c) => c.hit.type === "subsidiary") ?? candidates.find((c) => c.hit.type === "group");
    if (!best) return local2;
    const { hit, row } = best;
    const when = new Date(hit.at ?? e.at).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
    return {
      kind: hit.type === "alias" ? "listed" : "related",
      label: label[hit.type],
      rows: [row],
      total: 1,
      source: hit.url,
      why: "ChatGPT found evidence of " + description[hit.type] + " on " + when + ". The IND lists the entity below. Verify the link and the contracting employer.",
      research: true,
      evidenceIndex: e.hits.indexOf(hit)
    };
  }
  function eligible(q, m) {
    return !q.kvk && m.basis !== "conflict" && (m.kind === "none" || m.kind === "possible") && cleanName(q.name);
  }
  function review(records, match2) {
    let listed = 0, related = 0;
    for (const record of records) {
      const query = { name: record.name };
      const result2 = backed(match2(query), query, record, match2);
      if (result2.kind === "listed") listed++;
      if (result2.kind === "related") related++;
    }
    return { total: records.length, listed, related };
  }
  async function maintainCompanies(match2, date) {
    const records = await sweepCompanies();
    const summary = review(records, match2);
    await dbSet({ libraryReview: { version: 1, date, at: Date.now(), ...summary } });
    return summary;
  }
  async function dailyResults(match2) {
    const today = currentDay();
    const { records, use } = await readCompanies();
    const saved = records.filter((r) => new Date(r.at).toDateString() === today).sort((a, b) => a.at - b.at);
    let added = 0, beyond = 0;
    const baseline = blank.cap;
    saved.forEach((record, index) => {
      const query = { name: record.name };
      const local2 = match2(query);
      if (local2.kind !== "none" && local2.kind !== "possible") return;
      if (!backed(local2, query, record, match2).research) return;
      added++;
      if (index >= baseline) beyond++;
    });
    const comparable = saved.length === usedToday(use) && saved.length > baseline && saved[baseline - 1].at < saved[baseline].at;
    return {
      saved: saved.length,
      added,
      baseline,
      beyond: comparable ? beyond : null,
      library: review(records, match2)
    };
  }
  async function research(entries, matches, match2, allow) {
    const state = await dbGet(["aiPrefs", "aiUse", ...new Set(entries.map((q) => companyKey(q.name)))]);
    const prefs = preference(state);
    const budget = prefs.cap - usedToday(state.aiUse);
    const answers = matches.map((m, i) => {
      const q = entries[i];
      if (q.kvk || m.kind === "listed" && !m.basis) return m;
      const key = companyKey(q.name), cached = current(state[key]);
      if (cached) return backed(m, q, cached, match2);
      if (!eligible(q, m) || !allow && !jobs.has(key) || changing || paused(prefs)) return m;
      if (!jobs.has(key) && jobs.size < budget) jobs.set(key, q.name);
      if (!jobs.has(key)) return m;
      return {
        ...m,
        label: "Checking",
        why: "Checking public company records with your ChatGPT plan. " + m.why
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
        const [key, name] = jobs.entries().next().value;
        const state = await dbGet(["aiPrefs", "aiUse", "settings", key]);
        const prefs = preference(state), used = usedToday(state.aiUse);
        if (token !== epoch) continue;
        if (current(state[key])) {
          jobs.delete(key);
          continue;
        }
        if (changing || paused(prefs) || used >= prefs.cap || state.settings?.enabled === false) {
          jobs.clear();
          break;
        }
        if (!await reserve(currentDay(), used, prefs.model)) {
          jobs.clear();
          break;
        }
        if (token !== epoch) continue;
        const answer = await invoke("lookup", { name, model: prefs.model });
        if (token !== epoch) continue;
        if (!answer.ok || !Array.isArray(answer.hits)) {
          jobs.clear();
          await storePrefs({ ...prefs, enabled: false, error: answer.error || "network" });
          break;
        }
        await saveCompany(name, answer.hits, () => token === epoch);
        if (token === epoch) jobs.delete(key);
      }
    } catch {
      jobs.clear();
      try {
        const p = preference(await dbGet("aiPrefs"));
        await storePrefs({ ...p, enabled: false, error: "database" });
      } catch {
      }
    } finally {
      running = false;
      await dbSet({ aiRevision: Date.now() }).catch(
        () => chrome.storage.local.set({ aiRevision: Date.now() })
      );
    }
  }
  function haltResearch() {
    if (!changing) cancel();
  }

  // src/catalogue.ts
  async function librarySnapshot(reg, match2) {
    const data = await dbLibrary();
    const employers = [];
    for (const [id, value] of Object.entries(data)) {
      if (!id.startsWith("company:") && !id.startsWith("employer:")) continue;
      const record = value;
      const name = record?.name || (id.startsWith("employer:") ? id.slice(9) : "");
      if (typeof name !== "string" || !name || !Number.isFinite(record?.at) || !Array.isArray(record.hits))
        continue;
      const q = { name };
      const result2 = backed(match2(q), q, record, match2);
      const live = current(record);
      const sources = [];
      record.hits.forEach((hit, index) => {
        const at = hit?.at ?? record.at;
        if (!current({ at, hits: [hit] }, at)) return;
        const { type, kvk, legalName, url } = hit;
        sources.push({
          type,
          kvk,
          legalName,
          url,
          at,
          expired: !live?.hits.includes(hit),
          listed: !!registeredEntity(hit, match2),
          used: result2.evidenceIndex === index
        });
      });
      sources.sort((a, b) => Number(b.used) - Number(a.used));
      employers.push({ name, at: record.at, match: result2, sources, expired: !live });
    }
    return { date: reg.date, rows: reg.rows, employers, sqlite: !!await storageReady() };
  }

  // src/common.ts
  var SOURCE = "https://ind.nl/en/public-register-recognised-sponsors/public-register-work";
  function settings(raw) {
    return {
      enabled: raw?.enabled !== false,
      show: { listed: true, related: true, possible: true, none: true, ...raw?.show || {} }
    };
  }

  // src/background.ts
  var ready;
  var match;
  var updating;
  var DAY = 864e5;
  var fallback;
  function bundledRegister() {
    return fallback ??= fetch(chrome.runtime.getURL("data/work.json")).then((r) => r.json()).then((v) => verify(v));
  }
  async function load() {
    const [bundled, local2] = await Promise.all([bundledRegister(), dbGet(["register", "libraryReview"])]);
    let current2 = bundled;
    if (local2.register) {
      try {
        current2 = verify(local2.register, bundled);
      } catch {
      }
    }
    if (local2.register && current2 === bundled) await dbSet({ register: bundled });
    match = buildMatcher(current2);
    if (local2.libraryReview?.version !== 1 || local2.libraryReview.date !== current2.date)
      await maintainCompanies(match, current2.date);
    return current2;
  }
  function get() {
    return ready ??= load().catch((e) => {
      ready = void 0;
      throw e;
    });
  }
  async function status() {
    const [reg, { lastCheck, error }] = await Promise.all([get(), dbGet(["lastCheck", "error"])]);
    return { date: reg.date, count: reg.rows.length, checked: lastCheck, error };
  }
  async function update() {
    const prev = await get();
    try {
      const response = await fetch(SOURCE, {
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(22e3)
      });
      if (!response.ok) throw Error("IND unavailable");
      const data = readRegister(await response.text(), prev);
      const same = data.date === prev.date && data.rows.length === prev.rows.length && data.rows.every(([name, kvk], i) => prev.rows[i][0] === name && prev.rows[i][1] === kvk);
      if (same) {
        await dbSet({ lastCheck: Date.now(), error: null });
        await maintainCompanies(match, prev.date);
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
        error: "Update failed. Using the last verified copy."
      });
    }
    return status();
  }
  function refresh() {
    return updating ??= update().finally(() => {
      updating = void 0;
    });
  }
  async function maintain() {
    const state = await status();
    const { libraryReview } = await dbGet("libraryReview");
    if (!libraryReview || Date.now() - libraryReview.at >= DAY * 0.9)
      await maintainCompanies(match, state.date);
    if (state.date.slice(0, 7) < (/* @__PURE__ */ new Date()).toISOString().slice(0, 7) && Date.now() - (state.checked || 0) > DAY * 0.9)
      await refresh();
  }
  async function schedule() {
    if (!await chrome.alarms.get("register"))
      await chrome.alarms.create("register", { periodInMinutes: 24 * 60, delayInMinutes: 1 });
    void maintain().catch(() => {
    });
  }
  chrome.runtime.onInstalled.addListener(schedule);
  chrome.runtime.onStartup.addListener(schedule);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.settings?.newValue?.enabled === false) haltResearch();
  });
  chrome.permissions.onAdded.addListener(({ permissions }) => {
    if (permissions?.includes("nativeMessaging")) {
      resetStorage();
      ready = void 0;
    }
  });
  chrome.permissions.onRemoved.addListener(({ permissions }) => {
    if (permissions?.includes("nativeMessaging")) {
      haltResearch();
      resetStorage();
      ready = void 0;
      void chrome.storage.local.set({ sqliteRevoked: true }).then(() => chrome.storage.local.remove("aiPrefs"));
    }
  });
  chrome.alarms.onAlarm.addListener((a) => {
    if (a.name === "register") void maintain().catch(() => {
    });
  });
  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (sender.id !== chrome.runtime.id || msg.type === "previewStats") return;
    const popup = sender.url === chrome.runtime.getURL("popup.html");
    const options = sender.url === chrome.runtime.getURL("plan.html");
    async function respond() {
      if (msg.type === "library" && sender.url === chrome.runtime.getURL("library.html")) {
        const reg = await get();
        return librarySnapshot(reg, match);
      }
      if (msg.type === "plan" && options && msg.action === "dailyResults") {
        const reg = await get();
        const receipt = await storageReady();
        return { ...await dailyResults(match), date: reg.date, sqlite: !!receipt };
      }
      if (msg.type === "plan" && options) return configure(msg);
      if (msg.type === "filters" && popup) {
        await dbSet({ settings: settings(msg.settings) });
        return { ok: true };
      }
      if (msg.type === "status" && popup) return status();
      if (msg.type === "refresh" && popup) return refresh();
      if (msg.type === "lookup" && Array.isArray(msg.entries) && msg.entries.length <= 200) {
        const active2 = await get().catch(() => null);
        const reg = active2 ?? await bundledRegister();
        const resolve = active2 ? match : buildMatcher(reg);
        const results = msg.entries.map((q) => {
          if (typeof q.name !== "string" || q.name.length > 240 || q.kvk && !/^\d{8}$/.test(q.kvk))
            throw Error("Unknown input");
          return resolve(q);
        });
        const jobs2 = /^https:\/\/(?:(?:www|nl)\.)?linkedin\.com\//.test(sender.url || "");
        if (!jobs2) return { date: reg.date, matches: results };
        if (active2) {
          try {
            const matches = await research(
              msg.entries,
              results,
              resolve,
              !!sender.tab?.active && msg.visible === true
            );
            return { date: reg.date, matches };
          } catch {
          }
        }
        return {
          date: reg.date,
          matches: results.map((m) => ({
            ...m,
            why: "SQLite unavailable. Showing register results only. " + m.why
          }))
        };
      }
      throw Error("Unknown action");
    }
    respond().then(reply, () => reply({ failed: true, error: "database" }));
    return true;
  });
})();
