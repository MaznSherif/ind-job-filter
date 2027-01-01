import data from './places-nl.json';

// Only use the visible job location. The company name, job title, search filters
// and country of the LinkedIn site are not evidence of the vacancy's location.
const normalize = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[’‘]/g, "'")
    .replace(/[‐‑–—]/g, '-')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
const countries = new Set([
  'netherlands',
  'the netherlands',
  'nederland',
  'nl',
  'nld',
  'niederlande',
  'die niederlande',
  'pays-bas',
  'paises bajos',
  'paesi bassi',
  'nederland (nl)',
]);
const provinces = new Set(
  [
    'Groningen',
    'Friesland',
    'Fryslân',
    'Drenthe',
    'Overijssel',
    'Flevoland',
    'Gelderland',
    'Utrecht',
    'Noord-Holland',
    'Zuid-Holland',
    'Zeeland',
    'Noord-Brabant',
    'Limburg',
    'North Holland',
    'South Holland',
    'North Brabant',
    'North-Holland',
    'South-Holland',
    'North-Brabant',
    'Noord Holland',
    'Zuid Holland',
    'Noord Brabant',
  ].map(normalize)
);
const towns = new Set(
  [
    ...data.names,
    'The Hague',
    'Den Haag',
    'Den Bosch',
    's-Hertogenbosch',
    's-Gravenhage',
    'Haarlemmermeer',
    'Amsterdam Zuidoost',
    'Amsterdam-Zuidoost',
    'Amsterdam Zuid',
    'Rotterdam Botlek',
    'Rotterdam Europoort',
    'Rotterdam Maasvlakte',
    'Utrecht Area',
    'Schiphol Airport',
    'Eindhoven Airport',
    'Amsterdam Airport Schiphol',
    'Randstad',
    'Randstad Region',
    'Randstad Area',
    'Brainport Eindhoven',
    'Greater Rotterdam The Hague Area',
    'Rotterdam The Hague Metropolitan Area',
    'Amsterdam Metropolitan Area',
    'Metropoolregio Amsterdam',
    'Twente',
    'Regio Twente',
  ].map(normalize)
);
// Normalized overlap with bpost's 2025 postcode list (localities, municipalities
// and provinces, also removing parenthetical qualifiers). See README for sources.
const shared = new Set(
  [
    'Aalst',
    'Beek',
    'Brakel',
    'Deurne',
    'Elst',
    'Halle',
    'Haren',
    'Hasselt',
    'Herten',
    'Heusden',
    'Kessel',
    'Limburg',
    'Linden',
    'Mechelen',
    'Meeuwen',
    'Middelburg',
    'Nieuwpoort',
    'Putte',
    'Rutten',
    'Schore',
    'Veulen',
    'Walem',
    'Weert',
    'Westkapelle',
    'Zwijndrecht',
  ].map(normalize)
);
// Also legitimate place names, but unsafe as stand-alone country/region labels.
for (const ambiguous of ['america', 'europe', 'eur', 'remote', 'hybrid', 'on-site'])
  towns.delete(ambiguous);
const arrangement =
  /(?:\s*\((?:hybrid|hybride|remote|on[ -]?site|op locatie|op afstand|thuiswerk|fully remote)\)|\s+-\s+(?:remote|hybrid|on[ -]?site))$/;
function inNetherlands(raw: string) {
  const value = raw
    .replace(arrangement, '')
    .trim()
    .replace(/^(?:remote|hybrid|on[ -]?site|op afstand|hybride)\s*(?:in |[:,-]\s*|\((.+)\)$)/, '$1')
    .replace(/\s+\((?:netherlands|nederland|nl)\)$/, ', netherlands');
  // Explicit country is stronger than a familiar city. "Amsterdam, NY, United
  // States" must not qualify on the strength of its first word.
  const parts = value.split(/\s*,\s*/);
  const last = parts[parts.length - 1];
  if (countries.has(last)) return true;
  if (parts.length > 1)
    return (
      parts.length === 2 &&
      provinces.has(last) &&
      towns.has(parts[0]) &&
      !(shared.has(last) && shared.has(parts[0]))
    );
  if (shared.has(value)) return false;
  if (provinces.has(value) || towns.has(value)) return true;
  const metro =
    value.match(/^(?:greater )?(.+?) (?:metropolitan area|area|region)$/) ??
    value.match(/^(?:regio |omgeving |groot-|metropoolregio )(.+)$/);
  return !!metro && towns.has(metro[1]) && !shared.has(metro[1]);
}

export function dutchLocation(s: string) {
  const value = normalize(s).split(/\s*[·•|]\s*/)[0];
  if (!value || value.length > 180) return false;
  return value.split(/\s*(?:;|\/)\s*|\s+(?:or|of)\s+/).some(inNetherlands);
}
