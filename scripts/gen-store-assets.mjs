import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'test-results', 'store-listing');
const iconPath = path.join(rootDir, 'extension', 'icons', '128.png');

const iconBase64 = (await fs.readFile(iconPath)).toString('base64');
const ICON_URI = `data:image/png;base64,${iconBase64}`;

const BASE_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Huninn&family=Inter:wght@400;500;600;700;800&family=Noto+Sans+JP:wght@500;700&display=swap');

  :root {
    --bg: #0f1612;
    --bg-deep: #0b110e;
    --surface: #15211b;
    --surface-2: #1b2a22;
    --surface-3: #22352b;
    --border: rgba(192, 239, 175, 0.16);
    --border-strong: rgba(192, 239, 175, 0.34);
    --ink: #f3f6f1;
    --sub-1: #f8f5ec;
    --sub-2: #c0efaf;
    --accent: #c0efaf;
    --lime: #cce9ae;
    --muted: #9fb0a5;
    --muted-2: #7b8e82;
    --font-display: 'Huninn', 'Inter', system-ui, -apple-system, sans-serif;
    --font-ui: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    --font-jp: 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', sans-serif;
  }

  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--bg);
    color: var(--ink);
    font-family: var(--font-ui);
    -webkit-font-smoothing: antialiased;
  }

  .canvas-1280 {
    width: 1280px;
    height: 800px;
    position: relative;
    display: flex;
    flex-direction: column;
    padding: 34px 44px 36px;
    background:
      radial-gradient(900px 460px at 88% -8%, rgba(192, 239, 175, 0.14), transparent 62%),
      radial-gradient(640px 420px at 8% 108%, rgba(167, 201, 154, 0.10), transparent 60%),
      linear-gradient(160deg, #131e18 0%, #0d1410 55%, #0b110e 100%);
  }

  .top-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    margin-bottom: 22px;
    flex: none;
  }

  .headline-group {
    display: flex;
    align-items: center;
    gap: 16px;
  }

  .brand-icon {
    width: 48px;
    height: 48px;
    border-radius: 12px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    flex: none;
  }

  .headline-text h1 {
    font-family: var(--font-display);
    font-size: 30px;
    line-height: 1.15;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--ink);
  }

  .headline-text h1 em {
    font-style: normal;
    color: var(--accent);
  }

  .headline-text p {
    margin-top: 4px;
    font-size: 14.5px;
    color: var(--muted);
    letter-spacing: 0.005em;
  }

  .pill-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    justify-content: flex-end;
  }

  .pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 999px;
    background: rgba(192, 239, 175, 0.09);
    border: 1px solid var(--border);
    color: #d9e7dc;
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
  }

  .pill.accent {
    background: rgba(192, 239, 175, 0.16);
    border-color: var(--border-strong);
    color: var(--accent);
  }

  .kbd {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 22px;
    height: 22px;
    padding: 0 6px;
    border-radius: 5px;
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.18);
    font-size: 11px;
    font-weight: 700;
    color: var(--accent);
    font-family: ui-monospace, SFMono-Regular, monospace;
  }

  /* Browser / player shell */
  .stage {
    flex: 1;
    min-height: 0;
    display: flex;
    gap: 18px;
    position: relative;
  }

  .player-shell {
    flex: 1;
    min-width: 0;
    border-radius: 18px;
    overflow: hidden;
    border: 1px solid rgba(255, 255, 255, 0.12);
    background: #090d0b;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    display: flex;
    flex-direction: column;
    position: relative;
  }

  .player-chrome {
    height: 36px;
    background: #131a16;
    border-bottom: 1px solid rgba(255, 255, 255, 0.07);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 14px;
    font-size: 12px;
    color: var(--muted);
    flex: none;
  }

  .traffic-dots {
    display: flex;
    gap: 7px;
  }
  .traffic-dots i {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    display: block;
    background: rgba(255, 255, 255, 0.18);
  }
  .traffic-dots i:nth-child(1) { background: #e86b63; }
  .traffic-dots i:nth-child(2) { background: #e6b85c; }
  .traffic-dots i:nth-child(3) { background: #64c475; }

  .url-pill {
    padding: 3px 14px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.06);
    color: #c2d1c6;
    font-size: 11.5px;
    letter-spacing: 0.01em;
  }

  .video-area {
    flex: 1;
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
  }

  /* Atmospheric night city / cinema scene */
  .scene-night {
    background:
      radial-gradient(360px 220px at 74% 26%, rgba(255, 224, 166, 0.20), transparent 65%),
      radial-gradient(500px 260px at 22% 38%, rgba(89, 149, 178, 0.24), transparent 70%),
      radial-gradient(640px 240px at 55% 84%, rgba(255, 193, 108, 0.22), transparent 65%),
      linear-gradient(180deg, #0b1622 0%, #122334 44%, #1d2834 72%, #0e1318 100%);
  }

  .scene-twilight {
    background:
      radial-gradient(420px 260px at 30% 28%, rgba(247, 177, 134, 0.22), transparent 65%),
      radial-gradient(520px 280px at 78% 42%, rgba(92, 164, 148, 0.22), transparent 70%),
      linear-gradient(180deg, #121c29 0%, #1f2b38 48%, #1c242b 76%, #0d1215 100%);
  }

  .scene-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .scene-vignette {
    position: absolute;
    inset: 0;
    background:
      linear-gradient(180deg, rgba(6, 10, 8, 0.35) 0%, transparent 24%, transparent 56%, rgba(6, 10, 8, 0.78) 100%);
    pointer-events: none;
  }

  .scene-hud-top {
    position: absolute;
    top: 16px;
    left: 20px;
    right: 20px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    z-index: 3;
    font-size: 12px;
    color: rgba(240, 245, 238, 0.82);
  }

  .episode-badge {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 5px 11px;
    border-radius: 999px;
    background: rgba(11, 17, 14, 0.62);
    border: 1px solid rgba(255, 255, 255, 0.12);
    backdrop-filter: blur(8px);
    font-weight: 600;
  }

  .live-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 8px var(--accent);
  }

  /* Subtitles */
  .subtitles-wrap {
    position: relative;
    z-index: 4;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 0 32px 18px;
    text-align: center;
  }

  .sub-line {
    display: inline-block;
    padding: 7px 18px;
    border-radius: 9px;
    background: rgba(10, 14, 12, 0.78);
    backdrop-filter: blur(6px);
    box-shadow: 0 4px 18px rgba(0, 0, 0, 0.4);
    line-height: 1.32;
  }

  .sub-line-1 {
    font-family: var(--font-jp);
    font-size: 32px;
    font-weight: 700;
    color: var(--sub-1);
    letter-spacing: 0.01em;
  }

  .sub-line-2 {
    font-family: var(--font-ui);
    font-size: 21px;
    font-weight: 600;
    color: var(--sub-2);
  }

  .sub-blur {
    filter: blur(7px);
    opacity: 0.85;
    user-select: none;
  }

  /* Player control bar */
  .control-bar {
    position: relative;
    z-index: 5;
    padding: 8px 18px 14px;
    background: linear-gradient(180deg, transparent, rgba(7, 10, 9, 0.92));
  }

  .progress-track {
    height: 4px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.22);
    margin-bottom: 10px;
    overflow: hidden;
  }

  .progress-fill {
    width: 44%;
    height: 100%;
    background: var(--accent);
    border-radius: 999px;
  }

  .controls-row {
    display: flex;
    align-items: center;
    gap: 14px;
    color: rgba(244, 247, 243, 0.88);
    font-size: 13px;
  }

  .ctrl-spacer { flex: 1; }

  .jibo-btn {
    display: inline-flex;
    align-items: center;
    height: 30px;
    border-radius: 999px;
    border: 1.5px solid var(--accent);
    background: rgba(17, 26, 21, 0.92);
    overflow: hidden;
    box-shadow: 0 0 14px rgba(192, 239, 175, 0.25);
  }

  .jibo-btn-main {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 0 10px 0 8px;
    font-family: var(--font-display);
    font-size: 12.5px;
    font-weight: 700;
    color: var(--accent);
    letter-spacing: 0.02em;
  }

  .jibo-btn-main img {
    width: 16px;
    height: 16px;
    border-radius: 4px;
  }

  .jibo-btn-caret {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 100%;
    border-left: 1px solid rgba(192, 239, 175, 0.3);
    color: var(--accent);
    font-size: 11px;
  }

  .cc-icon {
    padding: 2px 6px;
    border: 1.5px solid rgba(255, 255, 255, 0.55);
    border-radius: 4px;
    font-size: 11px;
    font-weight: 700;
    opacity: 0.7;
  }
`;

const NIGHT_CITY_SVG = `
<svg class="scene-svg" viewBox="0 0 1200 640" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="moonGlow" cx="76%" cy="22%" r="28%">
      <stop offset="0%" stop-color="#fff4d6" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="#fff4d6" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#142332"/>
      <stop offset="100%" stop-color="#0a1118"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="640" fill="url(#moonGlow)"/>
  <!-- Moon -->
  <circle cx="910" cy="130" r="36" fill="#f7ecd0" opacity="0.9"/>
  <circle cx="910" cy="130" r="56" fill="#f7ecd0" opacity="0.14"/>
  <!-- Stars -->
  <g fill="#f5f8ff" opacity="0.55">
    <circle cx="120" cy="80" r="1.5"/><circle cx="240" cy="52" r="1.2"/><circle cx="380" cy="96" r="1.8"/>
    <circle cx="510" cy="64" r="1.2"/><circle cx="670" cy="90" r="1.5"/><circle cx="1050" cy="70" r="1.6"/>
    <circle cx="1120" cy="145" r="1.2"/><circle cx="170" cy="150" r="1.1"/><circle cx="440" cy="140" r="1.3"/>
  </g>
  <!-- Distant mountains -->
  <path d="M0 370 Q180 270 390 340 T840 315 T1200 355 L1200 440 L0 440 Z" fill="#111d29" opacity="0.9"/>
  <path d="M0 400 Q260 325 520 382 T1020 350 T1200 390 L1200 460 L0 460 Z" fill="#0d1721"/>
  <!-- Skyline silhouettes -->
  <g fill="#0a1118">
    <rect x="40" y="340" width="46" height="90"/>
    <rect x="94" y="312" width="38" height="118"/>
    <rect x="140" y="355" width="54" height="75"/>
    <rect x="210" y="295" width="44" height="135"/>
    <rect x="262" y="330" width="60" height="100"/>
    <rect x="336" y="350" width="48" height="80"/>
    <rect x="410" y="318" width="52" height="112"/>
    <rect x="476" y="280" width="42" height="150"/>
    <rect x="530" y="336" width="68" height="94"/>
    <rect x="615" y="305" width="46" height="125"/>
    <rect x="676" y="342" width="58" height="88"/>
    <rect x="760" y="320" width="52" height="110"/>
    <rect x="828" y="292" width="48" height="138"/>
    <rect x="892" y="335" width="64" height="95"/>
    <rect x="978" y="310" width="50" height="120"/>
    <rect x="1044" y="346" width="62" height="84"/>
    <rect x="1120" y="325" width="46" height="105"/>
  </g>
  <!-- Warm city window bokeh -->
  <g fill="#ffd995" opacity="0.68">
    <rect x="106" y="330" width="6" height="6" rx="1"/><rect x="116" y="344" width="6" height="6" rx="1"/>
    <rect x="222" y="312" width="7" height="7" rx="1"/><rect x="234" y="328" width="7" height="7" rx="1"/>
    <rect x="222" y="344" width="7" height="7" rx="1"/><rect x="278" y="352" width="8" height="6" rx="1"/>
    <rect x="488" y="298" width="7" height="7" rx="1"/><rect x="498" y="314" width="7" height="7" rx="1"/>
    <rect x="488" y="332" width="7" height="7" rx="1"/><rect x="628" y="324" width="7" height="7" rx="1"/>
    <rect x="842" y="312" width="7" height="7" rx="1"/><rect x="854" y="328" width="7" height="7" rx="1"/>
    <rect x="992" y="332" width="7" height="7" rx="1"/><rect x="1004" y="348" width="7" height="7" rx="1"/>
  </g>
  <!-- Bay water & reflections -->
  <rect x="0" y="428" width="1200" height="212" fill="url(#water)"/>
  <g opacity="0.32" fill="#ffd995">
    <ellipse cx="910" cy="462" rx="48" ry="4"/>
    <ellipse cx="910" cy="482" rx="34" ry="3"/>
    <ellipse cx="495" cy="454" rx="22" ry="3"/>
    <ellipse cx="230" cy="460" rx="24" ry="3"/>
    <ellipse cx="850" cy="456" rx="20" ry="3"/>
    <ellipse cx="635" cy="468" rx="18" ry="2.5"/>
  </g>
  <!-- Soft foreground bokeh circles -->
  <g opacity="0.16">
    <circle cx="190" cy="410" r="24" fill="#ffe4a8"/>
    <circle cx="460" cy="395" r="18" fill="#c0efaf"/>
    <circle cx="790" cy="418" r="28" fill="#ffd28a"/>
    <circle cx="1010" cy="402" r="20" fill="#a8d8f0"/>
  </g>
</svg>
`;

const TWILIGHT_SVG = `
<svg class="scene-svg" viewBox="0 0 1200 640" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="sunGlow" cx="28%" cy="32%" r="42%">
      <stop offset="0%" stop-color="#ffcf9e" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#ffcf9e" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="640" fill="url(#sunGlow)"/>
  <!-- Train station / twilight café aesthetic -->
  <path d="M0 360 Q280 280 560 340 T1200 310 L1200 640 L0 640 Z" fill="#121b22" opacity="0.88"/>
  <path d="M0 430 Q340 370 720 415 T1200 385 L1200 640 L0 640 Z" fill="#0d1419"/>
  <!-- Warm lanterns / street lights -->
  <g opacity="0.85">
    <circle cx="240" cy="340" r="9" fill="#ffe1a8"/>
    <circle cx="240" cy="340" r="34" fill="#ffe1a8" opacity="0.18"/>
    <circle cx="520" cy="358" r="7" fill="#ffe1a8"/>
    <circle cx="520" cy="358" r="26" fill="#ffe1a8" opacity="0.15"/>
    <circle cx="880" cy="336" r="10" fill="#ffe1a8"/>
    <circle cx="880" cy="336" r="38" fill="#ffe1a8" opacity="0.16"/>
  </g>
  <g opacity="0.18">
    <circle cx="360" cy="240" r="32" fill="#ffd9a8"/>
    <circle cx="760" cy="260" r="24" fill="#c0efaf"/>
    <circle cx="980" cy="220" r="28" fill="#9ed4e6"/>
  </g>
</svg>
`;

function wrapDoc(bodyHtml, extraCss = '') {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>${BASE_CSS}\n${extraCss}</style>
</head>
<body>
  ${bodyHtml}
</body>
</html>`;
}

// 1. 01-dual-subtitles.jpg (1280x800)
const shot1 = wrapDoc(`
  <div class="canvas-1280">
    <header class="top-header">
      <div class="headline-group">
        <img class="brand-icon" src="${ICON_URI}" alt="JIBO" />
        <div class="headline-text">
          <h1>Watch to immerse. <em>Learn between the lines.</em></h1>
          <p>Steady dual subtitles on Netflix, YouTube, Prime Video, Disney+ &amp; HBO Max — 100% free &amp; private.</p>
        </div>
      </div>
      <div class="pill-row">
        <span class="pill accent">100% Free</span>
        <span class="pill">On-Device Translation</span>
        <span class="pill">54 UI Languages</span>
      </div>
    </header>

    <div class="stage">
      <div class="player-shell">
        <div class="player-chrome">
          <div class="traffic-dots"><i></i><i></i><i></i></div>
          <div class="url-pill">Streaming Player · Dual Subtitles Active</div>
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="kbd">A</span><span class="kbd">D</span><span>Prev / Next</span>
            <span class="kbd">R</span><span>Replay</span>
            <span class="kbd">P</span><span>Auto-pause</span>
          </div>
        </div>
        <div class="video-area scene-night">
          ${NIGHT_CITY_SVG}
          <div class="scene-vignette"></div>

          <div class="scene-hud-top">
            <span class="episode-badge"><span class="live-dot"></span> EPISODE 04 · Midnight Harbor</span>
            <div style="display:flex;gap:10px;">
              <span class="episode-badge" style="border-color:rgba(248,245,236,0.28);color:#f8f5ec;">
                <span style="color:#c0efaf;font-weight:800;">あ</span> 日本語 · Learning
              </span>
              <span class="episode-badge" style="border-color:rgba(192,239,175,0.38);color:#c0efaf;">
                <span style="font-weight:800;">A</span> English · Your language
              </span>
            </div>
          </div>

          <div class="subtitles-wrap" style="padding-bottom: 24px;">
            <div class="sub-line sub-line-1" style="font-size: 36px;">今夜すべてを決めなくてもいい。</div>
            <div class="sub-line sub-line-2" style="font-size: 23px;">We don’t have to decide everything tonight.</div>
          </div>

          <div class="control-bar">
            <div class="progress-track"><div class="progress-fill" style="width: 46%;"></div></div>
            <div class="controls-row">
              <span style="font-size:15px;">❚❚</span>
              <span>↺ 10s</span>
              <span style="color:var(--muted);">18:42 / 41:15</span>
              <div class="ctrl-spacer"></div>
              <div class="jibo-btn">
                <span class="jibo-btn-main"><img src="${ICON_URI}" alt="" /> JIBO</span>
                <span class="jibo-btn-caret">▾</span>
              </div>
              <span class="cc-icon">CC</span>
              <span style="font-size:15px;opacity:0.75;">⛶</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
`);

// 2. 02-bilingual-transcript.jpg (1280x800)
const shot2 = wrapDoc(`
  <div class="canvas-1280">
    <header class="top-header">
      <div class="headline-group">
        <img class="brand-icon" src="${ICON_URI}" alt="JIBO" />
        <div class="headline-text">
          <h1>Study the whole episode with a <em>live transcript</em></h1>
          <p>Read ahead, review tricky exchanges with timestamps, and click any sentence to jump straight there.</p>
        </div>
      </div>
      <div class="pill-row">
        <span class="pill accent"><span class="kbd">Q</span> Toggle Transcript</span>
        <span class="pill">Click to Rehear</span>
      </div>
    </header>

    <div class="stage">
      <div class="player-shell">
        <div class="player-chrome">
          <div class="traffic-dots"><i></i><i></i><i></i></div>
          <div class="url-pill">Synced Bilingual Transcript</div>
          <div style="color:var(--accent);font-weight:600;">JIBO On</div>
        </div>
        <div style="flex:1;display:flex;min-height:0;">
          <div class="video-area scene-night" style="flex:1;">
            ${NIGHT_CITY_SVG}
            <div class="scene-vignette"></div>
            <div class="scene-hud-top">
              <span class="episode-badge"><span class="live-dot"></span> EPISODE 04 · 18:42</span>
            </div>
            <div class="subtitles-wrap" style="padding-bottom: 20px;">
              <div class="sub-line sub-line-1" style="font-size: 29px;">明日の朝、もう一度話そう。</div>
              <div class="sub-line sub-line-2" style="font-size: 19px;">Let’s talk again tomorrow morning.</div>
            </div>
            <div class="control-bar">
              <div class="progress-track"><div class="progress-fill" style="width: 52%;"></div></div>
              <div class="controls-row">
                <span>❚❚</span>
                <span style="color:var(--muted);">18:42 / 41:15</span>
                <div class="ctrl-spacer"></div>
                <div class="jibo-btn">
                  <span class="jibo-btn-main"><img src="${ICON_URI}" alt="" /> JIBO</span>
                  <span class="jibo-btn-caret">▾</span>
                </div>
                <span class="cc-icon">CC</span>
                <span style="opacity:0.75;">⛶</span>
              </div>
            </div>
          </div>

          <aside class="transcript-pane">
            <div class="tp-header">
              <span>Transcript</span>
              <span class="tp-close">×</span>
            </div>
            <div class="tp-list">
              <div class="tp-row">
                <span class="tp-time">18:30</span>
                <div class="tp-lines">
                  <div class="tp-l1">街の明かりが海まで続いてるね。</div>
                  <div class="tp-l2">The city lights stretch all the way to the sea.</div>
                </div>
              </div>
              <div class="tp-row">
                <span class="tp-time">18:35</span>
                <div class="tp-lines">
                  <div class="tp-l1">今夜すべてを決めなくてもいい。</div>
                  <div class="tp-l2">We don’t have to decide everything tonight.</div>
                </div>
              </div>
              <div class="tp-row is-active">
                <span class="tp-time">18:42</span>
                <div class="tp-lines">
                  <div class="tp-l1">明日の朝、もう一度話そう。</div>
                  <div class="tp-l2">Let’s talk again tomorrow morning.</div>
                </div>
              </div>
              <div class="tp-row">
                <span class="tp-time">18:47</span>
                <div class="tp-lines">
                  <div class="tp-l1">少し落ち着いてから考えたいんだ。</div>
                  <div class="tp-l2">I want to think it over once things calm down.</div>
                </div>
              </div>
              <div class="tp-row">
                <span class="tp-time">18:53</span>
                <div class="tp-lines">
                  <div class="tp-l1">ありがとう。そう言ってもらえて安心した。</div>
                  <div class="tp-l2">Thank you. Hearing you say that puts me at ease.</div>
                </div>
              </div>
              <div class="tp-row">
                <span class="tp-time">19:01</span>
                <div class="tp-lines">
                  <div class="tp-l1">そろそろ終電の時間じゃない？</div>
                  <div class="tp-l2">Isn’t it almost time for the last train?</div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  </div>
`, `
  .transcript-pane {
    width: 376px;
    background: #121c17;
    border-left: 1px solid #2b3a31;
    display: flex;
    flex-direction: column;
    flex: none;
  }
  .tp-header {
    height: 46px;
    padding: 0 18px;
    border-bottom: 1px solid #28362e;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-weight: 700;
    font-size: 14.5px;
    color: var(--ink);
  }
  .tp-close { color: var(--muted); font-size: 18px; }
  .tp-list {
    flex: 1;
    padding: 10px 10px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    overflow: hidden;
  }
  .tp-row {
    display: flex;
    gap: 12px;
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid transparent;
  }
  .tp-row.is-active {
    background: rgba(192, 239, 175, 0.14);
    border-color: rgba(192, 239, 175, 0.36);
  }
  .tp-time {
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
    color: var(--muted-2);
    padding-top: 2px;
    flex: none;
  }
  .tp-row.is-active .tp-time { color: var(--accent); font-weight: 700; }
  .tp-l1 {
    font-family: var(--font-jp);
    font-size: 14px;
    font-weight: 600;
    color: var(--sub-1);
    line-height: 1.4;
  }
  .tp-l2 {
    margin-top: 3px;
    font-size: 12.5px;
    color: #b7d7ad;
    line-height: 1.35;
  }
`);

// 3. 03-word-cards-ai.jpg (1280x800)
const shot3 = wrapDoc(`
  <div class="canvas-1280">
    <header class="top-header">
      <div class="headline-group">
        <img class="brand-icon" src="${ICON_URI}" alt="JIBO" />
        <div class="headline-text">
          <h1>Instant <em>word cards</em> powered by on-device AI</h1>
          <p>Pause and hover any word or phrase for its meaning in context, reading, and examples.</p>
        </div>
      </div>
      <div class="pill-row" style="flex-wrap:nowrap;">
        <span class="pill accent">On-Device AI</span>
        <span class="pill">Idioms</span>
        <span class="pill">1-Click Save ★</span>
      </div>
    </header>

    <div class="stage">
      <div class="player-shell">
        <div class="player-chrome">
          <div class="traffic-dots"><i></i><i></i><i></i></div>
          <div class="url-pill">Paused · Hover any word in Line 1 to inspect</div>
          <div style="color:var(--accent);font-weight:600;">Word cards On</div>
        </div>
        <div class="video-area scene-twilight">
          ${TWILIGHT_SVG}
          <div class="scene-vignette"></div>

          <div class="scene-hud-top">
            <span class="episode-badge"><span class="live-dot" style="background:#f4c97a;box-shadow:0 0 8px #f4c97a;"></span> PAUSED · 24:18</span>
            <span class="episode-badge">On-device AI · No account or cloud</span>
          </div>

          <!-- Word card popover anchored above hovered phrase -->
          <div class="word-card">
            <div class="wc-top">
              <div>
                <div class="wc-head">
                  <span class="wc-word">間に合う</span>
                  <span class="wc-reading">まにあう</span>
                  <span class="wc-kind">verb</span>
                </div>
                <div class="wc-meaning">to make it in time; to be on time</div>
              </div>
              <button class="wc-star" aria-label="Saved">★</button>
            </div>

            <div class="wc-form">
              <span class="wc-label">In this line</span>
              <span><b>間に合わない</b> — plain negative (“won’t make it in time”)</span>
            </div>

            <div class="wc-examples">
              <div class="wc-label">Examples</div>
              <div class="wc-ex">
                <div class="wc-ex-l1">走れば終電に間に合うかもしれない。</div>
                <div class="wc-ex-l2">If we run, we might make the last train.</div>
              </div>
              <div class="wc-ex">
                <div class="wc-ex-l1">締め切りに間に合ってよかった。</div>
                <div class="wc-ex-l2">I’m glad I made the deadline in time.</div>
              </div>
            </div>

            <div class="wc-footer">
              <span>Saved to <b>My words</b> · underlined in future scenes</span>
              <span class="wc-pin">Pinned</span>
            </div>
          </div>

          <div class="subtitles-wrap" style="padding-bottom: 22px;">
            <div class="sub-line sub-line-1" style="font-size: 35px;">
              そろそろ出発しないと<span class="word-highlight">間に合わない</span>よ。
            </div>
            <div class="sub-line sub-line-2" style="font-size: 22px;">
              If we don’t leave soon, we won’t make it in time.
            </div>
          </div>

          <div class="control-bar">
            <div class="progress-track"><div class="progress-fill" style="width: 59%;"></div></div>
            <div class="controls-row">
              <span>▶</span>
              <span style="color:var(--muted);">24:18 / 41:15</span>
              <div class="ctrl-spacer"></div>
              <div class="jibo-btn">
                <span class="jibo-btn-main"><img src="${ICON_URI}" alt="" /> JIBO</span>
                <span class="jibo-btn-caret">▾</span>
              </div>
              <span class="cc-icon">CC</span>
              <span style="opacity:0.75;">⛶</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
`, `
  .word-highlight {
    display: inline-block;
    padding: 0 6px;
    margin: 0 2px;
    border-radius: 6px;
    background: rgba(192, 239, 175, 0.24);
    border-bottom: 2.5px solid var(--accent);
    color: #ffffff;
  }
  .word-card {
    position: relative;
    z-index: 6;
    width: 470px;
    margin: 0 auto 14px;
    transform: translateX(76px);
    padding: 18px 20px 15px;
    border-radius: 16px;
    background: rgba(19, 29, 24, 0.96);
    border: 1px solid rgba(192, 239, 175, 0.38);
    box-shadow: 0 22px 54px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(0,0,0,0.4);
    backdrop-filter: blur(12px);
  }
  .word-card::after {
    content: '';
    position: absolute;
    bottom: -8px;
    left: 52%;
    width: 14px;
    height: 14px;
    background: #131d18;
    border-right: 1px solid rgba(192, 239, 175, 0.38);
    border-bottom: 1px solid rgba(192, 239, 175, 0.38);
    transform: rotate(45deg);
  }
  .wc-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }
  .wc-head {
    display: flex;
    align-items: baseline;
    gap: 10px;
    flex-wrap: wrap;
  }
  .wc-word {
    font-family: var(--font-jp);
    font-size: 25px;
    font-weight: 700;
    color: #fff;
  }
  .wc-reading {
    font-family: var(--font-jp);
    font-size: 15px;
    color: var(--accent);
    font-weight: 600;
  }
  .wc-kind {
    font-size: 12px;
    padding: 2px 8px;
    border-radius: 999px;
    background: rgba(255,255,255,0.08);
    color: var(--muted);
    font-weight: 600;
  }
  .wc-meaning {
    margin-top: 6px;
    font-size: 16px;
    font-weight: 600;
    color: #f3f7f2;
  }
  .wc-star {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    border: 1px solid rgba(192, 239, 175, 0.45);
    background: rgba(192, 239, 175, 0.16);
    color: var(--accent);
    font-size: 18px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }
  .wc-form {
    margin-top: 12px;
    padding: 9px 12px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.07);
    font-size: 13px;
    color: #d6e2d9;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .wc-label {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted-2);
    font-weight: 700;
  }
  .wc-examples {
    margin-top: 12px;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .wc-ex {
    padding-left: 10px;
    border-left: 2px solid #3c5244;
  }
  .wc-ex-l1 {
    font-family: var(--font-jp);
    font-size: 13.5px;
    color: var(--sub-1);
  }
  .wc-ex-l2 {
    font-size: 12.5px;
    color: #b4d4a9;
    margin-top: 1px;
  }
  .wc-footer {
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px solid rgba(255,255,255,0.08);
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 12px;
    color: var(--muted);
  }
  .wc-pin {
    color: var(--accent);
    font-weight: 600;
  }
`);

// 4. 04-options-appearance.jpg (1280x800)
const shot4 = wrapDoc(`
  <div class="canvas-1280">
    <header class="top-header">
      <div class="headline-group">
        <img class="brand-icon" src="${ICON_URI}" alt="JIBO" />
        <div class="headline-text">
          <h1>Customize <em>fonts, blur &amp; study tools</em> on the fly</h1>
          <p>Blur line 2 for active listening, auto-pause for shadowing, and pick any Google Font or local font.</p>
        </div>
      </div>
      <div class="pill-row">
        <span class="pill accent">Google &amp; Local Fonts</span>
        <span class="pill">Blur to Peek</span>
        <span class="pill">Auto-Pause</span>
      </div>
    </header>

    <div class="stage">
      <!-- Left: Video with blurred line 2 + Options Popover -->
      <div class="player-shell" style="flex: 1.25;">
        <div class="player-chrome">
          <div class="traffic-dots"><i></i><i></i><i></i></div>
          <div class="url-pill">Player Options · Active Recall Mode</div>
          <div style="color:var(--accent);font-weight:600;">Blur Line 2</div>
        </div>
        <div class="video-area scene-night">
          ${NIGHT_CITY_SVG}
          <div class="scene-vignette"></div>

          <!-- Options Popover -->
          <div class="popover-card">
            <div class="pop-title">This video</div>
            <div class="pop-row">
              <span>Line 1</span>
              <span class="pop-select">Japanese (CC) ▾</span>
            </div>
            <div class="pop-seg">
              <span class="is-on">Show</span><span>Blur</span><span>Hide</span>
            </div>

            <div class="pop-row" style="margin-top:10px;">
              <span>Line 2</span>
              <span class="pop-select">English · Auto ▾</span>
            </div>
            <div class="pop-seg">
              <span>Show</span><span class="is-on">Blur</span><span>Hide</span>
            </div>

            <div class="pop-divider"></div>
            <div class="pop-toggle"><span>Pause after each line</span><span class="switch is-on"><i></i></span></div>
            <div class="pop-toggle"><span>Transcript</span><span class="switch"><i></i></span></div>
            <div class="pop-toggle"><span>Word cards</span><span class="switch is-on"><i></i></span></div>
          </div>

          <div class="subtitles-wrap" style="padding-bottom: 18px;">
            <div class="sub-line sub-line-1" style="font-size: 26px;">もう一度ゆっくり言ってもらえますか？</div>
            <div class="sub-line sub-line-2" style="font-size: 18px; position: relative;">
              <span class="sub-blur">Could you say that again slowly?</span>
              <span class="peek-tag">Hover to peek</span>
            </div>
          </div>

          <div class="control-bar">
            <div class="progress-track"><div class="progress-fill" style="width: 34%;"></div></div>
            <div class="controls-row">
              <span>❚❚</span>
              <span style="color:var(--muted);">14:05 / 41:15</span>
              <div class="ctrl-spacer"></div>
              <div class="jibo-btn">
                <span class="jibo-btn-main"><img src="${ICON_URI}" alt="" /> JIBO</span>
                <span class="jibo-btn-caret">▴</span>
              </div>
              <span class="cc-icon">CC</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Right: Appearance & Fonts panel -->
      <div class="settings-panel">
        <div class="sp-tabs">
          <span>General</span>
          <span class="is-active">Appearance</span>
          <span>Shortcuts</span>
        </div>

        <div class="sp-preview">
          <div class="sp-preview-l1">日本語の字幕プレビュー</div>
          <div class="sp-preview-l2">English subtitle preview</div>
        </div>

        <div class="sp-section">
          <div class="sp-sec-title">Typography</div>
          <div class="sp-field">
            <label>Font family</label>
            <div class="sp-font-row">
              <div class="sp-input">Huninn (Google Font)</div>
              <div class="sp-btn-sm">Browse installed</div>
            </div>
          </div>
          <div class="sp-sliders">
            <div class="sp-slider-row">
              <span>First line size</span>
              <div class="slider"><i style="width:68%;"></i></div>
              <b>34px</b>
            </div>
            <div class="sp-slider-row">
              <span>Second line size</span>
              <div class="slider"><i style="width:48%;"></i></div>
              <b>66%</b>
            </div>
            <div class="sp-slider-row">
              <span>Backdrop opacity</span>
              <div class="slider"><i style="width:76%;"></i></div>
              <b>78%</b>
            </div>
          </div>
        </div>

        <div class="sp-section">
          <div class="sp-sec-title">Colors</div>
          <div class="sp-colors">
            <div class="color-chip"><i style="background:#f8f5ec;"></i> Line 1 · Warm White</div>
            <div class="color-chip"><i style="background:#c0efaf;"></i> Line 2 · Soft Green</div>
          </div>
        </div>
      </div>
    </div>
  </div>
`, `
  .popover-card {
    position: absolute;
    right: 22px;
    top: 22px;
    width: 268px;
    padding: 15px 16px;
    border-radius: 14px;
    background: rgba(18, 28, 23, 0.95);
    border: 1px solid rgba(192, 239, 175, 0.34);
    box-shadow: 0 18px 44px rgba(0,0,0,0.6);
    z-index: 6;
    font-size: 12.5px;
  }
  .pop-title {
    font-weight: 700;
    font-size: 13px;
    color: var(--accent);
    margin-bottom: 10px;
  }
  .pop-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 6px;
    color: var(--muted);
  }
  .pop-select {
    padding: 4px 9px;
    border-radius: 7px;
    background: #202e26;
    border: 1px solid #3a4c41;
    color: var(--ink);
    font-weight: 600;
    font-size: 12px;
  }
  .pop-seg {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 4px;
    padding: 3px;
    border-radius: 8px;
    background: #101814;
    border: 1px solid #2b3a31;
    text-align: center;
    font-size: 11.5px;
    color: var(--muted);
  }
  .pop-seg .is-on {
    background: rgba(192, 239, 175, 0.18);
    color: var(--accent);
    border-radius: 6px;
    font-weight: 700;
    padding: 3px 0;
  }
  .pop-seg span { padding: 3px 0; }
  .pop-divider {
    height: 1px;
    background: rgba(255,255,255,0.08);
    margin: 12px 0;
  }
  .pop-toggle {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 5px 0;
    color: #e4ede6;
    font-weight: 500;
  }
  .switch {
    width: 34px;
    height: 19px;
    border-radius: 999px;
    background: #2b3831;
    padding: 2px;
    display: inline-flex;
    align-items: center;
  }
  .switch i {
    width: 15px;
    height: 15px;
    border-radius: 50%;
    background: #8ea095;
    display: block;
  }
  .switch.is-on {
    background: var(--accent);
    justify-content: flex-end;
  }
  .switch.is-on i { background: #102017; }
  .peek-tag {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 700;
    color: #e9f5e6;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }

  .settings-panel {
    width: 440px;
    flex: none;
    border-radius: 18px;
    background: #131e18;
    border: 1px solid var(--border);
    padding: 20px 22px;
    display: flex;
    flex-direction: column;
    gap: 16px;
    box-shadow: 0 24px 60px rgba(0,0,0,0.45);
  }
  .sp-tabs {
    display: flex;
    gap: 8px;
    border-bottom: 1px solid #293830;
    padding-bottom: 12px;
    font-size: 13.5px;
    font-weight: 600;
    color: var(--muted);
  }
  .sp-tabs span { padding: 6px 12px; border-radius: 8px; }
  .sp-tabs .is-active {
    background: rgba(192, 239, 175, 0.14);
    color: var(--accent);
  }
  .sp-preview {
    padding: 22px 16px;
    border-radius: 12px;
    background: linear-gradient(135deg, #101b24, #1b2c25);
    border: 1px solid #2b3b32;
    text-align: center;
  }
  .sp-preview-l1 {
    font-family: var(--font-jp);
    font-size: 22px;
    font-weight: 700;
    color: var(--sub-1);
    text-shadow: 0 2px 8px rgba(0,0,0,0.6);
  }
  .sp-preview-l2 {
    margin-top: 6px;
    font-size: 15px;
    font-weight: 600;
    color: var(--sub-2);
  }
  .sp-section {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .sp-sec-title {
    font-size: 11.5px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--muted-2);
    font-weight: 700;
  }
  .sp-field label {
    display: block;
    font-size: 12.5px;
    color: var(--muted);
    margin-bottom: 6px;
  }
  .sp-font-row {
    display: flex;
    gap: 8px;
  }
  .sp-input {
    flex: 1;
    padding: 8px 11px;
    border-radius: 8px;
    background: #1d2922;
    border: 1px solid #3c4f44;
    font-size: 13px;
    font-weight: 600;
    color: var(--ink);
  }
  .sp-btn-sm {
    padding: 8px 11px;
    border-radius: 8px;
    background: #23332a;
    border: 1px solid #485e51;
    font-size: 12px;
    font-weight: 600;
    color: var(--accent);
    white-space: nowrap;
  }
  .sp-sliders {
    display: flex;
    flex-direction: column;
    gap: 11px;
    margin-top: 4px;
  }
  .sp-slider-row {
    display: grid;
    grid-template-columns: 126px 1fr 42px;
    align-items: center;
    gap: 10px;
    font-size: 12.5px;
    color: #d6e2d9;
  }
  .sp-slider-row b { text-align: right; color: var(--accent); font-size: 12px; }
  .slider {
    height: 6px;
    border-radius: 999px;
    background: #25342b;
    overflow: hidden;
  }
  .slider i {
    display: block;
    height: 100%;
    background: var(--accent);
    border-radius: 999px;
  }
  .sp-colors {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  .color-chip {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 9px 12px;
    border-radius: 10px;
    background: #1b2821;
    border: 1px solid #33453a;
    font-size: 12.5px;
    font-weight: 600;
  }
  .color-chip i {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    border: 1px solid rgba(255,255,255,0.25);
    display: block;
    flex: none;
  }
`);

// 5. 05-my-words-anki.jpg (1280x800)
const shot5 = wrapDoc(`
  <div class="canvas-1280">
    <header class="top-header">
      <div class="headline-group">
        <img class="brand-icon" src="${ICON_URI}" alt="JIBO" />
        <div class="headline-text">
          <h1>Turn real dialogue into <em>Anki flashcards</em></h1>
          <p>Save words with their scene and subtitle, add notes, jump back to the scene, and export to Anki.</p>
        </div>
      </div>
      <div class="pill-row" style="flex-wrap:nowrap;">
        <span class="pill accent">Anki TSV</span>
        <span class="pill">CSV Export</span>
        <span class="pill">Open Scene ↗</span>
      </div>
    </header>

    <div class="stage">
      <div class="words-window">
        <div class="player-chrome">
          <div class="traffic-dots"><i></i><i></i><i></i></div>
          <div class="url-pill">My words · JIBO</div>
          <div style="color:var(--muted);">14 saved words · stored locally</div>
        </div>
        <div class="words-body">
          <div class="words-toolbar">
            <div class="wt-search">⌕ Search words, meanings and sentences…</div>
            <div class="wt-select">Japanese (14) ▾</div>
            <div class="wt-btn is-primary">Export for Anki (TSV)</div>
            <div class="wt-btn">Export CSV</div>
          </div>

          <div class="words-grid">
            <article class="w-card">
              <div class="w-head">
                <span class="w-title">間に合う</span>
                <span class="w-read">まにあう</span>
                <span class="w-pos">verb</span>
                <span class="w-open">Open scene ↗</span>
              </div>
              <div class="w-def">to make it in time; to be on time</div>
              <div class="w-quote">
                <div class="w-q1">そろそろ出発しないと間に合わないよ。</div>
                <div class="w-q2">If we don’t leave soon, we won’t make it in time.</div>
              </div>
              <div class="w-note">Note: Common with 電車に間に合う (make the train) and 締め切りに間に合う (meet a deadline).</div>
            </article>

            <article class="w-card">
              <div class="w-head">
                <span class="w-title">決める</span>
                <span class="w-read">きめる</span>
                <span class="w-pos">verb</span>
                <span class="w-open">Open scene ↗</span>
              </div>
              <div class="w-def">to decide; to choose; to make up one’s mind</div>
              <div class="w-quote">
                <div class="w-q1">今夜すべてを決めなくてもいい。</div>
                <div class="w-q2">We don’t have to decide everything tonight.</div>
              </div>
              <div class="w-note">Note: ～なくてもいい = “don’t have to …”.</div>
            </article>

            <article class="w-card">
              <div class="w-head">
                <span class="w-title">安心する</span>
                <span class="w-read">あんしんする</span>
                <span class="w-pos">verb · noun</span>
                <span class="w-open">Open scene ↗</span>
              </div>
              <div class="w-def">to feel relieved; to be at ease; peace of mind</div>
              <div class="w-quote">
                <div class="w-q1">ありがとう。そう言ってもらえて安心した。</div>
                <div class="w-q2">Thank you. Hearing you say that puts me at ease.</div>
              </div>
            </article>

            <article class="w-card">
              <div class="w-head">
                <span class="w-title">落ち着く</span>
                <span class="w-read">おちつく</span>
                <span class="w-pos">verb</span>
                <span class="w-open">Open scene ↗</span>
              </div>
              <div class="w-def">to calm down; to settle down; to compose oneself</div>
              <div class="w-quote">
                <div class="w-q1">少し落ち着いてから考えたいんだ。</div>
                <div class="w-q2">I want to think it over once things calm down.</div>
              </div>
            </article>
          </div>
        </div>
      </div>
    </div>
  </div>
`, `
  .words-window {
    flex: 1;
    border-radius: 18px;
    overflow: hidden;
    border: 1px solid rgba(255,255,255,0.12);
    background: #111814;
    box-shadow: 0 24px 60px rgba(0,0,0,0.55);
    display: flex;
    flex-direction: column;
  }
  .words-body {
    flex: 1;
    padding: 22px 26px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .words-toolbar {
    display: flex;
    gap: 10px;
    align-items: center;
  }
  .wt-search {
    flex: 1;
    padding: 10px 14px;
    border-radius: 10px;
    background: #1c2721;
    border: 1px solid #3c4d43;
    color: var(--muted);
    font-size: 13.5px;
  }
  .wt-select, .wt-btn {
    padding: 10px 14px;
    border-radius: 10px;
    background: #202d26;
    border: 1px solid #44574c;
    color: var(--ink);
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
  }
  .wt-btn.is-primary {
    background: var(--accent);
    border-color: var(--accent);
    color: #102017;
    font-weight: 700;
  }
  .words-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
    flex: 1;
  }
  .w-card {
    padding: 18px 20px;
    border-radius: 14px;
    background: #17211b;
    border: 1px solid #304036;
    display: flex;
    flex-direction: column;
    gap: 9px;
  }
  .w-head {
    display: flex;
    align-items: baseline;
    gap: 10px;
  }
  .w-title {
    font-family: var(--font-jp);
    font-size: 22px;
    font-weight: 700;
    color: #fff;
  }
  .w-read {
    font-family: var(--font-jp);
    font-size: 14px;
    color: var(--accent);
    font-weight: 600;
  }
  .w-pos {
    font-size: 12px;
    color: var(--muted);
  }
  .w-open {
    margin-left: auto;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--accent);
  }
  .w-def {
    font-size: 14.5px;
    color: #eaf0eb;
    font-weight: 500;
  }
  .w-quote {
    padding: 9px 12px;
    border-left: 3px solid #485e50;
    background: rgba(255,255,255,0.025);
    border-radius: 0 8px 8px 0;
  }
  .w-q1 {
    font-family: var(--font-jp);
    font-size: 14px;
    color: var(--sub-1);
    font-weight: 600;
  }
  .w-q2 {
    margin-top: 3px;
    font-size: 13px;
    color: #b7d8ac;
  }
  .w-note {
    font-size: 12px;
    color: var(--muted);
    line-height: 1.4;
  }
`);

// 6. promo-small-440x280.jpg (440x280)
const promoSmall = wrapDoc(`
  <div class="promo-small">
    <div class="ps-top">
      <img src="${ICON_URI}" alt="JIBO" />
      <div>
        <div class="ps-brand">JIBO</div>
        <div class="ps-tag">Dual Subtitles · On-Device AI</div>
      </div>
    </div>

    <div class="ps-sub-box">
      <div class="ps-l1">今夜すべてを決めなくてもいい。</div>
      <div class="ps-l2">We don’t have to decide everything tonight.</div>
    </div>

    <div class="ps-footer">
      <span>Netflix · YouTube · Prime · Disney+ · HBO Max</span>
    </div>
  </div>
`, `
  .promo-small {
    width: 440px;
    height: 280px;
    padding: 24px 24px 20px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    background:
      radial-gradient(260px 180px at 90% 10%, rgba(192, 239, 175, 0.22), transparent 65%),
      radial-gradient(220px 180px at 8% 95%, rgba(167, 201, 154, 0.16), transparent 65%),
      linear-gradient(155deg, #1b2e25 0%, #121e18 60%, #0d1511 100%);
    position: relative;
  }
  .ps-top {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .ps-top img {
    width: 56px;
    height: 56px;
    border-radius: 14px;
    box-shadow: 0 10px 24px rgba(0,0,0,0.4);
  }
  .ps-brand {
    font-family: var(--font-display);
    font-size: 32px;
    font-weight: 800;
    letter-spacing: -0.02em;
    line-height: 1.05;
    color: #fff;
  }
  .ps-tag {
    margin-top: 3px;
    font-size: 13px;
    font-weight: 600;
    color: var(--accent);
  }
  .ps-sub-box {
    padding: 14px 16px;
    border-radius: 12px;
    background: rgba(9, 14, 11, 0.78);
    border: 1px solid rgba(192, 239, 175, 0.24);
    text-align: center;
    box-shadow: 0 12px 26px rgba(0,0,0,0.35);
  }
  .ps-l1 {
    font-family: var(--font-jp);
    font-size: 17px;
    font-weight: 700;
    color: var(--sub-1);
  }
  .ps-l2 {
    margin-top: 5px;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--sub-2);
  }
  .ps-footer {
    text-align: center;
    font-size: 11.5px;
    font-weight: 600;
    color: #b7c8bd;
    letter-spacing: 0.01em;
  }
`);

// 7. promo-marquee-1400x560.jpg (1400x560)
const promoMarquee = wrapDoc(`
  <div class="promo-marquee">
    <div class="pm-left">
      <div class="pm-brand-row">
        <img src="${ICON_URI}" alt="JIBO" />
        <span class="pm-brand-name">JIBO</span>
        <span class="pill accent">100% Free &amp; Private</span>
      </div>
      <h1>Watch to immerse.<br><em>Learn between the lines.</em></h1>
      <p>Dual subtitles, on-device AI word cards, synced transcripts, custom fonts, and 1-click Anki export — right inside your favorite streaming players.</p>
      <div class="pm-platforms">
        <span>Netflix</span><i>·</i><span>YouTube</span><i>·</i><span>Prime Video</span><i>·</i><span>Disney+</span><i>·</i><span>HBO Max</span>
      </div>
    </div>

    <div class="pm-right">
      <div class="pm-frame">
        <div class="video-area scene-night" style="height:100%;">
          ${NIGHT_CITY_SVG}
          <div class="scene-vignette"></div>

          <div class="pm-mini-wc">
            <div style="display:flex;align-items:baseline;gap:8px;">
              <b style="font-family:var(--font-jp);font-size:17px;color:#fff;">決める</b>
              <span style="font-family:var(--font-jp);font-size:12.5px;color:var(--accent);">きめる</span>
              <span style="margin-left:auto;color:var(--accent);">★</span>
            </div>
            <div style="margin-top:4px;font-size:12.5px;color:#e4ede6;">to decide; to choose</div>
          </div>

          <div class="subtitles-wrap" style="padding-bottom: 18px;">
            <div class="sub-line sub-line-1" style="font-size: 24px;">今夜すべてを<span class="word-highlight">決め</span>なくてもいい。</div>
            <div class="sub-line sub-line-2" style="font-size: 15.5px;">We don’t have to decide everything tonight.</div>
          </div>

          <div class="control-bar" style="padding: 6px 14px 10px;">
            <div class="progress-track" style="margin-bottom:8px;"><div class="progress-fill" style="width: 48%;"></div></div>
            <div class="controls-row" style="font-size:12px;">
              <span>❚❚</span>
              <span style="color:var(--muted);">18:42 / 41:15</span>
              <div class="ctrl-spacer"></div>
              <div class="jibo-btn" style="height:26px;">
                <span class="jibo-btn-main" style="font-size:11.5px;"><img src="${ICON_URI}" alt="" style="width:14px;height:14px;" /> JIBO</span>
                <span class="jibo-btn-caret" style="width:20px;">▾</span>
              </div>
              <span class="cc-icon">CC</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
`, `
  .promo-marquee {
    width: 1400px;
    height: 560px;
    padding: 50px 64px;
    display: grid;
    grid-template-columns: 1.05fr 1fr;
    align-items: center;
    gap: 52px;
    background:
      radial-gradient(640px 440px at 85% 20%, rgba(192, 239, 175, 0.18), transparent 65%),
      radial-gradient(500px 360px at 10% 90%, rgba(167, 201, 154, 0.12), transparent 65%),
      linear-gradient(150deg, #182920 0%, #101a15 58%, #0b110e 100%);
  }
  .pm-brand-row {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-bottom: 22px;
  }
  .pm-brand-row img {
    width: 52px;
    height: 52px;
    border-radius: 13px;
    box-shadow: 0 10px 24px rgba(0,0,0,0.4);
  }
  .pm-brand-name {
    font-family: var(--font-display);
    font-size: 30px;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #fff;
  }
  .pm-left h1 {
    font-family: var(--font-display);
    font-size: 52px;
    line-height: 1.08;
    font-weight: 700;
    letter-spacing: -0.025em;
    color: #fff;
  }
  .pm-left h1 em {
    font-style: normal;
    color: var(--accent);
  }
  .pm-left p {
    margin-top: 18px;
    font-size: 18px;
    line-height: 1.55;
    color: #bed0c4;
    max-width: 560px;
  }
  .pm-platforms {
    margin-top: 26px;
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 14px;
    font-weight: 700;
    color: #e4efe6;
  }
  .pm-platforms i {
    font-style: normal;
    color: var(--accent);
  }
  .pm-right {
    height: 100%;
    display: flex;
    align-items: center;
  }
  .pm-frame {
    width: 100%;
    height: 410px;
    border-radius: 20px;
    overflow: hidden;
    border: 1px solid rgba(192, 239, 175, 0.30);
    box-shadow: 0 28px 70px rgba(0,0,0,0.6), 0 0 0 1px rgba(0,0,0,0.5);
    position: relative;
  }
  .pm-mini-wc {
    position: relative;
    z-index: 6;
    width: 240px;
    margin: 0 auto 12px;
    transform: translateX(36px);
    padding: 12px 14px;
    border-radius: 12px;
    background: rgba(18, 28, 23, 0.95);
    border: 1px solid rgba(192, 239, 175, 0.38);
    box-shadow: 0 14px 32px rgba(0,0,0,0.55);
  }
  .word-highlight {
    display: inline-block;
    padding: 0 4px;
    border-radius: 5px;
    background: rgba(192, 239, 175, 0.24);
    border-bottom: 2px solid var(--accent);
    color: #fff;
  }
`);

const ASSETS = [
  { name: '01-dual-subtitles.jpg', width: 1280, height: 800, html: shot1 },
  { name: '02-bilingual-transcript.jpg', width: 1280, height: 800, html: shot2 },
  { name: '03-word-cards-ai.jpg', width: 1280, height: 800, html: shot3 },
  { name: '04-options-appearance.jpg', width: 1280, height: 800, html: shot4 },
  { name: '05-my-words-anki.jpg', width: 1280, height: 800, html: shot5 },
  { name: 'promo-small-440x280.jpg', width: 440, height: 280, html: promoSmall },
  { name: 'promo-marquee-1400x560.jpg', width: 1400, height: 560, html: promoMarquee },
];

await fs.mkdir(outDir, { recursive: true });
// Clean old screenshots in store-listing
for (const old of ['01-bilingual-subtitles.jpg']) {
  await fs.rm(path.join(outDir, old), { force: true });
}

const browser = await chromium.launch();
try {
  for (const asset of ASSETS) {
    const context = await browser.newContext({
      viewport: { width: asset.width, height: asset.height },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    await page.setContent(asset.html, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const outPath = path.join(outDir, asset.name);
    await page.screenshot({ path: outPath, type: 'jpeg', quality: 95 });
    await context.close();
    console.log(`Generated ${asset.name} (${asset.width}x${asset.height})`);
  }
} finally {
  await browser.close();
}
