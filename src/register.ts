import { byName, splitLegalForm } from './names';
import type { Registry, Row, Query, Match, Kind } from './common';

const entities: Record<string, string> = { amp: '&', quot: '"', apos: "'", nbsp: ' ', lt: '<', gt: '>' };
function untag(cell: string) {
  return cell
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (all, key: string) => {
      if (key.startsWith('#'))
        return String.fromCodePoint(key[1] === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1)));
      return entities[key] ?? all;
    })
    .replace(/\s+/g, ' ')
    .trim();
}
// Parse only text in the work register. Never inject downloaded HTML into a page.
export function readRegister(html: string, previous?: Registry): Registry {
  const match = html.match(/last updated on\s+(\d{1,2} [A-Za-z]+ \d{4})/i);
  if (!match) throw Error('Could not verify the publication date.');
  const date = new Date(match[1] + ' 12:00 UTC').toISOString().slice(0, 10);
  const tables = html.match(/<table\b[^>]*>[\s\S]*?<\/table>/gi) || [];
  const table = tables.find(
    (s) => /<th\b[^>]*>\s*Organisation\s*<\/th>/i.test(s) && /<th\b[^>]*>\s*KVK/i.test(s)
  );
  if (!table) throw Error('Unexpected register format.');
  const rows: Row[] = [];
  for (const row of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    if (!/<td\b/i.test(row[1])) continue;
    const cells = Array.from(row[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi), (m) => untag(m[1]));
    if (cells.length !== 2) throw Error('Unexpected register columns.');
    rows.push([cells[0], cells[1]]);
  }
  return verify({ rows, date }, previous);
}
export function verify(data: Registry, previous?: Registry): Registry {
  if (
    !/^\d{4}-\d\d-\d\d$/.test(data.date) ||
    !Number.isFinite(Date.parse(data.date)) ||
    Date.parse(data.date) > Date.now() + 86400000 ||
    (previous && data.date < previous.date)
  )
    throw Error('Unexpected register date.');
  const rows = data.rows;
  if (
    !Array.isArray(rows) ||
    rows.length < Math.max(10000, (previous?.rows.length || 0) * 0.9) ||
    rows.length > 60000 ||
    rows.some(
      (r) =>
        !Array.isArray(r) ||
        r.length !== 2 ||
        typeof r[0] !== 'string' ||
        !r[0].trim() ||
        r[0].length > 350 ||
        typeof r[1] !== 'string' ||
        (r[1] && !/^\d{8}$/.test(r[1]))
    ) ||
    new Set(rows.map((r) => r[1])).size < rows.length * 0.96
  )
    throw Error('Incomplete register. Previous version retained.');
  return data;
}
const simplify = (s: string) =>
  byName(s)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
function add(map: Map<string, Row[]>, name: string, row: Row) {
  const values = map.get(name);
  if (values) values.push(row);
  else map.set(name, [row]);
}
function result(kind: Kind, label: string, why: string, rows: Row[] = [], source?: string): Match {
  return { kind, label, why, total: rows.length, rows: rows.slice(0, 4), source };
}
// A country on a LinkedIn brand can differ from the legal name. Use it only
// as a fallback for suggestions or documented relationships, never for Listed.
const nlSuffix =
  /(?: ?[-–—|,] ?| +)(?:the netherlands|netherlands|nederland|nl|\((?:the netherlands|netherlands|nederland|nl)\))$/;
const generic =
  /^(the|van|group|international|global|stichting|nederland|dutch|company|new|confidential|unknown|jobs|recruitment|university|de|netherlands)$/;
// Index only a complete website-shaped legal name. A qualifier such as
// "Holding" or "Services", or a different domain suffix, cannot be dropped.
const domainName =
  /^([\p{L}\p{N}][\p{L}\p{N}-]{1,61}[\p{L}\p{N}])\.(?:com|nl|eu|org|net|io|ai|co|co\.uk|de|be|it|fr|nu|dev|app|biz|info|tv|pro|digital|online|global)$/u;
function domainBrand(core: string) {
  const name = core.match(domainName)?.[1];
  if (!name || generic.test(name) || !/\p{L}/u.test(name) || name.includes('--')) return;
  return name;
}
function regionalBrand(key: string) {
  const brand = key.replace(nlSuffix, '').trim();
  if (brand === key || brand.length < 3 || generic.test(brand) || splitLegalForm(brand).form)
    return undefined;
  return brand;
}
// Curated, evidence-backed links only. Resolve the KVKs anew on every register revision.
const links = [
  {
    brands: ['ofiniti'],
    kvks: ['61880213'],
    label: 'Subsidiary',
    why: 'Ofiniti acquired Rotterdam-based Teqplay in May 2026. The listed entity is Teqplay. Confirm which company would employ you.',
    source: 'https://teqplay.com/blog/ofiniti-acquires-teqplay-press-release/',
  },
  {
    brands: ['ing', 'ing group'],
    kvks: ['33031431', '27193847', '33231073'],
    label: 'Group listed',
    why: 'The IND lists sponsors in the ING group. The name on this card does not identify the legal employer. Ask which entity would sign your contract.',
    source:
      'https://ing.com/binaries/content/assets/documents/annual-reports/2025-ing-bank-nv-annual-report.pdf#page=228',
  },
];
export function buildMatcher(reg: Registry) {
  const legalNames = new Map<string, Row[]>(),
    qualified = new Map<string, Row[]>(),
    domains = new Map<string, Row[]>(),
    stem = new Map<string, Row[]>(),
    starts = new Map<string, Row[]>(),
    numbers = new Map<string, Row[]>();
  for (const row of reg.rows) {
    const [name, id] = row;
    const key = byName(name);
    if (id) add(numbers, id, row);
    const { core, form } = splitLegalForm(key);
    add(legalNames, core, row);
    const domain = domainBrand(core);
    if (domain) add(domains, domain, row);
    if (form) add(qualified, form + '\0' + core, row);
    const b = simplify(core);
    if (b) add(stem, b, row);
    const words = b.split(' ');
    for (let i = 1; i < Math.min(words.length, 5); i++) {
      const prefix = words.slice(0, i).join(' ');
      if (prefix.length >= 3) add(starts, prefix, row);
    }
  }
  return ({ name, kvk }: Query): Match => {
    const key = byName(name);
    if (kvk) {
      const rows = numbers.get(kvk);
      if (rows?.length)
        return result(
          'listed',
          'Listed',
          'The employer KVK number matches the IND work register.',
          rows
        );
      return result('none', 'No match', 'No entry for this KVK number. Check the legal employer.');
    }
    // Compare full names before consulting the looser brand and word-prefix indexes.
    // If the job specifies a legal form, it must agree with the registered form.
    const { core, form } = splitLegalForm(key);
    let compatible = form ? qualified.get(form + '\0' + core) : undefined;
    if (form && !compatible) {
      // A brand may itself end in a designator, as in "BV Example Limited".
      const prefix = splitLegalForm(key, true);
      if (prefix.form) compatible = qualified.get(prefix.form + '\0' + prefix.core);
    }
    // Also try the entire advertised name as a brand, e.g. "AG Neovo Technology".
    const matches = compatible ?? legalNames.get(key);
    if (matches?.length === 1)
      return result(
        'listed',
        'Listed',
        byName(matches[0][0]) === key
          ? 'The advertised name matches a registered organisation.'
          : 'The full name matches one IND entry after accounting for the legal form. Confirm the employer on your contract.',
        matches
      );
    if (matches?.length)
      return {
        ...result(
          'possible',
          'Unclear',
          'Several registered employers share this name. Confirm the KVK number.',
          matches
        ),
        basis: 'ambiguous',
      };
    const conflict = form && legalNames.get(core);
    if (conflict)
      return {
        ...result(
          'possible',
          'Unclear',
          'The legal form could not be verified. Confirm the employer and KVK number.',
          conflict
        ),
        basis: 'conflict',
      };
    // Check a complete brand before any corporate relationship, including a
    // cached one. Never promote a loose word prefix to a direct match.
    const domainRows = !form ? domains.get(key) : undefined;
    if (domainRows?.length) {
      if (domainRows.length !== 1 || !domainRows[0][1] || numbers.get(domainRows[0][1])?.length !== 1)
        return {
          ...result(
            'possible',
            'Unclear',
            'This brand does not identify a unique registered website name and KVK number.',
            domainRows
          ),
          basis: 'ambiguous',
        };
      return {
        ...result(
          'listed',
          'Brand match',
          'The complete brand matches one IND entry after removing its website suffix and legal form. Check the legal employer and KVK number on your contract.',
          domainRows
        ),
        basis: 'domain',
      };
    }
    const brand = !form ? regionalBrand(key) : undefined;
    const relation = links.find((x) => x.brands.includes(brand ?? key));
    if (relation) {
      const linked = relation.kvks.flatMap((id) => numbers.get(id) ?? []);
      if (linked.length) return result('related', relation.label, relation.why, linked, relation.source);
    }
    const b = simplify(core);
    const candidates = stem.get(b) || [];
    // A brand is not a legal identity. Avoid suggesting unrelated groups on generic prefixes.
    const more = !generic.test(b) && !form ? starts.get(b) || [] : [];
    const possible = [...new Set([...candidates, ...more])];
    if (possible.length)
      return result(
        'possible',
        possible.length === 1 ? 'Possible' : 'Unclear',
        possible.length === 1
          ? 'A similar registered name was found. Check the legal employer and KVK number.'
          : 'Several organisations could match this brand. Verify the legal employer.',
        possible
      );
    if (brand) {
      const base = simplify(brand);
      const regional = ['nederland', 'netherlands', 'the netherlands', 'nl'].flatMap(
        (country) => legalNames.get(brand + ' ' + country) ?? []
      );
      const alternatives = regional.length
        ? regional
        : legalNames.get(brand) ?? stem.get(base) ?? (!generic.test(base) && starts.get(base));
      if (alternatives && alternatives.length)
        return result(
          'possible',
          alternatives.length === 1 ? 'Possible' : 'Unclear',
          'The Dutch country label differs from the registered name. Check the legal employer and KVK number.',
          alternatives
        );
    }
    return result(
      'none',
      'No match',
      'No match in the local work register or saved relationships. A trading name or different employing entity may be involved.'
    );
  };
}
