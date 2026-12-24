(() => {
  const rtlLangs = new Set(['ar', 'fa', 'he']);
  const locales = [
    ['en', 'English'],
    ['en-GB', 'English (UK)'],
    ['en-AU', 'English (AU)'],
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
    ['ja', '日本語'],
    ['ko', '한국어'],
    ['zh-TW', '中文'],
    ['nan-Latn', 'Tâi-gí Pe̍h-ōe-jī'],
    ['nan-Hant', '台語漢羅'],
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
  const supported = new Set(locales.map(([code]) => code));
  const registry = (window.__JiboSiteLocales = window.__JiboSiteLocales || {});

  function normalizeLocale(raw) {
    if (!raw) return '';
    const cleaned = String(raw).trim().replaceAll('_', '-');
    if (supported.has(cleaned)) return cleaned;
    const lower = cleaned.toLowerCase();
    for (const code of supported) {
      if (code.toLowerCase() === lower) return code;
    }
    let lang = '', script = '', region = '';
    try {
      const parsed = new Intl.Locale(cleaned);
      lang = (parsed.language || '').toLowerCase();
      script = parsed.script || '';
      region = (parsed.region || '').toUpperCase();
    } catch {
      lang = lower.split('-')[0];
    }
    if (lang === 'zh') {
      if (script === 'Hans' || region === 'CN' || region === 'SG') return '';
      return 'zh-TW';
    }
    if (lang === 'nan') {
      return script === 'Latn' ? 'nan-Latn' : 'nan-Hant';
    }
    if (lang === 'pt') return region === 'PT' ? 'pt-PT' : 'pt-BR';
    if (lang === 'es' && region && region !== 'ES') return 'es-419';
    if (lang === 'nb' || lang === 'nn') return 'no';
    if (lang === 'iw') return 'he';
    if (lang === 'tl') return 'fil';
    if (supported.has(lang)) return lang;
    return '';
  }

  function detectLocale() {
    const params = new URLSearchParams(location.search);
    const fromQuery = normalizeLocale(params.get('lang'));
    if (fromQuery) return fromQuery;
    try {
      const stored = normalizeLocale(localStorage.getItem('jibo.site.lang'));
      if (stored) return stored;
    } catch {}
    for (const candidate of navigator.languages || [navigator.language]) {
      const match = normalizeLocale(candidate);
      if (match) return match;
    }
    return 'en';
  }

  function renderRich(el, text) {
    el.replaceChildren();
    const pattern = /\{\{(strong|em|b):([^}]+)\}\}|\{\{br\}\}/g;
    let last = 0;
    for (const match of String(text).matchAll(pattern)) {
      if (match.index > last) el.append(document.createTextNode(text.slice(last, match.index)));
      if (match[0] === '{{br}}') {
        el.append(document.createElement('br'));
      } else {
        const node = document.createElement(match[1]);
        node.textContent = match[2];
        el.append(node);
      }
      last = match.index + match[0].length;
    }
    if (last < text.length) el.append(document.createTextNode(text.slice(last)));
  }

  function applyMessages(lang, dict) {
    const fallback = registry.en || {};
    const get = (key) => (dict && dict[key]) || fallback[key] || '';
    const base = lang.split('-')[0];
    document.documentElement.lang = lang;
    document.documentElement.dir = rtlLangs.has(base) ? 'rtl' : 'ltr';
    if (get('metaTitle')) document.title = get('metaTitle');
    const desc = document.querySelector('meta[name="description"]');
    if (desc && get('metaDescription')) desc.setAttribute('content', get('metaDescription'));
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle && get('ogTitle')) ogTitle.setAttribute('content', get('ogTitle'));
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc && get('ogDescription')) ogDesc.setAttribute('content', get('ogDescription'));

    for (const el of document.querySelectorAll('[data-i18n]')) {
      const val = get(el.dataset.i18n);
      if (val) el.textContent = val;
    }
    for (const el of document.querySelectorAll('[data-i18n-rich]')) {
      const val = get(el.dataset.i18nRich);
      if (val) renderRich(el, val);
    }
    for (const el of document.querySelectorAll('[data-i18n-aria-label]')) {
      const val = get(el.dataset.i18nAriaLabel);
      if (val) el.setAttribute('aria-label', val);
    }
  }

  function loadLocale(lang) {
    if (registry[lang]) return Promise.resolve(registry[lang]);
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'site/locales/' + lang + '.js?v=3';
      script.onload = () => resolve(registry[lang] || registry.en);
      script.onerror = () => resolve(registry.en);
      document.head.append(script);
    });
  }

  async function setLocale(lang, persist = true) {
    const target = normalizeLocale(lang) || 'en';
    if (persist) {
      try {
        localStorage.setItem('jibo.site.lang', target);
      } catch {}
    }
    const select = document.getElementById('site-lang');
    if (select && select.value !== target) select.value = target;
    const dict = await loadLocale(target);
    applyMessages(target, dict);
  }

  function init() {
    const select = document.getElementById('site-lang');
    if (select) {
      select.replaceChildren(...locales.map(([code, name]) => new Option(name, code)));
      select.addEventListener('change', () => setLocale(select.value, true));
    }
    const initial = detectLocale();
    if (select) select.value = initial;
    if (initial !== 'en' || new URLSearchParams(location.search).has('lang')) {
      setLocale(initial, false);
    } else if (registry.en) {
      applyMessages('en', registry.en);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.JiboSiteI18n = { locales, setLocale, detectLocale };
})();
