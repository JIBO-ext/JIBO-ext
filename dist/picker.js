const IntertitlePicker = (() => {
  const I = globalThis.IntertitleI18n;
  const t = I?.t || ((k, _, f) => f || k);
  function node(tag, text, props = {}) {
    const el = Object.assign(document.createElement(tag), props);
    if (text) el.textContent = text;
    return el;
  }
  const markCss = new CSSStyleSheet();
  markCss.replaceSync(`
    .mark {
      display: grid; align-content: center; justify-items: center;
      gap: var(--mark-gap, 2px); padding-top: var(--mark-lower, 3px); box-sizing: border-box;
    }
    .mark i {
      width: 76%; height: var(--mark-stroke, 1.5px); border-radius: 999px;
      background: var(--mark-first, currentColor);
    }
    .mark i + i { width: 45%; height: var(--mark-second-stroke, var(--mark-stroke, 1.5px)); }
  `);
  const css = new CSSStyleSheet();
  css.replaceSync(`
    :host{all:initial!important;position:fixed!important;inset:0!important;display:block!important;z-index:2147483647!important;pointer-events:none!important}
    *,*::before,*::after{box-sizing:border-box}
    [hidden]{display:none!important}
    .panel {
      color-scheme: dark;
      position: absolute;
      inset: 12px 12px auto auto;
      display: flex;
      flex-direction: column;
      width: min(390px, calc(100vw - 24px));
      max-height: calc(100vh - 24px);
      overflow: hidden;
      border: 1px solid #536454;
      border-radius: 18px;
      background: #17211b;
      color: #f0f5ee;
      box-shadow: 0 18px 56px #000a;
      font: 14px/1.4 system-ui, sans-serif;
      pointer-events: auto;
      text-align: start;
    }
    .panel-header, .actions, .video-state { display: flex; align-items: center; gap: 10px; }
    .panel-header { padding: 16px; border-bottom: 1px solid #35443a; }
    h1 { margin: 0; font-size: 18px; line-height: 1.15; letter-spacing: -.03em; display: flex; align-items: baseline; gap: 6px; }
    .panel-header .ver { font-size: 11px; font-weight: 500; color: #bac8bf; letter-spacing: 0; }
    .panel-header small { display: block; margin-top: 3px; color: #bac8bf; font-size: 12px; }
    .mark {
      --mark-stroke: 4.25px; --mark-second-stroke: 3.6px; --mark-gap: 2px; --mark-lower: 2.5px;
      --mark-first: #17341f;
      width: 32px; height: 32px; background: #c0efaf; border-radius: 6px; flex: none;
    }
    button, select, input { font: inherit; }
    button, select, input { cursor: pointer; }
    button {
      min-height: 34px; border: 1px solid #4a5a50; border-radius: 8px;
      background: #242f28; color: inherit; padding: 6px 11px; font-weight: 600;
    }
    button:hover { filter: brightness(1.15); }
    button:disabled, select:disabled { cursor: default; opacity: .5; }
    .panel-header .power { margin-left: auto; }
    .close { width: 34px; border-color: transparent; background: transparent; color: #d7e1d9; padding: 0; font-size: 23px; }
    .tabs { display: flex; gap: 4px; margin: 0 16px 12px; padding: 4px; border-radius: 10px; background: #0d1511; }
    .tabs button {
      flex: 1 1 auto; min-width: 0; padding-inline: 5px; border-color: transparent;
      background: transparent; color: #becbc1; font-size: 13px; white-space: nowrap;
    }
    @media (max-width: 360px) {
      .tabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    .tabs button[aria-selected="true"] { background: #263b2c; color: #dcf9d4; }
    .screen { display: flex; flex-direction: column; min-height: 0; }
    .screen-body { overflow: auto; overscroll-behavior: contain; padding: 0 16px 12px; }
    .video-state { justify-content: space-between; flex-wrap: wrap; margin-bottom: 12px; }
    .video-mode { margin: 0; color: #d6e9d2; font-weight: 600; }
    .playing-source { display: block; color: #bac8bf; font-size: 12px; margin: -2px 0 5px; overflow-wrap: anywhere; }
    .translation-options { padding-inline-start: 10px; border-inline-start: 2px solid #435149; }
    .video-tools { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    .refresh { background: none; border: none; color: #c0efaf; padding: 4px 6px; }
    .field { display: block; margin: 9px 0; }
    .caption { display: block; margin-bottom: 4px; color: #e1eae3; font-weight: 600; }
    select { width: 100%; min-width: 0; min-height: 36px; padding: 5px 8px; border: 1px solid #4a5a50; border-radius: 7px; background: #202b24; color: #f4f7f3; }
    input { accent-color: #c0efaf; }
    .hint, .status { font-size: 12px; color: #bac8bf; margin: 8px 0 0; }
    .use-provider, .custom-note button { margin-top: 8px; font-size: 12px; }
    .custom-note { margin-bottom: 6px; }
    .status:empty { display: none; }
    .actions { justify-content: space-between; padding: 11px 16px; border-top: 1px solid #35443a; }
    .apply { margin-left: auto; background: #c0efaf; border-color: #c0efaf; color: #17341f; }
    :focus-visible { outline: 2px solid #c0efaf; outline-offset: 2px; }
    .screen-body :focus-visible { outline-offset: 1px; }
    .appearance-body { --preview-height: 170px; scroll-padding-top: calc(var(--preview-height) + 10px); }
    .panel > .status { margin: 0 16px 10px; }
    .panel > .status:empty { display: block; margin: 0; }
    .preview {
      height: var(--preview-height);
      overflow: hidden;
      border: 1px solid #46554b;
      border-radius: 10px;
      background: linear-gradient(125deg, #14242b 8%, #37534d 47%, #867e5e 80%, #b4a287);
      container-type: size;
      text-align: center;
      margin-bottom: 10px;
      position: sticky;
      top: 0;
      z-index: 1;
      box-shadow: 0 6px 10px -4px #151d19;
    }
    @media (max-height: 620px) { .appearance-body { --preview-height: 104px; } }
    @media (max-height: 340px) {
      .appearance-body { scroll-padding-top: 0; }
      .preview { position: relative; }
    }
    /* Use the video's proportions when available and a 480 × 270 example otherwise. */
    .preview .caption-stack {
      position: absolute; left: 2px; right: 2px;
      --video-inset: 0px; --video-height: 100cqh;
      --size: calc(var(--preview-font-ratio, 5.55556) * 1cqh);
      --pixel: calc(var(--preview-pixel-ratio, .37037) * 1cqh);
    }
    fieldset { min-width: 0; margin: 8px 0 0; padding: 4px 10px; border: 1px solid #3a4a40; border-radius: 8px; }
    legend { padding: 0 4px; font-size: 12px; font-weight: 650; color: #c2d5c7; }
    .appearance-field {
      display: grid; grid-template-columns: minmax(0, 1fr) minmax(56px, .7fr) auto;
      align-items: center; gap: 6px; min-height: 36px; font-size: 12px;
    }
    .appearance-field + .appearance-field { border-top: 1px solid #314036; }
    .appearance-field select { grid-column: 2 / 4; min-height: 29px; }
    input[type="range"] { width: 100%; min-width: 0; margin: 0; }
    input[type="color"] { grid-column: 2 / 4; justify-self: end; width: 42px; height: 27px; padding: 3px; border: 1px solid #4a5a50; border-radius: 6px; background: #202b24; }
    .font-picker { padding: 6px 0 8px; border-top: 1px solid #314036; font-size: 12px; }
    .font-picker label { display: block; margin-bottom: 4px; color: #bac8bf; }
    .font-picker-row { display: flex; gap: 6px; align-items: center; }
    .font-picker input[type="text"] {
      flex: 1; min-width: 0; min-height: 29px; padding: 4px 8px; border: 1px solid #4a5a50;
      border-radius: 7px; background: #202b24; color: #f4f7f3; cursor: text;
    }
    .font-picker button { min-height: 29px; padding: 4px 9px; font-size: 12px; white-space: nowrap; }
    .font-picker select { margin-top: 6px; min-height: 29px; }
    .value { min-width: 4em; color: #d2ded4; text-align: right; font-variant-numeric: tabular-nums; }
    /* The upper cue grows up from the split, and the lower cue grows down from it. */
    /* Text size stops growing on large videos, so the bottom distance is measured against at most 1000px. */
    .caption-stack {
      --pixel: 1px;
      --second-line: calc(var(--size) * var(--caption-second-size) * 1.42);
      --second-reserve: calc(var(--size) * var(--caption-second-size) * 2.64);
      --first-line: calc(var(--size) * var(--caption-first-size) * 1.42);
      --gap: min(calc(var(--caption-gap) * var(--pixel)), calc(var(--video-height) * .2));
      --position-span: min(calc(1000 * var(--pixel)), var(--video-height));
      --lower-limit: calc(var(--video-height) - var(--gap) - min(var(--first-line), (var(--video-height) - var(--gap)) / 2));
      /* Keep room for two rows at the default position and leave travel at both slider limits. */
      --lower-origin: min(calc(var(--lower-limit) * .9), max(var(--second-line), calc(var(--second-reserve) - var(--position-span) * .1)));
      --position-travel: min(var(--position-span), calc((var(--lower-limit) - var(--lower-origin)) / .4));
      --lower-space: calc(var(--lower-origin) + var(--position-travel) * var(--caption-offset));
      display: flex; flex-direction: column; align-items: center;
      bottom: calc(var(--video-inset) + max(var(--bar-clearance, 0px), var(--lower-space)) + var(--gap));
      pointer-events: none; text-align: center;
    }
    .caption-stack > :first-child { flex: none; }
    .caption-stack > :nth-child(2) {
      position: absolute; top: calc(100% + var(--gap)); left: 0; right: 0;
      width: fit-content; margin-inline: auto;
    }
    .subs { position: absolute; }
    :is(.line, .cue) {
      max-width: 95%; padding: .1em .45em; border-radius: .2em;
      background: rgb(8 10 9 / var(--caption-backdrop));
      color: var(--caption-first-color);
      font: var(--caption-weight) calc(var(--size) * var(--caption-first-size))/1.22 var(--caption-font);
      white-space: pre-line; overflow-wrap: anywhere; text-shadow: var(--caption-edge);
    }
    :is(.line, .cue) + :is(.line, .cue) {
      font-size: calc(var(--size) * var(--caption-second-size));
      color: var(--caption-second-color);
    }
    .line:empty { display: none; }
  `);
  const extra = new CSSStyleSheet();
  extra.replaceSync(`
    .switch-row { display: flex; align-items: center; gap: 12px; margin: 4px 0 10px; cursor: pointer; }
    .switch-row > span { flex: 1; font-weight: 600; }
    .switch-row small { display: block; font-weight: 400; color: #bac8bf; font-size: 12px; }
    input[role="switch"] {
      appearance: none; flex: none; width: 38px; height: 22px; margin: 0; border-radius: 11px;
      background: #3a4a40; position: relative; transition: background .15s;
    }
    input[role="switch"]::before {
      content: ""; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px;
      border-radius: 50%; background: #e6eee8; transition: transform .15s;
    }
    input[role="switch"]:checked { background: #c0efaf; }
    input[role="switch"]:checked::before { transform: translateX(16px); background: #17341f; }
    .seg-row { display: grid; grid-template-columns: 64px 1fr; align-items: center; gap: 8px; min-height: 36px; }
    .seg-row + .seg-row { border-top: 1px solid #314036; }
    .seg-label { font-size: 12px; font-weight: 600; color: #e1eae3; }
    .segmented { display: flex; padding: 3px; gap: 3px; border-radius: 8px; background: #0d1511; }
    .segmented label { flex: 1; position: relative; }
    .segmented input { position: absolute; inset: 0; opacity: 0; margin: 0; }
    .segmented span { display: block; padding: 4px 6px; border-radius: 6px; text-align: center; font-size: 12px; color: #becbc1; }
    .segmented input:checked + span { background: #263b2c; color: #dcf9d4; font-weight: 600; }
    .segmented input:focus-visible + span { outline: 2px solid #c0efaf; outline-offset: 1px; }
    .general-body { container: general / inline-size; scroll-padding-block: 8px; }
    .general-body > * + * { margin-block-start: 14px; }
    .general-body h2 { margin: 0; font-size: 14px; font-weight: 700; }
    .general-languages {
      padding: 12px; border: 1px solid #48624f; border-radius: 12px;
      background: #1e2e24;
    }
    .general-languages-head {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      margin-block-end: 4px;
    }
    .general-languages .swap {
      flex: none; min-inline-size: 36px; padding: 3px 8px;
      background: #2b4032; color: #dcf9d4; font-size: 19px; line-height: 1;
    }
    .general-line {
      display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      align-items: end; gap: 7px 10px; padding-block: 10px;
    }
    .general-line + .general-line { border-block-start: 1px solid #384c3e; }
    .general-line .field { margin: 0; }
    .general-line .caption, .general-line .seg-label {
      margin-block-end: 5px; color: #e1eae3; font-size: 12px; font-weight: 600; overflow-wrap: break-word;
    }
    .general-line .seg-row { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0; }
    .general-line .segmented label { min-inline-size: 0; display: grid; }
    .general-line .segmented span, .word-size .segmented span {
      display: grid; place-items: center; min-block-size: 30px; padding: 3px;
      overflow-wrap: break-word;
    }
    .general-languages > .hint { margin-block-start: 2px; }
    .general-languages .custom-note {
      margin: 10px 0 0; padding: 8px 10px;
      border-inline-start: 2px solid #c0efaf; background: #17211b;
    }
    .general-languages .custom-note .hint { margin: 0; }
    .general-row-group {
      padding-inline: 12px; border: 1px solid #3a4a40; border-radius: 10px; background: #1b2720;
    }
    .general-body .switch-row { min-block-size: 44px; margin: 0; padding-block: 8px; }
    .general-body .switch-row + .switch-row { border-block-start: 1px solid #35443a; }
    .general-body .switch-row small { margin-block-start: 2px; }
    .general-word-options {
      padding-block: 10px 12px; border-block-start: 1px solid #35443a;
    }
    .general-word-options .hint { margin: 0 0 10px; }
    .general-word-options .hint:empty { display: none; }
    .word-size { margin: 0 0 10px; padding: 0; border: 0; }
    .word-size legend { margin-block-end: 5px; padding: 0; color: #e1eae3; }
    .word-size .segmented label { min-inline-size: 0; }
    .service-list h2 { padding-block-start: 10px; }
    .service-note { margin: 3px 0 6px; color: #bac8bf; font-size: 12px; }
    @container general (max-width: 285px) {
      .general-line { grid-template-columns: minmax(0, 1fr); }
    }
    @media (pointer: coarse) {
      .general-body .swap, .general-body select, .general-body button { min-block-size: 44px; }
      .general-body .swap { min-inline-size: 44px; }
      .general-line .segmented span, .word-size .segmented span { min-block-size: 44px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .general-body input[role="switch"], .general-body input[role="switch"]::before { transition: none; }
    }
    .welcome {
      color-scheme: dark; position: absolute; width: min(340px, calc(100% - 24px)); padding: 14px;
      transform: translateX(-50%); border: 1px solid #435149; border-radius: 14px; background: #151d19;
      color: #f0f5ee; box-shadow: 0 14px 44px #0009; font: 14px/1.4 system-ui, sans-serif;
      pointer-events: auto; text-align: start;
    }
    .welcome-head { display: flex; align-items: center; gap: 10px; }
    .welcome h2 { margin: 0; flex: 1; font-size: 16px; line-height: 1.2; letter-spacing: -.02em; }
    .welcome .mark { width: 28px; height: 28px; --mark-stroke: 3.7px; --mark-second-stroke: 3.2px; --mark-lower: 2px; }
    .welcome .close { margin-right: -6px; }
    .welcome p { margin: 8px 0 4px; color: #bac8bf; font-size: 12.5px; }
    .welcome .field { margin: 8px 0; }
    .welcome .apply { width: 100%; margin-top: 8px; min-height: 38px; }
    .quick {
      color-scheme: dark; position: absolute; width: 280px; max-width: calc(100% - 16px); padding: 12px; overflow: auto;
      border: 1px solid #435149; border-radius: 14px; background: #151d19; color: #f0f5ee;
      box-shadow: 0 14px 44px #0009; font: 14px/1.4 system-ui, sans-serif; pointer-events: auto; text-align: start;
    }
    .quick .field { margin: 0 0 4px; }
    .quick .field:not(:first-of-type) { margin-top: 10px; }
    .quick .caption { font-size: 12px; }
    .quick .seg-row { grid-template-columns: 1fr; min-height: 0; border-top: 0; }
    .quick .seg-label { display: none; }
    .quick .switch-row { margin: 0; min-height: 34px; }
    .quick .toggles, .quick .all { margin-top: 10px; padding-top: 8px; border-top: 1px solid #314036; }
    .quick .turn-on { width: 100%; margin-bottom: 10px; }
    .quick .all { display: flex; justify-content: space-between; width: 100%; min-height: 0; padding: 8px 2px 0;
      border-width: 1px 0 0; border-radius: 0; background: none; color: #c0efaf; }
    .quick .status { margin-top: 6px; }
    .quick :is(.segmented, .switch-row):has(input:disabled) { opacity: .5; cursor: default; }
    .quick input:disabled { cursor: default; }
    .toast {
      color-scheme: dark; position: absolute; display: flex; align-items: center; gap: 8px;
      max-width: min(460px, calc(100% - 24px)); padding: 8px 8px 8px 14px; transform: translateX(-50%);
      border: 1px solid #435149; border-radius: 12px; background: #151d19f0; color: #f0f5ee;
      box-shadow: 0 10px 30px #0008; font: 13px/1.4 system-ui, sans-serif; pointer-events: auto;
    }
    .toast p { margin: 0; flex: 1; }
    .toast .dismiss { min-height: 28px; width: 28px; padding: 0; border-color: transparent; background: transparent; font-size: 18px; }
    .tabs button { padding: 6px 4px; font-size: 13px; }
    .shortcut-row { display: grid; grid-template-columns: 1fr 64px; align-items: center; gap: 8px; min-height: 38px; font-size: 13px; }
    .shortcut-row + .shortcut-row { border-top: 1px solid #314036; }
    .shortcut-row button { min-height: 30px; padding: 3px 8px; font-family: ui-monospace, monospace; }
    .shortcut-row button[aria-pressed="true"] { border-color: #c0efaf; color: #c0efaf; }
    .float { position: absolute; display: flex; pointer-events: auto; }
    .touch-nav {
      position: absolute; display: none; gap: 6px; padding: 4px; border-radius: 999px;
      border: 1px solid rgb(255 255 255 / .35); background: rgb(12 16 14 / .75); pointer-events: auto;
    }
    .touch-nav button {
      all: unset; box-sizing: border-box; display: grid; place-items: center; cursor: pointer;
      min-width: 44px; min-height: 44px; border-radius: 999px; color: #f0f5ee;
    }
    .touch-nav button:hover, .touch-nav button:active { background: rgb(255 255 255 / .16); }
    .touch-nav svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    @media (pointer: coarse) {
      .touch-nav:not([hidden]) { display: inline-flex; }
      .panel button, .panel select, .quick button, .quick select { min-height: 44px; }
      .segmented span, .switch-row { min-height: 44px; }
      :host([data-first="blur"]) .subs .line:nth-child(1),
      :host([data-second="blur"]) .subs .line:nth-child(2) { pointer-events: auto; cursor: pointer; }
    }
    @media (prefers-reduced-motion: no-preference) {
      .float, .touch-nav { transition: opacity .2s; }
    }
    @media (hover: hover) {
      .float.idle:not(:focus-within), .touch-nav.idle:not(:focus-within) { opacity: 0; pointer-events: none; }
    }
    :host([data-first="hide"]) .subs .line:nth-child(1),
    :host([data-second="hide"]) .subs .line:nth-child(2) { visibility: hidden; }
    :host([data-first="blur"]) .subs .line:nth-child(1):not(.reveal),
    :host([data-second="blur"]) .subs .line:nth-child(2):not(.reveal) { filter: blur(.35em); }
  `);
  // The player button: [ JIBO logo | options ] in one subtle pill, scaled and aligned to the site's own controls.
  const toggleCss = new CSSStyleSheet();
  toggleCss.replaceSync(`
    :host {
      all: initial !important; box-sizing: border-box !important; display: inline-flex !important;
      align-items: center !important; justify-content: center !important; align-self: center !important;
      flex: none !important; height: var(--h, 36px) !important; margin: 0 8px !important;
      vertical-align: middle !important; position: relative !important; z-index: 1 !important;
      transform: translateY(var(--dy, 0px)) !important;
      pointer-events: auto !important; color: rgb(255 255 255 / .9) !important; cursor: default !important;
    }
    :host(:not([data-native])) { margin: 0 !important; transform: none !important; pointer-events: inherit !important; }
    [hidden] { display: none !important; }
    .group {
      --g: var(--pill-h, clamp(26px, calc(var(--h, 36px) * .76), 34px));
      box-sizing: border-box; display: inline-flex; align-items: stretch; height: var(--g);
      isolation: isolate;
      border: 1px solid rgb(255 255 255 / .28); border-radius: 999px;
      background: rgb(16 20 18 / .62);
      transition: background .15s, border-color .15s, opacity .15s;
    }
    :host(:not([data-native])) .group { --g: 34px; background: rgb(12 16 14 / .78); border-color: rgb(255 255 255 / .32); }
    .group[data-state="on"] { border-color: rgb(192 239 175 / .55); background: rgb(18 28 22 / .72); }
    .group[data-state="waiting"] { border-color: rgb(192 239 175 / .36); background: rgb(18 22 20 / .66); }
    button {
      all: unset; box-sizing: border-box; display: grid; place-items: center; cursor: pointer;
      width: calc(var(--g) * 1.12); color: inherit; transition: background .15s;
    }
    .main {
      display: inline-flex; align-items: center; gap: calc(var(--g) * .2); width: auto;
      padding: 0 calc(var(--g) * .28) 0 calc(var(--g) * .36); border-radius: 999px 0 0 999px;
    }
    .name {
      color: rgb(255 255 255 / .88); font: 600 calc(var(--g) * .37)/1 system-ui, -apple-system, sans-serif;
      letter-spacing: -.01em; white-space: nowrap;
    }
    .group:not([data-state="off"]) .name { color: #c0efaf; }
    :host([data-brief]) .name { display: none; }
    :host([data-brief]) .main { padding: 0 calc(var(--g) * .26) 0 calc(var(--g) * .3); }
    .more { border-radius: 0 999px 999px 0; padding-right: 2px; border-left: 1px solid rgb(255 255 255 / .18); }
    .group:not([data-state="off"]) .more { border-left-color: rgb(192 239 175 / .3); }
    button:hover { background: rgb(255 255 255 / .16); }
    button:focus-visible { outline: 2px solid #c0efaf; outline-offset: 2px; }
    svg { display: block; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; }
    .main svg { width: calc(var(--g) * .64); height: calc(var(--g) * .64); stroke-width: 1.8; }
    .more svg { width: calc(var(--g) * .52); height: calc(var(--g) * .52); stroke-width: 2; }
    /* Monochrome when off to blend into native controls; soft green when active. */
    .tile { fill: rgb(255 255 255 / .86); stroke: rgb(255 255 255 / .86); }
    .group:not([data-state="off"]) .tile { fill: #c0efaf; stroke: #c0efaf; }
    .bars { stroke: #17341f; stroke-width: 2.3; }
  `);
  const stopEvents = [
    'click',
    'dblclick',
    'mousedown',
    'mouseup',
    'pointerdown',
    'pointerup',
    'keydown',
    'keyup',
    'wheel'
  ];
  function isolate(el) {
    for (const event of stopEvents) el.addEventListener(event, (e) => e.stopPropagation());
  }
  function segmented(label, group, caption = label) {
    const row = node('div', null, { className: 'seg-row' }),
      title = node('span', caption, { className: 'seg-label', id: group + '-label' }),
      box = node('div', null, { className: 'segmented' });
    box.setAttribute('role', 'radiogroup');
    box.setAttribute('aria-labelledby', title.id);
    const inputs = {};
    for (const [value, text] of [
      ['show', t('visShow')],
      ['blur', t('visBlur')],
      ['hide', t('visHide')]
    ]) {
      const wrap = node('label'),
        input = node('input', null, { type: 'radio', name: group, value });
      input.setAttribute('aria-label', t('visAriaLabel', [label, text.toLowerCase()]));
      wrap.append(input, node('span', text));
      box.append(wrap);
      inputs[value] = input;
    }
    row.append(title, box);
    return { row, inputs };
  }
  function switchRow(text, hint) {
    const row = node('label', null, { className: 'switch-row' }),
      input = node('input', null, { type: 'checkbox' }),
      copy = node('span', text);
    input.setAttribute('role', 'switch');
    if (hint) copy.append(node('small', hint));
    row.append(copy, input);
    return { row, input };
  }
  function field(label, descriptionId, prefix = 'input-') {
    const wrap = node('div', null, { className: 'field' }),
      select = node('select', null, { id: prefix + label.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-') }),
      caption = node('label', label, { className: 'caption', htmlFor: select.id });
    wrap.append(caption);
    const description = descriptionId && node('span', null, { className: 'playing-source', id: descriptionId });
    if (description) {
      select.setAttribute('aria-describedby', description.id);
      wrap.append(description);
    }
    wrap.append(select);
    return { wrap, select, description };
  }

  function createToggle() {
    const host = node('div');
    host.id = 'intertitles-toggle';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.adoptedStyleSheets = [toggleCss];
    const group = node('div', null, { className: 'group' }),
      main = node('button', null, { className: 'main' }),
      more = node('button', null, { className: 'more' });
    group.dataset.state = 'off';
    main.innerHTML =
      '<span class="name" aria-hidden="true">JIBO</span><svg viewBox="0 0 24 24" aria-hidden="true"><rect class="tile" x="2.6" y="5" width="18.8" height="14" rx="3.6"/>' +
      '<path class="bars" d="M6.8 11.3h10.4M9 15.1h6"/></svg>';
    main.setAttribute('aria-label', t('brandName'));
    main.setAttribute('aria-pressed', 'false');
    more.setAttribute('aria-label', t('jiboOptions'));
    more.setAttribute('aria-haspopup', 'dialog');
    more.setAttribute('aria-expanded', 'false');
    more.title = t('jiboOptions');
    // Sliders, not a gear: YouTube's own settings gear sits two buttons away.
    more.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 5h-7M10 5H3M21 12h-9M8 12H3M21 19h-5M12 19H3M14 3v4M8 10v4M16 17v4"/></svg>';
    group.append(main, more);
    shadow.append(group);
    isolate(group);
    return {
      host,
      main,
      more,
      // off: not on for this site. on: subtitles are showing. waiting: on with nothing to show yet.
      setState(state, reason) {
        group.dataset.state = state;
        main.setAttribute('aria-pressed', String(state !== 'off'));
        main.title =
          state === 'off' ? t('turnJiboOn') : state === 'on' ? t('turnJiboOff') : reason || t('jiboIsOn');
      }
    };
  }

  function create(provider, serviceId) {
    const host = node('div');
    host.id = 'intertitles-controls';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.adoptedStyleSheets = [markCss, css, extra];
    const dir = I?.dir?.() || 'ltr';
    const panel = node('section', null, { className: 'panel', hidden: true, dir });
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', t('jiboSettings'));
    const head = node('div', null, { className: 'panel-header' }),
      brand = node('div'),
      icon = node('span', null, { className: 'mark' });
    icon.setAttribute('aria-hidden', 'true');
    icon.append(node('i'), node('i'));
    const manifest = (globalThis.browser?.runtime || globalThis.chrome?.runtime)?.getManifest?.();
    const ver = manifest?.version_name || manifest?.version;
    const titleEl = node('h1', t('brandName'));
    if (ver) titleEl.append(' ', node('span', 'v' + ver, { className: 'ver' }));
    brand.append(titleEl, node('small', provider));
    const close = node('button', '×', { className: 'close', title: t('closeSettings') });
    close.setAttribute('aria-label', t('closeSettings'));
    // On or off for this site, on every tab.
    const enabled = node('input', null, { type: 'checkbox', className: 'power' });
    enabled.setAttribute('role', 'switch');
    enabled.setAttribute('aria-label', t('jiboOnSite', provider));
    enabled.title = t('jiboOnSite', provider);
    head.append(icon, brand, enabled, close);

    // General
    const languages = node('section', null, { className: 'general-languages' }),
      langHeading = node('h2', t('defaultLanguages'), { id: 'general-languages-title' }),
      langHeader = node('div', null, { className: 'general-languages-head' }),
      langFirst = field(t('learningLanguageLine1'), null, 'general-first-'),
      langSecond = field(t('nativeLanguageLine2'), null, 'general-second-'),
      swap = node('button', '⇅', { type: 'button', className: 'swap', title: t('swapLines') }),
      firstLine = node('div', null, { className: 'general-line' }),
      secondLine = node('div', null, { className: 'general-line' }),
      visFirst = segmented(t('line1'), 'general-first', t('lineVisibility')),
      visSecond = segmented(t('line2'), 'general-second', t('lineVisibility')),
      translateHint = node('p', t('chromeTranslateDeviceHint'), { className: 'hint', id: 'general-translation-hint' });
    languages.setAttribute('aria-labelledby', langHeading.id);
    langSecond.select.setAttribute('aria-describedby', translateHint.id);
    swap.setAttribute('aria-label', t('swapLines'));
    langHeader.append(langHeading, swap);
    firstLine.append(langFirst.wrap, visFirst.row);
    secondLine.append(langSecond.wrap, visSecond.row);
    // Shown while the current video plays a custom pick, which these languages do not change.
    const customNote = node('div', null, { className: 'custom-note', hidden: true }),
      generalUseDefaults = node('button', t('useDefaults'), { type: 'button' });
    customNote.append(
      node('p', t('customSelectionNote'), { className: 'hint' }),
      generalUseDefaults
    );
    languages.append(langHeader, firstLine, secondLine, translateHint, customNote);
    const playback = node('div', null, { className: 'general-row-group' });
    const autoPause = switchRow(t('pauseAfterEachLine'), t('pauseAfterEachLineHint'));
    const transcriptSetting = switchRow(t('transcript'));
    playback.append(autoPause.row, transcriptSetting.row);
    // Word cards: hover a word of line 1 while the video is paused.
    const wordCards = node('div', null, { className: 'general-row-group' }),
      wordOptions = node('div', null, { className: 'general-word-options' }),
      wordsSetting = switchRow(t('wordCards'), t('wordCardsHint')),
      wordSize = node('fieldset', null, { className: 'word-size' }),
      wordSizeChoices = node('div', null, { className: 'segmented' }),
      wordsHint = node('p', null, { className: 'hint' }),
      wordsOpen = node('button', t('myWords'), { type: 'button' });
    const percent = new Intl.NumberFormat(I?.locale?.(), { style: 'percent' });
    const wordSizeInputs = IntertitlePrefs.wordCardTextSizes.map((size) => {
      const label = node('label');
      const input = node('input', null, { type: 'radio', name: 'word-card-text-size', value: String(size) });
      label.append(input, node('span', percent.format(size / 100)));
      wordSizeChoices.append(label);
      return input;
    });
    wordSize.append(node('legend', t('wordCardTextSize', null, 'Text size')), wordSizeChoices);
    wordOptions.append(wordSize, wordsHint, wordsOpen);
    wordCards.append(wordsSetting.row, wordOptions);
    const serviceList = node('section', null, { className: 'general-row-group service-list' }),
      serviceTitle = node('h2', t('otherSites'), { id: 'general-sites-title' }),
      serviceSwitches = {};
    serviceList.setAttribute('aria-labelledby', serviceTitle.id);
    serviceList.append(serviceTitle, node('p', t('otherSitesNote'), { className: 'service-note' }));
    for (const [id, label] of Object.entries(IntertitlePrefs.services)) {
      if (id === serviceId) continue;
      const service = switchRow(label);
      service.input.onchange = () =>
        IntertitlePrefs.set({ ['enabled.' + id]: service.input.checked }).catch(() => {
          status.textContent = t('errSaveSetting');
        });
      serviceList.append(service.row);
      serviceSwitches[id] = service.input;
    }
    const generalBody = node('div', null, { className: 'screen-body general-body' });
    generalBody.append(languages, playback, wordCards, serviceList);
    const generalDone = node('button', t('done'), { className: 'apply' });
    const generalActions = node('div', null, { className: 'actions' });
    generalActions.append(generalDone);

    // This video
    const videoState = node('div', null, { className: 'video-state' }),
      videoMode = node('p', null, { className: 'video-mode' }),
      enableVideo = node('button', t('turnOn'), { type: 'button', hidden: true }),
      useDefaults = node('button', t('useDefaults'), { type: 'button', hidden: true });
    videoMode.setAttribute('role', 'status');
    videoState.append(videoMode, enableVideo, useDefaults);
    const first = field(t('line1'), 'playing-line-1'),
      second = field(t('line2'), 'playing-line-2'),
      source = field(t('translateFrom')),
      target = field(t('translateInto'));
    first.select.required = true;
    const options = node('div', null, { className: 'translation-options', hidden: true }),
      hint = node('p', null, { className: 'hint', id: 'translation-hint' }),
      useProvider = node('button', t('useProviderTracks'), { type: 'button', className: 'use-provider', hidden: true });
    hint.setAttribute('role', 'status');
    target.select.setAttribute('aria-describedby', hint.id);
    options.append(source.wrap, target.wrap, hint, useProvider);
    const status = node('p', null, { className: 'status' });
    status.setAttribute('role', 'status');
    const tracksBody = node('div', null, { className: 'screen-body' }),
      tools = node('div', null, { className: 'video-tools' }),
      refresh = node('button', t('rescan'), { type: 'button', className: 'refresh', hidden: true }),
      saveDefaults = node('button', t('saveLanguagesAsDefaults'), { type: 'button', hidden: true });
    tools.append(refresh, saveDefaults);
    tracksBody.append(videoState, first.wrap, second.wrap, options, tools);
    const buttons = node('div', null, { className: 'actions' }),
      apply = node('button', t('applyToThisVideo'), { className: 'apply', type: 'submit' });
    buttons.append(apply);
    const tracksForm = node('form', null, { className: 'screen' });
    tracksForm.setAttribute('aria-labelledby', 'tracks-tab');
    tracksForm.append(tracksBody, buttons);

    // Appearance
    const appearance = IntertitleAppearance.create(node, host);
    appearance.body.classList.add('screen-body');
    const done = node('button', t('done'), { className: 'apply' });
    const appearanceActions = node('div', null, { className: 'actions' });
    appearanceActions.append(appearance.reset, done);

    // Shortcuts
    const shortcutsBody = node('div', null, { className: 'screen-body' }),
      shortcutKeys = {};
    const shortcutsSet = node('fieldset');
    shortcutsSet.append(node('legend', t('keysWhileTitlePlays')));
    for (const [action, { label }] of Object.entries(IntertitlePrefs.shortcuts)) {
      const row = node('div', null, { className: 'shortcut-row' }),
        title = node('span', label, { id: 'shortcut-' + action }),
        key = node('button');
      key.setAttribute('aria-describedby', title.id);
      key.dataset.action = action;
      row.append(title, key);
      shortcutsSet.append(row);
      shortcutKeys[action] = key;
    }
    const shortcutsHint = node(
      'p',
      t('shortcutsHint'),
      { className: 'hint' }
    );
    const shortcutsStatus = node('p', null, { className: 'status' });
    shortcutsStatus.setAttribute('role', 'status');
    const shortcutsEnabled = switchRow(t('keyboardShortcuts'), t('keyboardShortcutsHint'));
    shortcutsBody.append(shortcutsEnabled.row, shortcutsSet, shortcutsHint, shortcutsStatus);
    const shortcutsReset = node('button', t('resetShortcuts')),
      shortcutsDone = node('button', t('done'), { className: 'apply' }),
      shortcutsActions = node('div', null, { className: 'actions' });
    shortcutsActions.append(shortcutsReset, shortcutsDone);

    const tabs = node('div', null, { className: 'tabs' });
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', t('subtitleSettings'));
    const views = [
      ['tracks', t('tabThisVideo'), tracksForm],
      ['general', t('tabGeneral'), generalBody, generalActions],
      ['appearance', t('tabAppearance'), appearance.body, appearanceActions],
      ['shortcuts', t('tabShortcuts'), shortcutsBody, shortcutsActions]
    ].map(([id, label, body, actions]) => {
      const tab = node('button', label, { id: id + '-tab' });
      const screen = node('div', null, { id, className: 'screen' });
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', id);
      screen.setAttribute('role', 'tabpanel');
      screen.setAttribute('aria-labelledby', tab.id);
      screen.append(body);
      if (actions) screen.append(actions);
      tabs.append(tab);
      return { id, tab, screen };
    });
    let active = 0;
    function showTab(index, focus = false) {
      if (typeof index === 'string') index = Math.max(0, views.findIndex((v) => v.id === index));
      // Hiding the panel that holds focus would drop focus to the page.
      if (!views[index].screen.contains(shadow.activeElement) && panel.contains(shadow.activeElement))
        focus = true;
      active = index;
      views.forEach(({ tab, screen }, i) => {
        const selected = index === i;
        tab.setAttribute('aria-selected', selected);
        tab.tabIndex = selected ? 0 : -1;
        screen.hidden = !selected;
      });
      if (focus) views[index].tab.focus({ preventScroll: true });
    }
    views.forEach(({ tab }, index) => {
      tab.onclick = () => showTab(index);
      tab.onkeydown = (e) => {
        const last = views.length - 1;
        const next = {
          ArrowLeft: index ? index - 1 : last,
          ArrowRight: index === last ? 0 : index + 1,
          Home: 0,
          End: last
        }[e.key];
        if (next === undefined) return;
        e.preventDefault();
        showTab(next, true);
      };
    });
    showTab(0);
    panel.append(head, tabs, status, ...views.map(({ screen }) => screen));

    // First run: choose both languages and turn on, without opening settings.
    const welcome = node('section', null, { className: 'welcome', hidden: true, dir }),
      welcomeHead = node('div', null, { className: 'welcome-head' }),
      welcomeIcon = node('span', null, { className: 'mark' }),
      welcomeClose = node('button', '×', { className: 'close', title: t('notNow') }),
      welcomeFirst = field(t('learningLanguage')),
      welcomeSecond = field(t('nativeLanguage')),
      welcomeStart = node('button', t('turnOnJibo'), { className: 'apply' });
    welcome.setAttribute('role', 'dialog');
    welcome.setAttribute('aria-label', t('setUpJibo'));
    welcomeIcon.setAttribute('aria-hidden', 'true');
    welcomeIcon.append(node('i'), node('i'));
    welcomeClose.setAttribute('aria-label', t('notNow'));
    welcomeHead.append(welcomeIcon, node('h2', t('welcomeHeading')), welcomeClose);
    welcome.append(
      welcomeHead,
      node('p', t('welcomeBody', provider)),
      welcomeFirst.wrap,
      welcomeSecond.wrap,
      welcomeStart
    );

    // Options for the playing title, opened from the control-bar button. Every change applies at once.
    const quick = node('section', null, { className: 'quick', hidden: true, dir });
    quick.setAttribute('role', 'dialog');
    quick.setAttribute('aria-label', t('jiboOptions'));
    const quickEnable = node('button', t('turnOnForSite', provider), { className: 'apply turn-on', hidden: true }),
      quickFirst = field(t('line1'), null, 'quick-'),
      quickSecond = field(t('line2'), null, 'quick-'),
      quickVisFirst = segmented(t('line1'), 'quick-first'),
      quickVisSecond = segmented(t('line2'), 'quick-second'),
      quickToggles = node('div', null, { className: 'toggles' }),
      quickPause = switchRow(t('pauseAfterEachLine')),
      quickTranscript = switchRow(t('transcript')),
      quickWords = switchRow(t('wordCards')),
      quickStatus = node('p', null, { className: 'status' }),
      quickSettings = node('button', t('allSettings'), { className: 'all' });
    quickStatus.setAttribute('role', 'status');
    quickSettings.append(node('span', '›'));
    quickSettings.lastChild.setAttribute('aria-hidden', 'true');
    quickToggles.append(quickPause.row, quickTranscript.row, quickWords.row);
    quick.append(
      quickEnable,
      quickFirst.wrap,
      quickVisFirst.row,
      quickSecond.wrap,
      quickVisSecond.row,
      quickToggles,
      quickStatus,
      quickSettings
    );

    const toast = node('div', null, { className: 'toast', hidden: true, dir }),
      toastText = node('p'),
      toastAction = node('button', null, { hidden: true }),
      toastDismiss = node('button', '×', { className: 'dismiss' });
    toastText.setAttribute('role', 'status');
    toastDismiss.setAttribute('aria-label', t('dismiss'));
    toast.append(toastText, toastAction, toastDismiss);

    const float = node('div', null, { className: 'float', hidden: true });
    const touchNav = node('div', null, { className: 'touch-nav', hidden: true });
    touchNav.setAttribute('role', 'group');
    touchNav.setAttribute('aria-label', t('keysWhileTitlePlays', null, 'Line navigation'));
    const touchPrev = node('button', null, { type: 'button' });
    touchPrev.setAttribute('aria-label', t('shortcutPrevious', null, 'Previous line'));
    touchPrev.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6v12M18 6l-9 6 9 6V6z"/></svg>';
    const touchRepeat = node('button', null, { type: 'button' });
    touchRepeat.setAttribute('aria-label', t('shortcutRepeat', null, 'Repeat line'));
    touchRepeat.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/></svg>';
    const touchNext = node('button', null, { type: 'button' });
    touchNext.setAttribute('aria-label', t('shortcutNext', null, 'Next line'));
    touchNext.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6v12M6 6l9 6-9 6V6z"/></svg>';
    touchNav.append(touchPrev, touchRepeat, touchNext);

    const subs = node('div', null, { className: 'subs caption-stack' }),
      lines = [
        node('div', null, { className: 'line', dir: 'auto' }),
        node('div', null, { className: 'line', dir: 'auto' })
      ];
    subs.append(...lines);
    const transcript = IntertitleTranscript.create(node, shadow);
    const card = IntertitleWordCard.create(node, shadow);
    shadow.append(subs, transcript.panel, card.panel, touchNav, float, toast, welcome, quick, panel);
    // Only the words of line 1 take the pointer, and only while paused. A click there is not the player's.
    for (const el of [panel, quick, welcome, toast, transcript.panel, card.panel, touchNav, lines[0]]) isolate(el);
    return {
      host,
      shadow,
      panel,
      videoMode,
      enableVideo,
      useDefaults,
      customNote,
      generalUseDefaults,
      saveDefaults,
      tracksForm,
      playingSources: [first.description, second.description],
      refresh,
      close,
      done,
      generalDone,
      showTab,
      showTracks: (focus) => showTab('tracks', focus),
      get activeTab() {
        return views[active].id;
      },
      get editingAppearance() {
        return views[active].id === 'appearance';
      },
      appearance,
      first: first.select,
      second: second.select,
      source: source.select,
      target: target.select,
      options,
      hint,
      useProvider,
      status,
      apply,
      subs,
      lines,
      enabled,
      serviceSwitches,
      // Settings first, then the options popover.
      autoPause: [autoPause.input, quickPause.input],
      transcriptSwitch: [transcriptSetting.input, quickTranscript.input],
      transcript,
      card,
      wordsSwitch: [wordsSetting.input, quickWords.input],
      wordSizeInputs,
      wordsHint,
      wordsOpen,
      shortcutKeys,
      shortcutsEnabled: shortcutsEnabled.input,
      shortcutsStatus,
      shortcutsReset,
      shortcutsDone,
      langFirst: langFirst.select,
      langSecond: langSecond.select,
      swap,
      visibility: { first: [visFirst.inputs, quickVisFirst.inputs], second: [visSecond.inputs, quickVisSecond.inputs] },
      quick,
      quickEnable,
      quickFirst: quickFirst.select,
      quickSecond: quickSecond.select,
      quickStatus,
      quickSettings,
      welcome,
      welcomeFirst: welcomeFirst.select,
      welcomeSecond: welcomeSecond.select,
      welcomeStart,
      welcomeClose,
      toast,
      toastText,
      toastAction,
      toastDismiss,
      float,
      touchNav,
      touchPrev,
      touchRepeat,
      touchNext
    };
  }
  return { create, createToggle };
})();
