import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';

const safariDist = fileURLToPath(new URL('../dist-safari', import.meta.url));
const clock = (await readFile(new URL('clock.webm', import.meta.url))).toString('base64');
const videoTag =
  '<video muted preload="auto" style="width:720px;height:405px" src="data:video/webm;base64,' +
  clock +
  '"></video>';

let userDataDir;
let context;

async function installBridge(worker) {
  await worker.evaluate(() => {
    globalThis.__bridgeLog = [];
    globalThis.__packStatus = 'available';
    globalThis.__intertitleNativeBridge = async (msg) => {
      globalThis.__bridgeLog.push(msg);
      switch (msg.action) {
        case 'capabilities':
          return {
            translatorLanguages: ['en', 'es', 'fr', 'ja', 'zh-TW', 'zh-CN', 'it', 'ko'],
            modelLanguages: ['en', 'es', 'fr', 'de', 'ja', 'zh-TW', 'zh-CN', 'it', 'ko', 'pt', 'nl', 'da', 'nb', 'sv', 'tr', 'vi'],
            modelState: 'available'
          };
        case 'translator-availability':
          return { status: globalThis.__packStatus };
        case 'translator-availability-many': {
          const results = {};
          for (const t of msg.targets || []) results[t] = globalThis.__packStatus;
          return { results };
        }
        case 'translator-prepare':
          return { status: globalThis.__packStatus };
        case 'translator-download':
          setTimeout(() => {
            globalThis.__packStatus = 'available';
          }, 150);
          return { ok: true, status: 'downloading' };
        case 'translator-translate':
          return { text: `${msg.targetLanguage}:${msg.text}` };
        case 'translator-batch':
          return { texts: (msg.texts || []).map((t) => `${msg.targetLanguage}[batch]:${t}`) };
        case 'lm-availability':
          return { status: 'available' };
        case 'lm-prompt': {
          const props = msg.schema?.properties || {};
          if ('words' in props) {
            return {
              text: JSON.stringify({
                words: ['我們', '今天', '晚上', '一起', '去', '吃', '牛肉麵', '吧', '。']
              })
            };
          }
          if ('headword' in props) {
            return {
              text: JSON.stringify({
                headword: msg.prompt.includes('牛肉麵') ? '牛肉麵' : 'ciao',
                inLine: msg.prompt.includes('牛肉麵') ? '牛肉麵' : '',
                reading: msg.prompt.includes('牛肉麵') ? 'niou˧˥ ʐou˥˩ mjɛn˥˩' : 'ˈtʃa.o',
                partOfSpeech: 'noun',
                form: '',
                meaning: msg.prompt.includes('牛肉麵') ? 'beef noodle soup' : 'hello / bye',
                partOfSpeechLearn: '名詞',
                formLearn: '',
                meaningLearn: '牛肉湯麵'
              })
            };
          }
          return {
            text: JSON.stringify({
              senses: ['beef noodles'],
              usage: 'popular Taiwanese dish',
              sensesLearn: ['台灣常見麵食'],
              usageLearn: '名詞',
              examples: [
                { text: '這碗牛肉麵很好吃。', translation: 'This bowl of beef noodle soup is delicious.' },
                { text: '我們去吃牛肉麵吧。', translation: 'Let us go eat beef noodle soup.' }
              ]
            })
          };
        }
        case 'local-fonts':
          return { families: ['Apple LiGothic', 'PingFang TC', 'SF Pro'] };
        default:
          return {};
      }
    };
  });
}

before(async () => {
  userDataDir = await mkdtemp(join(tmpdir(), 'jibo-safari-'));
  context = await chromium.launchPersistentContext(userDataDir, {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${safariDist}`, `--load-extension=${safariDist}`]
  });
  const worker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  await installBridge(worker);
});

after(async () => {
  await context?.close();
  if (userDataDir) await rm(userDataDir, { recursive: true, force: true });
});

test('dist-safari manifest.json targets Safari 26+ with nativeMessaging and m.youtube.com', async () => {
  const manifest = JSON.parse(await readFile(join(safariDist, 'manifest.json'), 'utf8'));
  assert.equal(manifest.minimum_chrome_version, undefined);
  assert.equal(manifest.permissions.includes('nativeMessaging'), true);
  assert.equal(manifest.browser_specific_settings?.safari?.strict_min_version, '26.0');
  assert.equal(manifest.content_scripts[0].matches.includes('https://m.youtube.com/*'), true);
  assert.equal(manifest.content_scripts[1].matches.includes('https://m.youtube.com/*'), true);
  assert.equal(manifest.content_scripts[1].js[0], 'runtime.js');
});

test('Safari unlocks 15 Apple Intelligence languages, excludes Simplified Chinese, and regroups zh-Hant words', async () => {
  const worker = context.serviceWorkers()[0];
  await worker.evaluate(async () => {
    await chrome.storage.local.clear();
    await chrome.storage.local.set({
      'onboarding.done': true,
      'enabled.prime': true,
      'lang.first': 'zh-Hant',
      'lang.second': 'en'
    });
  });

  const page = await context.newPage();
  try {
    await page.route('https://www.primevideo.com/**', async (route) => {
      const u = new URL(route.request().url());
      if (u.pathname === '/GetVodPlaybackResources') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            timedTextUrls: {
              result: {
                subtitleUrls: [
                  { languageCode: 'zh-TW', displayName: '繁體中文', url: 'https://www.primevideo.com/zh-Hant.vtt' },
                  { languageCode: 'en', displayName: 'English', url: 'https://www.primevideo.com/en.vtt' }
                ]
              }
            }
          })
        });
      }
      if (u.pathname === '/zh-Hant.vtt') {
        return route.fulfill({
          status: 200,
          contentType: 'text/vtt',
          body: 'WEBVTT\n\n00:00:00.000 --> 00:00:08.000\n我們今天晚上一起去吃牛肉麵吧。\n\n00:00:10.000 --> 00:00:18.000\n我想再吃一次牛肉麵。\n'
        });
      }
      if (u.pathname === '/en.vtt') {
        return route.fulfill({
          status: 200,
          contentType: 'text/vtt',
          body: 'WEBVTT\n\n00:00:00.000 --> 00:00:08.000\nLet us eat beef noodle soup tonight.\n\n00:00:10.000 --> 00:00:18.000\nI want beef noodle soup again.\n'
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: `<!doctype html><html><body>${videoTag}<script>fetch('/GetVodPlaybackResources?titleId=1').then(r=>r.json());</script></body></html>`
      });
    });

    await page.goto('https://www.primevideo.com/detail/1');
    await page.waitForFunction(() => {
      const root = document.querySelector('#intertitles-controls')?.shadowRoot;
      const lines = [...(root?.querySelectorAll('.subs .line') || [])].map((el) => el.textContent);
      return lines[0] === '我們今天晚上一起去吃牛肉麵吧。' && lines[1] === 'Let us eat beef noodle soup tonight.';
    });

    // Verify playsinline enforced on Safari
    assert.equal(await page.locator('video').getAttribute('playsinline'), '');

    // Verify pause-time zh-Hant AI word regrouping merges 牛肉麵 into one clickable word span
    await page.waitForFunction(() => {
      const words = [...(document.querySelector('#intertitles-controls')?.shadowRoot?.querySelectorAll('.line:first-child .w') || [])];
      return words.some((w) => w.textContent === '牛肉麵');
    });

    // Hover/click 牛肉麵 and verify IPA reading + bilingual card + Save to My words
    await page.locator('#intertitles-controls .line:first-child .w', { hasText: '牛肉麵' }).click();
    const card = page.getByRole('dialog', { name: 'Word card' });
    await card.getByText('beef noodle soup', { exact: true }).waitFor();
    await card.getByText('牛肉湯麵', { exact: true }).waitFor();
    await card.getByText('niou˧˥ ʐou˥˩ mjɛn˥˩').waitFor();
    await card.getByRole('button', { name: 'Save to My words' }).click();
    await card.getByRole('button', { name: 'Remove from My words' }).waitFor();

    // Seek to second line and verify 牛肉麵 is underlined as saved even in a new line
    await page.locator('video').evaluate((v) => {
      v.currentTime = 12;
    });
    await page.waitForFunction(() => {
      const saved = [...(document.querySelector('#intertitles-controls')?.shadowRoot?.querySelectorAll('.line:first-child .w.saved') || [])];
      return saved.map((el) => el.textContent).join('').includes('牛肉麵');
    });

    // Word cards share the subtitle languages in General.
    await page.getByRole('button', { name: 'JIBO options' }).click();
    await page.getByRole('tab', { name: 'General' }).click();
    assert.equal(await page.getByLabel('Explain words in').count(), 0);
    const subtitleOptions = await page.getByLabel('Native language · line 2').locator('option').evaluateAll((options) =>
      options.map((option) => option.value)
    );
    assert.equal(['zh', 'zh-CN', 'zh-Hans'].some((code) => subtitleOptions.includes(code)), false);
    assert.equal(subtitleOptions.includes('zh-Hant'), true);

    // Verify native local font browsing via Safari bridge
    await page.getByRole('tab', { name: 'Appearance' }).click();
    await page.getByLabel('Font family').selectOption('local');
    await page.getByRole('button', { name: 'Browse installed' }).click();
    await page.getByText('Found 3 installed fonts.').waitFor();
  } finally {
    await page.close();
  }
});

test('Safari native batch translation and 1-click companion app pack download work end-to-end', async () => {
  const worker = context.serviceWorkers()[0];
  await worker.evaluate(async () => {
    globalThis.__bridgeLog = [];
    globalThis.__packStatus = 'downloadable';
    await chrome.storage.local.clear();
    await chrome.storage.local.set({
      'onboarding.done': true,
      'enabled.prime': true,
      'lang.first': 'es',
      'lang.second': 'ja'
    });
  });

  const page = await context.newPage();
  try {
    await page.route('https://www.primevideo.com/**', async (route) => {
      const u = new URL(route.request().url());
      if (u.pathname === '/GetVodPlaybackResources') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            timedTextUrls: {
              result: {
                subtitleUrls: [
                  { languageCode: 'es', displayName: 'Español', url: 'https://www.primevideo.com/es.vtt' }
                ]
              }
            }
          })
        });
      }
      if (u.pathname === '/es.vtt') {
        return route.fulfill({
          status: 200,
          contentType: 'text/vtt',
          body: 'WEBVTT\n\n00:00:00.000 --> 00:00:08.000\nHola mundo\n'
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: `<!doctype html><html><body>${videoTag}<script>fetch('/GetVodPlaybackResources?titleId=2').then(r=>r.json());</script></body></html>`
      });
    });

    await page.goto('https://www.primevideo.com/detail/2');
    await page.getByText('This title has no Japanese subtitles. It can be translated on this device.').waitFor();
    await page.getByRole('button', { name: 'Translate', exact: true }).click();

    await page.waitForFunction(() => {
      const lines = [...(document.querySelector('#intertitles-controls')?.shadowRoot?.querySelectorAll('.subs .line') || [])].map((el) => el.textContent);
      return lines[0] === 'Hola mundo' && lines[1] === 'ja[batch]:Hola mundo';
    });

    const actions = await worker.evaluate(() => globalThis.__bridgeLog.map((m) => m.action));
    assert.equal(actions.includes('translator-download'), true);
    assert.equal(actions.includes('translator-batch'), true);
  } finally {
    await page.close();
  }
});

test('m.youtube.com and iPad coarse-pointer touch controls + tap-to-peek work', async () => {
  const worker = context.serviceWorkers()[0];
  await worker.evaluate(async () => {
    await chrome.storage.local.clear();
    await chrome.storage.local.set({
      'onboarding.done': true,
      'enabled.youtube': true,
      'lang.first': 'fr',
      'lang.second': 'en',
      'visibility.second': 'blur'
    });
  });

  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1024,
    height: 768,
    deviceScaleFactor: 2,
    mobile: true
  });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  try {
    await page.route('https://m.youtube.com/**', async (route) => {
      const u = new URL(route.request().url());
      if (u.pathname === '/api/timedtext') {
        const lang = u.searchParams.get('lang');
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            wireMagic: 'pb3',
            events: [
              { tStartMs: 0, dDurationMs: 8000, segs: [{ utf8: `${lang} line 1` }] },
              { tStartMs: 10000, dDurationMs: 8000, segs: [{ utf8: `${lang} line 2` }] }
            ]
          })
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: `<!doctype html><html><body>
          <div id="player-container-id">${videoTag}</div>
          <script>
            window.ytInitialPlayerResponse = {
              videoDetails: { videoId: 'm101' },
              captions: {
                playerCaptionsTracklistRenderer: {
                  captionTracks: [
                    { languageCode: 'fr', name: { simpleText: 'Français' }, baseUrl: 'https://m.youtube.com/api/timedtext?v=m101&lang=fr' },
                    { languageCode: 'en', name: { simpleText: 'English' }, baseUrl: 'https://m.youtube.com/api/timedtext?v=m101&lang=en' }
                  ]
                }
              }
            };
          </script>
        </body></html>`
      });
    });

    await page.goto('https://m.youtube.com/watch?v=m101');
    await page.waitForFunction(() => {
      const lines = [...(document.querySelector('#intertitles-controls')?.shadowRoot?.querySelectorAll('.subs .line') || [])].map((el) => el.textContent);
      return lines[0] === 'fr line 1' && lines[1] === 'en line 1';
    });

    // Tap blurred line 2 to peek (reveal)
    const secondLine = page.locator('#intertitles-controls .subs .line').nth(1);
    assert.equal(await secondLine.evaluate((el) => el.classList.contains('reveal')), false);
    await secondLine.click();
    assert.equal(await secondLine.evaluate((el) => el.classList.contains('reveal')), true);

    // Coarse-pointer touch cue controls (>= 44x44px) jump cues
    const nextBtn = page.getByRole('button', { name: 'Next line' });
    await nextBtn.waitFor();
    const box = await nextBtn.boundingBox();
    assert.ok(box && box.width >= 44 && box.height >= 44, `Expected >= 44x44px touch target, got ${JSON.stringify(box)}`);
    await nextBtn.click();
    await page.waitForFunction(() => {
      const lines = [...(document.querySelector('#intertitles-controls')?.shadowRoot?.querySelectorAll('.subs .line') || [])].map((el) => el.textContent);
      return lines[0] === 'fr line 2' && lines[1] === 'en line 2';
    });
    // Advancing to a new line resets blur reveal
    assert.equal(await secondLine.evaluate((el) => el.classList.contains('reveal')), false);

    await page.getByRole('button', { name: 'Previous line' }).click();
    await page.waitForFunction(() => {
      const lines = [...(document.querySelector('#intertitles-controls')?.shadowRoot?.querySelectorAll('.subs .line') || [])].map((el) => el.textContent);
      return lines[0] === 'fr line 1';
    });
  } finally {
    await page.close();
  }
});

test('Safari build works across all 5 video services with single docked controller and All settings', async () => {
  const worker = context.serviceWorkers()[0];
  await worker.evaluate(async () => {
    await chrome.storage.local.clear();
    await chrome.storage.local.set({
      'onboarding.done': true,
      'enabled.netflix': true,
      'enabled.prime': true,
      'enabled.disney': true,
      'enabled.hbo': true,
      'enabled.youtube': true,
      'lang.first': 'en',
      'lang.second': 'zh-Hant'
    });
  });

  const services = [
    {
      name: 'netflix',
      url: 'https://www.netflix.com/watch/101',
      origin: 'https://www.netflix.com/**',
      controls: '<div class="bar"><button data-uia="control-audio-subtitle">Audio</button><button data-uia="control-fullscreen-enter">FS</button></div>',
      manifestPath: '/cadmium/manifest/101',
      manifestBody: JSON.stringify({
        result: {
          movieId: 101,
          timedtexttracks: [
            { trackId: 'en1', language: 'en', languageDescription: 'English', ttDownloadables: { webvtt: { downloadUrls: { a: 'https://www.netflix.com/en.vtt' } } } },
            { trackId: 'zh1', language: 'zh-TW', languageDescription: '繁體中文', ttDownloadables: { webvtt: { downloadUrls: { a: 'https://www.netflix.com/zh.vtt' } } } }
          ]
        }
      }),
      manifestType: 'application/json',
      boot: `fetch('/cadmium/manifest/101').then(r=>r.json());`
    },
    {
      name: 'prime',
      url: 'https://www.primevideo.com/detail/101',
      origin: 'https://www.primevideo.com/**',
      controls: '<div class="bar"><button class="atvwebplayersdk-subtitleaudiomenu-button">Subs</button><button class="atvwebplayersdk-fullscreen-button">FS</button></div>',
      manifestPath: '/GetVodPlaybackResources',
      manifestBody: JSON.stringify({
        timedTextUrls: {
          result: {
            subtitleUrls: [
              { languageCode: 'en', displayName: 'English', url: 'https://www.primevideo.com/en.vtt' },
              { languageCode: 'zh-TW', displayName: '繁體中文', url: 'https://www.primevideo.com/zh.vtt' }
            ]
          }
        }
      }),
      manifestType: 'application/json',
      boot: `fetch('/GetVodPlaybackResources?titleId=101').then(r=>r.json());`
    },
    {
      name: 'disney',
      url: 'https://www.disneyplus.com/play/101',
      origin: 'https://www.disneyplus.com/**',
      controls: '<div class="bar"><button class="audio-subtitles-control">Subs</button><button class="fullscreen-icon">FS</button></div>',
      manifestPath: '/master.m3u8',
      manifestBody:
        '#EXTM3U\n' +
        '#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="subs",LANGUAGE="en",NAME="English",URI="en.m3u8"\n' +
        '#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="subs",LANGUAGE="zh-TW",NAME="繁體中文",URI="zh.m3u8"\n',
      manifestType: 'application/vnd.apple.mpegurl',
      boot: `fetch('/master.m3u8').then(r=>r.text());`
    },
    {
      name: 'hbo',
      url: 'https://play.hbomax.com/video/watch/101',
      origin: 'https://play.hbomax.com/**',
      controls: '<div class="bar"><button data-testid="player-ux-track-selector-button">Subs</button><button data-testid="player-ux-fullscreen-button">FS</button></div>',
      manifestPath: '/movie.mpd',
      manifestBody:
        '<MPD mediaPresentationDuration="PT20S"><Period>' +
        '<AdaptationSet lang="en" mimeType="text/vtt"><Label>English</Label><SegmentTemplate media="en-$Number$.vtt"><SegmentTimeline><S d="10" r="1"/></SegmentTimeline></SegmentTemplate><Representation id="en"/></AdaptationSet>' +
        '<AdaptationSet lang="zh-TW" mimeType="text/vtt"><Label>繁體中文</Label><SegmentTemplate media="zh-$Number$.vtt"><SegmentTimeline><S d="10" r="1"/></SegmentTimeline></SegmentTemplate><Representation id="zh"/></AdaptationSet>' +
        '</Period></MPD>',
      manifestType: 'application/dash+xml',
      boot: `const x=new XMLHttpRequest();x.open('GET','/movie.mpd');x.responseType='arraybuffer';x.send();`
    },
    {
      name: 'youtube',
      url: 'https://www.youtube.com/watch?v=yt101',
      origin: 'https://www.youtube.com/**',
      controls: '<div class="ytp-right-controls"><button class="ytp-subtitles-button">CC</button><button class="ytp-fullscreen-button">FS</button></div>',
      manifestPath: '/api/timedtext',
      manifestBody: '',
      manifestType: 'application/json',
      boot: `window.ytInitialPlayerResponse={videoDetails:{videoId:'yt101'},captions:{playerCaptionsTracklistRenderer:{captionTracks:[
        {languageCode:'en',vssId:'.en',name:{simpleText:'English'},baseUrl:'https://www.youtube.com/api/timedtext?v=yt101&lang=en'},
        {languageCode:'zh-TW',vssId:'.zh-TW',name:{simpleText:'繁體中文'},baseUrl:'https://www.youtube.com/api/timedtext?v=yt101&lang=zh-TW'}
      ]}}};`
    }
  ];

  for (const svc of services) {
    const page = await context.newPage();
    try {
      await page.route(svc.origin, async (route) => {
        const u = new URL(route.request().url());
        if (svc.name === 'youtube' && u.pathname === '/api/timedtext') {
          const lang = u.searchParams.get('lang');
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              wireMagic: 'pb3',
              events: [{ tStartMs: 0, dDurationMs: 8000, segs: [{ utf8: lang === 'en' ? `${svc.name} en` : `${svc.name} 繁中` }] }]
            })
          });
        }
        if (u.pathname === svc.manifestPath) {
          return route.fulfill({ status: 200, contentType: svc.manifestType, body: svc.manifestBody });
        }
        if (u.pathname === '/en.m3u8') {
          return route.fulfill({ status: 200, contentType: 'application/vnd.apple.mpegurl', body: '#EXTM3U\n#EXTINF:10,\nen.vtt\n#EXT-X-ENDLIST' });
        }
        if (u.pathname === '/zh.m3u8') {
          return route.fulfill({ status: 200, contentType: 'application/vnd.apple.mpegurl', body: '#EXTM3U\n#EXTINF:10,\nzh.vtt\n#EXT-X-ENDLIST' });
        }
        if (u.pathname.startsWith('/en')) {
          return route.fulfill({ status: 200, contentType: 'text/vtt', body: `WEBVTT\n\n00:00:00.000 --> 00:00:08.000\n${svc.name} en\n` });
        }
        if (u.pathname.startsWith('/zh')) {
          return route.fulfill({ status: 200, contentType: 'text/vtt', body: `WEBVTT\n\n00:00:00.000 --> 00:00:08.000\n${svc.name} 繁中\n` });
        }
        const wrapStart = svc.name === 'youtube' ? '<div id="movie_player">' : '<div class="player">';
        return route.fulfill({
          status: 200,
          contentType: 'text/html; charset=utf-8',
          body: `<!doctype html><html><body>${wrapStart}${videoTag}${svc.controls}</div><script>${svc.boot}</script></body></html>`
        });
      });

      await page.goto(svc.url);
      await page.waitForFunction(
        (name) => {
          const lines = [...(document.querySelector('#intertitles-controls')?.shadowRoot?.querySelectorAll('.subs .line') || [])].map((el) => el.textContent);
          return lines[0] === `${name} en` && lines[1] === `${name} 繁中`;
        },
        svc.name
      );

      // Single docked controller (no duplicates)
      assert.equal(await page.locator('#intertitles-toggle').count(), 1, `${svc.name}: expected 1 toggle`);
      assert.equal(await page.locator('#intertitles-controls').count(), 1, `${svc.name}: expected 1 overlay`);

      // Open quick popover and click All settings -> opens JIBO settings
      await page.getByRole('button', { name: 'JIBO options' }).click();
      await page.getByRole('button', { name: 'All settings' }).click();
      await page.getByRole('dialog', { name: 'JIBO settings' }).waitFor();
    } finally {
      await page.close();
    }
  }
});
