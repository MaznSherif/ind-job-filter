// Rebuild from the two public CBS StatLine tables listed in README.md.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const read = (path) => JSON.parse(fs.readFileSync(path, 'utf8')).value;
const places = read(process.argv[2]);
const regions = read(process.argv[3]);
const byId = new Map(places.map((row) => [row.Key.trim(), row.Title.trim()]));
assert.ok(byId.size >= 2400 && byId.size === regions.length);
const names = new Set();
for (const row of regions) {
  const place = byId.get(row.Woonplaatsen.trim());
  assert.ok(place && row.Naam_2.trim() && row.Naam_4.trim());
  for (const name of [place, row.Naam_2.trim(), row.Naam_4.trim()]) names.add(name);
}
for (const name of ['Amsterdam', 'Maassluis', 'Hoofddorp', 'Haarlemmermeer', 'Flevoland'])
  assert.ok(names.has(name));
const data = {
  source: 'CBS, Woonplaatsen in Nederland 2026 (86312NED)',
  url: 'https://www.cbs.nl/nl-nl/cijfers/detail/86312NED',
  names: [...names].sort(),
};
fs.writeFileSync('src/places-nl.json', JSON.stringify(data, null, 2) + '\n');
console.log(
  'CBS: ' +
    places.length +
    ' localities, ' +
    new Set(regions.map((r) => r.Code_3)).size +
    ' municipalities, ' +
    names.size +
    ' distinct names'
);
