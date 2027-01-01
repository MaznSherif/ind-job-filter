"use strict";
(() => {
  // src/common.ts
  var SOURCE = "https://ind.nl/en/public-register-recognised-sponsors/public-register-work";
  var kinds = ["listed", "related", "possible", "none"];
  function settings(raw) {
    return {
      enabled: raw?.enabled !== false,
      show: { listed: true, related: true, possible: true, none: true, ...raw?.show || {} }
    };
  }
  function displayDate(iso) {
    return (/* @__PURE__ */ new Date(iso + "T12:00:00Z")).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC"
    });
  }

  // src/popup.ts
  var el = (id) => document.getElementById(id);
  var enabled = el("enabled");
  var checks = Array.from(document.querySelectorAll("#filters input"));
  var checkNow = el("refresh");
  el("source").href = SOURCE;
  var prefs = settings();
  var tab;
  function draw() {
    enabled.checked = prefs.enabled;
    for (const box of checks) box.checked = prefs.show[box.value];
  }
  async function stats() {
    let response;
    if (tab != null)
      try {
        response = await chrome.tabs.sendMessage(tab, { type: "stats" });
      } catch {
      }
    if (!response && tab != null)
      try {
        response = await chrome.runtime.sendMessage({ type: "previewStats", id: tab });
      } catch {
      }
    const valid = response?.onJobs && prefs.enabled;
    for (const k of kinds) el(k).textContent = valid ? String(response.counts[k]) : "\u2013";
    el("status").textContent = !prefs.enabled ? "Badges paused \xB7 All jobs visible" : !response?.onJobs ? "Open LinkedIn Jobs or reload an existing Jobs tab." : response.failure ? "Register unavailable. Retrying locally\u2026" : response.pending ? "Checking employers\u2026" : !response.total && response.details ? "Showing the selected employer. Filters apply to list results." : !response.total && response.skipped ? "No confirmed Dutch locations \xB7 " + response.skipped + " skipped" : !response.total ? "No job cards detected. Open a jobs search or reload." : response.total - response.hidden + " of " + response.total + " NL jobs shown \xB7 " + (response.skipped ? response.skipped + " skipped" + (response.hidden ? " \xB7 " + response.hidden + " hidden" : "") : response.hidden + " hidden");
  }
  async function save() {
    draw();
    const result = await chrome.runtime.sendMessage({ type: "filters", settings: prefs });
    if (!result?.ok) {
      prefs = settings((await chrome.storage.local.get("settings")).settings);
      draw();
      el("update").textContent = "Could not save filters. Check the Mac helper.";
    }
    setTimeout(stats, 130);
  }
  async function register(refresh = false) {
    checkNow.disabled = true;
    if (refresh) el("update").textContent = "Checking ind.nl for a newer register\u2026";
    try {
      const response = await chrome.runtime.sendMessage({ type: refresh ? "refresh" : "status" });
      if (!response.date) throw Error();
      el("version").textContent = response.count.toLocaleString("en-US") + " entries \xB7 " + displayDate(response.date);
      el("update").textContent = response.error || (refresh ? "Register checked successfully." : Date.now() - Date.parse(response.date) > 45 * 864e5 ? "This register is more than 45 days old." : "");
    } catch {
      el("update").textContent = "Register unavailable. Reload the extension.";
    } finally {
      checkNow.disabled = false;
    }
  }
  async function start() {
    const planState = (p) => {
      el("plan-state").textContent = p?.error ? "Paused" : p?.enabled ? "Using ChatGPT plan" : p?.connected ? "Paused" : "Local only";
    };
    planState((await chrome.storage.local.get("aiPrefs")).aiPrefs);
    chrome.storage.onChanged.addListener((c) => {
      if (c.aiPrefs) planState(c.aiPrefs.newValue);
    });
    prefs = settings((await chrome.storage.local.get("settings")).settings);
    draw();
    tab = (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id;
    enabled.addEventListener("change", () => {
      prefs.enabled = enabled.checked;
      void save();
    });
    for (const box of checks)
      box.addEventListener("change", () => {
        prefs.show[box.value] = box.checked;
        void save();
      });
    el("reset").addEventListener("click", () => {
      prefs.show = settings().show;
      void save();
    });
    checkNow.addEventListener("click", () => void register(true));
    void register();
    void stats();
    window.setInterval(stats, 1e3);
  }
  void start();
})();
