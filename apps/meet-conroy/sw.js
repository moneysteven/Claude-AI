// Meet Conroy · service worker. Caches the app shell for offline use.
// HTML: network first (fresh app when online, cached shell when not). Everything else: cache first, refreshed in the background.
// Registered by js/app.js only on https, not framed (claude.ai Artifact previews block it) and not on localhost.
const VERSION = 'mc-v21';                       // 27 December 2026 (evening), the owner's answers on the shop page, documents and "Smart": js/credit.js (new, "Created by MeetConroy.si" on every document), js/downloads.js (makePDF's footer), js/qr-art.js (the QR sign), js/views/invoice.js and css/views/invoice.css (the paper's footer parts), js/money.js (the receipt shared with its file), js/views/health.js, crm.js, conroy.js, notes.js, library.js, autopost.js, create.js and my-data.js (their files), js/powered.js and js/app.js (no Powered by line on #store), js/views/store.js and css/views/store.css (no Made with line in the checkout preview), js/data.js, js/views/account.js and js/brain.js ("Smart", not "AI"), index.html and manifest.webmanifest (the tagline) and the 19 dictionaries load together; 27 December 2026 (later), the owner's "a little smaller" and the start choice's new name: js/powered.js (no hairline, diamond or arrow), css/components.css, css/views/welcome.css and css/views/conroy.css (the one small 12 px line), js/views/welcome.js ("I have a business idea"), js/views/home.js (its starter card: "Have a business, an idea, or don’t know yet?") and the 19 dictionaries load together; 27 December 2026, "Powered by StevenScaleSolutions.com" at the end of every screen (owner, 26 December): js/powered.js (new, the line), js/app.js (after every view), js/lock.js (under every lock), js/views/welcome.js and js/views/conroy.js (its place above their pinned bars), css/components.css, css/views/welcome.css, css/views/conroy.css and the 19 dictionaries load together; 26 December 2026, "How did you hear about us?" (owner): js/views/welcome.js (the new panel), js/heard.js (new, the options), js/icons.js (its glyphs), js/views/my-data.js (the answer in the export), css/views/welcome.css and the 19 dictionaries load together; 24 December 2026, review of the clarification round: js/advice.js (the wider care words, the business's own things, the shared topic finder, 3 reworded local answers), js/wisdom.js and the 19 dictionaries load together; 24 December 2026, the owner's clarification (personal development only): js/advice.js (the narrower matcher, guidanceMixed, guidanceLead, the new local answers and topic finder), js/views/conroy.js, js/wisdom.js (the new knowledge) and the 19 dictionaries load together, so the cache-first handler must not mix old and new; js/wisdom.js stays out of the shell; 24 December 2026: Conroy's advice (owner): js/advice.js (the ADVICE rule, guidanceAsk, the themes and the local answers) and js/views/conroy.js load together; js/wisdom.js (the advice knowledge, loaded only when a message asks for advice and the Smart model is here) is NOT in the shell: the cache-first handler below stores it the first time it is fetched, so no device downloads it at install (review P6); 23 December 2026: the trading guide removed (owner, option 3): js/plans.js no longer lists it and js/advice.js answers trading questions in one line, so the two load together; Judy Team from the build plan (js/plans.js TEAM, teamSeat; js/advice.js uses them, so the two load together); js/plans.js (the plans, from content/plans.json); round 5 D: js/views/run.js (Run my business); round 5 B: js/ask.js (asking before guessing); round 5 A: js/thinking.js (the Thinking Brain) and emblem-96.webp; fix batch 1: js/amount.js; release check: js/theme-tiles.js, js/conroy-money.js
const SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'css/tokens.css', 'css/base.css', 'css/components.css',
  ...['welcome', 'home', 'conroy', 'create', 'library', 'tools', 'invoice', 'card', 'qr', 'autopost', 'notes', 'brain', 'purchases', 'store', 'health', 'account', 'my-data', 'crm', 'money', 'run']
    .flatMap(v => [`css/views/${v}.css`, `js/views/${v}.js`]),
  'js/app.js', 'js/ui.js', 'js/orb.js', 'js/thinking.js', 'js/launch.js', 'js/downloads.js', 'js/data.js', 'js/icons.js',
  'js/i18n.js', 'js/ground.js', 'js/color.js', 'js/color-wheel.js', 'js/business.js', 'js/made.js', 'js/ai.js', 'js/house-style.js',
  'js/unlock.js', 'js/pin.js', 'js/password.js', 'js/lock.js', 'js/qr-loader.js', 'js/brain.js', 'js/purge.js', 'js/qr-art.js',
  'js/country.js', 'js/advice.js', 'js/plans.js', 'js/crm.js', 'js/accounts.js', 'js/money.js', 'js/amount.js', 'js/theme-tiles.js', 'js/conroy-money.js', 'js/ask.js', 'js/heard.js', 'js/powered.js', 'js/credit.js',
  'assets/brand/emblem-96.webp', 'assets/brand/emblem-256.webp', 'assets/brand/emblem-512.webp', 'assets/brand/wordmark-name.webp', 'assets/brand/wordmark-tag.webp',
  'assets/icons/icon-192.png', 'assets/icons/favicon.png', 'assets/icons/apple-touch-icon.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) {           // Google Fonts: cache what we get, use it offline
    if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) e.respondWith(cacheFirst(req));
    return;
  }
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put('index.html', copy)); return res; })
      .catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(cacheFirst(req));
});
async function cacheFirst(req) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(req);
  const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; }).catch(() => null);
  return hit || (await net) || new Response('', { status: 504, statusText: 'Offline' });
}
