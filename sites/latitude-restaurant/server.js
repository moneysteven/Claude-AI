#!/usr/bin/env node
/* Latitude website + owner dashboard server. Zero dependencies: Node 18 or newer.
 *
 *   ADMIN_PASSWORD=choose-a-long-one node server.js
 *
 * Environment:
 *   ADMIN_PASSWORD  required to sign in to /admin and publish changes (without it the dashboard is read-only)
 *   PORT            default 3000
 *   DATA_DIR        where the live menu, history and uploaded photos are kept (default ./data).
 *                   On Render / Railway / Fly point this at a persistent disk or volume, or changes are lost on redeploy.
 *
 * Routes:
 *   GET  /                            the website (static files in this folder)
 *   GET  /content/site-data.json      the LIVE menu, specials, hours and WhatsApp number (from DATA_DIR)
 *   GET  /uploads/<file>              photos uploaded from the dashboard
 *   GET  /api/status                  { mode: "server", auth: true|false }
 *   POST /api/login   {password}      -> { token }   (12-hour session, 10 wrong tries per 15 min per IP)
 *   POST /api/logout
 *   GET  /api/site                    current data
 *   PUT  /api/site    {data, base}    publish (Bearer token). base = the "updated" stamp you edited from (409 if someone saved since)
 *   GET  /api/history                 last 30 published versions (Bearer token)
 *   GET  /api/history/<id>            one version (Bearer token)
 *   POST /api/upload  <image bytes>   JPEG / PNG / WebP up to 4 MB (Bearer token) -> { path: "uploads/xxx.webp" }
 *   GET  /api/uploads                 uploaded photos (Bearer token)
 */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const ROOT = __dirname;
const PORT = +process.env.PORT || 3000;
const PASSWORD = process.env.ADMIN_PASSWORD || '';
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const DATA_FILE = path.join(DATA_DIR, 'site-data.json');
const HISTORY = path.join(DATA_DIR, 'history');
const UPLOADS = path.join(DATA_DIR, 'uploads');
const KEEP = 30;

for (const d of [DATA_DIR, HISTORY, UPLOADS]) fs.mkdirSync(d, { recursive: true });
if (!fs.existsSync(DATA_FILE)) fs.copyFileSync(path.join(ROOT, 'content', 'site-data.json'), DATA_FILE);
const IMAGE_KEYS = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'images.json'), 'utf8'))));

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };
const BLOCKED = /^\/(_source|tools|data|qa|node_modules|server\.js|package(-lock)?\.json|README\.md|content\/business\.json|content\/images-manifest\.json|\.)/i;

/* ---------- sessions + login throttling ---------- */
const sessions = new Map();           // token -> expiry (ms)
const fails = new Map();              // ip -> [timestamps]
const hash = s => crypto.createHash('sha256').update(String(s)).digest();
const authed = req => {
  const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const exp = t && sessions.get(t);
  if (!exp) return false;
  if (exp < Date.now()) { sessions.delete(t); return false; }
  return true;
};
const ipOf = req => (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '?';

/* ---------- validation: only clean, bounded data is ever saved ---------- */
const str = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
const bool = v => v === true || v === 'true';
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const MENUS = ['food', 'bar', 'soft'];
const okImage = k => IMAGE_KEYS.has(k) || /^uploads\/[a-f0-9]{16}\.(webp|jpg|png)$/.test(k) ? k : '';
function clean(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.items) || !d.settings) throw new Error('That does not look like Latitude site data.');
  const s = d.settings, a = s.announcement || {}, p = s.promo || {};
  const wa = str(s.whatsapp, 20).replace(/\D/g, '');
  if (wa.length < 10 || wa.length > 15) throw new Error('The WhatsApp number needs the country code, e.g. 18765828898.');
  // categories: [{name, menu, image}] where menu is food, bar or soft (soft drinks) and image is the photo at the top of a
  // drinks group (optional); plain names from older files are accepted
  const guess = n => /\b(sodas?|soft|juices?|waters?|malts?|energy|coconut|smoothies?|teas?|coffees?)\b/i.test(n) ? 'soft' : /bar|drink|rum|beer|wine|whisk|vodka|gin|liqueur|cocktail|stout|spirit/i.test(n) ? 'bar' : 'food';
  const cats = [];
  for (const c of Array.isArray(d.categories) ? d.categories : []) {
    const name = str(typeof c === 'string' ? c : c && c.name, 40), menu = typeof c === 'object' && c && MENUS.includes(c.menu) ? c.menu : guess(name);
    const image = okImage(str(c && c.image, 120));
    if (name && !cats.some(x => x.name === name) && cats.length < 40) cats.push(image ? { name, menu, image } : { name, menu });
  }
  const ids = new Set();
  const items = d.items.slice(0, 300).map(it => {
    let id = str(it.id, 60).toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'item';
    while (ids.has(id)) id += '-2';
    ids.add(id);
    const image = str(it.image, 120);
    const category = str(it.category, 40) || 'Menu';
    if (!cats.some(c => c.name === category)) cats.push({ name: category, menu: guess(category) });
    return { id, name: str(it.name, 80) || 'Untitled dish', desc: str(it.desc, 300), price: str(it.price, 20), category, tag: str(it.tag, 30),
      image: okImage(image),
      featured: bool(it.featured), available: it.available === undefined ? true : bool(it.available) };
  });
  const hours = {};
  for (const day of ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']) {
    hours[day] = ((d.hours || {})[day] || []).slice(0, 3).filter(r => Array.isArray(r) && TIME.test(r[0]) && TIME.test(r[1]) && r[0] !== r[1]).map(r => [r[0], r[1]]);
  }
  const types = (Array.isArray(s.orderTypes) ? s.orderTypes : []).map(t => str(t, 20)).filter(Boolean).slice(0, 5);
  return {
    version: 1, updated: new Date().toISOString(),
    settings: { whatsapp: wa, phone: str(s.phone, 30), currency: str(s.currency, 8),
      announcement: { on: bool(a.on), text: str(a.text, 140) },
      promo: { eyebrow: str(p.eyebrow, 40), line1: str(p.line1, 40), line2: str(p.line2, 40), text: str(p.text, 240) },
      orderTypes: types.length ? types : ['Delivery', 'Pick-up', 'Dine-in'], priceNote: str(s.priceNote, 200) },
    hours,
    specials: (Array.isArray(d.specials) ? d.specials : []).slice(0, 12).map((x, i) => ({ id: str(x.id, 20) || 'sp' + i, on: bool(x.on), day: str(x.day, 30), title: str(x.title, 60), desc: str(x.desc, 160) })),
    categories: cats, items
  };
}

/* ---------- helpers ---------- */
function send(res, code, body, headers = {}) {
  const json = typeof body !== 'string' && !Buffer.isBuffer(body);
  res.writeHead(code, { 'Content-Type': json ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(json ? JSON.stringify(body) : body);
}
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > limit) { reject(Object.assign(new Error('Too large'), { code: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
const readData = () => JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
function writeAtomic(file, text) { const tmp = file + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, text); fs.renameSync(tmp, file); }
function history() {
  return fs.readdirSync(HISTORY).filter(f => /^\d{8}-\d{6}-\d{3}\.json$/.test(f)).sort().reverse();
}
function serveFile(res, file, cache) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'Not found');
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size,
      'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
    fs.createReadStream(file).pipe(res);
  });
}

/* ---------- routes ---------- */
const server = http.createServer(async (req, res) => {
  let url;
  try { url = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { return send(res, 400, 'Bad request'); }
  try {
    if (url.startsWith('/api/')) {
      const route = req.method + ' ' + url;
      if (route === 'GET /api/status') return send(res, 200, { mode: 'server', auth: !!PASSWORD });
      if (route === 'GET /api/site') return send(res, 200, readData());
      if (route === 'POST /api/login') {
        if (!PASSWORD) return send(res, 503, { error: 'ADMIN_PASSWORD is not set on the server.' });
        const ip = ipOf(req), recent = (fails.get(ip) || []).filter(t => t > Date.now() - 15 * 60e3);
        if (recent.length >= 10) return send(res, 429, { error: 'Too many tries. Wait 15 minutes and try again.' });
        let pw = '';
        try { pw = JSON.parse((await readBody(req, 4096)).toString()).password || ''; } catch (e) {}
        if (!crypto.timingSafeEqual(hash(pw), hash(PASSWORD))) { recent.push(Date.now()); fails.set(ip, recent); return send(res, 401, { error: 'Wrong password.' }); }
        fails.delete(ip);
        const token = crypto.randomBytes(32).toString('hex'); sessions.set(token, Date.now() + 12 * 3600e3);
        return send(res, 200, { token });
      }
      if (!authed(req)) return send(res, 401, { error: 'Please sign in again.' });
      if (route === 'POST /api/logout') { sessions.delete((req.headers.authorization || '').replace(/^Bearer\s+/i, '')); return send(res, 200, { ok: true }); }
      if (route === 'PUT /api/site') {
        const body = JSON.parse((await readBody(req, 512 * 1024)).toString());
        const current = readData();
        if (body.base && current.updated && body.base !== current.updated) return send(res, 409, { error: 'Someone published changes since you opened the dashboard. Reload to get them, then make your edit again.', current });
        const next = clean(body.data);
        const stamp = new Date().toISOString().replace(/[-:T]/g, '').replace(/\.(\d{3})Z$/, '-$1').replace(/^(\d{8})(\d{6})/, '$1-$2');
        writeAtomic(path.join(HISTORY, stamp + '.json'), JSON.stringify(current));
        history().slice(KEEP).forEach(f => fs.unlinkSync(path.join(HISTORY, f)));
        writeAtomic(DATA_FILE, JSON.stringify(next, null, 1));
        return send(res, 200, { ok: true, data: next });
      }
      if (route === 'GET /api/history') {
        return send(res, 200, history().map(f => { try { const d = JSON.parse(fs.readFileSync(path.join(HISTORY, f), 'utf8')); return { id: f.slice(0, -5), updated: d.updated, items: d.items.length }; } catch (e) { return null; } }).filter(Boolean));
      }
      const h = url.match(/^\/api\/history\/(\d{8}-\d{6}-\d{3})$/);
      if (req.method === 'GET' && h) return serveFile(res, path.join(HISTORY, h[1] + '.json'), 'no-store');
      if (route === 'POST /api/upload') {
        const buf = await readBody(req, 4 * 1024 * 1024);
        const ext = buf.slice(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? 'jpg'
          : buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? 'png'
          : buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP' ? 'webp' : '';
        if (!ext) return send(res, 415, { error: 'Please upload a JPG, PNG or WebP photo.' });
        const name = crypto.randomBytes(8).toString('hex') + '.' + ext;
        fs.writeFileSync(path.join(UPLOADS, name), buf);
        return send(res, 200, { path: 'uploads/' + name });
      }
      if (route === 'GET /api/uploads') return send(res, 200, fs.readdirSync(UPLOADS).filter(f => /^[a-f0-9]{16}\.(webp|jpg|png)$/.test(f)).map(f => 'uploads/' + f));
      return send(res, 404, { error: 'Unknown API route' });
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
    if (url === '/content/site-data.json') return serveFile(res, DATA_FILE, 'no-cache');
    const up = url.match(/^\/uploads\/([a-f0-9]{16}\.(webp|jpg|png))$/);
    if (up) return serveFile(res, path.join(UPLOADS, up[1]), 'public, max-age=31536000, immutable');
    if (BLOCKED.test(url) || url.includes('..') || url.includes('\0')) return send(res, 404, 'Not found');
    let file = path.join(ROOT, url);
    if (url.endsWith('/')) file = path.join(file, 'index.html');
    if (!file.startsWith(ROOT + path.sep)) return send(res, 404, 'Not found');
    const ext = path.extname(file).toLowerCase();
    return serveFile(res, file, ext === '.html' || ext === '.json' || ext === '.js' || ext === '.css' ? 'no-cache' : 'public, max-age=86400');
  } catch (e) {
    return send(res, e.code === 413 ? 413 : 400, { error: e.code === 413 ? 'That file is too big.' : (e.message || 'Something went wrong.') });
  }
});
server.listen(PORT, () => console.log(`Latitude is running at http://localhost:${PORT}  ·  owner dashboard: /admin/${PASSWORD ? '' : '  (set ADMIN_PASSWORD to allow sign-in)'}\n  live data: ${DATA_FILE}`));
