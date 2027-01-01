const assert = require('node:assert/strict');
const path = require('node:path');
module.exports = async ({ popup, options, sw, ctx, base, output }) => {
  const expected = require('../extension/data/work.json').rows.length;
  const original = await sw.evaluate(() => chrome.storage.local.get(null));
  assert.equal(await options.locator('a[href="library.html"]').count(), 1);
  assert.equal(
    (await options.evaluate(() => chrome.runtime.sendMessage({ type: 'library' }))).failed,
    true
  );
  const loaded = ctx.waitForEvent('page');
  await popup.getByRole('link', { name: 'Browse companies' }).click();
  const lib = await loaded;
  lib.setDefaultTimeout(5500);
  await lib.setViewportSize({ width: 1320, height: 930 });
  await lib.waitForURL(base + '/library.html');
  await lib.locator('.entry').first().waitFor();
  assert.equal(await lib.locator('.entry').count(), 3);
  assert.equal(await lib.locator('#register-count').textContent(), expected.toLocaleString('en-US'));
  const extras = await sw.evaluate(async () => {
    const add = {};
    const names = [
      'Aster Network',
      'Cloud Studio',
      'Eneco',
      'Flink',
      'Harbour Studio',
      'ING Nederland',
      'Macaw',
      'Nordhaven Labs',
      'Ofiniti',
      'Sprout Collective',
      'Westwind Logistics',
      'Yard Services',
    ];
    const parent = {
      type: 'parent',
      legalName: 'Teqplay B.V.',
      kvk: '61880213',
      url: 'https://family.example/about',
    };
    names.forEach((name, i) => {
      add['company::' + name.toLowerCase()] = {
        name,
        at: Date.now() - i * 86400000,
        hits: i === 0 || i === 2 ? [parent] : [],
      };
    });
    await chrome.storage.local.set(add);
    return Object.keys(add);
  });
  await lib.getByText('1–10 of 15', { exact: true }).waitFor();
  const item = (name) => lib.locator('.entry').filter({ hasText: name });
  assert.equal(await lib.locator('#details h2').textContent(), 'bol');
  await item('Aster Network').click();
  assert.equal(await lib.locator('#details h2').textContent(), 'Aster Network');
  assert.match(await lib.locator('#details').innerText(), /Parent listed/);
  assert.equal(
    await lib.locator('#details .source a').getAttribute('href'),
    'https://family.example/about'
  );
  await lib.screenshot({ path: path.join(output, 'library.png'), fullPage: true });
  await item('Aster Network').press('ArrowDown');
  assert.equal(await lib.locator('#details h2').textContent(), 'bol');
  await item('bol').press('ArrowUp');
  assert.equal(await lib.locator('#details h2').textContent(), 'Aster Network');
  await item('Eneco').click();
  assert.match(await lib.locator('#details .record').innerText(), /24246970/);
  assert.equal(await lib.getByText('Match source', { exact: true }).count(), 0);
  const search = lib.locator('#query');
  await search.fill('KVK 02 093 714');
  assert.equal(await lib.locator('.entry').count(), 1);
  assert.equal(await lib.locator('#details h2').textContent(), 'test shop');
  assert.equal(await lib.locator('.source').count(), 2);
  assert.equal(
    await lib.locator('.source').first().locator('a').getAttribute('href'),
    'https://company.example/brand'
  );
  await search.fill('MobielWerkt');
  assert.equal(await lib.locator('.entry').count(), 1);
  await search.fill('unknown key 5656565');
  await lib.getByText('No matching companies').waitFor();
  await lib.locator('#reset').click();
  for (const kind of ['listed', 'related', 'possible', 'none']) {
    await lib.locator('#filter').selectOption(kind);
    const n = await lib.locator('.entry').count();
    assert.ok(n > 0 && n === (await lib.locator('.entry .' + kind).count()));
  }
  await lib.locator('#filter').selectOption('');
  await lib.locator('#sort').selectOption('za');
  assert.equal(await lib.locator('.entry .name').first().textContent(), 'Yard Services');
  await lib.locator('#next').click();
  assert.equal(await lib.locator('.entry').count(), 5);
  await lib.locator('#prev').click();
  await lib.locator('#register').click();
  assert.equal(await lib.locator('#filter').isVisible(), false);
  await lib.locator('#page').fill('9999');
  await lib.locator('#page').press('Enter');
  assert.equal(await lib.locator('.entry').count(), expected % 10 || 10);
  await search.fill('02093714');
  assert.match(await lib.locator('#details').innerText(), /MobielWerkt/);
  assert.match(await lib.locator('#details a').getAttribute('href'), /^https:\/\/ind.nl\//);
  await lib.locator('#details button.text').click();
  assert.equal(await lib.locator('#details h2').textContent(), 'test shop');
  await lib.setViewportSize({ width: 360, height: 760 });
  await lib.emulateMedia({ colorScheme: 'dark' });
  await search.fill('test network');
  await item('test network').click();
  await lib.locator('#back').waitFor();
  assert.equal(await lib.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await lib.screenshot({ path: path.join(output, 'library-mobile.png'), fullPage: true });
  await lib.locator('#back').click();
  assert.equal(await lib.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await lib.locator('#register').click();
  await search.fill('24246970');
  assert.equal(await lib.locator('.entry').count(), 1);
  await lib.locator('#refresh').click();
  await lib.getByText('Local data reloaded').waitFor();
  assert.equal(await search.inputValue(), '24246970');
  await sw.evaluate((keys) => chrome.storage.local.remove(keys), extras);
  await lib.getByText('3', { exact: true }).first().waitFor();
  await lib.close();
  const after = await sw.evaluate(() => chrome.storage.local.get(null));
  assert.deepEqual(after.aiUse, original.aiUse);
  assert.deepEqual(after.settings, original.settings);
  assert.deepEqual(after.aiPrefs, original.aiPrefs);
  console.log(
    'PASS library entry points, private access, all status filters, name, KVK, sources, last page, cross-links, live updates, narrow dark mode, no usage'
  );
};
