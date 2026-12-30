const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT_DIR = path.join(__dirname, '..');
const HUB_DIST = path.join(ROOT_DIR, 'apps', 'play-hub', 'dist');

const EXPERIENCES = [
  { slug: 'chess', name: 'Chess Masters', emoji: '♟️', path: 'packages/demo-games/cvos-chess', category: 'Classic Board' },
  { slug: 'uno', name: 'Uno Live', emoji: '🃏', path: 'packages/demo-games/cvos-uno', category: 'Card Game' },
  { slug: 'wordle', name: 'Wordle Blitz', emoji: '🟩', path: 'packages/demo-games/wordle-blitz', category: 'Word Puzzle' },
  { slug: 'connect-four', name: 'Connect 4', emoji: '🔴', path: 'packages/demo-games/connect-four', category: 'Board Game' },
  { slug: 'whiteboard', name: 'Whiteboard', emoji: '✏️', path: 'packages/demo-apps/cvos-whiteboard', category: 'Productivity' },
  { slug: 'splitter', name: 'Splitter', emoji: '🧾', path: 'packages/demo-apps/cvos-splitter', category: 'Productivity' },
  { slug: 'planner', name: 'Planner', emoji: '📅', path: 'packages/demo-apps/cvos-planner', category: 'Productivity' },
  { slug: 'undercover', name: 'Undercover', emoji: '🕵️', path: 'packages/demo-games/undercover', category: 'Party Game' },
  { slug: 'scribble', name: 'Scribble Chat', emoji: '🎨', path: 'packages/demo-games/scribble-chat', category: 'Party Game' },
  { slug: 'trivia', name: 'Trivia Blitz', emoji: '🎯', path: 'packages/demo-games/trivia-clash', category: 'Trivia Game' },
  { slug: 'darts', name: 'Flick Darts', emoji: '🎯', path: 'packages/demo-games/flick-darts', category: 'Arcade' },
  { slug: 'archery', name: 'Archery Clash', emoji: '🏹', path: 'packages/demo-games/archery-clash', category: 'Arcade' },
  { slug: 'word-forge', name: 'Word Forge', emoji: '🔤', path: 'packages/demo-games/word-forge', category: 'Word Game' },
  { slug: 'tictactoe', name: 'Tic-Tac-Toe', emoji: '❌', path: 'packages/demo-games/tic-tac-toe', category: 'Quick Match' },
];

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

console.log('🚀 Starting Unified Hub Build for 14 Conversation OS Experiences...\n');

fs.rmSync(HUB_DIST, { recursive: true, force: true });
fs.mkdirSync(HUB_DIST, { recursive: true });

let builtCount = 0;

for (const exp of EXPERIENCES) {
  const expDir = path.join(ROOT_DIR, exp.path);
  console.log(`📦 [${builtCount + 1}/${EXPERIENCES.length}] Building ${exp.name} (${exp.slug})...`);

  try {
    execSync('npm run build', { cwd: expDir, stdio: 'pipe' });
    const srcDist = path.join(expDir, 'dist');
    const targetDist = path.join(HUB_DIST, exp.slug);

    if (fs.existsSync(srcDist)) {
      copyDirRecursive(srcDist, targetDist);

      // Inject OpenGraph invite preview tags for WhatsApp / iMessage / Telegram
      const indexHtmlPath = path.join(targetDist, 'index.html');
      if (fs.existsSync(indexHtmlPath)) {
        let html = fs.readFileSync(indexHtmlPath, 'utf8');
        const ogTags = `
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${exp.emoji} ${exp.name} • Conversation OS" />
  <meta property="og:description" content="Tap to join my live ${exp.name} session right in chat — zero install required." />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="${exp.emoji} ${exp.name} • Conversation OS" />
  <meta name="twitter:description" content="Tap to join my live ${exp.name} session right in chat — zero install required." />`;
        if (!html.includes('property="og:title"') && html.includes('</head>')) {
          html = html.replace('</head>', `${ogTags}\n</head>`);
        }

        // Inject session sync, 1-time browser name prompt, auto turn-ping, and Web Push Alerts banner
        const bannerScript = `
<script>
(function() {
  try {
    var API_BASE = 'https://cvos-backend.onrender.com';
    var EXP_SLUG = ${JSON.stringify(exp.slug)};
    var EXP_NAME = ${JSON.stringify(exp.name)};
    var EXP_EMOJI = ${JSON.stringify(exp.emoji)};
    var params = new URLSearchParams(window.location.search);
    var roomId = params.get('roomId');
    var inApp = params.get('inApp') === '1' || !!window.CVOS_IN_APP;

    // Resolve stable userId for both app & web users
    var userId = params.get('userId') || localStorage.getItem('cvos_web_user_id');
    if (!userId) {
      userId = 'web-' + Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36);
      try { localStorage.setItem('cvos_web_user_id', userId); } catch (e) {}
    }

    var displayName = params.get('displayName') || localStorage.getItem('cvos_display_name') || '';

    function syncJoin(nameToUse) {
      if (!roomId) return;
      fetch(API_BASE + '/api/sessions/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: roomId,
          slug: EXP_SLUG,
          gameName: EXP_NAME,
          emoji: EXP_EMOJI,
          userId: userId,
          displayName: nameToUse || displayName || 'Friend'
        })
      }).catch(function() {});
    }

    // Auto-ping backend after user interacts with the game (debounced so it fires once per turn)
    var dirtyAction = false;
    var actionTimer = null;
    function sendTurnPing(useBeacon) {
      if (!roomId || !dirtyAction) return;
      dirtyAction = false;
      var payload = JSON.stringify({
        roomId: roomId,
        slug: EXP_SLUG,
        gameName: EXP_NAME,
        emoji: EXP_EMOJI,
        userId: userId,
        displayName: displayName || 'Friend'
      });
      if (useBeacon && navigator.sendBeacon) {
        var blob = new Blob([payload], { type: 'application/json' });
        navigator.sendBeacon(API_BASE + '/api/sessions/action', blob);
      } else {
        fetch(API_BASE + '/api/sessions/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload
        }).catch(function() {});
      }
    }

    if (roomId) {
      syncJoin(displayName);
      document.addEventListener('pointerup', function(ev) {
        if (ev.target && ev.target.closest && (ev.target.closest('#cvos-web-alert-banner') || ev.target.closest('#cvos-name-overlay'))) return;
        dirtyAction = true;
        clearTimeout(actionTimer);
        actionTimer = setTimeout(function() { sendTurnPing(false); }, 4000);
      }, { passive: true });
      document.addEventListener('visibilitychange', function() {
        if (document.visibilityState === 'hidden' && dirtyAction) {
          sendTurnPing(true);
        }
      });
    }

    // Everything below is strictly for browser visitors (never shown inside native app)
    if (inApp) return;

    function urlBase64ToUint8Array(base64String) {
      var padding = '='.repeat((4 - base64String.length % 4) % 4);
      var base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
      var rawData = window.atob(base64);
      var outputArray = new Uint8Array(rawData.length);
      for (var i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
      return outputArray;
    }

    async function subscribeWebPush() {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return { supported: false };
      var perm = await Notification.requestPermission();
      if (perm !== 'granted') return { supported: true, granted: false };

      var reg = await navigator.serviceWorker.register('/hub/sw.js', { scope: '/hub/' });
      await navigator.serviceWorker.ready;
      var keyRes = await fetch(API_BASE + '/api/notifications/vapid-public-key');
      var keyData = await keyRes.json();
      var sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey)
      });
      await fetch(API_BASE + '/api/notifications/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: userId, token: sub, platform: 'web' })
      });
      return { supported: true, granted: true };
    }

    // 1-Time Name Prompt for browser friends so host sees their real name
    if (roomId && !displayName) {
      setTimeout(function() {
        if (document.getElementById('cvos-name-overlay')) return;
        var overlay = document.createElement('div');
        overlay.id = 'cvos-name-overlay';
        overlay.style.cssText = 'position:fixed;inset:0;z-index:100001;background:rgba(15,23,42,0.55);display:flex;align-items:center;justify-content:center;padding:20px;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;';
        overlay.innerHTML = '<div style="background:#fff;color:#0F172A;border-radius:22px;padding:22px;max-width:340px;width:100%;box-shadow:0 20px 40px rgba(0,0,0,0.22);">'
          + '<div style="font-size:17px;font-weight:800;margin-bottom:6px;">' + EXP_EMOJI + ' Join ' + EXP_NAME + '</div>'
          + '<div style="font-size:13px;color:#475569;margin-bottom:12px;">Enter your first name so your friend knows who is playing:</div>'
          + '<input id="cvos-name-input" type="text" maxlength="24" placeholder="e.g. Sarah" style="width:100%;padding:11px 12px;border:1.5px solid #CBD5E1;border-radius:12px;font-size:15px;margin-bottom:12px;outline:none;" />'
          + '<button id="cvos-name-submit" style="width:100%;background:#2563EB;color:#fff;border:none;border-radius:12px;padding:11px;font-size:14px;font-weight:700;cursor:pointer;">Join Match</button>'
          + '</div>';
        document.body.appendChild(overlay);
        var input = document.getElementById('cvos-name-input');
        input.focus();
        function saveName() {
          var val = (input.value || '').trim().slice(0, 24) || 'Friend';
          displayName = val;
          try { localStorage.setItem('cvos_display_name', val); } catch (e) {}
          syncJoin(val);
          overlay.remove();
        }
        document.getElementById('cvos-name-submit').onclick = saveName;
        input.addEventListener('keydown', function(e) { if (e.key === 'Enter') saveName(); });
      }, 600);
    }

    // Smart Browser-Only Turn Alerts Banner (hidden if dismissed or already subscribed)
    if (localStorage.getItem('cvos_hide_app_banner') === '1' || localStorage.getItem('cvos_web_push_enabled') === '1') return;

    setTimeout(function() {
      if (params.get('inApp') === '1' || window.CVOS_IN_APP) return;
      if (document.getElementById('cvos-web-alert-banner')) return;

      var bar = document.createElement('div');
      bar.id = 'cvos-web-alert-banner';
      bar.style.cssText = 'position:fixed;bottom:14px;left:50%;transform:translateX(-50%);z-index:99999;background:rgba(15,23,42,0.94);color:#F8FAFC;padding:9px 12px 9px 14px;border-radius:999px;display:flex;align-items:center;gap:10px;box-shadow:0 12px 30px rgba(15,23,42,0.28);font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;font-size:12px;max-width:92vw;backdrop-filter:blur(8px);';
      bar.innerHTML = '<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">🔔 Get alerts when it\\'s your turn?</span>'
        + '<button id="cvos-banner-cta" style="background:#2563EB;color:#fff;border:none;border-radius:999px;padding:5px 11px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;">Turn On</button>'
        + '<button id="cvos-banner-close" aria-label="Dismiss" style="background:transparent;color:#94A3B8;border:none;font-size:16px;line-height:1;padding:0 4px;cursor:pointer;">×</button>';
      document.body.appendChild(bar);

      document.getElementById('cvos-banner-close').onclick = function() {
        try { localStorage.setItem('cvos_hide_app_banner', '1'); } catch (e) {}
        bar.remove();
      };

      document.getElementById('cvos-banner-cta').onclick = async function() {
        var btn = this;
        btn.textContent = 'Enabling...';
        try {
          var res = await subscribeWebPush();
          if (res.supported && res.granted) {
            try { localStorage.setItem('cvos_web_push_enabled', '1'); } catch (e) {}
            bar.innerHTML = '<span style="padding:2px 6px;">✓ Turn alerts enabled for this browser!</span>';
            setTimeout(function() { bar.remove(); }, 2500);
            return;
          }
        } catch (e) {}

        btn.textContent = 'Turn On';
        var modal = document.createElement('div');
        modal.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,0.55);display:flex;align-items:center;justify-content:center;padding:20px;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;';
        modal.innerHTML = '<div style="background:#fff;color:#0F172A;border-radius:22px;padding:22px;max-width:340px;width:100%;box-shadow:0 20px 40px rgba(0,0,0,0.2);">'
          + '<div style="font-size:16px;font-weight:800;margin-bottom:8px;">🔔 Automatic Turn Alerts</div>'
          + '<div style="font-size:13px;line-height:1.5;color:#475569;margin-bottom:14px;">On iPhone Safari, tap <strong>Share → Add to Home Screen</strong> (or install Conversation OS) to get lock-screen notifications when a friend moves.</div>'
          + '<div style="display:flex;flex-direction:column;gap:8px;">'
          + '<button id="cvos-copy-room" style="background:#EFF6FF;color:#2563EB;border:1px solid #BFDBFE;border-radius:12px;padding:10px;font-size:13px;font-weight:700;cursor:pointer;">Copy Match Link to Save</button>'
          + '<button id="cvos-modal-ok" style="background:#0F172A;color:#fff;border:none;border-radius:12px;padding:10px;font-size:13px;font-weight:700;cursor:pointer;">Keep Playing</button>'
          + '</div></div>';
        document.body.appendChild(modal);

        document.getElementById('cvos-copy-room').onclick = function() {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(window.location.href);
            this.textContent = '✓ Match Link Copied!';
          }
        };
        document.getElementById('cvos-modal-ok').onclick = function() { modal.remove(); };
      };
    }, 3500);
  } catch (e) {}
})();
</script>`;
        if (!html.includes('cvos-web-alert-banner') && html.includes('</body>')) {
          html = html.replace('</body>', `${bannerScript}\n</body>`);
        }

        fs.writeFileSync(indexHtmlPath, html, 'utf8');
      }

      console.log(`   ✓ Copied into hub at /${exp.slug}/`);
      builtCount++;
    } else {
      console.error(`   ❌ Missing dist folder in ${exp.path}`);
    }
  } catch (err) {
    console.error(`   ❌ Failed to build ${exp.name}:`, err.message);
  }
}

const cardsHtml = EXPERIENCES.map(e => `
      <a class="card" href="./${e.slug}/" onclick="if(window.location.search) this.href='./${e.slug}/'+window.location.search;">
        <div class="emoji-box">${e.emoji}</div>
        <div class="meta">
          <div class="card-name">${e.name}</div>
          <div class="card-category">${e.category}</div>
        </div>
        <span class="badge">Play</span>
      </a>`).join('\n');

const hubHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Conversation OS • Play Hub</title>
  <meta property="og:type" content="website" />
  <meta property="og:title" content="💬 Conversation OS • Play in Chat" />
  <meta property="og:description" content="14 instant multiplayer games & collaborative tools — zero install required." />
  <style>
    :root {
      --bg: #F8FAFC;
      --card-bg: rgba(255, 255, 255, 0.95);
      --text: #0F172A;
      --muted: #64748B;
      --accent: #2563EB;
      --border: #E2E8F0;
      --shadow: 0 10px 30px -10px rgba(0, 0, 0, 0.08);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: var(--bg); color: var(--text); min-height: 100vh; padding: 24px 16px; }
    .hub-container { max-width: 680px; margin: 0 auto; }
    .header { text-align: center; margin-bottom: 28px; }
    .brand-logo { font-size: 2.4rem; display: inline-block; margin-bottom: 8px; }
    .title { font-size: 1.6rem; font-weight: 850; letter-spacing: -0.5px; }
    .subtitle { font-size: 0.95rem; color: var(--muted); margin-top: 4px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
    .card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 16px 18px;
      display: flex;
      align-items: center;
      gap: 14px;
      text-decoration: none;
      color: inherit;
      box-shadow: var(--shadow);
      transition: transform 0.15s ease, border-color 0.15s ease;
    }
    .card:hover { transform: translateY(-2px); border-color: var(--accent); }
    .card:active { transform: scale(0.98); }
    .emoji-box {
      width: 48px;
      height: 48px;
      border-radius: 14px;
      background: #F1F5F9;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.6rem;
      flex-shrink: 0;
    }
    .meta { flex: 1; min-width: 0; }
    .card-name { font-size: 1.05rem; font-weight: 750; }
    .card-category { font-size: 0.8rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.5px; margin-top: 2px; }
    .badge {
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--accent);
      background: #EFF6FF;
      padding: 4px 10px;
      border-radius: 999px;
    }
  </style>
</head>
<body>
  <div class="hub-container">
    <header class="header">
      <div class="brand-logo">💬</div>
      <h1 class="title">Conversation OS Hub</h1>
      <p class="subtitle">14 Instant In-Chat Launch Experiences • Zero-Install</p>
    </header>
    <div class="grid">
${cardsHtml}
    </div>
  </div>
</body>
</html>`;

fs.writeFileSync(path.join(HUB_DIST, 'index.html'), hubHtml, 'utf8');

// Write Web Push Service Worker for zero-install browser turn notifications
const swContent = `self.addEventListener('push', function(event) {
  let data = { title: 'Conversation OS', body: "It's your turn!", url: '/hub/' };
  try {
    if (event.data) data = Object.assign(data, event.data.json());
  } catch (e) {}
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      data: { url: data.url || '/hub/' },
      badge: '/hub/chess/favicon.svg',
      icon: '/hub/chess/favicon.svg'
    })
  );
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/hub/';
  event.waitUntil(clients.openWindow(targetUrl));
});
`;
fs.writeFileSync(path.join(HUB_DIST, 'sw.js'), swContent, 'utf8');

// Write Cloudflare Pages headers
const headersContent = `/*
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, POST, OPTIONS
  Access-Control-Allow-Headers: *
`;
fs.writeFileSync(path.join(HUB_DIST, '_headers'), headersContent, 'utf8');

// Also mirror to backend/public/hub so Render serves it immediately
const BACKEND_HUB = path.join(ROOT_DIR, 'backend', 'public', 'hub');
fs.rmSync(BACKEND_HUB, { recursive: true, force: true });
copyDirRecursive(HUB_DIST, BACKEND_HUB);
console.log(`📡 Mirrored hub to backend at ${BACKEND_HUB}`);

console.log(`\n✨ Successfully assembled all ${builtCount} experiences in ${HUB_DIST}`);
