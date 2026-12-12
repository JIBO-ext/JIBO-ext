// Shared i18n helper for extension pages, popup, and content scripts.
const IntertitleI18n = (() => {
  const rtlPattern = /^(ar|fa|he|iw|ps|sd|ug|ur|yi)\b/i;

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

  return { locale, bundleKey, isRtl, dir, t, applyDom };
})();
globalThis.IntertitleI18n = IntertitleI18n;
