(() => {
  const storeUrl =
    'https://chromewebstore.google.com/detail/lingobyline-%C2%B7-bilingual-s/anbohpbnbnmngbfdfadjegpfmnbnfoaj';
  const safariZipUrl = 'downloads/LingoByLine-Safari-3.0.0.zip';
  const ipadRepoUrl = 'https://github.com/LingoByLine/LingoByLine/tree/main/safari';

  function detectPlatform() {
    const param = new URLSearchParams(location.search).get('platform');
    if (param === 'chrome' || param === 'safari-mac' || param === 'safari-ipad') return param;
    if (param === 'mac') return 'safari-mac';
    if (param === 'ipad') return 'safari-ipad';

    const ua = navigator.userAgent || '';
    const isNonSafariBrowser =
      /Chrome|Chromium|CriOS|Edg|OPR|Brave|Vivaldi|YaBrowser|Firefox|FxiOS|Focus/i.test(ua) ||
      Boolean(navigator.userAgentData?.brands?.some((b) => /Chrom|Edge|Opera|Brave/i.test(b.brand)));
    const isAppleWebKit =
      (/Safari\//i.test(ua) || /AppleWebKit\//i.test(ua) || navigator.vendor === 'Apple Computer, Inc.') &&
      !isNonSafariBrowser;

    const isIpadTouch =
      /\biPad\b/i.test(ua) ||
      (/Macintosh/i.test(ua) &&
        ((navigator.maxTouchPoints || 0) > 1 ||
          'ontouchstart' in window ||
          Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
          Boolean(window.matchMedia?.('(hover: none)').matches)));

    if (isIpadTouch && isAppleWebKit) return 'safari-ipad';
    if ((/Macintosh|Mac OS X/i.test(ua) || /^Mac/i.test(navigator.platform || '')) && isAppleWebKit) {
      return 'safari-mac';
    }
    return 'chrome';
  }

  function initShowcase() {
    const showcase = document.querySelector('.feature-showcase');
    if (!showcase) return;
    const items = [...showcase.querySelectorAll('.feature-item')];
    const scenes = [...showcase.querySelectorAll('.stage-scene')];
    if (!items.length || items.length !== scenes.length) return;

    let current = 0;
    let paused = false;
    let timer;

    function activate(index) {
      current = (index + items.length) % items.length;
      items.forEach((item, i) => {
        const on = i === current;
        item.classList.toggle('is-active', on);
        item.setAttribute('aria-selected', String(on));
      });
      scenes.forEach((scene, i) => {
        const on = i === current;
        scene.classList.toggle('is-active', on);
        scene.hidden = !on;
      });
    }

    function schedule() {
      clearInterval(timer);
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      timer = setInterval(() => {
        if (!paused) activate(current + 1);
      }, 6500);
    }

    items.forEach((item, index) => {
      item.addEventListener('click', () => {
        paused = true;
        activate(index);
      });
      item.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          paused = true;
          activate(index);
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
          e.preventDefault();
          paused = true;
          activate(index + 1);
          items[current].focus();
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
          e.preventDefault();
          paused = true;
          activate(index - 1);
          items[current].focus();
        }
      });
    });

    showcase.addEventListener('pointerenter', () => (paused = true));
    showcase.addEventListener('pointerleave', () => (paused = false));

    activate(0);
    schedule();
  }

  function initPlatforms() {
    const heroArt = document.querySelector('.hero-art');
    const heroCta = document.getElementById('hero-primary-cta');
    const featureCta = document.querySelector('.feature-band .button-light');
    const heroButtons = [...document.querySelectorAll('[data-platform-switch]')];
    const installTabs = [...document.querySelectorAll('[data-install-tab]')];
    const platformCards = [...document.querySelectorAll('[data-platform-card]')];
    const panels = {
      chrome: document.getElementById('panel-chrome'),
      'safari-mac': document.getElementById('panel-safari-mac'),
      'safari-ipad': document.getElementById('panel-safari-ipad')
    };
    let userChosePlatform = false;

    function syncCta(anchor, platform) {
      if (!anchor) return;
      const label = anchor.querySelector('.btn-label');
      const arrow = anchor.querySelector('span[aria-hidden="true"]');
      const dict = window.__LingoSiteLocales?.[document.documentElement.lang] || window.__LingoSiteLocales?.en;
      if (platform === 'safari-mac') {
        anchor.href = safariZipUrl;
        anchor.removeAttribute('target');
        anchor.removeAttribute('rel');
        if (anchor === heroCta && label) {
          label.dataset.i18n = 'safariCta';
          if (dict?.safariCta) label.textContent = dict.safariCta;
        }
        if (arrow) arrow.textContent = '↓';
      } else if (platform === 'safari-ipad') {
        anchor.href = '#install';
        anchor.removeAttribute('target');
        anchor.removeAttribute('rel');
        if (anchor === heroCta && label) {
          label.dataset.i18n = 'ipadHeroCta';
          if (dict?.ipadHeroCta) label.textContent = dict.ipadHeroCta;
        }
        if (arrow) arrow.textContent = '↓';
      } else {
        anchor.href = storeUrl;
        anchor.target = '_blank';
        anchor.rel = 'noopener';
        if (anchor === heroCta && label) {
          label.dataset.i18n = 'storeCta';
          if (dict?.storeCta) label.textContent = dict.storeCta;
        }
        if (arrow) arrow.textContent = '↗';
      }
    }

    function setPlatform(platform, { focusTab = null } = {}) {
      if (!panels[platform]) platform = 'chrome';
      if (heroArt) heroArt.dataset.heroPlatform = platform;
      syncCta(heroCta, platform);
      syncCta(featureCta, platform);

      for (const card of platformCards) {
        card.classList.toggle('platform-card-accent', card.dataset.platformCard === platform);
      }

      for (const btn of heroButtons) {
        const on = btn.dataset.platformSwitch === platform;
        btn.setAttribute('aria-selected', String(on));
        btn.tabIndex = on ? 0 : -1;
      }

      for (const tab of installTabs) {
        const on = tab.dataset.installTab === platform;
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
      }

      for (const [key, panel] of Object.entries(panels)) {
        if (!panel) continue;
        if (key === platform) {
          panel.removeAttribute('hidden');
        } else {
          panel.setAttribute('hidden', 'until-found');
        }
      }

      if (focusTab) focusTab.focus({ preventScroll: true });
    }

    function wireTablist(buttons, getKey) {
      buttons.forEach((btn, idx) => {
        btn.addEventListener('click', () => {
          userChosePlatform = true;
          setPlatform(getKey(btn));
        });
        btn.addEventListener('keydown', (e) => {
          const last = buttons.length - 1;
          const nextIdx = {
            ArrowLeft: idx ? idx - 1 : last,
            ArrowRight: idx === last ? 0 : idx + 1,
            Home: 0,
            End: last
          }[e.key];
          if (nextIdx === undefined) return;
          e.preventDefault();
          userChosePlatform = true;
          const target = buttons[nextIdx];
          setPlatform(getKey(target), { focusTab: target });
        });
      });
    }

    wireTablist(heroButtons, (b) => b.dataset.platformSwitch);
    wireTablist(installTabs, (b) => b.dataset.installTab);

    for (const [key, panel] of Object.entries(panels)) {
      panel?.addEventListener('beforematch', () => {
        userChosePlatform = true;
        setPlatform(key);
      });
    }

    for (const link of document.querySelectorAll('[data-platform-jump]')) {
      link.addEventListener('click', () => {
        userChosePlatform = true;
        setPlatform(link.dataset.platformJump);
      });
    }

    window.matchMedia?.('(pointer: coarse)')?.addEventListener?.('change', () => {
      if (!userChosePlatform) setPlatform(detectPlatform());
    });

    setPlatform(detectPlatform());
  }

  function init() {
    initShowcase();
    initPlatforms();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
