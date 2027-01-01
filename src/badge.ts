import { SOURCE, displayDate, type Match } from './common';
import { labels, type Language } from './language';
const sheet = new CSSStyleSheet();
sheet.replaceSync(`
:host{all:initial!important;display:inline!important;position:relative!important;vertical-align:middle!important;margin:1px 0 2px 6px!important;z-index:3!important;line-height:normal!important;color-scheme:light dark!important}
*{box-sizing:border-box;letter-spacing:normal;white-space:normal;text-align:left;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif}
button{cursor:pointer;border:0}
.badge,.language{display:inline-flex;align-items:center;padding:3px 6px 3px 5px;gap:4px;min-height:20px;border-radius:6px;white-space:nowrap;font-size:11.5px;font-weight:650;line-height:15px;vertical-align:middle;background:var(--bg);color:var(--ink);box-shadow:inset 0 0 0 .7px color-mix(in srgb,var(--ink) 20%,transparent)}
.language:hover,.language[aria-expanded=true],.badge:hover,.badge[aria-expanded=true]{box-shadow:inset 0 0 0 1px currentColor}
button:focus-visible,a:focus-visible{outline:2px solid #187bd1;outline-offset:2px}
.listed{--bg:#10723e;--ink:#ffffff}
.related{--bg:#cdf5ea;--ink:#006052}
.possible{--bg:#fff1d1;--ink:#804b05}
.checking{--bg:#e4effe;--ink:#215793}
.none{--bg:#edf0f3;--ink:#495866}
.symbol{font:700 13px/13px system-ui}
.language{margin-left:4px;gap:4px}
.language svg{width:13px;height:13px;flex:none}
.required{--bg:#ffebe4;--ink:#933319}
@media(prefers-color-scheme:dark){.required{--bg:#5e2c1d;--ink:#ffcfbe}}
.panel,.language-panel{position:fixed;inset:auto;margin:0;width:min(330px,calc(100vw - 20px));max-height:calc(100vh - 20px);padding:16px;border:1px solid #d4dce1;border-radius:14px;background:#fff;color:#182b39;box-shadow:0 8px 40px #132e4f29;font-size:13px;line-height:1.46;overflow-wrap:anywhere}
.head{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.title{font-size:16px;font-weight:650;line-height:1.3}
.close{background:transparent;color:inherit;font-size:20px;line-height:24px;border-radius:5px;padding:1px 7px}
.close:hover{background:var(--bg)}
.reason{margin:7px 0 10px}
.row{padding:8px 0;border-top:1px solid #80909f44}
.small{color:#566875;font-size:12px;line-height:1.45}
.tag{font-size:11.5px;font-weight:650;background:var(--bg);color:var(--ink);padding:4px 7px;border-radius:6px}
a{color:#115b9c;text-decoration:underline;text-underline-offset:2px}
.foot{padding-top:11px;border-top:1px solid #80909f44}
@media(prefers-color-scheme:dark){.listed{--bg:#69e49a;--ink:#0b3620}.related{--bg:#114f48;--ink:#a1fcdf}.possible{--bg:#563a14;--ink:#ffdc99}.checking{--bg:#193f63;--ink:#c0dfff}.none{--bg:#3b4651;--ink:#e1e6ea}.panel,.language-panel{background:#1e272f;color:#f1f4f6;border-color:#52616d}.small{color:#bbcad8}a{color:#9aceff}}
`);
function make<K extends keyof HTMLElementTagNameMap>(
  parent: ParentNode,
  tag: K,
  cls: string,
  value?: string
) {
  const el = document.createElement(tag);
  el.className = cls;
  if (value !== undefined) el.textContent = value;
  parent.appendChild(el);
  return el;
}
export function mount(anchor: HTMLElement, name: string, m: Match, date: string) {
  const host = document.createElement('span');
  host.dataset.indJobBadge = m.kind;
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.adoptedStyleSheets = [sheet];
  const checking = m.label === 'Checking';
  const wrap = make(shadow, 'span', checking ? 'checking' : m.kind);
  const trigger = make(wrap, 'button', 'badge');
  trigger.type = 'button';
  trigger.setAttribute('aria-label', name + ' · IND ' + m.label + '. Show register details');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', 'ind-evidence');
  make(
    trigger,
    'span',
    'symbol',
    checking ? '…' : { listed: '✓', possible: '?', related: '↳', none: '–' }[m.kind]
  ).setAttribute('aria-hidden', 'true');
  trigger.append('IND · ' + m.label);
  const box = make(wrap, 'section', 'panel');
  box.id = 'ind-evidence';
  box.popover = 'auto';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'IND register details for ' + name);
  const head = make(box, 'div', 'head');
  make(head, 'span', 'tag', 'IND · ' + m.label);
  const close = make(head, 'button', 'close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close');
  make(box, 'div', 'title', name);
  make(box, 'div', 'reason', m.why);
  for (const [title, kvk] of m.rows) {
    const row = make(box, 'div', 'row');
    make(row, 'strong', '', title);
    make(row, 'div', 'small', kvk ? 'KVK ' + kvk : 'KVK unavailable');
  }
  if (m.total > m.rows.length)
    make(box, 'div', 'small row', '+' + (m.total - m.rows.length) + ' other possible entries');
  const foot = make(box, 'div', 'foot small');
  foot.append('Recognition does not guarantee sponsorship for this vacancy.');
  const sourceLine = make(foot, 'div', 'reason');
  const link = (text: string, href: string) => {
    const a = make(sourceLine, 'a', '', text);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  };
  link('IND work register', SOURCE);
  sourceLine.append(' · ' + displayDate(date));
  if (m.source) {
    sourceLine.append(document.createElement('br'));
    link(m.research ? 'Review source · ' + new URL(m.source).hostname : 'Company source', m.source);
  }
  const releaseEmployer = panel(host, trigger, box, close);
  const language = make(shadow, 'span', '');
  const button = make(language, 'button', 'language');
  button.type = 'button';
  button.setAttribute('aria-controls', 'language-details');
  button.setAttribute('aria-expanded', 'false');
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(icon.namespaceURI, 'path');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('d', 'M2 5h12M8 2v3M12 5c-1 6-5 10-10 12M5 9c1 2 3 4 6 6m1 6 5-12 5 12m-8-4h6');
  icon.appendChild(path);
  button.append(icon);
  const caption = make(button, 'span', '');
  const details = make(language, 'section', 'language-panel');
  details.id = 'language-details';
  details.popover = 'auto';
  details.setAttribute('role', 'dialog');
  details.setAttribute('aria-label', 'Language requirements for ' + name);
  const top = make(details, 'div', 'head');
  const tag = make(top, 'span', 'tag');
  const dismiss = make(top, 'button', 'close', '×');
  dismiss.type = 'button';
  dismiss.setAttribute('aria-label', 'Close');
  make(details, 'div', 'title', name);
  const body = make(details, 'div', '');
  const releaseLanguage = panel(host, button, details, dismiss);
  let last = '';
  function setLanguage(result: Language) {
    const fingerprint = JSON.stringify(result);
    if (last === fingerprint) return;
    last = fingerprint;
    const [label, why] = labels[result.kind];
    language.className =
      result.kind === 'english'
        ? 'related'
        : result.kind === 'required'
        ? 'required'
        : result.kind === 'review'
        ? 'possible'
        : result.kind === 'optional'
        ? 'checking'
        : 'none';
    caption.textContent = tag.textContent = label;
    button.title = why;
    button.setAttribute('aria-label', name + ' · Language: ' + label + '. Show language details');
    body.replaceChildren();
    make(body, 'div', 'reason', why);
    for (const quote of result.evidence) make(body, 'div', 'row', '“' + quote + '”');
    if (result.kind !== 'unchecked')
      make(
        body,
        'div',
        'foot small',
        result.partial
          ? 'Based on the job title or snippet. Select the posting to check the description.'
          : 'Checked locally against the loaded job text. Expand the description to include any missing details.'
      );
  }
  for (const event of [
    'click',
    'pointerdown',
    'pointerup',
    'mousedown',
    'mouseup',
    'keydown',
    'keyup',
    'touchstart',
    'touchend',
  ]) {
    host.addEventListener(event, (e) => e.stopPropagation());
  }
  // Avoid placing a button inside an employer link.
  if (anchor.matches('a,button')) anchor.after(host);
  else anchor.append(host);
  anchor.setAttribute('data-ind-employer', '');
  return {
    host,
    setLanguage,
    remove() {
      releaseEmployer();
      releaseLanguage();
      host.remove();
      anchor.removeAttribute('data-ind-employer');
    },
  };
}

function panel(
  host: HTMLElement,
  trigger: HTMLButtonElement,
  box: HTMLElement,
  close: HTMLButtonElement
) {
  const hide = () => {
    if (box.matches(':popover-open')) box.hidePopover();
  };
  function position() {
    const rect = trigger.getBoundingClientRect(),
      w = box.offsetWidth,
      h = box.offsetHeight;
    if (rect.bottom < 0 || rect.top > innerHeight || !rect.width) return hide();
    box.style.left = Math.max(10, Math.min(innerWidth - w - 10, rect.left)) + 'px';
    const below = rect.bottom + 7;
    box.style.top =
      Math.max(
        10,
        Math.min(innerHeight - h - 10, below + h < innerHeight - 10 ? below : rect.top - h - 7)
      ) + 'px';
  }
  trigger.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (box.matches(':popover-open')) {
      hide();
      return;
    }
    box.showPopover();
    position();
    trigger.setAttribute('aria-expanded', 'true');
    close.focus({ preventScroll: true });
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', position);
  });
  function onScroll(e: Event) {
    if (e.composedPath().includes(box) || e.target === host) return;
    if (e.target === document || (e.target instanceof Element && e.target.contains(host))) hide();
  }
  function detach() {
    trigger.setAttribute('aria-expanded', 'false');
    window.removeEventListener('scroll', onScroll, true);
    window.removeEventListener('resize', position);
  }
  box.addEventListener('beforetoggle', (e) => {
    if ((e as ToggleEvent).newState === 'closed') detach();
  });
  close.addEventListener('click', (e) => {
    e.preventDefault();
    hide();
    trigger.focus({ preventScroll: true });
  });

  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      hide();
      trigger.focus({ preventScroll: true });
    }
  });
  return () => {
    hide();
    detach();
  };
}
