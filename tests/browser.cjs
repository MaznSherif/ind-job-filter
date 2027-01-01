const path = require('node:path'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const extension = path.resolve('extension');
const output = path.resolve(process.env.IND_SCREENS || 'test-results');
fs.mkdirSync(output, { recursive: true });
const fixture = fs
  .readFileSync('extension/preview.html', 'utf8')
  .replace('<script src="content.js"></script>', '')
  .replace(
    'src="icons/48.png"',
    'src="data:image/png;base64,' + fs.readFileSync('extension/icons/48.png').toString('base64') + '"'
  );
const attr = '[data-ind-job-badge]';
(async () => {
  const ctx = await chromium.launchPersistentContext('', {
    headless: true,
    channel: 'chromium',
    viewport: { width: 680, height: 770 },
    deviceScaleFactor: 1,
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
  });
  try {
    const errors = [];
    ctx.on('page', (page) =>
      page.on('pageerror', (e) => {
        errors.push(e.message);
        console.log('Page error', e.message);
      })
    );
    const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker', { timeout: 12000 }));
    const id = new URL(sw.url()).host;
    const base = 'chrome-extension://' + id;
    console.log('Loaded MV3 worker', sw.url());
    const page = await ctx.newPage();
    page.setDefaultTimeout(4500);
    const expectCount = async (n, selector = attr) =>
      page.waitForFunction(({ n, selector }) => document.querySelectorAll(selector).length === n, {
        n,
        selector,
      });
    const screenshot = (name) =>
      page.screenshot({ path: path.join(output, name + '.png'), fullPage: true });
    await page.goto(base + '/preview.html');
    await expectCount(5);
    await screenshot('example');
    await ctx.route('https://www.linkedin.com/**', (route) =>
      route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fixture })
    );
    // This URL serves the embedded test fixture. No LinkedIn requests leave the browser.
    await page.goto('https://www.linkedin.com/jobs/search/?keywords=test');
    await expectCount(5);
    const labels = await page.locator('.badge').allTextContents();
    console.log(labels);
    assert.deepEqual(
      labels.map((s) => s.split('· ')[1]),
      ['Subsidiary', 'Listed', 'Listed', 'Unclear', 'No match']
    );
    await page.evaluate(() => {
      window.opened = 0;
      document.querySelector('ul').addEventListener('click', () => window.opened++);
    });
    const lang = page.locator('ul .language');
    assert.deepEqual(await lang.allTextContents(), [
      'English OK',
      'Dutch required',
      'English mentioned',
      'Not stated',
      'Not checked',
    ]);
    await lang.first().click();
    const explanation = page.locator('.language-panel').first();
    await explanation.waitFor({ state: 'visible' });
    assert.match(await explanation.innerText(), /Dutch is a plus/);
    await explanation.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    );
    assert.ok(await explanation.isVisible());
    await screenshot('language');
    await page.keyboard.press('Escape');
    await explanation.waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => window.opened), 0);
    await page
      .getByRole('button', { name: 'Eneco · IND Listed. Show register details', exact: true })
      .click();
    const enecoPanel = page.locator('.panel').nth(2);
    await enecoPanel.waitFor({ state: 'visible' });
    assert.equal(await enecoPanel.getByText('N.V. Eneco', { exact: true }).count(), 1);
    assert.equal(await enecoPanel.getByText('KVK 24246970', { exact: true }).count(), 1);
    assert.doesNotMatch(await enecoPanel.textContent(), /Zakelijk|Diamond Hydrogen/);
    await screenshot('eneco');
    await page.keyboard.press('Escape');
    await enecoPanel.waitFor({ state: 'hidden' });
    console.log('PASS Eneco shows one registered employer and KVK number');
    await page.locator('.badge').first().click();
    await page.locator('.panel').first().waitFor({ state: 'visible' });
    assert.equal(await page.locator('.panel').first().getByText('KVK 61880213').count(), 1);
    await screenshot('evidence');
    await page.keyboard.press('Escape');
    await page.locator('.panel').first().waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => window.opened), 0);
    await page.locator('h3').first().click();
    assert.equal(await page.evaluate(() => window.opened), 1);
    await page.locator('.badge').nth(1).focus();
    await page.keyboard.press('Enter');
    await page.locator('.panel').nth(1).waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    console.log('PASS evidence, event isolation, keyboard and dismissal');
    const popup = await ctx.newPage();
    popup.setDefaultTimeout(4500);
    await popup.setViewportSize({ width: 342, height: 600 });
    await page.bringToFront();
    await popup.goto(base + '/popup.html');
    // Simulate the browser toolbar's active page while exercising the actual popup page.
    await page.bringToFront();

    await popup.waitForFunction(
      () => document.getElementById('status').textContent.includes('5 of 5'),
      null,
      { polling: 100 }
    );
    await popup.locator('body').screenshot({ path: path.join(output, 'settings.png') });
    await expectCount(5);
    assert.equal(await page.locator('.visa, .visa-panel').count(), 0);
    assert.equal(await popup.locator('#hide-excluded, .vacancy').count(), 0);
    assert.equal(await page.locator('.badge').count(), 5);
    console.log('PASS one employer badge per listing and no visa controls');
    await popup.locator('[value=none]').uncheck();
    await expectCount(1, '[data-ind-filter-hidden]');
    assert.equal(await page.locator('li:visible').count(), 4);
    await popup.locator('[value=possible]').uncheck();
    await popup.locator('[value=related]').uncheck();
    await expectCount(3, '[data-ind-filter-hidden]');
    assert.equal(await page.locator('li:visible').count(), 2);
    await page.reload();
    await expectCount(3, '[data-ind-filter-hidden]');
    await popup.locator('#reset').click();
    await expectCount(0, '[data-ind-filter-hidden]');
    await popup.locator('#enabled').uncheck({ force: true });
    await expectCount(0);
    await expectCount(0, '[data-ind-employer]');
    await popup.locator('#enabled').check({ force: true });
    await expectCount(5);
    console.log('PASS reversible filters, popup counts, persistence and master switch');
    await page.evaluate(() => {
      history.pushState({}, '', '/jobs/search-results/?currentJobId=8801');
      document.querySelector('ul').innerHTML = [8801, 8802, 8803]
        .map(
          (i) =>
            '<li role="button" componentkey="job-card-component-ref-' +
            i +
            '"><p>Developer</p><p>Eneco</p><p>Rotterdam</p><button aria-label="Dismiss Developer job"></button></li>'
        )
        .join('');
      document
        .querySelector('ul')
        .insertAdjacentHTML(
          'afterend',
          '<section id="pane"><p><a href="/jobs/view/8801/">Developer</a></p><div><div><h2>About the job</h2></div><div id="body">You must be fluent in Dutch.</div></div></section>'
        );
    });

    await lang.first().filter({ hasText: 'Dutch required' }).waitFor();
    assert.deepEqual(await lang.allTextContents(), ['Dutch required', 'Not checked', 'Not checked']);
    await page.evaluate(() => {
      history.pushState({}, '', '/jobs/search-results/?currentJobId=8802');
      document.querySelector('#pane a').href = '/jobs/view/8802/';
    });
    await page.waitForTimeout(440);
    assert.equal(await lang.nth(1).innerText(), 'Not checked');
    await page.evaluate(
      () =>
        (document.getElementById('body').innerHTML =
          'Engels is de voertaal. <strong>NL is een pré!</strong>')
    );
    await lang.nth(1).filter({ hasText: 'English OK' }).waitFor();
    assert.deepEqual(await lang.allTextContents(), ['Dutch required', 'English OK', 'Not checked']);
    await page.evaluate(() =>
      document.querySelector('li').setAttribute('componentkey', 'job-card-component-ref-8844')
    );
    await lang.first().filter({ hasText: 'Not checked' }).waitFor();
    await page.evaluate(
      () => (document.getElementById('body').textContent = 'Dutch required. Dutch optional.')
    );
    await lang.nth(1).filter({ hasText: 'Check wording' }).waitFor();
    await page.evaluate(
      () =>
        (document.getElementById('body').innerHTML =
          '<div aria-hidden="true">Dutch required.</div>Develop software in an international team.')
    );
    await lang.nth(1).filter({ hasText: 'Not stated' }).waitFor();
    await page.evaluate(() => (document.querySelector('li p').textContent = 'Dutch-speaking Developer'));
    await lang.first().filter({ hasText: 'Dutch required' }).waitFor();
    console.log(
      'PASS language evidence, separate jobs at one company, stale text protection, conflicts, inline titles and updates'
    );
    await page.goto('https://www.linkedin.com/jobs/search/?keywords=test');
    await expectCount(5);
    await page.evaluate(() => {
      const list = document.querySelector('ul');
      for (let i = 0; i < 10; i++) {
        const item = document.createElement('li');
        item.setAttribute('componentkey', 'job-card-component-ref-' + (777 + i));
        item.innerHTML = '<p><strong>Designer</strong></p><p>Adyen N.V.</p><p>Amsterdam</p>';
        list.appendChild(item);
      }
    });
    await expectCount(15);
    await expectCount(12, '[data-ind-job-badge=listed]');
    await page.evaluate(() => {
      const item = document.querySelector('[data-occludable-job-id]');
      item.dataset.occludableJobId = '2001';
      item.querySelector('span[dir]').firstChild.nodeValue = 'Teqplay B.V.';
      document.querySelectorAll('.job-card-container__primary-description')[0].textContent =
        'Definitely no such company xyz';
    });
    await expectCount(0, '[data-ind-job-badge=related]');
    await expectCount(2, '[data-ind-job-badge=none]');
    await expectCount(15);
    await page.evaluate(() => {
      document.querySelectorAll('li')[1].remove();
      history.pushState({}, '', '/feed/');
    });
    await expectCount(0);
    await page.evaluate(() => history.pushState({}, '', '/jobs/collections/recommended/'));
    await expectCount(14);
    await page.evaluate(() =>
      document.querySelector('li').querySelector('.artdeco-entity-lockup__subtitle').remove()
    );
    await expectCount(13);
    console.log('PASS dynamic insertions, node reuse, removal and in-page navigation');
    await page.evaluate(() => {
      history.pushState({}, '', '/jobs/search-results/?keywords=test');
      document.querySelector('ul').innerHTML = [
        '<li componentkey="job-card-component-ref-1"><p>Java Engineer</p><p>Teqplay B.V.</p><p>Rotterdam, Netherlands (Hybrid)</p></li>',
        '<li data-view-name="job-search-job-card"><p>Engineer</p><p>Ofiniti · Rotterdam, Netherlands</p><p>Promoted</p></li>',
        '<li data-view-name="job-card"><figure aria-label="Company logo for, ASML Netherlands B.V."></figure><div><span>ASML Netherlands B.V.</span></div><small>Veldhoven</small></li>',
        '<li class="jobs-search-results__list-item"><div class="artdeco-entity-lockup__subtitle"><span class="visually-hidden">Employer</span><span dir="ltr">Adyen N.V.</span></div><div class="artdeco-entity-lockup__caption">Amsterdam Area</div></li>',
        '<li data-view-name="job-card"><p>Job title only</p></li>',
        '<li class="job-card-container" data-kvk-number="09006404" data-job-location="Den Haag"><div class="job-card-container__primary-description">Alternative name</div></li>',
      ].join('');
      document
        .querySelector('ul')
        .insertAdjacentHTML(
          'afterend',
          '<div class="job-details-jobs-unified-top-card"><div class="job-details-jobs-unified-top-card__company-name"><a href="#demo">Ofiniti</a></div><div class="job-details-jobs-unified-top-card__primary-description-container">Rotterdam · 1 day ago</div></div>'
        );
    });
    await expectCount(6);
    await expectCount(4, '[data-ind-job-badge=listed]');
    await expectCount(2, '[data-ind-job-badge=related]');
    await popup.locator('[value=related]').uncheck();
    await expectCount(1, '[data-ind-filter-hidden]');
    assert.equal(
      await page.locator('.job-details-jobs-unified-top-card__company-name:visible').count(),
      1
    );
    await popup.locator('#reset').click();
    await expectCount(0, '[data-ind-filter-hidden]');
    console.log('PASS alternative results layouts, unlabelled cards, selected job and KVK identity');
    await page.evaluate(() => {
      document.querySelector('ul').innerHTML = [
        '<li role="button" componentkey="job-card-component-ref-10"><p><span>Senior Developer </span></p><p>Teqplay B.V.</p><p>Hoofddorp</p><button aria-label="Dismiss Senior Developer job"></button></li>',
        '<li role="button" componentkey="job-card-component-ref-11"><p>Backend Engineer</p><p>Another company</p><p>Maassluis</p><button aria-label="Dismiss Backend Engineer job"></button></li>',
        '<li role="button" componentkey="job-card-component-ref-12"><p>Engineer</p><p>Vacancy</p><p>Viewed</p><button aria-label="Dismiss Engineer job"></button></li>',
        '<li role="button" componentkey="job-card-component-ref-13"><p><span>IAM IGA specialist</span><span>IAM IGA specialist</span></p><p>Enexis</p><p>Zwolle</p><button aria-label="Dismiss IAM IGA specialist job"></button></li>',
        '<li role="button" componentkey="job-card-component-ref-14"><p><span>Selected, Senior .NET/C# Engineer (B2C) (Verified job)</span><span>Senior .NET/C# Engineer (B2C) </span></p><p>Eneco</p><p>Zwolle</p><button aria-label="Dismiss Senior .NET/C# Engineer (B2C) job"></button></li>',
        '<li role="button" componentkey="job-card-component-ref-15"><p><span>Analytics</span><span>Analytics</span></p><p>Other</p><p>Zwolle</p><button aria-label="Dismiss Analyst job"></button></li>',
      ].join('');
    });
    await expectCount(4, 'ul [data-ind-job-badge]');
    assert.equal(await page.getByRole('button', { name: /^Enexis · IND / }).count(), 1);
    assert.equal(await page.getByRole('button', { name: /^Eneco · IND Listed/ }).count(), 1);
    await page.locator('ul .badge').first().click();
    await page.setViewportSize({ width: 600, height: 710 });
    await page.locator('ul .panel').first().waitFor({ state: 'visible' });
    await page.keyboard.press('Escape');
    console.log(
      'PASS city-only listings, repeated titles, missing employer and evidence after resizing'
    );
    await page.evaluate(() => {
      document.querySelector('.job-details-jobs-unified-top-card__company-name')?.remove();
      document.querySelector('ul').innerHTML = [
        'ING Nederland',
        'ING Nederland',
        'ING Bank',
        'IN Groupe',
        'Coolblue Nederland',
      ]
        .map(
          (company, i) =>
            '<li componentkey="job-card-component-ref-' +
            (30 + i) +
            '"><p>Software Engineer</p><p>' +
            company +
            '</p><p>Amsterdam (On-site)</p><button aria-label="Dismiss Software Engineer job"></button></li>'
        )
        .join('');
    });
    await expectCount(5);
    await expectCount(2, 'ul [data-ind-job-badge=related]');
    const groupBadge = page.getByRole('button', {
      name: 'ING Nederland · IND Group listed. Show register details',
      exact: true,
    });
    assert.equal(await groupBadge.count(), 2);
    await groupBadge.first().click();
    const groupPanel = page.getByRole('dialog', {
      name: 'IND register details for ING Nederland',
      exact: true,
    });
    await groupPanel.waitFor({ state: 'visible' });
    assert.deepEqual(await groupPanel.locator('strong').allTextContents(), [
      'ING Bank N.V.',
      'ING Bank Personeel B.V.',
      'ING Groep N.V.',
    ]);
    for (const kvk of ['33031431', '27193847', '33231073'])
      assert.equal(await groupPanel.getByText('KVK ' + kvk, { exact: true }).count(), 1);
    assert.match(
      await groupPanel.getByRole('link', { name: 'Company source' }).getAttribute('href'),
      /^https:\/\/ing\.com\//
    );
    await page.keyboard.press('Escape');
    await popup.locator('[value=none]').uncheck();
    await expectCount(1, '[data-ind-filter-hidden]');
    assert.equal(await groupBadge.count(), 2);
    await popup.locator('[value=related]').uncheck();
    await expectCount(3, '[data-ind-filter-hidden]');
    assert.equal(await groupBadge.count(), 0);
    await popup.locator('#reset').click();
    await expectCount(0, '[data-ind-filter-hidden]');
    console.log('PASS regional names, ING group evidence, distinct names and related-company filtering');
    // An older cache can contain only a parent, or have the direct alias last.
    await sw.evaluate(async () => {
      const parent = {
        type: 'parent',
        legalName: 'Koninklijke Ahold Delhaize N.V.',
        kvk: '35000363',
        url: 'https://company.example/parent',
      };
      const alias = {
        type: 'alias',
        legalName: 'MobielWerkt B.V.',
        kvk: '02093714',
        url: 'https://company.example/brand',
      };
      const at = Date.now();
      await chrome.storage.local.set({
        'employer:bol': { at, hits: [parent] },
        'employer:test shop': { at, hits: [parent, alias] },
        'employer:test network': { at, hits: [parent] },
      });
      // Recheck using the same table, without a live request or a tab reset.
      const { register } = await chrome.storage.local.get('register');
      const reg = register || (await (await fetch(chrome.runtime.getURL('data/work.json'))).json());
      const date = new Date(reg.date + 'T12:00:00Z').toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      });
      const html =
        'Last updated on ' +
        date +
        '<table><tr><th>Organisation</th><th>KVK</th></tr>' +
        reg.rows
          .map(
            ([name, kvk]) =>
              '<tr><td>' +
              name.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
              '</td><td>' +
              kvk +
              '</td></tr>'
          )
          .join('') +
        '</table>';
      self.fetch = async () => new Response(html);
    });
    await popup.locator('#refresh').click();
    await popup.getByText('Register checked successfully.').waitFor();
    const migrated = await sw.evaluate(async () =>
      chrome.storage.local.get(['employer:test shop', 'company::test shop', 'libraryReview', 'aiUse'])
    );
    assert.equal(migrated['employer:test shop'], undefined);
    assert.equal(migrated['company::test shop'].hits.length, 2);
    assert.equal(migrated.libraryReview.total, 3);
    assert.equal(migrated.aiUse, undefined);
    console.log('PASS browser migration and local register recheck with no new employer checks');
    await page.evaluate(() => {
      document.querySelector('ul').innerHTML = [
        'bol',
        'Test Shop',
        'Test Network',
        'Flink',
        'Unresolved Sample',
      ]
        .map(
          (n, i) =>
            '<li class="job-card-container"><h3>Engineer</h3><div class="job-card-container__primary-description">' +
            n +
            '</div><small>Utrecht</small></li>'
        )
        .join('');
    });
    await expectCount(5);
    const buttons = page.locator('ul .badge');
    assert.deepEqual(
      (await buttons.allTextContents()).map((s) => s.split('· ')[1]),
      ['Brand match', 'Name linked', 'Parent listed', 'Possible', 'No match']
    );
    await buttons.nth(0).click();
    const detail = page.getByRole('dialog', { name: 'IND register details for bol', exact: true });
    assert.equal(await detail.getByText('Bol.com B.V.', { exact: true }).count(), 1);
    assert.equal(await detail.getByText('KVK 32147382', { exact: true }).count(), 1);
    assert.doesNotMatch(await detail.innerText(), /Ahold/);
    await page.keyboard.press('Escape');
    await buttons.nth(1).click();
    const directPanel = page.getByRole('dialog', {
      name: 'IND register details for Test Shop',
      exact: true,
    });
    assert.equal(await directPanel.getByText('KVK 02093714', { exact: true }).count(), 1);
    assert.equal(
      await directPanel.getByRole('link', { name: /Review source/ }).getAttribute('href'),
      'https://company.example/brand'
    );
    await page.keyboard.press('Escape');
    for (const colorScheme of ['dark', 'light']) {
      await page.emulateMedia({ colorScheme });
      await popup.emulateMedia({ colorScheme });
      const colors = (nodes) =>
        nodes.map((n) => [getComputedStyle(n).backgroundColor, getComputedStyle(n).color]);
      const badgeColors = await buttons.evaluateAll(colors);
      const legendColors = await popup.locator('#filters em').evaluateAll(colors);
      assert.deepEqual(badgeColors, [legendColors[0], ...legendColors]);
      assert.equal(new Set(legendColors.map(([bg]) => bg)).size, 4);
      const luma = (rgb) =>
        rgb
          .match(/\d+/g)
          .map((x) => Number(x) / 255)
          .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
          .reduce((v, n, i) => v + n * [0.2126, 0.7152, 0.0722][i], 0);
      for (const swatch of legendColors) {
        const [lo, hi] = swatch.map(luma).sort((a, b) => a - b);
        assert.ok((hi + 0.05) / (lo + 0.05) >= 4.5, swatch.join(' '));
      }
    }
    await popup.locator('[value=related]').uncheck();
    await expectCount(1, '[data-ind-filter-hidden]');
    assert.equal(await page.locator('li:visible [data-ind-job-badge=listed]').count(), 2);
    await popup.locator('[value=listed]').uncheck();
    await expectCount(3, '[data-ind-filter-hidden]');
    await popup.locator('#reset').click();
    await expectCount(0, '[data-ind-filter-hidden]');
    console.log(
      'PASS re-ranked legacy cache, direct evidence, filters and badge contrast in both themes'
    );
    // The native boundary is stubbed only in this disposable Chromium profile.
    const options = await ctx.newPage();
    options.setDefaultTimeout(5500);
    await options.setViewportSize({ width: 800, height: 940 });
    await options.goto(base + '/plan.html');
    await options.getByText('Local only', { exact: true }).waitFor();
    await options.waitForFunction(() => !document.querySelector('#connect').disabled);
    await options.getByText(/3 saved employers/).waitFor();
    await options.screenshot({ path: path.join(output, 'research.png'), fullPage: true });
    await require('./library.cjs')({ popup, options, sw, ctx, base, output });
    await options.evaluate(() => {
      chrome.permissions.request = async () => true;
      chrome.permissions.contains = async () => true;
    });
    await sw.evaluate(() => {
      self.fakeNames = [];
      self.authActions = [];
      chrome.runtime.connectNative = () => {
        let deliver;
        return {
          onMessage: {
            addListener(f) {
              deliver = f;
            },
          },
          onDisconnect: { addListener() {} },
          disconnect() {},
          postMessage(msg) {
            if (msg.action === 'profiles')
              return deliver({
                ok: true,
                profiles: [
                  { index: 0, current: false, state: 'setup incomplete' },
                  { index: 1, current: true, state: 'connected' },
                ],
              });
            if (msg.action === 'connect' || msg.action === 'connectNew') {
              self.authActions.push(msg);
              return deliver({ ok: true, models: [{ id: 'gpt-test', title: 'Test' }] });
            }
            if (msg.action === 'logout') return deliver({ ok: true, revoked: true });
            self.fakeNames.push(msg.name);
            if (msg.name === 'Deferred Employer') {
              self.completeResearch = () => deliver({ ok: true, hits: [] });
              return;
            }
            const hits =
              msg.name === 'Test Job Brand'
                ? [
                    {
                      type: 'parent',
                      legalName: 'Teqplay B.V.',
                      kvk: '61880213',
                      url: 'https://company.example/research',
                    },
                  ]
                : [];
            deliver(msg.name === 'Limit Test' ? { ok: false, error: 'limit' } : { ok: true, hits });
          },
        };
      };
    });
    await options.getByRole('button', { name: 'Use a different ChatGPT account' }).click();
    await options.getByText('Using ChatGPT plan', { exact: true }).waitFor();
    assert.equal(await options.locator('#profiles').inputValue(), '1');
    assert.deepEqual(await sw.evaluate(() => self.authActions), [{ action: 'connectNew' }]);
    await options.locator('#profiles').selectOption('0');
    await options.locator('#connect').click();
    await options.getByText('Using ChatGPT plan', { exact: true }).waitFor();
    assert.deepEqual((await sw.evaluate(() => self.authActions))[1], { action: 'connect', profile: 0 });
    await options.locator('#different').click();
    await options.getByText('Using ChatGPT plan', { exact: true }).waitFor();
    assert.deepEqual((await sw.evaluate(() => self.authActions))[2], { action: 'connectNew' });
    assert.equal(await options.getByText('Paid API off', { exact: true }).count(), 1);
    await options.getByText('Today’s saved research added 2 matches across 3 employers.').waitFor();
    await options.locator('#cap').selectOption('100');
    await options.getByRole('button', { name: 'Save settings' }).click();
    await options.getByText(/of 100 checks used today/).waitFor();
    await options.reload();
    await options.getByText(/of 100 checks used today/).waitFor();
    assert.equal(await options.locator('#cap').inputValue(), '100');
    assert.equal(await options.locator('#enabled').isChecked(), true);
    assert.equal(await options.getByText('Paid API off', { exact: true }).count(), 1);
    console.log('PASS enabled ChatGPT plan and 100 daily checks persisted after settings reload');
    await page.evaluate(() => {
      document.querySelector('ul').innerHTML = [
        ['Overseas Netherlands', 'Amsterdam, NY, United States'],
        ['Unknown Region', 'Europe (Remote)'],
        ['No Location', ''],
        ['Another foreign employer', 'Berlin, Germany'],
        ['ASML Netherlands B.V.', 'London, United Kingdom'],
        ['Test Job Brand', 'Antwerp, Belgium'],
        ['Ambiguous town', 'Hasselt (On-site)'],
        ['Eneco', 'Utrecht, Nederland'],
      ]
        .map(
          ([n, l]) =>
            '<li class="job-card-container"><h3>Manager Netherlands</h3><div class="job-card-container__primary-description">' +
            n +
            '</div><span class="job-search-card__location">' +
            l +
            '</span></li>'
        )
        .join('');
      document.querySelector('.job-details-jobs-unified-top-card').innerHTML =
        '<span class="job-details-jobs-unified-top-card__company-name">Foreign detail employer</span><span class="job-details-jobs-unified-top-card__primary-description-container">Brussels, Belgium · 1 day ago</span>';
    });
    await page.bringToFront();
    await expectCount(1);
    await page.getByRole('button', { name: /^Eneco · IND Listed/ }).waitFor();
    assert.equal(await page.locator('li:visible').count(), 8);
    await popup.waitForFunction(() =>
      document.getElementById('status').textContent.includes('7 skipped')
    );
    assert.equal(
      await page.locator('.job-details-jobs-unified-top-card [data-ind-job-badge]').count(),
      0
    );
    assert.deepEqual(
      (await sw.evaluate(() => self.fakeNames)).filter((n) =>
        /Overseas|Unknown Region|No Location|foreign|Test Job Brand|Foreign detail|Ambiguous town/.test(
          n
        )
      ),
      []
    );
    await page
      .locator('li .job-search-card__location')
      .last()
      .evaluate((el) => (el.textContent = 'Brussels, Belgium'));
    await expectCount(0);
    await page
      .locator('li .job-search-card__location')
      .last()
      .evaluate((el) => (el.textContent = 'Netherlands (Remote)'));
    await expectCount(1);
    console.log(
      'PASS foreign and unknown locations skipped before research, Dutch remote included, reused nodes updated'
    );
    await page.evaluate(() => {
      document.querySelector('ul').innerHTML = [
        'Test Job Brand',
        'Test Job Brand',
        'Deferred Employer',
        'Test–Network BV',
        'B.V. Test - Network',
        'Eneco',
        'ING Nederland',
      ]
        .map(
          (n, i) =>
            '<li class="job-card-container"><h3>Engineer</h3><div class="job-card-container__primary-description">' +
            n +
            '</div><small>Rotterdam</small></li>'
        )
        .join('');
    });
    await expectCount(7);
    const researched = page.getByRole('button', {
      name: 'Test Job Brand · IND Parent listed. Show register details',
      exact: true,
    });
    await researched.first().waitFor();
    assert.equal(await researched.count(), 2);
    assert.equal(
      (await sw.evaluate(() => self.fakeNames)).filter((n) => n === 'Test Job Brand').length,
      1
    );
    await page.getByRole('button', { name: /Deferred Employer · IND Checking/ }).waitFor();
    await researched.first().click();
    const aiPanel = page.getByRole('dialog', {
      name: 'IND register details for Test Job Brand',
      exact: true,
    });
    assert.equal(await aiPanel.getByText('KVK 61880213').count(), 1);
    await sw.evaluate(() => self.completeResearch());
    await page.getByRole('button', { name: /Deferred Employer · IND No match/ }).waitFor();
    await page.getByRole('button', { name: /B.V. Test - Network · IND No match/ }).waitFor();
    const variants = (await sw.evaluate(() => self.fakeNames)).filter((n) => n.includes('Network'));
    assert.deepEqual(variants, ['Test–Network BV']);
    assert.equal(await aiPanel.isVisible(), true);
    console.log(
      'PASS progressive badges, equivalent company spellings share one check and unrelated open evidence stays open'
    );
    assert.equal(
      await aiPanel.getByRole('link', { name: /Review source/ }).getAttribute('href'),
      'https://company.example/research'
    );
    await page.keyboard.press('Escape');
    await page.evaluate(
      () =>
        (document.querySelector('.job-card-container__primary-description').textContent = 'Limit Test')
    );
    await options.getByText(/usage limit was reached/).waitFor();
    await page.getByRole('button', { name: /^Limit Test · IND No match/ }).waitFor();
    await options.locator('#clear').click();
    await options.getByText(/Cleared saved research/).waitFor();
    await options.locator('#results').waitFor({ state: 'hidden' });
    await options.getByText(/0 saved employers/).waitFor();
    await page.getByRole('button', { name: /Test Job Brand · IND No match/ }).waitFor();
    await options.locator('#disconnect').click();
    await options.getByText('Local only', { exact: true }).waitFor();
    await options.close();
    await page.bringToFront();
    console.log(
      'PASS simulated sign-in, research badges, repeated employers, usage pause and clearing evidence'
    );
    await page.setViewportSize({ width: 355, height: 730 });
    await page.goto('https://www.linkedin.com/jobs/search/');
    await expectCount(5);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    for (const b of await page.locator('.badge,.language').all()) {
      const r = await b.boundingBox();
      assert.ok(r && r.x >= 0 && r.x + r.width <= 355);
    }
    await page.locator('.badge').first().click();
    const panel = await page.locator('.panel').first().boundingBox();
    assert.ok(panel && panel.x >= 0 && panel.x + panel.width <= 355);
    await screenshot('narrow');
    await page.keyboard.press('Escape');
    await page.emulateMedia({ colorScheme: 'dark' });
    await screenshot('dark');
    console.log('PASS narrow layout and bounded evidence overlay');
    await page.goto('https://www.linkedin.com/feed/');
    await page.waitForTimeout(300);
    await expectCount(0);

    await ctx.setOffline(true);
    await page.goto(base + '/preview.html');
    await expectCount(5);
    assert.equal(await page.locator('.badge').count(), 5);
    await popup.waitForFunction(
      () => document.getElementById('status').textContent.includes('5 of 5'),
      null,
      { polling: 100 }
    );
    await popup.locator('[value=none]').uncheck();
    await expectCount(1, '[data-ind-filter-hidden]');
    await popup.waitForFunction(
      () => document.getElementById('status').textContent.includes('4 of 5'),
      null,
      { polling: 100 }
    );
    await popup.locator('#reset').click();
    await expectCount(0, '[data-ind-filter-hidden]');
    console.log('PASS outside Jobs, offline preview and preview popup controls');
    await sw.evaluate(() => {
      self.fetch = async () => new Response('<html>Maintenance</html>');
    });
    await popup.locator('#refresh').click();
    await popup.waitForFunction(
      () => document.getElementById('update').textContent.includes('failed'),
      null,
      { polling: 100 }
    );
    assert.equal(await page.locator('.badge').count(), 5);
    console.log('PASS invalid update retains verified register');
    assert.deepEqual(errors, []);
  } finally {
    await ctx.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
