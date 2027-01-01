import type { Library, Employer, Source } from './catalogue';
import { SOURCE, displayDate, type Match, type Row, type Kind } from './common';

type Item = { id: string; name: string; key: string; company?: Employer; row?: Row };
type Collection = 'saved' | 'register';
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const query = $<HTMLInputElement>('query'),
  filter = $<HTMLSelectElement>('filter'),
  sort = $<HTMLSelectElement>('sort'),
  jump = $<HTMLInputElement>('page');
const details = $('details'),
  results = $('results'),
  workspace = $('workspace');
const narrow = matchMedia('(max-width:790px)');
const perPage = 10;
const locale = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const number = (n: number) => n.toLocaleString('en-US');
const day = (at: number) =>
  new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const normalize = (s: string) =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
const badges = { listed: 'tick', related: 'branch', possible: 'maybe', none: 'minus' };
const relations = {
  alias: 'Trading name',
  parent: 'Parent company',
  subsidiary: 'Subsidiary',
  group: 'Group company',
};
const colors = ['#19669c', '#714da1', '#087265', '#95541f', '#594db1', '#a43858'];
let collection: Collection = 'saved',
  data: Library,
  items: Record<Collection, Item[]> = { saved: [], register: [] },
  visible: Item[] = [],
  page = 0,
  active: Item | undefined,
  request = 0;
let noticeTimer = 0,
  refreshTimer = 0;
function make<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, cls = '', text = '') {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  parent.append(node);
  return node;
}
function icon(name: string) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', '#' + name);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}
function link(parent: HTMLElement, url: string, label?: string) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || u.password || u.username) return;
    const a = make(parent, 'a', '', label || u.host.replace(/^www\./, ''));
    a.href = u.href;
    a.rel = 'noopener noreferrer';
    a.target = '_blank';
    a.title = u.href;
    a.append(icon('external'));
  } catch {
    /* A malformed saved URL cannot become a link. */
  }
}
function notify(text: string) {
  $('notice').textContent = text;
  clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => ($('notice').textContent = ''), 2500);
}
function avatar(parent: HTMLElement, name: string) {
  const letters = name.match(/[\p{L}\p{N}]+/gu) || [name];
  const initials = (letters[0].slice(0, 1) + (letters[1]?.slice(0, 1) || '')).toUpperCase();
  const a = make(parent, 'span', 'avatar', initials);
  a.setAttribute('aria-hidden', 'true');
  a.style.setProperty(
    '--tone',
    colors[Array.from(name).reduce((n, c) => n + c.charCodeAt(0), 0) % colors.length]
  );
}
function status(parent: HTMLElement, match?: Match) {
  const kind = match?.kind ?? 'listed';
  const s = make(parent, 'span', 'status ' + kind, match?.label ?? 'Listed');
  s.prepend(icon(badges[kind]));
}
function group(title: string, mark: string) {
  const part = make(details, 'section');
  make(part, 'h3', 'row-title', title).prepend(icon(mark));
  return part;
}
function kvk(parent: HTMLElement, value: string) {
  const line = make(parent, 'div', 'kvk', value ? 'KVK ' + value : 'KVK not provided');
  if (!value) return;
  const copy = make(line, 'button');
  copy.title = 'Copy KVK number';
  copy.setAttribute('aria-label', 'Copy KVK ' + value);
  copy.append(icon('copy'));
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(value);
      notify('Copied KVK ' + value);
    } catch {
      notify('Select the KVK number to copy it.');
    }
  };
}
function evidence(parent: HTMLElement, source: Source, main?: Row) {
  const box = make(parent, 'div', 'source');
  const heading = make(box, 'div', 'source-title', relations[source.type] + ' · ' + day(source.at));
  if (source.used) make(heading, 'b', '', 'Match source');
  if (!source.used || source.legalName !== main?.[0]) {
    make(box, 'strong', '', source.legalName);
    if (source.kvk) kvk(box, source.kvk);
  }
  if (!source.used)
    make(
      box,
      'div',
      'reference',
      source.expired
        ? 'Expired evidence'
        : source.listed
        ? 'Legal entity on register'
        : 'No verified register entry'
    );
  link(box, source.url);
}
function showDetail() {
  details.replaceChildren();
  if (!active) {
    make(details, 'p', 'placeholder', 'Select a company to see its register details and sources.');
    return;
  }
  const { name, company, row } = active;
  const match = company?.match;
  const top = make(details, 'div', 'identity');
  avatar(top, name);
  const info = make(top, 'div');
  make(info, 'h2', '', name);
  status(info, match);
  const basis = company?.sources.find((s) => s.used);
  if (company && !basis)
    make(
      details,
      'p',
      'muted',
      'Research checked ' + day(company.at) + (company.expired ? ' · Expired' : '')
    );
  if (basis) {
    const explanation = {
      alias: 'The saved source links this trading name to the registered employer below.',
      parent: 'The parent company appears on the IND register. Confirm which entity would employ you.',
      subsidiary: 'A subsidiary appears on the IND register. Confirm which entity would employ you.',
      group:
        'A company in the same group appears on the IND register. Confirm which entity would employ you.',
    };
    make(details, 'p', '', explanation[basis.type]);
  } else if (match) make(details, 'p', '', match.why);
  const candidate = match?.kind === 'possible';
  const register = group(
    candidate
      ? 'Possible register entries'
      : match?.kind === 'related'
      ? 'Related IND sponsor'
      : 'IND work register',
    'building'
  );
  const rows = row ? [row] : match!.rows;
  for (const [legal, id] of rows) {
    const block = make(register, 'div', 'record');
    make(block, 'strong', '', legal);
    kvk(block, id);
  }
  if (!rows.length) make(register, 'p', '', 'No verified entry for this employer.');
  if (match && match.total > rows.length) {
    make(
      register,
      'p',
      'muted',
      'Showing ' + rows.length + ' of ' + number(match.total) + ' possible entries.'
    );
    const more = make(register, 'button', 'text', 'Search the full register for this name');
    more.onclick = () => switchTo('register', name);
  }
  link(register, SOURCE, 'IND work register · ' + displayDate(data.date));
  if (match?.source && !match.research) link(register, match.source, 'Company source');
  if (company) {
    const sources = group(
      'Saved evidence' + (company.sources.length ? ' (' + company.sources.length + ')' : ''),
      'link'
    );
    if (!company.sources.length) make(sources, 'p', '', 'No company source was saved for this search.');
    for (const source of company.sources) evidence(sources, source, match?.rows[0]);
  } else if (row) {
    const saved = items.saved.filter((item) => {
      const m = item.company!.match;
      return (
        (m.kind === 'listed' || m.kind === 'related') &&
        m.rows.some((r) => r[0] === row[0] && r[1] === row[1])
      );
    });
    if (saved.length) {
      const other = group('Linked saved employers', 'link');
      for (const s of saved) {
        const button = make(other, 'button', 'text', s.name + ' · ' + s.company!.match.label);
        button.append(icon('right'));
        button.onclick = () => switchTo('saved', '', s.id);
      }
    }
  }
}
function select(item: Item, focus = false) {
  active = item;
  for (const b of results.querySelectorAll('button'))
    b.setAttribute('aria-pressed', String(b.dataset.id === item.id));
  showDetail();
  if (narrow.matches && focus) {
    workspace.classList.add('open');
    $('back').focus({ preventScroll: true });
    $('panel').scrollIntoView({ block: 'start' });
  } else if (focus) {
    if ($('panel').getBoundingClientRect().top < 0) $('panel').scrollIntoView({ block: 'start' });
  }
}
function render(prefer?: string) {
  const pages = Math.ceil(visible.length / perPage);
  page = Math.max(0, Math.min(page, pages - 1));
  const from = page * perPage;
  const batch = visible.slice(from, from + perPage);
  const previous = active?.id;
  active = batch.find((e) => e.id === (prefer ?? previous)) ?? batch[0];
  results.replaceChildren();
  for (const item of batch) {
    const b = make(results, 'button', 'grid entry');
    b.dataset.id = item.id;
    b.title = item.name;
    b.setAttribute('aria-pressed', String(active === item));
    const cell = make(b, 'span', 'identity');
    avatar(cell, item.name);
    make(cell, 'span', 'name', item.name);
    status(b, item.company?.match);
    make(b, 'span', 'stamp', item.company ? day(item.company.at) : item.row![1] || '—');
    const arrow = icon('right');
    arrow.setAttribute('class', 'arrow');
    b.append(arrow);
    b.onclick = () => select(item, true);
    b.onkeydown = (e) => {
      if (narrow.matches || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      const target = e.key === 'ArrowUp' ? b.previousElementSibling : b.nextElementSibling;
      if (target instanceof HTMLButtonElement) {
        target.focus();
        target.click();
      }
    };
  }
  $('count').textContent = visible.length
    ? number(from + 1) + '–' + number(from + batch.length) + ' of ' + number(visible.length)
    : '0 results';
  $('paging').hidden = pages < 2;
  jump.value = String(page + 1);
  jump.max = String(pages || 1);
  $('pages').textContent = 'of ' + number(pages);
  $<HTMLButtonElement>('prev').disabled = page === 0;
  $<HTMLButtonElement>('next').disabled = page >= pages - 1;
  $('empty').hidden = !!batch.length;
  if (!batch.length) {
    const empty = items[collection].length === 0;
    $('empty-title').textContent = empty ? 'No saved employers yet' : 'No matching companies';
    $('empty-note').textContent = empty
      ? 'Saved employer research will appear here. You can browse the full IND register now.'
      : 'Try another name, KVK number or status.';
    $('reset').textContent = empty ? 'Browse the IND register' : 'Reset filters';
    workspace.classList.remove('open');
  }
  showDetail();
}
function apply(prefer?: string) {
  const text = normalize(query.value.replace(/^\s*kvk[\s:#-]*(?=\d)/i, ''));
  visible = items[collection].filter(
    (e) => (!text || e.key.includes(text)) && (!filter.value || e.company?.match.kind === filter.value)
  );
  // Each collection already has a stable name order, including duplicate register names.
  if (sort.value === 'za') visible.reverse();
  if (sort.value === 'old' || sort.value === 'new')
    visible.sort(
      (a, b) => ((a.company?.at ?? 0) - (b.company?.at ?? 0)) * (sort.value === 'old' ? 1 : -1)
    );
  const pos = prefer ? visible.findIndex((e) => e.id === prefer) : -1;
  page = pos < 0 ? 0 : Math.floor(pos / perPage);
  render(prefer);
}
function filters() {
  const isSaved = collection === 'saved';
  $('saved').setAttribute('aria-pressed', String(isSaved));
  $('register').setAttribute('aria-pressed', String(!isSaved));
  $('who').textContent = isSaved ? 'Employer' : 'Registered company';
  $('when').textContent = isSaved ? 'Checked' : 'KVK number';
  filter.hidden = !isSaved;
  $<HTMLOptionElement>('newest').hidden = !isSaved;
  $<HTMLOptionElement>('oldest').hidden = !isSaved;
  const old = filter.value;
  filter.replaceChildren(new Option('All statuses', ''));
  const labels: Record<Kind, string> = {
    listed: 'Employer match',
    related: 'Related',
    possible: 'Unclear',
    none: 'No match',
  };
  for (const [kind, label] of Object.entries(labels)) {
    const n = items.saved.filter((item) => item.company!.match.kind === kind).length;
    filter.add(new Option(label + ' (' + number(n) + ')', kind));
  }
  filter.value = isSaved ? old : '';
}
function switchTo(next: Collection, text = '', id?: string) {
  collection = next;
  workspace.classList.remove('open');
  query.value = text;
  filter.value = '';
  sort.value = 'az';
  filters();
  apply(id);
  if (id && active) select(active, true);
  else query.focus();
}
function flip(to: number) {
  page = to;
  render();
  if ($('results').getBoundingClientRect().top < 0) $('results').scrollIntoView({ block: 'start' });
  results.querySelector('button')?.focus({ preventScroll: true });
}
function back() {
  workspace.classList.remove('open');
  results.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus();
}
async function load(manual = false) {
  const token = ++request;
  $<HTMLButtonElement>('refresh').disabled = true;
  try {
    const next = (await chrome.runtime.sendMessage({ type: 'library' })) as Library;
    if (token !== request) return;
    if (!next?.rows?.length || !next.employers) throw Error('No library');
    data = next;
    items.saved = data.employers.map((company) => ({
      id: 's' + company.name,
      name: company.name,
      company,
      key: [
        company.name,
        ...company.match.rows.flat(),
        ...company.sources.flatMap((s) => [s.legalName, s.kvk || '']),
      ]
        .map(normalize)
        .join(' '),
    }));
    items.register = data.rows.map((row, index) => ({
      id: 'r' + index,
      name: row[0],
      row,
      key: normalize(row[0]) + ' ' + row[1],
    }));
    for (const group of [items.saved, items.register])
      group.sort((a, b) => locale.compare(a.name, b.name));
    $('saved-count').textContent = number(items.saved.length);
    $('register-count').textContent = number(items.register.length);
    $('storage').textContent = data.sqlite ? 'Local SQLite' : 'Local storage';
    $('asof').textContent = 'IND register · ' + displayDate(data.date);
    $('error').hidden = true;
    workspace.hidden = false;
    filters();
    apply(active?.id);
    if (manual) notify('Local data reloaded');
  } catch {
    if (token !== request) return;
    $('error').hidden = false;
    workspace.hidden = true;
    results.replaceChildren();
    details.replaceChildren();
  } finally {
    if (token === request) {
      $('loading').hidden = true;
      $<HTMLButtonElement>('refresh').disabled = false;
    }
  }
}
$('saved').onclick = () => switchTo('saved');
$('register').onclick = () => switchTo('register');
$('reset').onclick = () => switchTo(items[collection].length ? collection : 'register');
$('refresh').onclick = () => void load(true);
$('back').onclick = back;
$('prev').onclick = () => flip(page - 1);
$('next').onclick = () => flip(page + 1);
jump.onchange = () => flip((Math.floor(jump.valueAsNumber) || 1) - 1);
jump.onkeydown = (e) => {
  if (e.key === 'Enter') jump.blur();
};
query.oninput = () => apply();
filter.onchange = () => apply();
sort.onchange = () => apply();
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && workspace.classList.contains('open')) back();
  else if (e.key === 'Escape' && details.contains(document.activeElement)) back();
});
narrow.addEventListener('change', () => workspace.classList.remove('open'));
chrome.storage.onChanged.addListener((changes, area) => {
  if (
    area !== 'local' ||
    !(
      changes.libraryCleared ||
      changes.companyChange ||
      changes.revision ||
      changes.libraryReview ||
      Object.keys(changes).some((k) => k.startsWith('company:'))
    )
  )
    return;
  clearTimeout(refreshTimer);
  refreshTimer = window.setTimeout(() => void load(), 250);
});
void load();
