const IntertitleAppearance = (() => {
  const t = globalThis.IntertitleI18n?.t || ((k, _, f) => f || k);
  const fonts = {
    default: '"Atkinson Hyperlegible Next", Arial, sans-serif',
    system: 'system-ui, sans-serif',
    serif: 'Georgia, serif',
    mono: '"Courier New", monospace'
  };
  const popularGoogleFonts = [
    'Atkinson Hyperlegible Next',
    'Cairo',
    'DM Sans',
    'Fira Code',
    'Huninn',
    'IBM Plex Sans',
    'Inter',
    'JetBrains Mono',
    'Lato',
    'Lexend',
    'LXGW WenKai TC',
    'M PLUS Rounded 1c',
    'Merriweather',
    'Noto Sans',
    'Noto Sans Arabic',
    'Noto Sans Bengali',
    'Noto Sans Devanagari',
    'Noto Sans Hebrew',
    'Noto Sans JP',
    'Noto Sans KR',
    'Noto Sans Tamil',
    'Noto Sans TC',
    'Noto Sans Telugu',
    'Noto Sans Thai',
    'Noto Serif',
    'Noto Serif JP',
    'Noto Serif TC',
    'Nunito',
    'Open Sans',
    'Playfair Display',
    'Plus Jakarta Sans',
    'Poppins',
    'Roboto',
    'Rubik',
    'Source Sans 3',
    'Source Serif 4',
    'Zen Maru Gothic'
  ];
  const edges = {
    shadow: '0 var(--pixel, 1px) calc(2 * var(--pixel, 1px)) #000',
    // Relative to the text so the small preview matches the scaled overlay.
    outline: '-.06em -.06em #000, .06em -.06em #000, -.06em .06em #000, .06em .06em #000',
    none: 'none'
  };
  const settings = {
    firstSize: { default: 100, min: 60, max: 160, step: 5, unit: '%', label: t('appearanceFirstSize', null, 'First line size') },
    firstColor: { default: '#f8efe9', label: t('appearanceFirstColor', null, 'First line color') },
    secondSize: { default: 66, min: 60, max: 160, step: 1, unit: '%', label: t('appearanceSecondSize', null, 'Second line size') },
    secondColor: { default: '#c6dfb5', label: t('appearanceSecondColor', null, 'Second line color') },
    font: {
      default: 'default',
      options: {
        default: t('fontDefault', null, 'Default'),
        system: t('fontSystem', null, 'System'),
        serif: t('fontSerif', null, 'Serif'),
        mono: t('fontMono', null, 'Monospace'),
        google: t('fontGoogle', null, 'Google Font…'),
        local: t('fontLocal', null, 'Local font…')
      },
      label: t('appearanceFont', null, 'Font family')
    },
    googleFont: { default: '', kind: 'fontName' },
    localFont: { default: '', kind: 'fontName' },
    weight: {
      default: '600',
      options: {
        400: t('weightRegular', null, 'Regular'),
        600: t('weightSemibold', null, 'Semibold'),
        700: t('weightBold', null, 'Bold')
      },
      label: t('appearanceWeight', null, 'Font weight')
    },
    edge: {
      default: 'shadow',
      options: {
        shadow: t('edgeShadow', null, 'Shadow'),
        outline: t('edgeOutline', null, 'Outline'),
        none: t('none', null, 'None')
      },
      label: t('appearanceEdge', null, 'Text edge')
    },
    background: { default: 86, min: 0, max: 100, unit: '%', label: t('appearanceBackdrop', null, 'Backdrop opacity') },
    gap: { default: 3, min: 0, max: 24, unit: 'px', label: t('appearanceGap', null, 'Gap between lines') },
    offset: { default: 10, min: 0, max: 40, unit: '%', label: t('appearanceOffset', null, 'Distance from bottom') }
  };
  const prefix = 'appearance.';
  const entries = Object.entries(settings);
  const keys = entries.map(([name]) => prefix + name);

  const loadedGoogleFonts = new Map();

  function quoteFont(name) {
    return '"' + name.replaceAll('\\', '\\\\').replaceAll('"', '\\"') + '", sans-serif';
  }

  function base64ToBytes(b64) {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b64);
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  // Loads a Google Font directly from fonts.googleapis.com / fonts.gstatic.com
  // without going through the background service worker. Used as a fallback on
  // Safari when the service worker is not reachable or the runtime message
  // cannot be delivered.
  async function loadGoogleFontDirect(family) {
    const clean = String(family || '').trim().replace(/\s+/g, ' ');
    if (!clean) return null;
    const encoded = encodeURIComponent(clean).replace(/%20/g, '+');
    const urls = [
      `https://fonts.googleapis.com/css2?family=${encoded}:wght@400;600;700&display=swap`,
      `https://fonts.googleapis.com/css2?family=${encoded}&display=swap`
    ];
    let css = '';
    for (const url of urls) {
      try {
        const res = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(15000) });
        if (res.ok) {
          css = await res.text();
          break;
        }
      } catch {}
    }
    if (!css) return null;

    const faces = [];
    for (const block of css.matchAll(/@font-face\s*\{([^}]+)\}/g)) {
      const body = block[1];
      const urlMatch = /src:[^;]*url\((['"]?)(https:\/\/fonts\.gstatic\.com\/[^)'"]+)\1\)/.exec(body);
      if (!urlMatch) continue;
      try {
        const fontRes = await fetch(urlMatch[2], { credentials: 'omit', signal: AbortSignal.timeout(30000) });
        if (!fontRes.ok) continue;
        const bytes = new Uint8Array(await fontRes.arrayBuffer());
        let binary = '';
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        const weight = /font-weight:\s*([^;]+)/.exec(body)?.[1]?.trim() || '400';
        const style = /font-style:\s*([^;]+)/.exec(body)?.[1]?.trim() || 'normal';
        const unicodeRange = /unicode-range:\s*([^;]+)/.exec(body)?.[1]?.trim() || '';
        faces.push({ data: btoa(binary), weight, style, unicodeRange });
      } catch {}
    }
    if (!faces.length) return null;
    return { family: clean, faces };
  }

  async function ensureGoogleFont(family) {
    const clean = String(family || '').trim().replace(/\s+/g, ' ');
    if (!clean) return '';
    const key = clean.toLowerCase();
    if (loadedGoogleFonts.has(key)) return loadedGoogleFonts.get(key);
    const promise = (async () => {
      let res;
      try {
        res = await chrome.runtime?.sendMessage?.({ type: 'load-google-font', family: clean });
      } catch {
        res = undefined;
      }
      if (!res || res.error || !Array.isArray(res.faces)) {
        // Fallback: load the font directly from Google Fonts. This is used on
        // Safari when the service worker is not reachable or the background
        // message cannot be delivered.
        res = await loadGoogleFontDirect(clean);
        if (!res || !Array.isArray(res.faces)) {
          throw new Error('Google Font failed to load.');
        }
      }
      for (const f of res.faces) {
        const desc = { weight: f.weight || '400', style: f.style || 'normal' };
        if (f.unicodeRange) desc.unicodeRange = f.unicodeRange;
        const face = new FontFace(res.family, base64ToBytes(f.data), desc);
        document.fonts.add(face);
      }
      return res.family;
    })().catch((err) => {
      loadedGoogleFonts.delete(key);
      throw err;
    });
    loadedGoogleFonts.set(key, promise);
    return promise;
  }

  function valueOrDefault(setting, value) {
    if (setting.unit) {
      const valid = Number.isFinite(value) && value >= setting.min && value <= setting.max &&
        (value - setting.min) % (setting.step ?? 1) === 0;
      return valid ? value : setting.default;
    }
    if (typeof value !== 'string') return setting.default;
    if (setting.kind === 'fontName') {
      const clean = value.trim().replace(/\s+/g, ' ');
      return clean.length <= 100 && !/[{};<>]/.test(clean) ? clean : setting.default;
    }
    if (setting.options) return Object.hasOwn(setting.options, value) ? value : setting.default;
    return /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : setting.default;
  }

  function create(node, host) {
    const preview = node('div', null, { className: 'preview' });
    const sample = node('div', null, { className: 'caption-stack' });
    sample.append(
      node('div', 'また明日。', { className: 'cue', lang: 'ja' }),
      node('div', 'See you tomorrow.', { className: 'cue', lang: 'en' })
    );
    preview.append(sample);
    preview.setAttribute('role', 'group');
    preview.setAttribute('aria-label', t('subtitlePreview', null, 'Subtitle preview'));

    const inputs = {};
    const values = {};
    const editStartValues = new Map();
    const pendingWrites = new Map();
    const style = host.style;
    let revision = 0, readVersion = 0, writeVersion = 0, fontRequest = 0;

    const notes = node('p', null, { className: 'status' });
    notes.setAttribute('role', 'status');

    function cssFontValue() {
      if (values.font === 'google' && values.googleFont) return quoteFont(values.googleFont);
      if (values.font === 'local' && values.localFont) return quoteFont(values.localFont);
      return fonts[values.font] || fonts.default;
    }

    function syncFontPickers() {
      googlePicker.hidden = values.font !== 'google';
      localPicker.hidden = values.font !== 'local';
    }

    function loadActiveGoogleFont(announce = false) {
      if (values.font !== 'google' || !values.googleFont) return;
      const family = values.googleFont;
      const req = ++fontRequest;
      if (announce) notes.textContent = t('loadingFont', family, 'Loading font ' + family + '…');
      ensureGoogleFont(family).then(
        (loaded) => {
          if (req !== fontRequest) return;
          if (announce) notes.textContent = t('loadedFont', loaded, 'Loaded ' + loaded + '.');
        },
        () => {
          if (req !== fontRequest) return;
          notes.textContent = t('errLoadGoogleFont', family, 'Could not load Google Font “' + family + '”. Check the spelling.');
        }
      );
    }

    function render() {
      revision++;
      style.setProperty('--caption-first-size', values.firstSize / 100);
      style.setProperty('--caption-first-color', values.firstColor);
      style.setProperty('--caption-second-size', values.secondSize / 100);
      style.setProperty('--caption-second-color', values.secondColor);
      style.setProperty('--caption-font', cssFontValue());
      style.setProperty('--caption-weight', values.weight);
      style.setProperty('--caption-edge', edges[values.edge]);
      style.setProperty('--caption-backdrop', values.background / 100);
      style.setProperty('--caption-gap', values.gap);
      style.setProperty('--caption-offset', values.offset / 100);
      syncFontPickers();
      if (values.font === 'google' && values.googleFont) loadActiveGoogleFont(false);
    }

    function update(name, raw) {
      const setting = settings[name];
      const input = inputs[name];
      const value = valueOrDefault(setting, raw);
      if (input && input.value !== String(value)) input.value = value;
      if (setting.unit && input) {
        input.nextElementSibling.textContent = value + setting.unit;
        input.setAttribute('aria-valuetext', value + setting.unit);
      }
      const changed = values[name] !== value;
      values[name] = value;
      return changed;
    }

    function control(name) {
      const { label, options, unit, min, max, step } = settings[name];
      const id = 'appearance-' + name;
      const field = node('div', null, { className: 'appearance-field' });
      field.append(node('label', label, { htmlFor: id }));
      const input = options
        ? node('select', null, { id })
        : unit
          ? node('input', null, { id, type: 'range', min, max, step: step ?? 1 })
          : node('input', null, { id, type: 'color' });
      if (options)
        input.append(...Object.entries(options).map(([value, text]) => new Option(text, value)));
      field.append(input);
      if (unit) {
        const readout = node('span', null, { className: 'value' });
        readout.setAttribute('aria-hidden', 'true');
        field.append(readout);
      }
      inputs[name] = input;
      update(name);
      const readInput = () => update(name, unit ? input.valueAsNumber : input.value);
      const discardEdit = () => {
        if (editStartValues.delete(name)) load();
      };
      input.addEventListener('input', () => {
        if (!editStartValues.has(name)) editStartValues.set(name, values[name]);
        if (readInput()) render();
        // Returning a slider or color picker to its starting value can end the edit without a change event.
        if (values[name] === editStartValues.get(name)) discardEdit();
      });
      input.addEventListener('change', () => {
        if (readInput()) render();
        save([name], () => chrome.storage.local.set({ [prefix + name]: values[name] }));
      });
      if (unit) input.addEventListener('pointercancel', discardEdit);
      return field;
    }

    // Google Font picker
    const googlePicker = node('div', null, { className: 'font-picker', hidden: true });
    const googleInput = node('input', null, {
      id: 'appearance-googleFont',
      type: 'text',
      placeholder: t('googleFontPlaceholder', null, 'e.g. Huninn, Noto Sans TC, Inter')
    });
    googleInput.setAttribute('list', 'intertitles-google-fonts');
    const googleList = node('datalist', null, { id: 'intertitles-google-fonts' });
    googleList.append(...popularGoogleFonts.map((f) => node('option', null, { value: f })));
    const googleApply = node('button', t('applyFont', null, 'Apply'), { type: 'button' });
    const googleRow = node('div', null, { className: 'font-picker-row' });
    googleRow.append(googleInput, googleApply);
    googlePicker.append(
      node('label', t('googleFontLabel', null, 'Google Font name'), { htmlFor: googleInput.id }),
      googleRow,
      googleList
    );
    inputs.googleFont = googleInput;
    update('googleFont');

    const applyGoogle = () => {
      update('googleFont', googleInput.value);
      render();
      if (values.googleFont) loadActiveGoogleFont(true);
      save(['googleFont'], () => chrome.storage.local.set({ [prefix + 'googleFont']: values.googleFont }));
    };
    googleApply.onclick = applyGoogle;
    googleInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyGoogle();
      }
    });
    googleInput.addEventListener('change', applyGoogle);

    // Local installed font picker
    const localPicker = node('div', null, { className: 'font-picker', hidden: true });
    const localInput = node('input', null, {
      id: 'appearance-localFont',
      type: 'text',
      placeholder: t('localFontPlaceholder', null, 'e.g. PingFang TC, Hiragino Sans, Arial')
    });
    localInput.setAttribute('list', 'intertitles-local-fonts');
    const localList = node('datalist', null, { id: 'intertitles-local-fonts' });
    const localBrowse = node('button', t('browseLocalFonts', null, 'Browse installed'), { type: 'button' });
    const localSelect = node('select', null, { hidden: true });
    localSelect.setAttribute('aria-label', t('localFontLabel', null, 'Installed font name'));
    const localRow = node('div', null, { className: 'font-picker-row' });
    localRow.append(localInput, localBrowse);
    localPicker.append(
      node('label', t('localFontLabel', null, 'Installed font name'), { htmlFor: localInput.id }),
      localRow,
      localList,
      localSelect
    );
    inputs.localFont = localInput;
    update('localFont');

    const applyLocal = (rawValue) => {
      update('localFont', rawValue);
      render();
      save(['localFont'], () => chrome.storage.local.set({ [prefix + 'localFont']: values.localFont }));
    };
    localInput.addEventListener('input', () => {
      if (update('localFont', localInput.value)) render();
    });
    localInput.addEventListener('change', () => applyLocal(localInput.value));
    localInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyLocal(localInput.value);
      }
    });
    localSelect.addEventListener('change', () => {
      if (localSelect.value) applyLocal(localSelect.value);
    });
    localBrowse.onclick = async () => {
      if (typeof globalThis.queryLocalFonts !== 'function') {
        notes.textContent = t(
          'errLocalFontsUnavailable',
          null,
          'Browser could not list installed fonts here. Type any installed font name above.'
        );
        return;
      }
      try {
        const list = await globalThis.queryLocalFonts();
        const families = [...new Set(list.map((f) => f.family).filter(Boolean))].sort((a, b) =>
          a.localeCompare(b)
        );
        if (!families.length) throw new Error('empty');
        localList.replaceChildren(...families.map((f) => node('option', null, { value: f })));
        localSelect.replaceChildren(
          new Option(t('localFontLabel', null, 'Installed font name'), ''),
          ...families.map((f) => new Option(f, f))
        );
        if (families.includes(values.localFont)) localSelect.value = values.localFont;
        localSelect.hidden = false;
        notes.textContent = t('localFontsLoaded', String(families.length), 'Found ' + families.length + ' installed fonts.');
      } catch {
        notes.textContent = t(
          'errLocalFontsUnavailable',
          null,
          'Browser could not list installed fonts here. Type any installed font name above.'
        );
      }
    };

    function group(title, names, extraNodes = []) {
      const fieldset = node('fieldset');
      fieldset.append(node('legend', title), ...names.map(control), ...extraNodes);
      return fieldset;
    }

    const body = node('div', null, { className: 'appearance-body' });
    const reportError = () => {
      notes.textContent = t('errAppearanceStorage', null, 'Could not save or load your subtitle appearance.');
    };
    async function load() {
      const version = ++readVersion;
      try {
        const saved = await chrome.storage.local.get(keys);
        if (version !== readVersion) return;
        let changed = false;
        for (const [name] of entries) {
          if (editStartValues.has(name) || pendingWrites.has(name)) continue;
          if (update(name, saved[prefix + name])) changed = true;
        }
        if (changed) render();
      } catch {
        if (version === readVersion) reportError();
      }
    }
    async function save(names, write, message = '') {
      const version = ++writeVersion;
      for (const name of names) {
        editStartValues.delete(name);
        pendingWrites.set(name, version);
      }
      if (message) notes.textContent = '';
      try {
        await write();
        if (message && version === writeVersion) notes.textContent = message;
      } catch {
        if (names.some((name) => pendingWrites.get(name) === version)) reportError();
      } finally {
        for (const name of names)
          if (pendingWrites.get(name) === version) pendingWrites.delete(name);
        load();
      }
    }

    const typography = node('fieldset');
    typography.append(
      node('legend', t('appearanceGroupTypography', null, 'Typography')),
      control('font'),
      googlePicker,
      localPicker,
      control('weight'),
      control('edge')
    );

    body.append(
      preview,
      group(t('appearanceGroupFirstLine', null, 'First line'), ['firstSize', 'firstColor']),
      group(t('appearanceGroupSecondLine', null, 'Second line'), ['secondSize', 'secondColor']),
      typography,
      group(t('appearanceGroupPlacement', null, 'Placement and contrast'), ['background', 'gap', 'offset']),
      notes
    );
    render();

    const reset = node('button', t('resetDefaults', null, 'Reset defaults'));
    reset.onclick = () => {
      for (const [name] of entries) update(name);
      localSelect.hidden = true;
      render();
      save(
        entries.map(([name]) => name),
        () => chrome.storage.local.remove(keys),
        t('appearanceResetDone', null, 'Appearance reset to defaults.')
      );
    };
    try {
      // Change payloads may describe older writes. Read the current values and preserve local edits.
      chrome.storage.local.onChanged.addListener((changes) => {
        if (keys.some((key) => Object.hasOwn(changes, key))) load();
      });
      load();
    } catch {
      reportError();
    }
    return { body, reset, get revision() { return revision; } };
  }

  return { create };
})();
