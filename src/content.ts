import { companyKey } from './names';
import { kinds, settings, type Match, type Query } from './common';
import { findCards } from './cards';
import { forgetDescriptions, languageResults } from './description';
import { mount } from './badge';

type Item = {
  detail: boolean;
  anchor: HTMLElement;
  key: string;
  badge: ReturnType<typeof mount>;
  result: Match;
};
const cards = new Map<HTMLElement, Item>();
const answers = new Map<string, Match>();
const pending = new Set<string>();
const companies = new Map<string, string>();
const stale = new Set<string>();
// Revisiting a result after local maintenance must not start a paid or plan lookup.
const localOnly = new Set<string>();
let config = settings(),
  publication = '',
  generation = 0,
  timer = 0,
  skipped = 0,
  running = false,
  failure = false;
let url = location.href;
const sheet = new CSSStyleSheet();
sheet.replaceSync(
  '[data-ind-filter-hidden]{display:none!important} [data-ind-employer]:has([data-ind-job-badge]){white-space:normal!important;overflow:visible!important;text-overflow:clip!important;-webkit-line-clamp:unset!important;flex-wrap:wrap!important}'
);
const preview = location.protocol === 'chrome-extension:' && location.pathname === '/preview.html';
let previewID: number | undefined;
if (preview)
  chrome.tabs.getCurrent().then((t) => {
    previewID = t?.id;
  });
const isJobs = () =>
  preview || /^\/(?:[a-z]{2}\/)?(?:jobs(?:\/|$)|search\/results\/jobs(?:\/|$))/i.test(location.pathname);
function forget(root: HTMLElement) {
  cards.get(root)?.badge.remove();
  root.removeAttribute('data-ind-filter-hidden');
  cards.delete(root);
}
function reset() {
  generation++;
  skipped = 0;
  pending.clear();
  companies.clear();
  stale.clear();
  localOnly.clear();
  answers.clear();
  failure = false;
  for (const root of cards.keys()) forget(root);
}
function queue() {
  if (!timer && running)
    timer = window.setTimeout(() => {
      timer = 0;
      scan();
    }, 65);
}
let retryAt = 0;
async function lookup(batch: [string, Query][], token: number, allow: boolean) {
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'lookup',
      visible: allow && document.visibilityState === 'visible',
      entries: batch.map(([, q]) => q),
    });
    if (token !== generation) return;
    if (!response?.matches || response.matches.length !== batch.length)
      throw Error('No register response');
    if (publication && publication !== response.date) {
      publication = response.date;
      reset();
      return;
    }
    publication = response.date;
    failure = false;
    batch.forEach(([key], i) => {
      if (!stale.has(key)) {
        answers.set(key, response.matches[i]);
        localOnly.delete(key);
      }
    });
  } catch {
    if (token === generation) {
      failure = true;
      retryAt = Date.now() + 8000;
      window.setTimeout(queue, 8100);
    }
  } finally {
    if (token === generation)
      batch.forEach(([key]) => {
        pending.delete(key);
        stale.delete(key);
      });
    queue();
  }
}
function scan() {
  if (!chrome.runtime?.id) {
    stop();
    return;
  }
  if (!running || !isJobs()) return;
  const { cards: fresh, skipped: excluded } = findCards();
  skipped = excluded;
  const languages = languageResults(fresh, queue);
  const alive = new Set(fresh.map((c) => c.root));
  for (const root of cards.keys()) if (!alive.has(root)) forget(root);
  const todo = new Map<string, Query>();
  for (const [i, { root, anchor, key, query, detail }] of fresh.entries()) {
    const answer = answers.get(key);
    let old = cards.get(root);
    if (
      old &&
      (old.key !== key ||
        (answer && old.result !== answer) ||
        old.anchor !== anchor ||
        !old.badge.host.isConnected ||
        !(anchor.contains(old.badge.host) || anchor.nextElementSibling === old.badge.host))
    ) {
      forget(root);
      old = undefined;
    }
    if (!answer) {
      if (!pending.has(key)) todo.set(key, query);
      continue;
    }
    if (!old) {
      old = {
        detail,
        anchor,
        key,
        badge: mount(anchor, query.name, answer, publication),
        result: answer,
      };
      cards.set(root, old);
    }
    old.badge.setLanguage(languages[i]);
    root.toggleAttribute('data-ind-filter-hidden', !detail && !config.show[old.result.kind]);
  }
  if (Date.now() >= retryAt) {
    for (const allow of [true, false]) {
      const entries = Array.from(todo).filter(([key]) => allow !== localOnly.has(key));
      for (let i = 0; i < entries.length; i += 150) {
        const batch = entries.slice(i, i + 150);
        batch.forEach(([key, q]) => {
          pending.add(key);
          if (!q.kvk) companies.set(key, companyKey(q.name));
        });
        void lookup(batch, generation, allow);
      }
    }
  }
  if (answers.size > 2500)
    for (const k of answers.keys())
      if (!fresh.some((c) => c.key === k)) {
        answers.delete(k);
        companies.delete(k);
      }
}
const observer = new MutationObserver((changes) => {
  if (location.href !== url) {
    route();
    return;
  }
  if (
    changes.some(
      (r) =>
        r.type !== 'childList' ||
        r.removedNodes.length > 0 ||
        Array.from(r.addedNodes).some(
          (n) => !(n instanceof HTMLElement && n.hasAttribute('data-ind-job-badge'))
        )
    )
  )
    queue();
});
function stop() {
  forgetDescriptions();
  running = false;
  observer.disconnect();
  clearTimeout(timer);
  timer = 0;
  reset();
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
}
function route() {
  url = location.href;
  if (!chrome.runtime?.id || !config.enabled || !isJobs()) {
    if (running) stop();
    return;
  }
  if (!running) {
    running = true;
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [
        'data-occludable-job-id',
        'componentkey',
        'data-job-id',
        'href',
        'data-component-key',
        'data-entity-urn',
        'aria-busy',
        'aria-hidden',
        'aria-expanded',
        'hidden',
        'data-kvk-number',
        'data-country-code',
        'data-job-location',
        'content',
        'data-view-name',
        'alt',
      ],
    });
  }
  queue();
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  const changed = new Set<string>(changes.companyChange?.newValue?.keys || []);
  // A name may occur on many cards or tabs. Refresh just those answers,
  // including requests that were already in flight when the result arrived.
  if (
    !preview &&
    running &&
    (changed.size || Object.keys(changes).some((k) => k.startsWith('company:') || k === 'aiRevision'))
  ) {
    for (const [key, id] of companies) {
      if (
        !changes[id] &&
        !changed.has(id) &&
        !(changes.aiRevision && (answers.get(key)?.label === 'Checking' || pending.has(key)))
      )
        continue;
      answers.delete(key);
      localOnly.add(key);
      if (pending.has(key)) stale.add(key);
      queue();
    }
  }
  if (changes.revision || changes.aiPrefs || changes.libraryCleared) {
    const previous = changes.revision ? [...answers.keys(), ...pending] : [];
    reset();
    for (const key of previous) localOnly.add(key);
    retryAt = 0;
    publication = '';
  }
  if (changes.settings) config = settings(changes.settings.newValue);
  if (changes.aiPrefs) configResearch = changes.aiPrefs.newValue?.enabled === true;
  if (changes.settings || changes.revision || changes.aiPrefs || changes.libraryCleared) route();
});
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type !== 'stats' && !(preview && msg.type === 'previewStats' && msg.id === previewID)) return;
  if (running && isJobs()) scan();
  const counts = Object.fromEntries(kinds.map((k) => [k, 0]));
  let hidden = 0,
    details = 0;
  for (const [root, item] of cards) {
    if (item.detail) {
      details++;
      continue;
    }
    counts[item.result.kind]++;
    if (root.hasAttribute('data-ind-filter-hidden')) hidden++;
  }
  reply({
    onJobs: isJobs(),
    counts,
    total: cards.size - details,
    details,
    hidden,
    skipped,
    pending: pending.size,
    failure,
  });
});
let configResearch = false;
chrome.storage.local.get(['settings', 'aiPrefs']).then((s) => {
  configResearch = s.aiPrefs?.enabled === true;
  document.addEventListener('visibilitychange', () => {
    if (
      chrome.runtime?.id &&
      configResearch &&
      !preview &&
      document.visibilityState === 'visible' &&
      isJobs()
    ) {
      reset();
      route();
    }
  });
  config = settings(s.settings);
  route();
  window.addEventListener('pageshow', route);
  window.addEventListener('popstate', route);
  // LinkedIn also uses pushState for in-place navigation from the feed.
  const interval = window.setInterval(() => {
    if (!chrome.runtime?.id) {
      clearInterval(interval);
      stop();
      return;
    }
    if (location.href !== url) route();
  }, 750);
});
