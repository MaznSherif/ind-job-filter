const assert = require('node:assert/strict'),
  { buildSync } = require('esbuild');
const data = require('../extension/data/work.json');
const code = buildSync({
  entryPoints: ['src/register.ts'],
  bundle: true,
  platform: 'node',
  write: false,
}).outputFiles[0].text;
const mod = { exports: {} };
new Function('module', code)(mod);
const { verify, buildMatcher, readRegister } = mod.exports;
verify(data);
const match = buildMatcher(data);
const tests = [
  ['ASML Netherlands B.V.', 'listed', '17052456'],
  [' asml   netherlands BV ', 'listed', '17052456'],
  ['ASML', 'possible'],
  ['Teqplay B.V.', 'listed', '61880213'],
  ['Teqplay', 'listed', '61880213'],
  ['B.V. Teqplay', 'listed', '61880213'],
  ['Eneco', 'listed', '24246970'],
  ['ING Nederland', 'related', '33031431'],
  ['ING Bank', 'listed', '33031431'],
  ['ING Groep N.V.', 'listed', '33231073'],
  ['ING Bank Personeel B.V.', 'listed', '27193847'],
  ['ING Groep', 'listed', '33231073'],
  ['ING Group', 'related', '33031431'],
  ['ING Holding Unknown', 'none'],
  ['ING Nederland B.V.', 'none'],
  ['IN Groupe', 'none'],
  ['INGREDIENTS Unknown', 'none'],
  ['Coolblue Nederland', 'possible', '24330087'],
  ['ASML Nederland', 'possible', '17052456'],
  ['ASML Netherlands', 'listed', '17052456'],
  ['N.V. Eneco', 'listed', '24246970'],
  ['NV Eneco', 'listed', '24246970'],
  [' N. V.   ENECO ', 'listed', '24246970'],
  ['Eneco, N.V.', 'listed', '24246970'],
  ['Eneco (NV)', 'listed', '24246970'],
  ['Eneco N V', 'listed', '24246970'],
  ['Naamloze Vennootschap Eneco', 'listed', '24246970'],
  ['Eneco B.V.', 'possible'],
  ['B.V. Eneco', 'possible'],
  ['Nutricia', 'listed', '27090548'],
  ['Esbro BV', 'listed', '09029096'],
  ['AG Neovo Technology', 'listed', '24308102'],
  ['BV Braskem Netherlands Inc.', 'listed', '62115081'],
  ['Alfen', 'possible'],
  ['NV Alfen', 'listed', '64462846'],
  ['Alfen BV', 'listed', '39037364'],
  ['Actually Design', 'possible'],
  ['Lely', 'possible'],
  ['Macaw', 'possible'],
  ['Microsoft', 'listed', '34061536'],
  ['CowManager', 'listed', '59285273'],
  ['Ofiniti', 'related', '61880213'],
  ['DNV Netherlands B.V.', 'listed', '09006404'],
  ['Ofiniti Jobs XYZ', 'none'],
  ['Adyen', 'listed', '34259528'],
  ['Example Staffing XYZ', 'none'],
  ['Philips', 'possible'],
  ['Booking.com', 'listed', '31047344'],
  ['bol', 'listed', '32147382'],
  ['BOL.COM', 'listed', '32147382'],
  ['Booking', 'listed', '31047344'],
  ['Dealroom', 'listed'],
  ['drukwerkdeal', 'listed'],
  ['Stream', 'listed'],
  ['Booking com', 'possible'],
  ['ASML Netherlands B.V. (agency)', 'none'],
];
for (const [name, kind, kvk] of tests) {
  const m = match({ name });
  assert.equal(m.kind, kind, name);
  if (kvk) assert.equal(m.rows[0][1], kvk, name);
}
assert.equal(match({ name: 'Teqplay B.V.', kvk: '00000000' }).kind, 'none');
assert.equal(match({ name: 'Eneco', kvk: '00000000' }).kind, 'none');
assert.deepEqual(match({ name: 'Eneco' }).rows, [['N.V. Eneco', '24246970']]);
assert.equal(match({ name: 'Eneco B.V.' }).label, 'Unclear');
assert.equal(match({ name: 'bol' }).label, 'Brand match');
assert.equal(match({ name: 'bol' }).total, 1);
assert.equal(match({ name: 'bol.com' }).label, 'Listed');
assert.equal(match({ name: 'bol', kvk: '00000000' }).kind, 'none');
const websites = buildMatcher({
  rows: [
    ['Mapletree.io B.V.', '88990001'],
    ['Mapletree Services B.V.', '88990002'],
    ['Maple.ai Holding B.V.', '88990003'],
    ['Maple World.nl B.V.', '88990004'],
    ['Mountain.nl B.V.', '88990005'],
    ['Mountain.com B.V.', '88990006'],
    ['Generic.com B.V.', '88990007'],
    ['Generic B.V.', '88990008'],
    ['XY.nl B.V.', '88990009'],
    ['Group.com B.V.', '88990010'],
    ['Windland.com B.V.', ''],
    ['N.V. Riverbend.eu', '88990011'],
  ],
});
assert.equal(websites({ name: 'mapletree' }).rows[0][1], '88990001');
assert.equal(websites({ name: 'mapletree' }).label, 'Brand match');
assert.equal(websites({ name: 'Riverbend' }).label, 'Brand match');
assert.equal(websites({ name: 'mountain' }).label, 'Unclear');
assert.equal(websites({ name: 'mountain.nl' }).rows[0][1], '88990005');
assert.equal(websites({ name: 'generic' }).rows[0][1], '88990008');
for (const name of ['maple', 'mapletree.com', 'mapletree ltd', 'XY', 'group', 'windland', 'Maple World'])
  assert.notEqual(websites({ name }).kind, 'listed', name);
let domainChecks = 0;
for (const [legal, kvk] of data.rows) {
  const candidate = legal.match(/^([\p{L}\p{N}-]{3,})\.(?:com|nl|eu|net|co|io|ai)(?: [BN]\.V\.)?$/iu);
  if (!candidate) continue;
  const m = match({ name: candidate[1] });
  if (m.basis === 'domain') {
    assert.equal(m.total, 1);
    assert.equal(m.rows[0][1], kvk);
    domainChecks++;
  } else assert.ok(m.kind === 'listed' || m.label === 'Unclear', legal);
}
assert.ok(domainChecks > 30);
console.log('PASS domain names across the register', domainChecks, 'unique brand matches');
const ingIds = ['33031431', '27193847', '33231073'];
for (const name of [
  'ING Nederland',
  'ING',
  'ing NL',
  'ING Netherlands',
  'ING (Netherlands)',
  'ING – Nederland',
  'ING the Netherlands',
]) {
  const answer = match({ name });
  assert.equal(answer.label, 'Group listed', name);
  assert.equal(answer.kind, 'related');
  assert.deepEqual(
    answer.rows.map(([, id]) => id),
    ingIds
  );
  assert.match(answer.source, /^https:\/\/ing\.com\//);
}
assert.equal(match({ name: 'ING Nederland', kvk: '00000000' }).kind, 'none');
assert.equal(match({ name: 'ING Nederland', kvk: '27193847' }).kind, 'listed');
const remaining = (ids) =>
  buildMatcher({ ...data, rows: data.rows.filter(([, id]) => !ids.includes(id)) });
assert.deepEqual(remaining(ingIds.slice(1))({ name: 'ING Nederland' }).rows, [
  ['ING Bank N.V.', '33031431'],
]);
assert.equal(remaining(ingIds)({ name: 'ING Nederland' }).kind, 'none');
const localBrands = buildMatcher({
  rows: [
    ['ING Nederland B.V.', '12000000'],
    ['ING Bank N.V.', '33031431'],
    ['Example Brands BV', '12000001'],
    ['Example Brands NL BV', '12000002'],
    ['Riviera B.V.', '12000003'],
    ['Riviera N.V.', '12000004'],
    ['Mars Research Ltd.', '12000005'],
    ['Mercury BV', '12000006'],
  ],
});
assert.equal(localBrands({ name: 'ING Nederland' }).rows[0][1], '12000000');
assert.equal(localBrands({ name: 'Example Brands NL' }).kind, 'listed');
assert.equal(localBrands({ name: 'Example Brands Nederland' }).rows[0][1], '12000002');
assert.equal(localBrands({ name: 'Riviera NL' }).label, 'Unclear');
assert.equal(localBrands({ name: 'Mars (Nederland)' }).label, 'Possible');
assert.equal(localBrands({ name: 'Mercury Netherlands' }).label, 'Possible');
assert.equal(localBrands({ name: 'Other Nederland' }).kind, 'none');
assert.equal(match({ name: 'Alfen' }).label, 'Unclear');
assert.equal(match({ name: 'Alfen', kvk: '64462846' }).rows[0][0], 'Alfen N.V.');
const synthetic = buildMatcher({
  rows: [
    ['N.V. Orbit', '10000000'],
    ['Orbit NV', '10000001'],
    ['Orbit Europe B.V.', '10000002'],
    ['North Wind Ltd.', '10000003'],
    ['Stichting Calendar', '10000004'],
    ['Coöperatie Zonneveld U.A.', '10000005'],
    ['NVIDIA B.V.', '10000006'],
    ['BVentures BV', '10000007'],
    ['Paper GmbH', '10000008'],
    ['Kepler V.O.F.', '10000009'],
    ['Agency NV West B.V.', '10000010'],
  ],
});
for (const name of ['Orbit', 'Orbit NV', 'N.V. Orbit']) {
  assert.equal(synthetic({ name }).label, 'Unclear', name);
  assert.equal(synthetic({ name }).total, 2);
}
for (const name of [
  'North Wind',
  'Limited North Wind',
  'Calendar',
  'Zonneveld',
  'NVIDIA',
  'BVentures',
  'GmbH Paper',
  'VOF Kepler',
  'Agency NV West',
])
  assert.equal(synthetic({ name }).kind, 'listed', name);
for (const name of [
  'IDIA',
  'Ventures',
  'Agency West',
  'Orbit Holding',
  'North',
  'North-Wind',
  'NV',
  'B.V.',
])
  assert.notEqual(synthetic({ name }).kind, 'listed', name);
assert.equal(match({ name: 'Brand', kvk: '09006404' }).kind, 'listed');
assert.equal(
  buildMatcher({ ...data, rows: data.rows.filter((row) => row[1] !== '61880213') })({ name: 'Ofiniti' })
    .kind,
  'none'
);
assert.throws(() => readRegister('<h1>Maintenance</h1>', data));
assert.throws(() => verify({ ...data, rows: data.rows.slice(0, 11000) }, data));
assert.throws(() => verify({ ...data, date: '2020-01-01' }, data));
assert.throws(() =>
  verify({ ...data, rows: Array(data.rows.length).fill(['Duplicate', '00000000']) }, data)
);
let listed = 0,
  ambiguous = 0;
for (const [name, kvk] of data.rows) {
  const m = match({ name });
  if (m.kind === 'listed') {
    assert.equal(m.rows[0][1], kvk);
    listed++;
  } else {
    assert.equal(m.kind, 'possible');
    ambiguous++;
  }
}
console.log(
  'PASS lookup, identity, data validation and KVK recheck tests.',
  listed,
  'unambiguous legal names,',
  ambiguous,
  'ambiguous rows.'
);
// Independently move each Dutch B.V./N.V. marker to the opposite end, then omit it.
// All variants must recover their original row or explicitly signal a collision.
let swapped = 0,
  bare = 0,
  swappedAmbiguous = 0,
  bareAmbiguous = 0;
for (const [name, id] of data.rows) {
  const prefix = name.match(/^([BN])\.?V\.? (.+)$/i);
  const suffix = name.match(/^(.+?),? ([BN])\.?V\.?$/i);
  if (!prefix && !suffix) continue;
  const brand = prefix ? prefix[2] : suffix[1];
  const moved = prefix ? brand + ' ' + prefix[1] + 'V' : suffix[2] + 'V ' + brand;
  for (const variant of [moved, brand]) {
    const m = match({ name: variant });
    assert.ok(
      m.rows.some((row) => row[1] === id),
      name + ' -> ' + variant
    );
    if (m.kind === 'listed') {
      assert.equal(m.total, 1);
      if (variant === moved) swapped++;
      else bare++;
    } else {
      assert.equal(m.label, 'Unclear', variant);
      assert.ok(m.total > 1, variant);
      if (variant === moved) swappedAmbiguous++;
      else bareAmbiguous++;
    }
  }
}
assert.ok(swapped > 11000 && bare > 11000);
console.log('PASS Dutch legal form variants', { swapped, swappedAmbiguous, bare, bareAmbiguous });
