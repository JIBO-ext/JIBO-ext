// The card for one word of line 1. The player decides when it opens, where it sits and what it shows.
const IntertitleWordCard = (() => {
  const I = globalThis.IntertitleI18n;
  const P = globalThis.IntertitlePrefs;
  const t = I?.t || ((k, _, f) => f || k);
  const css = new CSSStyleSheet();
  css.replaceSync(`
    .line .w { border-radius: .15em; }
    .line .w.saved {
      text-decoration: underline; text-decoration-color: #c0efaf; text-decoration-thickness: .06em;
      text-underline-offset: .2em;
    }
    :host([data-words]) .subs .line:first-child .w { pointer-events: auto; cursor: help; }
    :host([data-words]) .subs .line:first-child :is(.w:hover, .w.on) { background: #c0efaf52; }
    .wordcard {
      --wordcard-unit: calc(1px * var(--wordcard-scale, 1));
      color-scheme: dark; position: absolute; display: flex; flex-direction: column; overflow: hidden;
      border: 1px solid #435149; border-radius: 14px; background: #151d19f7; color: #f0f5ee;
      box-shadow: 0 14px 44px #0009; font: calc(14 * var(--wordcard-unit))/1.45 system-ui, sans-serif; pointer-events: auto;
      text-align: start; overflow-wrap: anywhere;
    }
    .wordcard[data-pinned] { border-color: #c0efaf; }
    .wordcard header { display: flex; align-items: flex-start; gap: 6px; padding: 12px 8px 8px 14px; }
    .wordcard .title { flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .wordcard h2 { display: inline; margin: 0 8px 0 0; font-size: calc(20 * var(--wordcard-unit)); line-height: 1.2; letter-spacing: -.01em; }
    .wordcard .reading { color: #c0efaf; }
    .wordcard .kind { display: block; margin-top: 2px; color: #bac8bf; font-size: calc(12 * var(--wordcard-unit)); }
    .wordcard :is(.reading, .kind, .form, .note, .state, .senses, .examples, .lang-pill):empty { display: none; }
    .wordcard header button {
      flex: none; min-height: 30px; width: 30px; padding: 0; border-color: transparent; background: transparent;
      font-size: 18px; line-height: 1;
    }
    .wordcard .star[aria-pressed="true"] { color: #c0efaf; }
    .wordcard .body { padding: 0 14px 10px; overflow: auto; overscroll-behavior: contain; }
    .wordcard .columns {
      display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px 14px;
      margin-bottom: 8px; overflow-wrap: anywhere;
    }
    .wordcard .col { min-width: 0; }
    .wordcard .columns[data-bilingual], .wordcard .examples li:has(.translation:not(:empty)) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .wordcard .columns[data-bilingual] .col-explain {
      padding-inline-start: 12px; border-inline-start: 1px solid #2e3e34;
    }
    .wordcard .lang-pill {
      display: inline-block; margin-bottom: 4px; padding: 1px 6px; border-radius: 4px;
      background: #233329; color: #b9d9ad; font-size: calc(10 * var(--wordcard-unit)); font-weight: 650; letter-spacing: .03em;
    }
    .wordcard .col-learn .lang-pill { background: #26362c; color: #f0f5ee; }
    .wordcard p { margin: 0 0 6px; }
    .wordcard .meaning { font-size: calc(14.5 * var(--wordcard-unit)); }
    .wordcard .form, .wordcard .note { color: #cfdbd2; font-size: calc(12.5 * var(--wordcard-unit)); }
    .wordcard .state { color: #bac8bf; font-size: calc(13 * var(--wordcard-unit)); }
    .wordcard .action { margin: 0 0 10px; }
    .wordcard h3 { margin: 8px 0 4px; color: #9fb2a5; font-size: calc(11 * var(--wordcard-unit)); font-weight: 650; letter-spacing: .04em; text-transform: uppercase; }
    .wordcard :is(ul, ol) { margin: 0 0 6px; padding-left: 18px; }
    .wordcard li { margin-bottom: 4px; }
    .wordcard .examples { list-style: none; padding-left: 0; display: grid; gap: 6px; }
    .wordcard .examples li {
      display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px 12px; overflow-wrap: anywhere;
      margin: 0; padding: 6px 8px; border-radius: 8px; background: #1c2721;
    }
    .wordcard .examples span { display: block; min-width: 0; }
    .wordcard .examples .translation { color: #b9d9ad; font-size: calc(13 * var(--wordcard-unit)); }
    .wordcard footer {
      display: flex; align-items: center; gap: 8px; padding: 7px 8px 7px 14px; border-top: 1px solid #35443a;
      color: #9fb2a5; font-size: calc(11 * var(--wordcard-unit));
    }
    .wordcard footer small { flex: 1; font-size: inherit; }
    .wordcard footer button {
      min-height: 0; padding: 3px 6px; border-color: transparent; background: transparent; color: #c0efaf;
      font-size: calc(12 * var(--wordcard-unit));
    }
    .wordcard :focus-visible { outline: 2px solid #c0efaf; outline-offset: 1px; }
    .wordcard .translation:empty { display: none; }
    @media (pointer: coarse) {
      .wordcard header button { min-height: 44px; min-width: 44px; }
      .wordcard footer button { min-height: 44px; padding: 6px 10px; }
    }
  `);
  function create(node, shadow) {
    shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, css];
    const panel = node('section', null, { className: 'wordcard', hidden: true, dir: I?.dir?.() || 'ltr' });
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', t('wordCard', null, 'Word card'));
    const header = node('header'),
      title = node('div', null, { className: 'title' }),
      headword = node('h2'),
      reading = node('span', null, { className: 'reading' }),
      kind = node('span', null, { className: 'kind' }),
      star = node('button', '☆', { className: 'star', type: 'button' }),
      close = node('button', '×', { className: 'close', type: 'button', hidden: true });
    close.setAttribute('aria-label', t('closeWordCard', null, 'Close word card'));
    title.append(headword, reading, kind);
    header.append(title, star, close);

    const body = node('div', null, { className: 'body' }),
      columns = node('div', null, { className: 'columns' }),
      colLearn = node('div', null, { className: 'col col-learn', hidden: true }),
      learnPill = node('span', null, { className: 'lang-pill' }),
      kindLearn = node('span', null, { className: 'kind' }),
      meaningLearn = node('p', null, { className: 'meaning', dir: 'auto' }),
      formLearn = node('p', null, { className: 'form', dir: 'auto' }),
      sensesLearnTitle = node('h3', t('alsoMeans', null, 'Also means'), { hidden: true }),
      sensesLearn = node('ul', null, { className: 'senses', dir: 'auto' }),
      noteLearn = node('p', null, { className: 'note', dir: 'auto' }),
      colExplain = node('div', null, { className: 'col col-explain' }),
      explainPill = node('span', null, { className: 'lang-pill' }),
      meaning = node('p', null, { className: 'meaning', dir: 'auto' }),
      form = node('p', null, { className: 'form', dir: 'auto' }),
      sensesTitle = node('h3', t('alsoMeans', null, 'Also means'), { hidden: true }),
      senses = node('ul', null, { className: 'senses', dir: 'auto' }),
      note = node('p', null, { className: 'note', dir: 'auto' }),
      state = node('p', null, { className: 'state' }),
      action = node('button', null, { className: 'action', type: 'button', hidden: true }),
      examplesTitle = node('h3', t('examples', null, 'Examples'), { hidden: true }),
      examples = node('ol', null, { className: 'examples' });
    state.setAttribute('role', 'status');
    colLearn.append(learnPill, kindLearn, meaningLearn, formLearn, sensesLearnTitle, sensesLearn, noteLearn);
    colExplain.append(explainPill, meaning, form, sensesTitle, senses, note);
    columns.append(colLearn, colExplain);
    body.append(columns, state, action, examplesTitle, examples);

    const footer = node('footer'),
      words = node('button', t('myWords', null, 'My words'), { type: 'button' });
    footer.append(node('small', t('wordCardAiNotice', null, 'Written by Chrome’s on-device AI. It can be wrong.')), words);
    panel.append(header, body, footer);

    function setSaved(saved, enabled = true) {
      star.textContent = saved ? '★' : '☆';
      star.setAttribute('aria-pressed', String(saved));
      star.setAttribute('aria-label', t(saved ? 'removeFromMyWords' : 'saveToMyWords', null, saved ? 'Remove from My words' : 'Save to My words'));
      star.title = t(saved ? 'savedClickToRemove' : 'saveToMyWords', null, saved ? 'Saved. Click to remove.' : 'Save to My words');
      star.disabled = !enabled;
    }
    function setPinned(pinned) {
      panel.toggleAttribute('data-pinned', pinned);
      close.hidden = !pinned;
    }
    function message(text, button) {
      state.textContent = text || '';
      action.hidden = !button;
      action.textContent = button || '';
    }
    // Shows the hovered piece at once. The card fills in as the model answers.
    function open(segment, lang, explain) {
      headword.textContent = segment;
      headword.lang = lang;
      colLearn.lang = lang;
      examples.lang = lang;
      colExplain.lang = explain;
      kind.lang = explain;
      for (const el of [
        reading, kind, learnPill, kindLearn, meaningLearn, formLearn, sensesLearn, noteLearn,
        explainPill, meaning, form, senses, note, examples
      ]) el.replaceChildren();
      colLearn.hidden = true;
      columns.removeAttribute('data-bilingual');
      sensesLearnTitle.hidden = sensesTitle.hidden = examplesTitle.hidden = true;
      message(t('lookingUp', null, 'Looking up…'));
      setSaved(false, false);
      panel.hidden = false;
      body.scrollTop = 0;
    }
    function fill(card, done) {
      headword.textContent = card.headword;
      reading.textContent = card.reading && card.reading !== card.headword ? card.reading : '';
      const hasLearn = Boolean(
        card.lang !== card.explain &&
          (card.meaningLearn || card.formLearn || card.usageLearn || card.sensesLearn?.length)
      );
      colLearn.hidden = !hasLearn;
      columns.toggleAttribute('data-bilingual', hasLearn);
      kind.textContent = hasLearn ? '' : card.partOfSpeech;
      learnPill.textContent = hasLearn ? (P?.name?.(card.lang) || card.lang) : '';
      explainPill.textContent = hasLearn ? (P?.name?.(card.explain) || card.explain) : '';
      kindLearn.textContent = hasLearn ? card.partOfSpeechLearn || '' : '';
      meaningLearn.textContent = hasLearn ? card.meaningLearn || '' : '';
      formLearn.textContent = hasLearn ? card.formLearn || '' : '';
      sensesLearn.replaceChildren(...(hasLearn && card.sensesLearn ? card.sensesLearn : []).map((s) => node('li', s)));
      sensesLearnTitle.hidden = !(hasLearn && card.sensesLearn?.length);
      noteLearn.textContent = hasLearn ? card.usageLearn || '' : '';

      meaning.textContent = card.meaning;
      if (hasLearn && card.partOfSpeech) {
        explainPill.textContent = (P?.name?.(card.explain) || card.explain) + ' · ' + card.partOfSpeech;
      }
      if (hasLearn && card.partOfSpeechLearn) {
        learnPill.textContent = (P?.name?.(card.lang) || card.lang) + ' · ' + card.partOfSpeechLearn;
        kindLearn.textContent = '';
      }
      form.textContent = card.form;
      message(done ? '' : t('writingExamples', null, 'Writing examples…'));
      senses.replaceChildren(...card.senses.map((sense) => node('li', sense)));
      sensesTitle.hidden = !card.senses.length;
      note.textContent = card.usage;
      examples.replaceChildren(
        ...card.examples.map((example) => {
          const item = node('li');
          item.append(
            node('span', example.text, { dir: 'auto' }),
            node('span', example.translation, { className: 'translation', lang: card.explain, dir: 'auto' })
          );
          return item;
        })
      );
      examplesTitle.hidden = !card.examples.length;
    }
    return { panel, star, close, action, words, open, fill, message, setSaved, setPinned };
  }
  return { create };
})();
