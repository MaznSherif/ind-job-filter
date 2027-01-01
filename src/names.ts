export const byName = (s: string) =>
  s.normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
// Match whole legal designators only. Keep the rest of the name intact, including
// punctuation, accents and qualifiers such as "Holding", "Group" and "Nederland".
const initials = ['bv', 'nv', 'cv', 'vof', 'ua', 'ag', 'sa', 'se', 'llc', 'llp', 'plc'];
const designator = [
  ...initials.map((s) => s.split('').join('\\.? ?')),
  'besloten vennootschap',
  'naamloze vennootschap',
  'vennootschap onder firma',
  'commanditaire vennootschap',
  'stichting',
  'vereniging',
  'maatschap',
  'gmbh',
  'ltd',
  'limited',
  'inc',
  'incorporated',
].join('|');
const marker = '(?:(' + designator + ')\\.?|\\((' + designator + ')\\.?\\))';
const separator = '(?: ?, ?| )';
const leadingForm = new RegExp('^' + marker + separator);
const trailingForm = new RegExp(separator + marker + '$');
const aliases = new Map([
  ['beslotenvennootschap', 'bv'],
  ['naamlozevennootschap', 'nv'],
  ['vennootschaponderfirma', 'vof'],
  ['commanditairevennootschap', 'cv'],
  ['limited', 'ltd'],
  ['incorporated', 'inc'],
]);
export function splitLegalForm(key: string, leadingOnly = false) {
  // A leading abbreviation can be part of a brand, e.g. AG Neovo Technology B.V.
  const edge = (leadingOnly ? null : trailingForm.exec(key)) ?? leadingForm.exec(key);
  if (!edge) return { core: key, form: '' };
  const token = (edge[1] || edge[2]).replace(/[. ]/g, '');
  const form = aliases.get(token) ?? token;
  let core = edge.index ? key.slice(0, edge.index) : key.slice(edge[0].length);
  if (form === 'ua') core = core.replace(/^co[oö]peratie /, '');
  return /[\p{L}\p{N}]/u.test(core) ? { core, form } : { core: key, form: '' };
}

// Share research across typographic variants. Do not reuse the fuzzy search
// index here. Distinct legal forms, country qualifiers and domains matter.
export function companyKey(name: string) {
  const { core, form } = splitLegalForm(byName(name));
  const brand = core.replace(/[‐‑‒–—]/g, '-').replace(/\s*-\s*/g, '-');
  return 'company:' + form + ':' + brand;
}
