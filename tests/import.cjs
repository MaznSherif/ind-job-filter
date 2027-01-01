const fs = require('node:fs'),
  { buildSync } = require('esbuild');
const file = process.argv[2];
if (!file) throw Error('Pass the saved IND work register HTML path.');
const code = buildSync({
  entryPoints: ['src/register.ts'],
  bundle: true,
  platform: 'node',
  write: false,
}).outputFiles[0].text;
const mod = { exports: {} };
new Function('module', code)(mod);
const dest = 'extension/data/work.json';
const reg = mod.exports.readRegister(
  fs.readFileSync(file, 'utf8'),
  fs.existsSync(dest) ? JSON.parse(fs.readFileSync(dest)) : undefined
);
fs.writeFileSync(dest, JSON.stringify(reg) + '\n');
console.log('Verified and saved', reg.date, reg.rows.length, 'entries');
