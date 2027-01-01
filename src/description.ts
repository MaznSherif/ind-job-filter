import { CARD, type Card } from './cards';
import { assess, unchecked, type Language } from './language';

const descriptionFields = [
  '#job-details',
  '.jobs-description__content',
  '.jobs-description-content__text',
  '.show-more-less-html__markup',
  '.description__text',
  '.jobs-box__html-content',
  '[data-testid="job-description"]',
  '[data-view-name="job-description"]',
  '[data-job-description]',
].join(',');
const cardFields = [
  descriptionFields,
  '.job-card-container__description',
  '.job-card-list__description',
  '.job-search-card__snippet',
  '[data-testid="job-snippet"]',
  '[data-job-snippet]',
  '.job-card-container__snippet',
  '[data-testid="job-card-description"]',
].join(',');
const titleFields =
  'a[href*="/jobs/view/"],h3,.job-card-list__title,.job-card-container__link,[data-testid="job-title"]';
const ids =
  '[data-job-id],[data-occludable-job-id],[componentkey^="job-card-component-ref-"],[data-component-key^="job-card-component-ref-"],[data-entity-urn*="jobPosting"],a[href*="/jobs/view/"]';
const valid = (s: string | null | undefined) => s?.match(/^\d+$/)?.[0];
const jobLink = (href: string | null) => href?.match(/\/jobs\/view\/(?:[^/?#]*-)?(\d+)(?=[/?#]|$)/)?.[1];
function idOf(el: Element) {
  return (
    valid(el.getAttribute('data-job-id')) ??
    valid(el.getAttribute('data-occludable-job-id')) ??
    (el.getAttribute('componentkey') || el.getAttribute('data-component-key'))?.match(
      /^job-card-component-ref-(\d+)$/
    )?.[1] ??
    el.getAttribute('data-entity-urn')?.match(/jobPosting:(\d+)$/)?.[1] ??
    jobLink(el.getAttribute('href'))
  );
}
function cardNumber(c: Card) {
  if (c.detail) return detailId(c.anchor);
  const candidates = [c.root, ...c.root.querySelectorAll(ids)].map(idOf).filter(Boolean);
  return new Set(candidates).size === 1 ? candidates[0] : undefined;
}
function detailId(section: Element) {
  // Require an ID in the detail pane. The address bar can change before the text does.
  const url = new URL(location.href);
  const current = valid(url.searchParams.get('currentJobId')) ?? jobLink(url.pathname);
  let id: string | undefined;
  for (
    let parent: Element | null = section;
    parent && parent !== document.body;
    parent = parent.parentElement
  ) {
    id = idOf(parent);
    if (id) break;
    const links = [...parent.querySelectorAll('a[href*="/jobs/view/"]')].filter(
      (a) => !a.closest(CARD) && !a.closest('[hidden],[aria-hidden="true"]')
    );
    const unique = new Set(links.map(idOf).filter(Boolean));
    if (unique.size > 1) return;
    if (unique.size === 1) {
      id = [...unique][0];
      break;
    }
  }
  if (!id && jobLink(url.pathname)) id = jobLink(url.pathname);
  return id && (!current || current === id) ? id : undefined;
}
function plain(node: Element) {
  const copy = node.cloneNode(true) as HTMLElement;
  copy
    .querySelectorAll(
      'script,style,button,svg,[hidden],[aria-hidden="true"],.visually-hidden,.sr-only,[data-ind-job-badge]'
    )
    .forEach((e) => e.remove());
  copy.querySelectorAll('br,p,li,div,h1,h2,h3,h4,section').forEach((e) => e.after('\n'));
  return (copy.textContent || '').replace(/[\u200b-\u200f\ufeff]/g, '').trim();
}
function currentDescription() {
  const headings = [...document.querySelectorAll('h2,h3,[role="heading"]')].filter((h) =>
    /^(?:about (?:the|this) job|over (?:de|deze) (?:vacature|functie)|vacaturetekst|functiebeschrijving|job description)$/i.test(
      h.textContent?.trim() || ''
    )
  );
  const sections = [
    ...document.querySelectorAll(descriptionFields),
    ...headings.map((h) => {
      let p = h.parentElement;
      if (p && p.textContent?.trim() === h.textContent?.trim()) p = p.parentElement;
      return p;
    }),
  ];
  for (const el of sections) {
    if (
      !el ||
      el.closest(CARD + ', [hidden],[aria-hidden="true"],[aria-busy="true"]') ||
      el.querySelector(CARD) ||
      !el.getClientRects().length
    )
      continue;
    const id = detailId(el);
    if (!id) continue;
    const text = plain(el)
      .replace(
        /^(?:about (?:the|this) job|over (?:de|deze) (?:vacature|functie)|vacaturetekst|functiebeschrijving|job description)\s*/i,
        ''
      )
      .trim();
    if (text) return { id, text, el };
  }
}
function cardSignal(card: Card) {
  if (card.detail) return unchecked;
  const snippets = [...card.root.querySelectorAll(cardFields)].filter(
    (el) => !el.closest('[hidden],[aria-hidden="true"]')
  );
  const title = card.root.querySelector(titleFields) ?? card.root.querySelector('p');
  const lines = snippets.map(plain);
  if (title && !title.contains(card.anchor)) lines.unshift(plain(title));
  return assess(
    lines.join('\n'),
    snippets.some((el) => el.matches(descriptionFields) && !!plain(el))
  );
}
// Retain only results and short quotes for this tab. Never key by employer alone.
const read = new Map<string, Language>();
let prior: { id: string; text: string; el: Element } | undefined;
let scheduled = 0;
export function forgetDescriptions() {
  clearTimeout(scheduled);
  scheduled = 0;
  prior = undefined;
  lastResult = undefined;
  read.clear();
}
export function languageResults(cards: Card[], queue: () => void) {
  const selected = currentDescription();
  const numbers = cards.map(cardNumber);
  if (selected && numbers.includes(selected.id)) {
    // Wait through route changes. Never bind an old description to a different
    // ID when LinkedIn recycles the same element and updates the header first.
    if (prior?.el === selected.el && prior.text === selected.text && prior.id !== selected.id) {
      clearTimeout(scheduled);
      scheduled = 0;
    } else if (prior?.id !== selected.id || prior.text !== selected.text || prior.el !== selected.el) {
      prior = selected;
      lastResult = undefined;
      clearTimeout(scheduled);
      scheduled = window.setTimeout(() => {
        scheduled = 0;
        queue();
      }, 240);
    } else if (!scheduled) {
      if (!lastResult) {
        lastResult = assess(selected.text);
        read.set(selected.id, lastResult);
        if (read.size > 350) read.delete(read.keys().next().value!);
      }
    }
  }
  return cards.map((card, i) => {
    const inline = cardSignal(card),
      id = numbers[i],
      full = id ? read.get(id) : undefined;
    if (!full || !inline.evidence.length) return full || inline;
    // A title can state a hard requirement even when the body is silent.
    if (
      (inline.kind === 'required' && ['english', 'optional'].includes(full.kind)) ||
      (full.kind === 'required' && ['english', 'optional'].includes(inline.kind))
    ) {
      return { kind: 'review' as const, evidence: [...full.evidence, ...inline.evidence].slice(0, 4) };
    }
    if (
      (inline.kind === 'required' && full.kind !== 'review' && full.kind !== 'required') ||
      full.kind === 'silent'
    )
      return inline;
    return full;
  });
}
let lastResult: Language | undefined;
