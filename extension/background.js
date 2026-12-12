if (typeof importScripts === 'function' && !globalThis.IntertitleRuntime) {
  try {
    importScripts('runtime.js');
  } catch {}
}

// A custom language pair follows its tab, so the next video there starts with it.
// Session storage forgets it when the browser closes.
const memorySession = new Map();
const sessionStore = chrome.storage?.session || {
  async get(key) {
    return { [key]: memorySession.get(key) };
  },
  async set(entries) {
    for (const [k, v] of Object.entries(entries)) memorySession.set(k, v);
  },
  async remove(key) {
    memorySession.delete(key);
  }
};
const tabLanguages = (id) => 'tab-languages.' + id;
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.type !== 'tab-languages' || !sender.tab || sender.id !== chrome.runtime.id) return;
  const key = tabLanguages(sender.tab.id);
  const store = sessionStore;
  (Object.hasOwn(message, 'value')
    ? message.value ? store.set({ [key]: message.value }) : store.remove(key)
    : store.get(key).then((saved) => saved[key])
  ).then(
    (value) => reply({ value }),
    () => reply({})
  );
  return true;
});
chrome.tabs.onRemoved.addListener((id) => sessionStore.remove(tabLanguages(id)).catch(() => {}));

// The saved-word list is an extension page, which a streaming page cannot open by itself.
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== 'open-words' || sender.id !== chrome.runtime.id) return;
  chrome.tabs
    .create({
      url: chrome.runtime.getURL('words.html'),
      ...(sender.tab ? { index: sender.tab.index + 1, openerTabId: sender.tab.id } : {})
    })
    .catch(() => {});
});

// Some signed subtitle CDNs permit the player to load text but omit CORS headers.
const cdns = (chrome.runtime.getManifest().host_permissions || [])
  .map((pattern) => pattern.replace(/^https:\/\/(\*\.)?/, '').replace(/\/\*$/, ''));
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.type !== 'read-subtitles' || !sender.tab || sender.id !== chrome.runtime.id) return;
  (async () => {
    const url = new URL(message.url);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      !cdns.some((domain) => url.hostname === domain || url.hostname.endsWith('.' + domain))
    ) {
      throw Error(
        chrome.i18n?.getMessage('errSubtitleServerRequiresPlayer') ||
          'This subtitle server requires access through the player.'
      );
    }
    const response = await fetch(url, {
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok)
      throw Error(
        chrome.i18n?.getMessage('errSubtitleServerStatus', [String(response.status)]) ||
          'Subtitle server returned ' + response.status + '.'
      );
    if (Number(response.headers.get('Content-Length')) > 16 * 1024 * 1024)
      throw Error(
        chrome.i18n?.getMessage('errSubtitleDocumentTooLarge') || 'Subtitle document is too large.'
      );
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length > 16 * 1024 * 1024)
      throw Error(
        chrome.i18n?.getMessage('errSubtitleDocumentTooLarge') || 'Subtitle document is too large.'
      );
    return bytesToBase64(bytes);
  })().then(
    (data) => reply({ data }),
    (error) => reply({ error: error.message })
  );
  return true;
});

function bytesToBase64(bytes) {
  if (bytes.toBase64) return bytes.toBase64();
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 0x6000)
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 0x6000)));
  return btoa(chunks.join(''));
}

// Loads any Google Font in the service worker so streaming-site CSP never blocks it.
const googleFontCache = new Map();
const googleFontName = /^[a-zA-Z0-9][a-zA-Z0-9 _-]{0,98}$/;

async function fetchGoogleFont(family) {
  const clean = String(family || '').trim().replace(/\s+/g, ' ');
  if (!googleFontName.test(clean)) throw Error('Invalid font family name.');
  const cacheKey = clean.toLowerCase();
  if (googleFontCache.has(cacheKey)) return googleFontCache.get(cacheKey);

  const encoded = encodeURIComponent(clean).replace(/%20/g, '+');
  const urls = [
    `https://fonts.googleapis.com/css2?family=${encoded}:wght@400;600;700&display=swap`,
    `https://fonts.googleapis.com/css2?family=${encoded}&display=swap`
  ];
  let css = '';
  for (const url of urls) {
    const res = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(15000) });
    if (res.ok) {
      css = await res.text();
      break;
    }
  }
  if (!css) throw Error('Google Font not found.');

  const descriptors = [];
  for (const block of css.matchAll(/@font-face\s*\{([^}]+)\}/g)) {
    const body = block[1];
    const urlMatch = /src:[^;]*url\((['"]?)(https:\/\/fonts\.gstatic\.com\/[^)'"]+)\1\)/.exec(body);
    if (!urlMatch) continue;
    const weight = /font-weight:\s*([^;]+)/.exec(body)?.[1]?.trim() || '400';
    const style = /font-style:\s*([^;]+)/.exec(body)?.[1]?.trim() || 'normal';
    const unicodeRange = /unicode-range:\s*([^;]+)/.exec(body)?.[1]?.trim() || '';
    descriptors.push({ url: urlMatch[2], weight, style, unicodeRange });
  }
  if (!descriptors.length) throw Error('Google Font stylesheet contained no font files.');

  const faces = new Array(descriptors.length);
  const concurrency = 12;
  let next = 0;
  async function worker() {
    while (next < descriptors.length) {
      const i = next++;
      const d = descriptors[i];
      const res = await fetch(d.url, {
        credentials: 'omit',
        cache: 'force-cache',
        signal: AbortSignal.timeout(15000)
      });
      if (!res.ok) throw Error('Font file download failed.');
      const bytes = new Uint8Array(await res.arrayBuffer());
      faces[i] = {
        weight: d.weight,
        style: d.style,
        unicodeRange: d.unicodeRange,
        data: bytesToBase64(bytes)
      };
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, descriptors.length) }, worker));

  const result = { family: clean, faces };
  if (googleFontCache.size >= 20) googleFontCache.delete(googleFontCache.keys().next().value);
  googleFontCache.set(cacheKey, result);
  return result;
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.type !== 'load-google-font' || sender.id !== chrome.runtime.id) return;
  fetchGoogleFont(message.family).then(
    (result) => reply(result),
    (error) => reply({ error: error.message })
  );
  return true;
});

// Bridges Safari Web Extension native messaging (Apple Translation, FoundationModels, local fonts).
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.type !== 'safari-native' || sender.id !== chrome.runtime.id) return;
  const { type: _type, ...payload } = message;
  const bridge = globalThis.__intertitleNativeBridge;
  const sendNative = bridge
    ? (msg) => Promise.resolve(bridge(msg))
    : (msg) => {
        const runtime = globalThis.browser?.runtime || chrome.runtime;
        if (typeof runtime?.sendNativeMessage !== 'function') {
          return Promise.reject(new Error('Native messaging is unavailable in this browser.'));
        }
        return runtime.sendNativeMessage('app.jibo.safari', msg);
      };
  sendNative(payload).then(
    (result) => reply(result ?? {}),
    (error) => reply({ error: error?.message || 'Native bridge request failed.' })
  );
  return true;
});
