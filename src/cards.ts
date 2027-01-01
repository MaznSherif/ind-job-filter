import type { Query } from './common';
import { dutchLocation } from './locations';
const COMPONENT = [
  '[data-view-name="job-card"]',
  '[data-view-name="jobs-search-job-card"]',
  '[data-view-name="job-search-job-card"]',
  '[componentkey^="job-card-component-ref-"]',
  '[data-component-key^="job-card-component-ref-"]',
  '[data-testid="job-card"]',
  '[data-testid="job-list-item"]',
].join(',');
export const CARD = [
  COMPONENT,
  '[data-occludable-job-id]',
  'li.scaffold-layout__list-item[data-job-id]',
  '.job-card-container',
  '.job-card-job-posting-card-wrapper',
  '.job-card-list',
  '.jobs-search-results-list__list-item',
  '.jobs-search-results__list-item',
  '.base-card.job-search-card',
  '.base-search-card[data-entity-urn*="jobPosting"]',
  '.job-search-card',
  '.job-search-card--active',
  '.jobs-search__results-list > li',
  '.reusable-search__result-container:has(a[href*="/jobs/view/"])',
].join(',');
const COMPANY = [
  '.job-card-container__primary-description',
  '.job-card-container__company-name',
  '.job-card-list__company-name',
  '.job-card-search__company-name',
  '.job-card__company-name',
  '.base-search-card__subtitle',
  '.artdeco-entity-lockup__subtitle',
  '.entity-result__primary-subtitle',
  '[data-test-job-card-company-name]',
  '[data-testid="job-card-company-name"]',
  '[data-testid="company-name"]',
  '[data-view-name="job-card-company-name"]',
  '.job-card-container__company-link',
  'a[href*="/company/"]',
].join(',');
const SINGLE = [
  '.job-details-jobs-unified-top-card__company-name',
  '.jobs-unified-top-card__company-name',
  '.topcard__org-name-link',
  '.jobs-details-top-card__company-url',
  '[data-view-name="job-details-company-name"]',
  '[data-testid="job-details-company-name"]',
].join(',');
function clean(text: string | null | undefined) {
  return (text || '')
    .replace(/[\u200b-\u200f\ufeff]/g, '')
    .trim()
    .replace(/\s+/g, ' ');
}
function textOf(el: Element) {
  if (!el.childElementCount) return clean(el.textContent);
  const copy = el.cloneNode(true) as Element;
  copy
    .querySelectorAll('.visually-hidden,.sr-only,[hidden],svg,button,[data-ind-job-badge]')
    .forEach((n) => n.remove());
  return clean(copy.textContent);
}
function valid(s: string) {
  return (
    !!s &&
    s.length <= 240 &&
    !/^(?:promoted|viewed|saved|easy apply|reposted|sponsored|hybrid|on-site|remote|solliciteer|actively recruiting|jobs?|full-time|part-time|\d+ (?:hours?|days?|weeks?|months?|minutes?) ago)$/i.test(
      s
    )
  );
}
const isLocation = (s: string) =>
  /(?:,\s*(?:Netherlands|Nederland|North Holland|South Holland|Noord-Holland|Zuid-Holland)|\((?:Hybrid|Remote|On[- ]site|Hybride|Op locatie|Op afstand)\)|^(?:Netherlands|Nederland|Amsterdam|Rotterdam|Eindhoven|Utrecht|The Hague|Den Haag)$)/i.test(
    s
  );
function employer(s: string) {
  const parts = s.split(/\s+[·•]\s+/);
  return parts.length > 1 && parts.slice(1).some((p) => isLocation(p) || dutchLocation(p))
    ? parts[0].trim()
    : s;
}
function company(root: HTMLElement): [HTMLElement, string] | undefined {
  const explicit = Array.from(root.querySelectorAll<HTMLElement>(COMPANY));
  // Ignore logo-only links. Prefer a labelled subtitle to unrelated company links.
  for (const node of explicit.sort((a, b) => Number(a.matches('a')) - Number(b.matches('a')))) {
    const child = node.querySelector<HTMLElement>('a[href*="/company/"],[dir="ltr"],[dir="auto"]');
    const name = employer((child && textOf(child)) || textOf(node));
    if (valid(name)) return [node, name];
  }
  // LinkedIn's component-based layout uses generated CSS classes.
  const lines = Array.from(root.querySelectorAll<HTMLElement>('p,[dir="ltr"],[dir="auto"],span')).filter(
    (el) => !el.closest('button,svg,[hidden],.visually-hidden') && !el.matches('[data-ind-job-badge]')
  );
  const logos = root.querySelectorAll('img[alt],figure[aria-label],[role="img"][aria-label]');
  for (const img of logos) {
    const alt = clean(img.getAttribute('alt') || img.getAttribute('aria-label'));
    const logo = alt
      .replace(/^(?:(?:company )?logo (?:of|for|van)(?:,)?\s*|(?:bedrijfs)?logo[: ]+)/i, '')
      .replace(/(?:['’]s)? (?:company )?logo\.?$/i, '')
      .replace(/\.$/, '');
    if (!valid(logo)) continue;
    const line = lines.find(
      (el) => employer(clean(el.textContent)).replace(/\.$/, '').toLowerCase() === logo.toLowerCase()
    );
    if (line) return [line, employer(clean(line.textContent))];
  }
  if (root.matches(COMPONENT) || root.querySelector(COMPONENT)) {
    const ps = lines.filter((el) => el.matches('p') && textOf(el));
    const title = root.querySelector('a[href*="/jobs/view/"],[role=heading],h2,h3,strong');
    const first = ps[0];
    if (!first) return;
    const separate =
      title &&
      !first.contains(title) &&
      !title.contains(first) &&
      !!(title.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING);
    const i = separate ? 0 : 1;
    const candidate = ps[i],
      location = ps[i + 1];
    if (!candidate) return;
    const line = textOf(candidate),
      name = employer(line);
    const hasHeading =
      title &&
      (first.contains(title) || title.contains(first) || textOf(first) === textOf(title) || separate);
    const hasLocation = location && isLocation(textOf(location));
    // Component cards can use only a town for the third line. Confirm the first line
    // against the card's dismissal label before treating the middle line as an employer.
    const dismissal = clean(
      root.querySelector('button[aria-label^="Dismiss "]')?.getAttribute('aria-label')
    );
    const expected = dismissal.match(/^Dismiss (.+) job$/i)?.[1].toLowerCase();
    const matchesTitle = (node: Element) =>
      textOf(node)
        .replace(/\s*\(Verified job\)$/i, '')
        .trim()
        .toLowerCase() === expected;
    // LinkedIn may wrap the accessible and visual copies in separate spans.
    // Compare complete title strings instead of matching a substring.
    const hasTitleLabel =
      i === 1 &&
      location &&
      valid(textOf(location)) &&
      expected &&
      (matchesTitle(first) || Array.from(first.children).some(matchesTitle));
    if (
      (hasLocation || hasTitleLabel || name !== line || (hasHeading && location)) &&
      valid(name) &&
      !/[·]|\b(?:geleden|ago)\b|,\s*(Netherlands|Nederland)$/i.test(name)
    )
      return [candidate, name];
  }
}
const LOCATION = [
  '[data-job-location]',
  '[data-testid="job-location"]',
  '[data-test-job-location]',
  '[data-view-name="job-location"]',
  '[itemprop="jobLocation"]',
  '.job-card-container__location',
  '.job-card-list__location',
  '.job-search-card__location',
  '.job-card__location',
  '.job-card-container__metadata-item',
  '.artdeco-entity-lockup__caption',
  '.job-card-container__metadata-wrapper',
  '.entity-result__secondary-subtitle',
  '.job-details-jobs-unified-top-card__primary-description-container',
  '.jobs-unified-top-card__primary-description',
  '.jobs-unified-top-card__bullet',
  '.topcard__flavor--bullet',
].join(',');
const TOP =
  '.job-details-jobs-unified-top-card__container--two-pane,.job-details-jobs-unified-top-card,.jobs-unified-top-card,.top-card-layout,.job-details-jobs-unified-top-card__container,[data-view-name="job-details"],[data-testid="job-details"]';
function here(root: HTMLElement, anchor: HTMLElement, detail = false): boolean {
  const field = root.querySelector<HTMLElement>(LOCATION);
  const code =
    root.getAttribute('data-country-code') ||
    field?.getAttribute('data-country-code') ||
    field?.querySelector('[itemprop="addressCountry"]')?.getAttribute('content');
  if (code) return dutchLocation(code);
  const explicit =
    root.getAttribute('data-job-location') ||
    field?.getAttribute('data-job-location') ||
    (field && textOf(field));
  if (explicit) return dutchLocation(explicit);
  // Some cards put the employer and city on the same line. Only consider the
  // location segment, never the words in the employer's name.
  const inline = textOf(anchor).split(/\s+[·•]\s+/)[1];
  if (inline) return dutchLocation(inline);
  if (detail) return false;
  // Limit the fallback to the next visible line after the employer. Do not
  // scan an entire card for a place name (e.g. in a connection or title).
  for (const el of root.querySelectorAll('p,small,span,li,[dir="ltr"],[dir="auto"]')) {
    if (
      anchor.contains(el) ||
      el.contains(anchor) ||
      !(anchor.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) ||
      el.closest('button,svg,[hidden],.visually-hidden,.sr-only,[data-ind-job-badge]')
    )
      continue;
    const line = textOf(el);
    if (line) return dutchLocation(line);
  }
  return false;
}
export type Card = {
  root: HTMLElement;
  anchor: HTMLElement;
  query: Query;
  key: string;
  detail: boolean;
};
export function findCards(): { cards: Card[]; skipped: number } {
  const found: Card[] = [];
  let skipped = 0;
  const covered = new Set<HTMLElement>();
  for (const el of document.querySelectorAll<HTMLElement>(CARD)) {
    let ancestor = el.parentElement;
    while (ancestor && !covered.has(ancestor)) ancestor = ancestor.parentElement;
    if (ancestor) continue;
    const foundName = company(el);
    if (!foundName) continue;
    let [anchor, name] = foundName;
    const kvk =
      el.getAttribute('data-kvk-number') ||
      el.querySelector('[data-kvk-number]')?.getAttribute('data-kvk-number') ||
      '';
    const query: Query = /^\d{8}$/.test(kvk) ? { name, kvk } : { name };
    if (anchor.matches('a') && anchor.parentElement?.matches('h4,span,.artdeco-entity-lockup__subtitle'))
      anchor = anchor.parentElement;
    const root = el.closest<HTMLElement>('li') || el;
    const cardRoot =
      root !== el &&
      root.querySelectorAll('[data-occludable-job-id], [componentkey^="job-card-component-ref-"]')
        .length > 1
        ? el
        : root;
    if (covered.has(cardRoot)) continue;
    covered.add(cardRoot);
    if (!here(cardRoot, anchor)) {
      skipped++;
      continue;
    }
    found.push({
      root: cardRoot,
      anchor,
      query,
      key: JSON.stringify([name.toLowerCase(), kvk]),
      detail: false,
    });
  }
  // A detail heading is informational and must never be hidden or counted as a result.
  for (const anchor of document.querySelectorAll<HTMLElement>(SINGLE)) {
    if (anchor.closest(CARD) || anchor.parentElement?.closest(SINGLE)) continue;
    const name = textOf(anchor);
    const top = anchor.closest<HTMLElement>(TOP) || anchor.parentElement;
    if (valid(name) && top && !top.querySelector(CARD) && here(top, anchor, true))
      found.push({
        root: anchor,
        anchor,
        query: { name },
        key: JSON.stringify([name.toLowerCase(), '']),
        detail: true,
      });
  }
  return { cards: found, skipped };
}
