// Finds where the JIBO toggle belongs in each service's own control bar.
// Selectors change when services ship new players: keep them in this one table.
const IntertitleControlBar = (() => {
  const fullscreen = [
    '[data-uia^="control-fullscreen"]',
    '.ytp-fullscreen-button',
    '.atvwebplayersdk-fullscreen-button',
    '[data-testid="player-ux-fullscreen-button"]',
    'toggle-fullscreen',
    '.fullscreen-icon',
    'button[aria-label*="full screen" i]',
    'button[aria-label*="fullscreen" i]'
  ].join(',');
  // anchor: the toggle goes immediately before this control. peer: another control in the same row.
  const adapters = {
    // Before CC. A video with no captions hides that button, so settings is the next anchor.
    youtube: [
      { scope: '#movie_player', anchor: '.ytp-right-controls .ytp-subtitles-button' },
      { scope: '#movie_player', anchor: '.ytp-right-controls .ytp-settings-button' }
    ],
    netflix: [{ anchor: '[data-uia="control-audio-subtitle"]', peer: '[data-uia^="control-fullscreen"]' }],
    prime: [
      {
        anchor: '.atvwebplayersdk-subtitleaudiomenu-button, .atvwebplayersdk-hideabletopbuttons-container > :first-child',
        peer: '.atvwebplayersdk-fullscreen-button'
      }
    ],
    hbo: [
      {
        anchor: '[data-testid="player-ux-track-selector-button"], [data-testid*="audio-subtitle" i]',
        peer: '[data-testid="player-ux-fullscreen-button"]'
      }
    ],
    disney: [
      {
        anchor: 'audio-subtitles-control, .audio-subtitles-control, [aria-label*="subtitle" i], [aria-label*="audio" i], [aria-label*="settings" i]',
        peer: 'toggle-fullscreen, .fullscreen-icon, [aria-label*="full screen" i], [aria-label*="fullscreen" i]',
        deep: true
      }
    ]
  };
  const generic = {
    anchor: 'button[aria-label*="subtitle" i], button[aria-label*="caption" i], ' + fullscreen,
    peer: fullscreen
  };

  function visible(el) {
    return Boolean(el?.isConnected && el.getClientRects().length);
  }
  // Disney+ keeps its idle controls in the DOM at opacity 0, where they must not count as a place to dock.
  // Other players (YouTube) fade the whole bar, and the docked toggle fades with it.
  function showing(el) {
    if (!visible(el)) return false;
    return !el.checkVisibility || el.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true });
  }
  // Disney+ renders its controls in open shadow roots.
  function deepQuery(root, selector, depth = 8) {
    const hit = [...root.querySelectorAll(selector)].find(showing);
    if (hit || !depth) return hit;
    for (const el of root.querySelectorAll('*'))
      // Our own overlay and toggle carry matching labels. They are never the player's controls.
      if (el.shadowRoot && !el.id.startsWith('intertitles-')) {
        const found = deepQuery(el.shadowRoot, selector, depth - 1);
        if (found) return found;
      }
  }
  function parentOf(el) {
    return el.parentElement || el.getRootNode()?.host || null;
  }
  function ancestors(el) {
    const list = [];
    for (let n = el; n; n = parentOf(n)) list.push(n);
    return list;
  }
  // The player shell, not the whole page: the anchor must live near the video.
  function playerScope(video) {
    let scope = video;
    for (let i = 0; i < 6 && parentOf(scope) && parentOf(scope) !== document.body; i++) scope = parentOf(scope);
    return scope;
  }
  function placeBefore(anchor, peer) {
    const own = { parent: anchor.parentNode, before: anchor };
    if (!peer || peer === anchor || anchor.contains(peer) || peer.contains(anchor)) return own;
    const peerChain = new Set(ancestors(peer));
    let child = anchor;
    for (let n = parentOf(anchor); n; child = n, n = parentOf(n))
      if (peerChain.has(n)) return child.parentNode ? { parent: child.parentNode, before: child } : own;
    return own;
  }

  // Where a deep rule last found each control. A walk through every shadow root is too costly to
  // repeat on each DOM change, so the quick check only looks in that root again.
  const remembered = new Map();
  function deepFind(root, selector, walk) {
    if (!walk) {
      const known = remembered.get(selector);
      if (!known || !(known === document || known.host?.isConnected)) return;
      return [...known.querySelectorAll(selector)].find(showing);
    }
    const hit = deepQuery(root, selector) || (root !== document.body ? deepQuery(document.body, selector) : undefined);
    if (hit) remembered.set(selector, hit.getRootNode());
    return hit;
  }

  // deep: false skips shadow-root walks, for checks that run on every DOM change.
  function locate(service, video, { deep = true } = {}) {
    if (!video?.isConnected) return null;
    const scope = playerScope(video);
    const own = adapters[service] || [];
    // A service with a deep rule hides its controls in place, so its generic fallback also wants them showing.
    const seen = own.some((rule) => rule.deep) ? showing : visible;
    // The generic rule comes last: it still finds a place when a service renames its own controls.
    for (const rule of [...own, generic]) {
      const root = (rule.scope && video.closest(rule.scope)) || scope;
      const anchor = rule.deep
        ? deepFind(root, rule.anchor, deep)
        : [...root.querySelectorAll(rule.anchor)].find(seen);
      if (!anchor) continue;
      const peer = rule.peer && (rule.deep ? deepFind(root, rule.peer, deep) : root.querySelector(rule.peer));
      const spot = placeBefore(anchor, seen(peer) ? peer : null);
      if (!spot.parent) continue;
      const height = anchor.getBoundingClientRect().height;
      const svg = anchor.querySelector('svg');
      const sr = svg?.getBoundingClientRect();
      return {
        ...spot,
        anchor,
        height: Math.min(56, Math.max(24, height || 36)),
        iconHeight: sr && sr.height >= 12 && sr.height <= 44 ? Math.round(sr.height) : 0
      };
    }
    return null;
  }
  return { locate };
})();
