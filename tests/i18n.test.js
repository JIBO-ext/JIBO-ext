import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const extDir = resolve(root, 'extension');
const storeUrl = 'https://chromewebstore.google.com/detail/kbfdhgjmniakpjeamfgcnhbaeebafmga';
// The download links follow the extension's version (scripts/sync-version.mjs).
const { version } = JSON.parse(await readFile(resolve(root, 'extension', 'manifest.json'), 'utf8'));
const chromeZipUrl = `https://jibo-ext.github.io/downloads/JIBO-Chrome-${version}.zip`;
const safariZipUrl = `https://jibo-ext.github.io/downloads/JIBO-Safari-${version}.zip`;

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.zip': 'application/zip'
};

function startStaticServer() {
  const server = http.createServer(async (req, res) => {
    try {
      const reqPath = new URL(req.url, 'http://127.0.0.1').pathname;
      const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
      const fullPath = resolve(root, rel);
      if (!fullPath.startsWith(root)) {
        res.writeHead(403).end();
        return;
      }
      const data = await readFile(fullPath);
      res.writeHead(200, { 'Content-Type': mimeTypes[extname(fullPath)] || 'application/octet-stream' });
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolveServer) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolveServer({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function launchExtension(locale) {
  const userDataDir = await mkdtemp(join(tmpdir(), 'jibo-i18n-'));
  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: 'chromium',
    headless: true,
    locale,
    args: [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`]
  });
  const worker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const extensionId = new URL(worker.url()).hostname;
  return {
    context,
    extensionId,
    async close() {
      await context.close();
      await rm(userDataDir, { recursive: true, force: true });
    }
  };
}

test('download links, the README, the Xcode project and the Info.plists follow the manifest version', async () => {
  const { syncVersion } = await import('../scripts/sync-version.mjs');
  assert.deepEqual((await syncVersion({ check: true })).stale, [], 'Run node scripts/sync-version.mjs.');
  for (const plist of ['App/Info-macOS.plist', 'App/Info-iOS.plist', 'Extension/Info-macOS.plist', 'Extension/Info-iOS.plist'])
    assert.match(
      await readFile(resolve(root, 'safari', plist), 'utf8'),
      /<key>CFBundleShortVersionString<\/key>\s*<string>\$\(MARKETING_VERSION\)<\/string>/,
      plist
    );
  assert.ok((await readFile(resolve(root, 'CHANGELOG.md'), 'utf8')).includes('\n## ' + version + '\n'), 'CHANGELOG has no entry for ' + version);
});

test('all 54 extension _locales + 2 extra Taigi locales are complete and synced with locales.js (no zh_CN)', async () => {
  const localesRoot = resolve(extDir, '_locales');
  const extraRoot = resolve(extDir, 'extra_locales');
  const dirs = (await readdir(localesRoot, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  assert.equal(dirs.length, 54);
  assert.equal(dirs.includes('zh_CN'), false);

  const extraDirs = (await readdir(extraRoot, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  assert.deepEqual(extraDirs, ['nan_Hant', 'nan_Latn']);

  const allSources = [
    ...dirs.map((loc) => [loc, resolve(localesRoot, loc, 'messages.json')]),
    ...extraDirs.map((loc) => [loc, resolve(extraRoot, loc, 'messages.json')])
  ].sort((a, b) => a[0].localeCompare(b[0]));

  const en = JSON.parse(await readFile(resolve(localesRoot, 'en', 'messages.json'), 'utf8'));
  const enKeys = Object.keys(en).sort();
  assert.equal(enKeys.length, 256);

  for (const [loc, msgPath] of allSources) {
    const data = JSON.parse(await readFile(msgPath, 'utf8'));
    assert.deepEqual(Object.keys(data).sort(), enKeys, `${loc} key mismatch`);
    for (const k of enKeys) {
      const msg = data[k]?.message;
      assert.equal(typeof msg, 'string', `${loc}.${k} not string`);
      assert.ok(msg.length > 0, `${loc}.${k} empty`);
      for (const m of en[k].message.matchAll(/\$[1-9]/g)) {
        assert.ok(msg.includes(m[0]), `${loc}.${k} missing placeholder ${m[0]}`);
      }
    }
  }

  const bundlesCtx = {};
  runInNewContext(await readFile(resolve(extDir, 'locales.js'), 'utf8'), bundlesCtx);
  const bundles = bundlesCtx.__IntertitleLocales;
  assert.deepEqual(Object.keys(bundles).sort(), allSources.map(([loc]) => loc));
  for (const [loc, msgPath] of allSources) {
    const data = JSON.parse(await readFile(msgPath, 'utf8'));
    for (const k of enKeys) {
      const resolved = bundles[loc]?.[k] ?? bundles.en[k];
      assert.equal(resolved, data[k].message, `locales.js mismatch at ${loc}.${k}`);
    }
  }
});

test('all 55 site locale files exist, evaluate cleanly, and match en.js keys and tokens (no zh-CN)', async () => {
  const siteI18nSrc = await readFile(resolve(root, 'site', 'i18n.js'), 'utf8');
  const siteWindow = {
    location: { search: '' },
    navigator: { languages: ['en'], language: 'en' },
    document: { readyState: 'loading', addEventListener() {} }
  };
  runInNewContext(siteI18nSrc, {
    window: siteWindow,
    document: siteWindow.document,
    location: siteWindow.location,
    navigator: siteWindow.navigator,
    URLSearchParams
  });
  const listedLocales = siteWindow.JiboSiteI18n.locales.map(([code]) => code);
  assert.equal(listedLocales.length, 55);
  assert.equal(listedLocales.includes('zh-CN'), false);
  assert.equal(listedLocales.includes('nan-Latn'), true);
  assert.equal(listedLocales.includes('nan-Hant'), true);

  const enCtx = { window: {} };
  runInNewContext(await readFile(resolve(root, 'site', 'locales', 'en.js'), 'utf8'), enCtx);
  const enDict = enCtx.window.__JiboSiteLocales.en;
  const enKeys = Object.keys(enDict).sort();
  assert.equal(enKeys.length, 132);

  const tokenShape = (str) =>
    [...str.matchAll(/\{\{(strong|em|b):([^}]+)\}\}|\{\{br\}\}/g)].map((m) => m[1] || 'br').sort();

  for (const code of listedLocales) {
    const ctx = { window: {} };
    runInNewContext(await readFile(resolve(root, 'site', 'locales', `${code}.js`), 'utf8'), ctx);
    const dict = ctx.window.__JiboSiteLocales[code];
    assert.ok(dict, `Missing dict for ${code}`);
    assert.deepEqual(Object.keys(dict).sort(), enKeys, `${code} key mismatch`);
    for (const k of enKeys) {
      const val = dict[k];
      assert.equal(typeof val, 'string', `${code}.${k} not string`);
      assert.ok(val.length > 0, `${code}.${k} empty`);
      assert.equal(/[<>]/.test(val), false, `${code}.${k} contains raw HTML angle brackets`);
      assert.deepEqual(tokenShape(val), tokenShape(enDict[k]), `${code}.${k} token mismatch`);
    }
  }
});

test('extension UI renders in Japanese (ja-JP) across popup, words page, and player settings', async () => {
  const ja = JSON.parse(await readFile(resolve(extDir, '_locales', 'ja', 'messages.json'), 'utf8'));
  const ext = await launchExtension('ja-JP');
  try {
    const popup = await ext.context.newPage();
    await popup.goto(`chrome-extension://${ext.extensionId}/popup.html`);
    assert.equal(await popup.evaluate(() => document.documentElement.lang), 'ja-JP');
    assert.equal(await popup.evaluate(() => document.documentElement.dir), 'ltr');
    await popup.getByRole('heading', { name: ja.popupYourLanguages.message }).waitFor();
    await popup.getByRole('button', { name: ja.myWords.message }).waitFor();
    await popup.getByText(ja.openSupportedSite.message).waitFor();
    await popup.close();

    const words = await ext.context.newPage();
    await words.goto(`chrome-extension://${ext.extensionId}/words.html`);
    assert.equal(await words.title(), ja.wordsPageTitle.message);
    await words.getByRole('heading', { name: ja.myWords.message }).waitFor();
    assert.equal(
      await words.getByPlaceholder(ja.wordsSearchPlaceholder.message).getAttribute('placeholder'),
      ja.wordsSearchPlaceholder.message
    );
    await words.getByRole('button', { name: ja.exportAnki.message }).waitFor();
    await words.getByText(ja.wordsEmpty.message).waitFor();
    await words.close();

    const playerPage = await ext.context.newPage();
    await playerPage.route('https://www.youtube.com/watch*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: `<!doctype html><html><body>
          <div id="movie_player">
            <video style="width:720px;height:405px"></video>
            <div class="ytp-right-controls"><button class="ytp-subtitles-button">CC</button></div>
          </div>
          <script>
            window.ytInitialPlayerResponse = {
              videoDetails: { videoId: '101' },
              captions: { playerCaptionsTracklistRenderer: { captionTracks: [] } }
            };
          </script>
        </body></html>`
      })
    );
    await playerPage.goto('https://www.youtube.com/watch?v=101');
    const optionsBtn = playerPage.getByRole('button', { name: ja.jiboOptions.message });
    await optionsBtn.waitFor();
    await optionsBtn.click();
    await playerPage.getByRole('button', { name: ja.allSettings.message }).click();
    await playerPage.getByRole('dialog', { name: ja.jiboSettings.message }).waitFor();
    await playerPage.getByRole('tab', { name: ja.tabAppearance.message }).click();
    await playerPage.getByLabel(ja.appearanceFirstSize.message).waitFor();
    await playerPage.close();
  } finally {
    await ext.close();
  }
});

test('extension UI renders in Arabic (ar) with RTL direction and supports ?lang=zh-TW on extension pages', async () => {
  const ar = JSON.parse(await readFile(resolve(extDir, '_locales', 'ar', 'messages.json'), 'utf8'));
  const zhTw = JSON.parse(await readFile(resolve(extDir, '_locales', 'zh_TW', 'messages.json'), 'utf8'));
  const ext = await launchExtension('ar');
  try {
    const popup = await ext.context.newPage();
    await popup.goto(`chrome-extension://${ext.extensionId}/popup.html`);
    assert.equal(await popup.evaluate(() => document.documentElement.lang), 'ar');
    assert.equal(await popup.evaluate(() => document.documentElement.dir), 'rtl');
    await popup.getByRole('heading', { name: ar.popupYourLanguages.message }).waitFor();
    await popup.close();

    const words = await ext.context.newPage();
    await words.goto(`chrome-extension://${ext.extensionId}/words.html`);
    assert.equal(await words.evaluate(() => document.documentElement.dir), 'rtl');
    await words.getByRole('heading', { name: ar.myWords.message }).waitFor();

    await words.goto(`chrome-extension://${ext.extensionId}/words.html?lang=zh-TW`);
    assert.equal(await words.evaluate(() => document.documentElement.lang), 'zh-TW');
    assert.equal(await words.evaluate(() => document.documentElement.dir), 'ltr');
    await words.getByRole('heading', { name: zhTw.myWords.message }).waitFor();
    await words.close();
  } finally {
    await ext.close();
  }
});

test('extension UI supports Taigi POJ (nan-Latn) and Taigi Han-Lo (nan-Hant) via popup switcher and ?lang', async () => {
  const poj = JSON.parse(await readFile(resolve(extDir, 'extra_locales', 'nan_Latn', 'messages.json'), 'utf8'));
  const hanlo = JSON.parse(await readFile(resolve(extDir, 'extra_locales', 'nan_Hant', 'messages.json'), 'utf8'));
  const ext = await launchExtension('en-US');
  try {
    const popup = await ext.context.newPage();
    await popup.goto(`chrome-extension://${ext.extensionId}/popup.html`);
    await popup.locator('#ui-lang').selectOption('nan-Latn');
    await popup.getByRole('heading', { name: poj.popupYourLanguages.message }).waitFor();
    assert.equal(await popup.evaluate(() => document.documentElement.lang), 'nan-Latn');

    // Persisted ui.lang applies to words.html automatically
    const words = await ext.context.newPage();
    await words.goto(`chrome-extension://${ext.extensionId}/words.html`);
    assert.equal(await words.evaluate(() => document.documentElement.lang), 'nan-Latn');
    await words.getByRole('heading', { name: poj.myWords.message }).waitFor();

    // Switch to Taigi Han-Lo in popup
    await popup.locator('#ui-lang').selectOption('nan-Hant');
    await popup.getByRole('heading', { name: hanlo.popupYourLanguages.message }).waitFor();
    assert.equal(await popup.evaluate(() => document.documentElement.lang), 'nan-Hant');

    // ?lang=nan-Hant and ?lang=nan-Latn override directly
    await words.goto(`chrome-extension://${ext.extensionId}/words.html?lang=nan-Hant`);
    assert.equal(await words.evaluate(() => document.documentElement.lang), 'nan-Hant');
    await words.getByRole('heading', { name: hanlo.myWords.message }).waitFor();
    await words.close();
    await popup.close();
  } finally {
    await ext.close();
  }
});

test('product page defaults to Chrome Web Store with custom ZIP 2nd and supports 55 languages and RTL', async () => {
  const { server, baseUrl } = await startStaticServer();
  const userDataDir = await mkdtemp(join(tmpdir(), 'jibo-site-'));
  let enCtx;
  try {
    enCtx = await chromium.launchPersistentContext(userDataDir, {
      channel: 'chromium',
      headless: true,
      locale: 'en-US'
    });
    const page = await enCtx.newPage();
    await page.goto(baseUrl);

    assert.equal(await page.locator('#site-lang option').count(), 55);
    assert.equal(await page.locator('.feature-item').count(), 6);
    assert.ok(
      (await page.locator('link[href*="family=Huninn"]').count()) > 0,
      'Huninn font stylesheet link should be present'
    );
    const btnFont = await page.locator('.hero-actions .button-dark .btn-label').evaluate((el) => {
      const s = getComputedStyle(el);
      return { size: s.fontSize, weight: s.fontWeight };
    });
    assert.equal(btnFont.size, '12px');
    assert.equal(btnFont.weight, '700');
    assert.equal(await page.locator('.hero-actions .button-dark').getAttribute('href'), storeUrl);
    assert.equal(await page.locator('.feature-band .button-light').getAttribute('href'), storeUrl);
    assert.equal(await page.locator('#panel-chrome .button-dark').getAttribute('href'), storeUrl);

    // Platforms section appears after Features in both nav and main flow
    assert.deepEqual(
      await page.locator('.topbar nav a').evaluateAll((els) => els.map((el) => el.getAttribute('href'))),
      ['#how', '#features', '#platforms', '#install']
    );
    assert.deepEqual(
      await page.locator('main > section[id]').evaluateAll((els) => els.map((el) => el.id)),
      ['how', 'features', 'platforms', 'install']
    );

    // Switching hero platform tabs must not scroll the page, and the preview
    // shows the same scene, subtitles and footer on every platform.
    assert.equal(await page.locator('.hero-art .hero-card-pill').count(), 0);
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    const previewTexts = new Set();
    for (const platform of ['safari-mac', 'safari-ipad', 'chrome']) {
      await page.locator(`[data-platform-switch="${platform}"]`).click();
      await page.waitForTimeout(200);
      assert.equal(await page.locator('.hero-art').getAttribute('data-hero-platform'), platform);
      assert.equal(await page.evaluate(() => window.scrollY), 0);
      const caption = page.locator('.hero-art .captions .caption-main');
      const footer = page.locator('.hero-art .frame-footer-right');
      assert.equal(await caption.isVisible(), true);
      assert.equal(await footer.isVisible(), true);
      previewTexts.add(`${await caption.textContent()}|${(await footer.textContent()).trim()}`);
    }
    assert.equal(previewTexts.size, 1);

    const customDetails = page.locator('#custom-install');
    assert.equal(await customDetails.evaluate((el) => el.open), false);
    assert.equal(await customDetails.locator(`a[href="${chromeZipUrl}"]`).count(), 1);
    await customDetails.locator('summary').click();
    assert.equal(await customDetails.evaluate((el) => el.open), true);

    // 3-platform tabs: Chrome on PC (default), Safari on Mac, Safari on iPad
    const tabChrome = page.locator('#tab-chrome');
    const tabMac = page.locator('#tab-safari-mac');
    const tabIpad = page.locator('#tab-safari-ipad');
    assert.equal(await tabChrome.getAttribute('aria-selected'), 'true');
    assert.equal(await page.locator('#panel-safari-mac').getAttribute('hidden'), 'until-found');
    assert.equal(await page.locator('#panel-safari-ipad').getAttribute('hidden'), 'until-found');

    await tabChrome.focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await tabMac.getAttribute('aria-selected'), 'true');
    assert.equal(await page.locator('#panel-safari-mac').isVisible(), true);
    assert.equal(await page.locator(`#panel-safari-mac a[href="${safariZipUrl}"]`).count(), 1);
    assert.equal(await page.locator('.hero-art').getAttribute('data-hero-platform'), 'safari-mac');

    await page.keyboard.press('ArrowRight');
    assert.equal(await tabIpad.getAttribute('aria-selected'), 'true');
    assert.equal(await page.locator('#panel-safari-ipad').isVisible(), true);
    assert.equal(await page.locator('.hero-art').getAttribute('data-hero-platform'), 'safari-ipad');
    await tabChrome.click();
    assert.equal(await tabChrome.getAttribute('aria-selected'), 'true');

    // ?lang=ja
    const jaCtx = { window: {} };
    runInNewContext(await readFile(resolve(root, 'site', 'locales', 'ja.js'), 'utf8'), jaCtx);
    const ja = jaCtx.window.__JiboSiteLocales.ja;
    await page.goto(`${baseUrl}/?lang=ja`);
    await page.waitForFunction(() => document.documentElement.lang === 'ja');
    assert.equal(await page.evaluate(() => document.documentElement.dir), 'ltr');
    assert.equal(await page.title(), ja.metaTitle);
    assert.equal(await page.locator('meta[name="description"]').getAttribute('content'), ja.metaDescription);
    assert.equal(await page.locator('#panel-chrome .button-dark .btn-label').textContent(), ja.storeCta);
    assert.equal(await page.locator('#panel-chrome .install-method-head h3').textContent(), ja.storeMethodTitle);
    assert.equal(await page.locator('#custom-install .custom-install-title').textContent(), ja.customInstallTitle);

    // ?lang=nan-Latn (Tâi-gí Pe̍h-ōe-jī) and #site-lang=nan-Hant (台語漢羅)
    const pojCtx = { window: {} };
    runInNewContext(await readFile(resolve(root, 'site', 'locales', 'nan-Latn.js'), 'utf8'), pojCtx);
    const pojSite = pojCtx.window.__JiboSiteLocales['nan-Latn'];
    await page.goto(`${baseUrl}/?lang=nan-Latn`);
    await page.waitForFunction(() => document.documentElement.lang === 'nan-Latn');
    assert.equal(await page.title(), pojSite.metaTitle);
    assert.equal(await page.locator('#panel-chrome .button-dark .btn-label').textContent(), pojSite.storeCta);

    const hanloCtx = { window: {} };
    runInNewContext(await readFile(resolve(root, 'site', 'locales', 'nan-Hant.js'), 'utf8'), hanloCtx);
    const hanloSite = hanloCtx.window.__JiboSiteLocales['nan-Hant'];
    await page.selectOption('#site-lang', 'nan-Hant');
    await page.waitForFunction(() => document.documentElement.lang === 'nan-Hant');
    assert.equal(await page.title(), hanloSite.metaTitle);
    assert.equal(await page.locator('#panel-chrome .button-dark .btn-label').textContent(), hanloSite.storeCta);

    // Switch to Arabic via #site-lang and verify RTL + localStorage persistence
    const arCtx = { window: {} };
    runInNewContext(await readFile(resolve(root, 'site', 'locales', 'ar.js'), 'utf8'), arCtx);
    const ar = arCtx.window.__JiboSiteLocales.ar;
    await page.selectOption('#site-lang', 'ar');
    await page.waitForFunction(() => document.documentElement.dir === 'rtl');
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'ar');
    assert.equal(await page.evaluate(() => localStorage.getItem('jibo.site.lang')), 'ar');
    assert.equal(await page.locator('#panel-chrome .button-dark .btn-label').textContent(), ar.storeCta);

    await page.goto(baseUrl);
    await page.waitForFunction(() => document.documentElement.lang === 'ar');
    assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
    await enCtx.close();
    enCtx = null;

    // Auto-detect navigator.language = zh-TW
    const zhDir = await mkdtemp(join(tmpdir(), 'jibo-site-zh-'));
    const zhBrowser = await chromium.launchPersistentContext(zhDir, {
      channel: 'chromium',
      headless: true,
      locale: 'zh-TW'
    });
    try {
      const zhPage = await zhBrowser.newPage();
      await zhPage.goto(baseUrl);
      await zhPage.waitForFunction(() => document.documentElement.lang === 'zh-TW');
      const zhCtx = { window: {} };
      runInNewContext(await readFile(resolve(root, 'site', 'locales', 'zh-TW.js'), 'utf8'), zhCtx);
      assert.equal(await zhPage.title(), zhCtx.window.__JiboSiteLocales['zh-TW'].metaTitle);
    } finally {
      await zhBrowser.close();
      await rm(zhDir, { recursive: true, force: true });
    }

    // Auto-detect Mac Safari and iPadOS Safari on initial load
    for (const { expected, touchPoints, expectedHref } of [
      { expected: 'safari-mac', touchPoints: 0, expectedHref: safariZipUrl },
      { expected: 'safari-ipad', touchPoints: 5, expectedHref: '#install' }
    ]) {
      const simDir = await mkdtemp(join(tmpdir(), `jibo-site-${expected}-`));
      const simCtx = await chromium.launchPersistentContext(simDir, {
        channel: 'chromium',
        headless: true,
        locale: 'en-US',
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15'
      });
      try {
        await simCtx.addInitScript((mtp) => {
          Object.defineProperty(navigator, 'vendor', { get: () => 'Apple Computer, Inc.' });
          Object.defineProperty(navigator, 'userAgentData', { get: () => undefined });
          Object.defineProperty(navigator, 'maxTouchPoints', { get: () => mtp });
        }, touchPoints);
        const simPage = await simCtx.newPage();
        await simPage.goto(baseUrl);
        await simPage.waitForFunction(
          (p) => document.querySelector('.hero-art')?.getAttribute('data-hero-platform') === p,
          expected
        );
        assert.equal(
          await simPage.locator(`[data-platform-switch="${expected}"]`).getAttribute('aria-selected'),
          'true'
        );
        assert.equal(await simPage.locator(`#tab-${expected}`).getAttribute('aria-selected'), 'true');
        assert.equal(await simPage.locator(`#panel-${expected}`).isVisible(), true);
        assert.equal(await simPage.locator('#hero-primary-cta').getAttribute('href'), expectedHref);
        assert.equal(
          await simPage.locator(`[data-platform-card="${expected}"]`).evaluate((el) =>
            el.classList.contains('platform-card-accent')
          ),
          true
        );
        assert.equal(await simPage.evaluate(() => window.scrollY), 0);
      } finally {
        await simCtx.close();
        await rm(simDir, { recursive: true, force: true });
      }
    }
  } finally {
    await enCtx?.close().catch(() => {});
    await rm(userDataDir, { recursive: true, force: true });
    server.closeAllConnections?.();
    await new Promise((resolveClose) => server.close(resolveClose));
  }
});

test('appearance supports Google Fonts (loaded via background worker) and local installed fonts', async () => {
  const ext = await launchExtension('en-US');
  try {
    // Stub fetch in the extension service worker so the Google Font test is fast and offline-safe.
    const worker = ext.context.serviceWorkers()[0];
    await worker.evaluate(() => {
      const origFetch = globalThis.fetch;
      globalThis.fetch = async (url, init) => {
        const s = String(url);
        if (s.startsWith('https://fonts.googleapis.com/css2?family=Huninn')) {
          return new Response(
            "@font-face { font-family: 'Huninn'; font-style: normal; font-weight: 400; src: url(https://fonts.gstatic.com/s/huninn/test.woff2) format('woff2'); }",
            { status: 200, headers: { 'Content-Type': 'text/css' } }
          );
        }
        if (s === 'https://fonts.gstatic.com/s/huninn/test.woff2') {
          return new Response(new Uint8Array([0x77, 0x4f, 0x46, 0x32, 0x00, 0x01]), {
            status: 200,
            headers: { 'Content-Type': 'font/woff2' }
          });
        }
        return origFetch(url, init);
      };
    });

    const page = await ext.context.newPage();
    await page.route('https://www.youtube.com/watch*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: `<!doctype html><html><body>
          <div id="movie_player">
            <video style="width:720px;height:405px"></video>
            <div class="ytp-right-controls"><button class="ytp-subtitles-button">CC</button></div>
          </div>
          <script>
            window.queryLocalFonts = async () => [
              { family: 'GenYoMin2 TW' },
              { family: 'PingFang TC' },
              { family: 'PingFang TC' }
            ];
            window.ytInitialPlayerResponse = {
              videoDetails: { videoId: '101' },
              captions: { playerCaptionsTracklistRenderer: { captionTracks: [] } }
            };
          </script>
        </body></html>`
      })
    );
    await page.goto('https://www.youtube.com/watch?v=101');
    await page.getByRole('button', { name: 'JIBO options' }).click();
    await page.getByRole('button', { name: 'All settings' }).click();
    await page.getByRole('tab', { name: 'Appearance' }).click();

    // 1. Google Font
    await page.getByLabel('Font family').selectOption('google');
    await page.getByLabel('Google Font name').fill('Huninn');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await page.getByText('Loaded Huninn.').waitFor();
    const googleCss = await page.evaluate(() =>
      document.querySelector('#intertitles-controls').style.getPropertyValue('--caption-font')
    );
    assert.equal(googleCss, '"Huninn", sans-serif');

    // 2. Local installed fonts: manual typing AND Browse installed (real queryLocalFonts when permitted)
    await ext.context.grantPermissions(['local-fonts'], { origin: 'https://www.youtube.com' });
    await page.getByLabel('Font family').selectOption('local');
    const localInput = page.locator('#intertitles-controls >> #appearance-localFont');
    await localInput.fill('GenYoMin2 TW');
    await localInput.press('Enter');
    const localCss = await page.evaluate(() =>
      document.querySelector('#intertitles-controls').style.getPropertyValue('--caption-font')
    );
    assert.equal(localCss, '"GenYoMin2 TW", sans-serif');

    await page.getByRole('button', { name: 'Browse installed' }).click();
    await page.getByText(/Found \d+ installed fonts\./).waitFor();
    const localDropdown = page.locator('#intertitles-controls >> select[aria-label="Installed font name"]');
    assert.ok((await localDropdown.locator('option').count()) > 2);

    // 3. Reset defaults clears custom font
    await page.getByRole('button', { name: 'Reset defaults' }).click();
    const resetFont = await page.getByLabel('Font family').inputValue();
    assert.equal(resetFont, 'default');
    await page.close();
  } finally {
    await ext.close();
  }
});
