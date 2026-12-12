import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const extDir = resolve(root, 'extension');

async function launchExtension(locale) {
  const userDataDir = await mkdtemp(join(tmpdir(), 'lingo-i18n-'));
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

test('all 54 extension _locales messages.json files are complete and synced with locales.js (no zh_CN)', async () => {
  const localesRoot = resolve(extDir, '_locales');
  const dirs = (await readdir(localesRoot, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  assert.equal(dirs.length, 54);
  assert.equal(dirs.includes('zh_CN'), false);

  const en = JSON.parse(await readFile(resolve(localesRoot, 'en', 'messages.json'), 'utf8'));
  const enKeys = Object.keys(en).sort();
  assert.equal(enKeys.length, 256);

  for (const loc of dirs) {
    const data = JSON.parse(await readFile(resolve(localesRoot, loc, 'messages.json'), 'utf8'));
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
  assert.deepEqual(Object.keys(bundles).sort(), dirs);
  for (const loc of dirs) {
    const data = JSON.parse(await readFile(resolve(localesRoot, loc, 'messages.json'), 'utf8'));
    for (const k of enKeys) {
      const resolved = bundles[loc]?.[k] ?? bundles.en[k];
      assert.equal(resolved, data[k].message, `locales.js mismatch at ${loc}.${k}`);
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
    const optionsBtn = playerPage.getByRole('button', { name: ja.lingoOptions.message });
    await optionsBtn.waitFor();
    await optionsBtn.click();
    await playerPage.getByRole('button', { name: ja.allSettings.message }).click();
    await playerPage.getByRole('dialog', { name: ja.lingoSettings.message }).waitFor();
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
