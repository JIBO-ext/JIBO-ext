// Cross-browser runtime and on-device AI adapter for Chrome and Safari Web Extensions.
const IntertitleRuntime = (() => {
  if (globalThis.browser?.runtime?.id && !globalThis.chrome?.runtime?.id) {
    globalThis.chrome = globalThis.browser;
  }

  function isSafariBrowser() {
    if (globalThis.__intertitleForceSafari || globalThis.__intertitleSafariBuild) return true;
    try {
      const url = globalThis.chrome?.runtime?.getURL?.('');
      if (typeof url === 'string' && url.startsWith('safari-web-extension:')) return true;
    } catch {}
    try {
      return globalThis.location?.protocol === 'safari-web-extension:';
    } catch {
      return false;
    }
  }

  const isSafari = isSafariBrowser();

  function isExtensionURL(input, base) {
    try {
      const url = input instanceof Request ? input.url : input instanceof URL ? input.href : input;
      if (typeof url !== 'string') return false;
      const protocol = new URL(url, base || globalThis.document?.baseURI || 'https://localhost/').protocol;
      return protocol === 'chrome-extension:' || protocol === 'safari-web-extension:';
    } catch {
      return false;
    }
  }

  function abortError() {
    try {
      return new DOMException('Aborted', 'AbortError');
    } catch {
      const err = new Error('Aborted');
      err.name = 'AbortError';
      return err;
    }
  }

  function nativeCall(action, payload = {}, signal) {
    if (signal?.aborted) return Promise.reject(abortError());
    const runtime = globalThis.chrome?.runtime || globalThis.browser?.runtime;
    if (!runtime?.sendMessage) {
      return Promise.reject(new Error('Extension runtime messaging is unavailable.'));
    }
    return new Promise((resolve, reject) => {
      let settled = false;
      const onAbort = () => {
        if (settled) return;
        settled = true;
        reject(abortError());
      };
      if (signal) signal.addEventListener('abort', onAbort, { once: true });
      Promise.resolve(runtime.sendMessage({ type: 'safari-native', action, ...payload }))
        .then((response) => {
          if (settled) return;
          settled = true;
          if (signal) signal.removeEventListener('abort', onAbort);
          if (response?.error) {
            const err = new Error(response.error);
            if (response.code) err.code = response.code;
            reject(err);
          } else {
            resolve(response || {});
          }
        })
        .catch((error) => {
          if (settled) return;
          settled = true;
          if (signal) signal.removeEventListener('abort', onAbort);
          reject(error);
        });
    });
  }

  function normalizeLanguage(code) {
    try {
      const locale = new Intl.Locale(String(code).replaceAll('_', '-'));
      if (['und', 'zxx', 'mul', 'mis'].includes(locale.language)) return '';
      if (locale.language === 'zh') return locale.maximize().script === 'Hant' ? 'zh-Hant' : '';
      if (locale.language === 'nb' || locale.language === 'nn') return 'no';
      return locale.language;
    } catch {
      return '';
    }
  }

  function normalizeList(list) {
    const out = new Set();
    for (const item of Array.isArray(list) ? list : []) {
      const norm = normalizeLanguage(item);
      if (norm) out.add(norm);
    }
    return [...out].sort();
  }

  let capsPromise = null;
  function loadCapabilities() {
    if (!isSafari) return Promise.resolve({ safari: false });
    if (capsPromise) return capsPromise;
    capsPromise = nativeCall('capabilities')
      .then((res) => ({
        safari: true,
        translatorLanguages: normalizeList(res.translatorLanguages),
        modelLanguages: normalizeList(res.modelLanguages),
        modelState: res.modelState || 'unavailable'
      }))
      .catch(() => {
        capsPromise = null;
        return { safari: true, translatorLanguages: [], modelLanguages: [], modelState: 'unavailable' };
      });
    return capsPromise;
  }

  async function translatorAvailabilities(sourceLanguage, targets) {
    const res = await nativeCall('translator-availability-many', { sourceLanguage, targets });
    return res?.results || {};
  }

  function createMonitorTarget() {
    const listeners = [];
    return {
      addEventListener(type, fn) {
        if (type === 'downloadprogress' && typeof fn === 'function') listeners.push(fn);
      },
      emit(loaded) {
        for (const fn of listeners) {
          try {
            fn({ loaded });
          } catch {}
        }
      }
    };
  }

  function sleep(ms, signal) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(abortError());
      const id = setTimeout(() => {
        if (signal) signal.removeEventListener('abort', onAbort);
        resolve();
      }, ms);
      function onAbort() {
        clearTimeout(id);
        reject(abortError());
      }
      if (signal) signal.addEventListener('abort', onAbort, { once: true });
    });
  }

  function installSafariAdapters() {
    if (!isSafari) return;

    globalThis.Translator = {
        async availability({ sourceLanguage, targetLanguage }) {
          if (!sourceLanguage || !targetLanguage || sourceLanguage === targetLanguage) return 'unavailable';
          const res = await nativeCall('translator-availability', { sourceLanguage, targetLanguage });
          return res?.status || 'unavailable';
        },
        async availabilities(sourceLanguage, targets) {
          if (!sourceLanguage || !Array.isArray(targets) || !targets.length) return {};
          return translatorAvailabilities(sourceLanguage, targets);
        },
        async create({ sourceLanguage, targetLanguage, signal, monitor }) {
          const target = createMonitorTarget();
          monitor?.(target);
          const prep = await nativeCall('translator-prepare', { sourceLanguage, targetLanguage }, signal);
          let state = prep?.status || 'unavailable';
          if (state === 'unavailable') {
            throw new Error('On-device translation is unavailable for this language pair.');
          }
          if (state === 'downloadable' || state === 'downloading') {
            await nativeCall('translator-download', { sourceLanguage, targetLanguage }, signal);
            target.emit(0.05);
            const deadline = Date.now() + 120000;
            while (Date.now() < deadline) {
              await sleep(1000, signal);
              const poll = await nativeCall('translator-availability', { sourceLanguage, targetLanguage }, signal);
              state = poll?.status || 'unavailable';
              if (state === 'available') break;
              if (state === 'unavailable') {
                throw new Error('On-device translation is unavailable for this language pair.');
              }
            }
            if (state !== 'available') {
              throw new Error('Language pack download did not finish yet. Complete the download in the JIBO app, then retry.');
            }
            target.emit(1);
          }
          return {
            destroy() {},
            async translate(text, opts = {}) {
              const res = await nativeCall(
                'translator-translate',
                { sourceLanguage, targetLanguage, text: String(text ?? '') },
                opts.signal || signal
              );
              return String(res?.text ?? '');
            },
            async translateBatch(texts, opts = {}) {
              const res = await nativeCall(
                'translator-batch',
                { sourceLanguage, targetLanguage, texts: Array.isArray(texts) ? texts : [] },
                opts.signal || signal
              );
              return Array.isArray(res?.texts) ? res.texts : [];
            }
          };
        }
      };

    const extractLanguages = (options) => {
        const langs = new Set();
        for (const group of [options?.expectedInputs, options?.expectedOutputs]) {
          for (const item of Array.isArray(group) ? group : []) {
            for (const code of Array.isArray(item?.languages) ? item.languages : []) {
              const norm = normalizeLanguage(code);
              if (norm) langs.add(norm);
            }
          }
        }
        return [...langs];
      };
      const makeSession = (system, history = []) => {
        let destroyed = false;
        const turns = history.map((h) => ({ role: h.role, content: h.content }));
        return {
          destroy() {
            destroyed = true;
          },
          async clone(opts = {}) {
            opts.signal?.throwIfAborted?.();
            return makeSession(system, turns);
          },
          async prompt(text, opts = {}) {
            if (destroyed) throw new Error('LanguageModel session was destroyed.');
            opts.signal?.throwIfAborted?.();
            const res = await nativeCall(
              'lm-prompt',
              {
                system,
                history: turns,
                prompt: String(text ?? ''),
                schema: opts.responseConstraint || null
              },
              opts.signal
            );
            const reply = String(res?.text ?? '');
            turns.push({ role: 'user', content: String(text ?? '') });
            turns.push({ role: 'assistant', content: reply });
            return reply;
          }
        };
      };
      globalThis.LanguageModel = {
        async availability(options = {}) {
          const res = await nativeCall('lm-availability', { languages: extractLanguages(options) });
          return res?.status || 'unavailable';
        },
        async create(options = {}) {
          const target = createMonitorTarget();
          options.monitor?.(target);
          const status = await this.availability(options);
          if (status !== 'available') {
            throw new Error('Apple Intelligence is not ready on this device.');
          }
          const prompts = Array.isArray(options.initialPrompts) ? options.initialPrompts : [];
          const system = prompts.find((p) => p?.role === 'system')?.content || '';
          const history = prompts.filter((p) => p?.role && p.role !== 'system');
          return makeSession(system, history);
        }
      };

    globalThis.queryLocalFonts = async () => {
      const res = await nativeCall('local-fonts');
      const families = Array.isArray(res?.families) ? res.families : [];
      return families.map((family) => ({ family }));
    };
  }

  installSafariAdapters();

  return {
    isSafari,
    isExtensionURL,
    nativeCall,
    loadCapabilities,
    translatorAvailabilities,
    installSafariAdapters
  };
})();
globalThis.IntertitleRuntime = IntertitleRuntime;
