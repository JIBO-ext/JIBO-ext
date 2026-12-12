import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const localesDir = resolve(root, 'extension', '_locales');

const enNeutral = {
  cardDownloadPrompt: 'Word cards are written by on-device AI. It needs a one-time setup.',
  cardNoteMissing: 'Word cards require on-device AI support on this device.',
  cardNoteUnavailable: 'On-device AI can’t run here. Check your system requirements and AI settings.',
  cardUntranslatable: 'On-device translation isn’t available for $1 here. Choose another language in General.',
  chromeTranslateDeviceHint: 'On-device translation handles line 2 when a title has no track for it.',
  downloadingAiModel: 'Downloading on-device AI model · $1%',
  errAppearanceStorage: 'Could not save or load your subtitle appearance.',
  errDeleteAll: 'Could not delete the words.',
  errDeleteWord: 'Could not delete this word.',
  errDownloadAiModel: 'Could not download the on-device AI model. Check your connection and free disk space.',
  errSaveDefaultLanguages: 'Could not save your default languages.',
  errSaveNote: 'Could not save this note.',
  errSaveSetting: 'Could not save this setting.',
  errSaveShortcut: 'Could not save your shortcut setting.',
  errSaveWord: 'Could not save this word.',
  errWriteCard: 'Could not write this card.',
  playingChromeTranslation: '$1 · On-device translation',
  playingChromeTranslationStopped: '$1 · On-device translation stopped',
  preparingAi: 'Preparing on-device AI…',
  preparingTranslation: 'Preparing on-device translation…',
  quickChromeTranslation: 'On-device translation · $1',
  titleHasNoSubtitlesCanTranslate: 'This title has no $1 subtitles. It can be translated on this device.',
  titleHasNoSubtitlesCannotTranslate: 'This title has no $1 subtitles, and on-device translation isn’t available for it here.',
  translateWithChrome: 'Translate on device…',
  translatorDownloadHint: 'A language pack may need to download the first time you use a pair.',
  translatorNoTarget: 'No available translation target for this source on this device.',
  translatorUnavailable: 'Built-in on-device translation is unavailable here.',
  wordCardAiNotice: 'Written by on-device AI. It can be wrong.',
  wordsDownloadFirstTime: 'What’s needed downloads the first time you open a card.',
  wordsUntranslatable: 'On-device translation isn’t available for $1 here.'
};

const localeOverrides = {
  zh_TW: {
    cardDownloadPrompt: '單字卡由裝置端 AI 生成，首次使用需要完成一次性設定。',
    cardNoteMissing: '單字卡需要此裝置支援裝置端 AI。',
    cardNoteUnavailable: '此裝置無法執行裝置端 AI，請確認系統需求與 AI 設定。',
    cardUntranslatable: '此裝置無法將單字卡翻譯為$1。請在「一般」中選擇其他語言。',
    chromeTranslateDeviceHint: '當影片沒有第 2 行語言字幕時，將使用裝置端翻譯。',
    downloadingAiModel: '正在下載裝置端 AI 模型 · $1%',
    errAppearanceStorage: '無法儲存或載入字幕外觀設定。',
    errDeleteAll: '無法刪除這些單字。',
    errDeleteWord: '無法刪除此單字。',
    errDownloadAiModel: '無法下載裝置端 AI 模型，請檢查網路連線與可用空間。',
    errSaveDefaultLanguages: '無法儲存預設語言。',
    errSaveNote: '無法儲存此筆記。',
    errSaveSetting: '無法儲存此設定。',
    errSaveShortcut: '無法儲存快捷鍵設定。',
    errSaveWord: '無法儲存此單字。',
    errWriteCard: '無法生成此單字卡。',
    playingChromeTranslation: '$1 · 裝置端翻譯',
    playingChromeTranslationStopped: '$1 · 裝置端翻譯已停止',
    preparingAi: '正在準備裝置端 AI…',
    preparingTranslation: '正在準備裝置端翻譯…',
    quickChromeTranslation: '裝置端翻譯 · $1',
    titleHasNoSubtitlesCanTranslate: '此影片沒有$1字幕，可在此裝置上進行翻譯。',
    titleHasNoSubtitlesCannotTranslate: '此影片沒有$1字幕，且此裝置無法翻譯為該語言。',
    translateWithChrome: '在裝置上翻譯…',
    translatorDownloadHint: '首次使用一對語言時，可能需要下載語言套件。',
    translatorNoTarget: '此裝置上沒有可用於此來源的目標語言。',
    translatorUnavailable: '此處無法使用內建裝置端翻譯。',
    wordCardAiNotice: '由裝置端 AI 生成，內容可能有誤。',
    wordsDownloadFirstTime: '首次開啟單字卡時，系統會下載所需資源。',
    wordsUntranslatable: '此裝置無法將單字卡翻譯為$1。'
  },
  ja: {
    cardDownloadPrompt: '単語カードは端末内AIで作成されます。初回のみセットアップが必要です。',
    cardNoteMissing: '単語カードには端末内AIに対応した環境が必要です。',
    cardNoteUnavailable: 'この端末では端末内AIを実行できません。システム要件とAI設定を確認してください。',
    cardUntranslatable: 'この端末ではカードを$1に翻訳できません。「一般」で別の言語を選んでください。',
    chromeTranslateDeviceHint: '2行目の言語の字幕がない場合、端末内で翻訳されます。',
    downloadingAiModel: '端末内AIモデルをダウンロード中 · $1%',
    errAppearanceStorage: '字幕の外観設定を保存または読み込めませんでした。',
    errDeleteAll: '単語を削除できませんでした。',
    errDeleteWord: 'この単語を削除できませんでした。',
    errDownloadAiModel: '端末内AIモデルをダウンロードできませんでした。接続と空き容量を確認してください。',
    errSaveDefaultLanguages: '既定の言語を保存できませんでした。',
    errSaveNote: 'このメモを保存できませんでした。',
    errSaveSetting: 'この設定を保存できませんでした。',
    errSaveShortcut: 'ショートカット設定を保存できませんでした。',
    errSaveWord: 'この単語を保存できませんでした。',
    errWriteCard: 'このカードを作成できませんでした。',
    playingChromeTranslation: '$1 · 端末内翻訳',
    playingChromeTranslationStopped: '$1 · 端末内翻訳が停止しました',
    preparingAi: '端末内AIを準備中…',
    preparingTranslation: '端末内翻訳を準備中…',
    quickChromeTranslation: '端末内翻訳 · $1',
    titleHasNoSubtitlesCanTranslate: 'この作品には$1の字幕がありません。この端末で翻訳できます。',
    titleHasNoSubtitlesCannotTranslate: 'この作品には$1の字幕がなく、この端末では翻訳できません。',
    translateWithChrome: '端末内で翻訳…',
    translatorDownloadHint: '言語ペアを初めて使うときは言語パックのダウンロードが必要な場合があります。',
    translatorNoTarget: 'この端末ではこの元の言語に対する翻訳先がありません。',
    translatorUnavailable: 'ここでは組み込みの端末内翻訳を利用できません。',
    wordCardAiNotice: '端末内AIによって作成されました。誤りを含む場合があります。',
    wordsDownloadFirstTime: '初めてカードを開くときに必要なデータがダウンロードされます。',
    wordsUntranslatable: 'この端末ではカードを$1に翻訳できません。'
  },
  fr: {
    playingChromeTranslation: '$1 · traduction locale',
    playingChromeTranslationStopped: '$1 · traduction locale arrêtée',
    quickChromeTranslation: 'Traduction locale · $1',
    translateWithChrome: 'Traduire sur l’appareil…',
    wordCardAiNotice: 'Rédigé par l’IA locale. Des erreurs sont possibles.',
    translatorUnavailable: 'La traduction intégrée sur l’appareil est indisponible ici.'
  }
};

const browserWord = {
  en: 'the browser',
  en_AU: 'the browser',
  en_GB: 'the browser',
  en_US: 'the browser',
  ar: 'المتصفح',
  am: 'አሳሹ',
  bg: 'браузърът',
  bn: 'ব্রাউজার',
  ca: 'el navegador',
  cs: 'prohlížeč',
  da: 'browseren',
  de: 'der Browser',
  el: 'το πρόγραμμα περιήγησης',
  es: 'el navegador',
  es_419: 'el navegador',
  et: 'brauser',
  fa: 'مرورگر',
  fi: 'selain',
  fil: 'ang browser',
  fr: 'le navigateur',
  gu: 'બ્રાઉઝર',
  he: 'הדפדפן',
  hi: 'ब्राउज़र',
  hr: 'preglednik',
  hu: 'a böngésző',
  id: 'browser',
  it: 'il browser',
  ja: 'ブラウザ',
  kn: 'ಬ್ರೌಸರ್',
  ko: '브라우저',
  lt: 'naršyklė',
  lv: 'pārlūks',
  ml: 'ബ്രൗസർ',
  mr: 'ब्राउझर',
  ms: 'pelayar',
  nl: 'de browser',
  no: 'nettleseren',
  pl: 'przeglądarka',
  pt_BR: 'o navegador',
  pt_PT: 'o navegador',
  ro: 'browserul',
  ru: 'браузер',
  sk: 'prehliadač',
  sl: 'brskalnik',
  sr: 'прегледач',
  sv: 'webbläsaren',
  sw: 'kivinjari',
  ta: 'உலாவி',
  te: 'బ్రౌజర్',
  th: 'เบราว์เซอร์',
  tr: 'tarayıcı',
  uk: 'браузер',
  vi: 'trình duyệt',
  zh_TW: '瀏覽器'
};

function neutralizeMessage(loc, msg) {
  if (!/chrome/i.test(msg)) return msg;
  const b = browserWord[loc] || 'the browser';
  let out = msg
    .replace(/\b(?:Google )?Chrome(?:'s|’s)?\s*(?:138|148)\b/gi, b)
    .replace(/Chrome(?:'s|’s)/gi, b)
    .replace(/Chrome\s*[-–]\s*/gi, '')
    .replace(/\s*[-–]\s*Chrome/gi, '')
    .replace(/Chrome/gi, b)
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (loc === 'fr') {
    out = out.replace(/\bde le navigateur\b/gi, 'du navigateur').replace(/\bà le navigateur\b/gi, 'au navigateur');
  }
  if (/^(el|il|le|der|o|a|de)\s/i.test(out)) {
    out = out[0].toUpperCase() + out.slice(1);
  }
  return out;
}

export async function neutralizeLocales() {
  const dirs = (await readdir(localesDir, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  let remaining = 0;
  for (const loc of dirs) {
    const file = resolve(localesDir, loc, 'messages.json');
    const data = JSON.parse(await readFile(file, 'utf8'));
    const overrides = localeOverrides[loc];
    for (const key of Object.keys(data)) {
      if (/^en(_|$)/.test(loc) && Object.hasOwn(enNeutral, key)) {
        data[key].message = enNeutral[key];
      } else if (overrides && Object.hasOwn(overrides, key)) {
        data[key].message = overrides[key];
      } else {
        data[key].message = neutralizeMessage(loc, data[key].message);
      }
      if (/chrome/i.test(data[key].message)) {
        console.error(`Remaining Chrome mention in ${loc}.${key}: ${data[key].message}`);
        remaining++;
      }
    }
    await writeFile(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
  }

  if (remaining > 0) {
    process.exit(1);
  }
  console.log(`Neutralized all ${dirs.length} extension locales.`);
}
