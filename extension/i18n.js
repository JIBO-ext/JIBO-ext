// Shared i18n helper for extension pages, popup, and content scripts.
const IntertitleI18n = (() => {
  const rtlPattern = /^(ar|fa|he|iw|ps|sd|ug|ur|yi)\b/i;
  const uiLangKey = 'ui.lang';
  const uiLocales = [
    ['en', 'English'],
    ['en-GB', 'English (UK)'],
    ['en-AU', 'English (AU)'],
    ['zh-TW', '中文'],
    ['nan-Latn', 'Tâi-gí Pe̍h-ōe-jī'],
    ['nan-Hant', '台語漢羅'],
    ['ja', '日本語'],
    ['ko', '한국어'],
    ['es', 'Español'],
    ['es-419', 'Español (Latinoamérica)'],
    ['fr', 'Français'],
    ['de', 'Deutsch'],
    ['it', 'Italiano'],
    ['pt-BR', 'Português (Brasil)'],
    ['pt-PT', 'Português (Portugal)'],
    ['nl', 'Nederlands'],
    ['pl', 'Polski'],
    ['ru', 'Русский'],
    ['uk', 'Українська'],
    ['tr', 'Türkçe'],
    ['ar', 'العربية'],
    ['he', 'עברית'],
    ['fa', 'فارسی'],
    ['vi', 'Tiếng Việt'],
    ['th', 'ไทย'],
    ['id', 'Bahasa Indonesia'],
    ['ms', 'Bahasa Melayu'],
    ['fil', 'Filipino'],
    ['hi', 'हिन्दी'],
    ['bn', 'বাংলা'],
    ['ta', 'தமிழ்'],
    ['te', 'తెలుగు'],
    ['mr', 'मराठी'],
    ['gu', 'ગુજરાતી'],
    ['kn', 'ಕನ್ನಡ'],
    ['ml', 'മലയാളം'],
    ['sv', 'Svenska'],
    ['no', 'Norsk'],
    ['da', 'Dansk'],
    ['fi', 'Suomi'],
    ['cs', 'Čeština'],
    ['sk', 'Slovenčina'],
    ['hu', 'Magyar'],
    ['ro', 'Română'],
    ['bg', 'Български'],
    ['el', 'Ελληνικά'],
    ['hr', 'Hrvatski'],
    ['sr', 'Српски'],
    ['sl', 'Slovenščina'],
    ['lt', 'Lietuvių'],
    ['lv', 'Latviešu'],
    ['et', 'Eesti'],
    ['ca', 'Català'],
    ['sw', 'Kiswahili'],
    ['am', 'አማርኛ']
  ];
  let storedLocale = '';
  const listeners = new Set();

  function notify() {
    for (const fn of listeners) {
      try {
        fn(locale());
      } catch {}
    }
  }

  const ready = (async () => {
    try {
      const saved = await chrome?.storage?.local?.get?.([uiLangKey]);
      if (typeof saved?.[uiLangKey] === 'string') {
        storedLocale = saved[uiLangKey].trim();
      }
    } catch {}
  })();

  try {
    chrome?.storage?.local?.onChanged?.addListener?.((changes) => {
      if (Object.hasOwn(changes, uiLangKey)) {
        const next = typeof changes[uiLangKey]?.newValue === 'string' ? changes[uiLangKey].newValue.trim() : '';
        if (next !== storedLocale) {
          storedLocale = next;
          notify();
        }
      }
    });
  } catch {}

  function rawLocale() {
    if (globalThis.__intertitleLocale) return String(globalThis.__intertitleLocale);
    try {
      if (
        globalThis.location?.protocol === 'chrome-extension:' ||
        globalThis.location?.protocol === 'safari-web-extension:'
      ) {
        const fromQuery = new URLSearchParams(location.search).get('lang');
        if (fromQuery) return fromQuery;
      }
    } catch {}
    if (storedLocale) return storedLocale;
    if (globalThis.navigator?.language) return navigator.language;
    try {
      return chrome?.i18n?.getUILanguage?.() || 'en';
    } catch {
      return 'en';
    }
  }

  function locale() {
    const cleaned = String(rawLocale() || '').trim().replaceAll('_', '-');
    if (!cleaned) return 'en';
    try {
      return new Intl.Locale(cleaned).toString();
    } catch {
      return 'en';
    }
  }

  function overrideLocale() {
    return storedLocale;
  }

  async function setLocale(code) {
    const next = typeof code === 'string' ? code.trim() : '';
    storedLocale = next;
    try {
      await chrome?.storage?.local?.set?.({ [uiLangKey]: next });
    } catch {}
    notify();
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function bundleKey(loc = locale()) {
    const bundles = globalThis.__IntertitleLocales;
    if (!bundles) return 'en';
    const keys = Object.keys(bundles);
    const underscored = loc.replaceAll('-', '_').toLowerCase();
    const exact = keys.find((k) => k.toLowerCase() === underscored);
    if (exact) return exact;

    let lang = '', script = '', region = '';
    try {
      const parsed = new Intl.Locale(loc);
      lang = (parsed.language || '').toLowerCase();
      script = parsed.script || '';
      region = (parsed.region || '').toUpperCase();
    } catch {
      const parts = loc.split('-');
      lang = (parts[0] || '').toLowerCase();
    }

    if (lang === 'zh') {
      if (script === 'Hans' || region === 'CN' || region === 'SG') return 'en';
      return bundles.zh_TW ? 'zh_TW' : 'en';
    }
    if (lang === 'nan') {
      if (script === 'Latn' && bundles.nan_Latn) return 'nan_Latn';
      if (bundles.nan_Hant) return 'nan_Hant';
      if (bundles.nan_Latn) return 'nan_Latn';
    }
    if (lang === 'pt') {
      if (region === 'PT' && bundles.pt_PT) return 'pt_PT';
      if (bundles.pt_BR) return 'pt_BR';
    }
    if (lang === 'es' && region && region !== 'ES' && bundles.es_419) {
      return 'es_419';
    }
    if ((lang === 'nb' || lang === 'nn') && bundles.no) return 'no';
    if (lang === 'iw' && bundles.he) return 'he';
    if (lang === 'tl' && bundles.fil) return 'fil';
    if (lang && bundles[lang]) return lang;
    return 'en';
  }

  function isRtl(loc = locale()) {
    return rtlPattern.test(String(loc || ''));
  }

  function dir(loc = locale()) {
    return isRtl(loc) ? 'rtl' : 'ltr';
  }

  function substitute(template, substitutions) {
    if (substitutions == null) return template;
    const list = Array.isArray(substitutions) ? substitutions : [substitutions];
    return template.replace(/\$([1-9])/g, (_, index) => String(list[Number(index) - 1] ?? ''));
  }

  function t(key, substitutions, fallback = '') {
    const bundles = globalThis.__IntertitleLocales;
    const msg = bundles?.[bundleKey()]?.[key] ?? bundles?.en?.[key];
    if (typeof msg === 'string' && msg) return substitute(msg, substitutions);
    try {
      const value = chrome?.i18n?.getMessage?.(key, substitutions);
      if (value) return value;
    } catch {}
    if (!fallback) return key;
    return substitute(fallback, substitutions);
  }

  function applyDom(root = document) {
    if (root === document && document.documentElement) {
      document.documentElement.lang = locale();
      document.documentElement.dir = dir();
    }
    for (const el of root.querySelectorAll('[data-i18n]')) {
      const text = t(el.dataset.i18n);
      if (text) el.textContent = text;
    }
    for (const el of root.querySelectorAll('[data-i18n-placeholder]')) {
      const text = t(el.dataset.i18nPlaceholder);
      if (text) el.placeholder = text;
    }
    for (const el of root.querySelectorAll('[data-i18n-aria-label]')) {
      const text = t(el.dataset.i18nAriaLabel);
      if (text) el.setAttribute('aria-label', text);
    }
    for (const el of root.querySelectorAll('[data-i18n-title]')) {
      const text = t(el.dataset.i18nTitle);
      if (text) el.title = text;
    }
  }

  return { uiLocales, ready, locale, overrideLocale, setLocale, subscribe, bundleKey, isRtl, dir, t, applyDom };
})();
globalThis.IntertitleI18n = IntertitleI18n;
