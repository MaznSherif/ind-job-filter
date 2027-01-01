const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const mod = { exports: {} };
new Function(
  'module',
  buildSync({
    entryPoints: ['src/language.ts'],
    bundle: true,
    platform: 'node',
    write: false,
  }).outputFiles[0].text
)(mod);
const { assess } = mod.exports;
const examples = {
  required: [
    'Dutch is not optional.',
    'Nederlands is niet optioneel.',
    'You must speak Dutch and English.',
    'Fluency in both English and Dutch is essential.',
    'Dutch-speaking consultant',
    'A good command of the Dutch language is required.',
    'Je spreekt vloeiend Nederlands en Engels.',
    'Uitstekende beheersing van de Nederlandse en Engelse taal.',
    'Je beheerst de Nederlandse taal in woord en geschrift.',
    'Nederlands is een harde eis.',
    'Languages: Dutch (C1)',
    'English is our working language. Dutch B2 is required for clients.',
    'Nederlands verplicht',
    'Dutch is required, English a plus.',
    'Vloeiend Engels en Nederlands vereist.',
    'Dutch is a must, English is optional.',
    'Dutch C1. Fluent English.',
  ],
  english: [
    'English is our working language. Dutch is a plus.',
    'English alone is sufficient.',
    'English is enough for this role.',
    'English required, Dutch preferred.',
    'Fluent in English and Dutch is a nice-to-have.',
    'Fluency in English or Dutch.',
    'Vloeiend Nederlands of Engels.',
    'English-only speakers are welcome.',
    'Only English is required.',
    'You must speak English. You do not need to speak Dutch.',
    'No knowledge of Dutch is necessary. Fluent English required.',
    'Dutch is not required. You must be fluent in English.',
    'Engels is de voertaal binnen ons team. NL is een pré!',
    'Je communiceert in het Engels. Nederlands is geen vereiste.',
    'Strong communicator in English (Dutch is a bonus).',
    'Engels volstaat.',
    'English is mandatory, Dutch is not.',
  ],
  optional: [
    'Please submit your CV in English. Dutch is a plus.',
    'Dutch language skills are a plus.',
    'Dutch not required.',
    'Dutch would be nice to have.',
    'Nederlands is een pré.',
    'Je hoeft geen Nederlands te spreken.',
    'You don’t need to speak Dutch.',
    'Nederlands is niet verplicht.',
    'Dutch preferred but not required.',
  ],
  mentioned: [
    'Our working language is English.',
    'Please apply in English.',
    'Strong English required.',
    'Je spreekt vloeiend Engels.',
    'Submit a CV in English.',
  ],
  review: [
    'Only English is not enough.',
    'English-only candidates are not accepted.',
    'Fluent German required. English is sufficient.',
    'Please send your CV in English or Dutch.',
    'Dutch is not required at first but mandatory after six months.',
    'Dutch required. Dutch is optional.',
    'Dutch is a must. English alone is sufficient.',
    'Dutch may be needed for some assignments.',
    'Dutch required unless you are willing to learn.',
    'Willingness to learn Dutch.',
    'Fluent Dutch or German.',
    'English alone is not enough.',
    'Fluent Dutch/English.',
    'English and German required. Dutch preferred.',
    'Dutch is optional if you are based in London.',
  ],
  silent: [
    'Build an API with our team in the Netherlands.',
    'Wij zoeken een enthousiaste ontwikkelaar in Amsterdam.',
    'We are a Dutch company.',
    'You must have a Dutch work permit.',
    'Our Dutch office is hiring.',
    'Knowledge of the Dutch market is essential.',
    'Dutch courses are available.',
    'Nederlandse klanten in de zorg.',
  ],
};
const failures = [];
let count = 0;
for (const [expected, texts] of Object.entries(examples))
  for (const text of texts) {
    const result = assess(text);
    count++;
    if (result.kind !== expected) failures.push([text, expected, result.kind]);
    if (result.kind !== 'silent') assert.ok(result.evidence.length);
  }
assert.deepEqual(failures, []);
assert.equal(assess('Account Manager', false).kind, 'unchecked');
assert.equal(assess('Dutch speaking engineer', false).partial, true);
assert.equal(assess('English is required.\nDutch is optional.').evidence.length, 2);
assert.ok(assess('a'.repeat(600) + ' Dutch B2 required.').evidence[0].includes('Dutch B2'));
console.log('PASS', count, 'Dutch and English examples, partial text and bounded quotes');
