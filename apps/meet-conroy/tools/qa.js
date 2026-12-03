// Meet Conroy · QA (master prompt section 10). Fix and re-run until it prints "QA: no problems found".
//
//   node tools/qa.js                       every route × 375 / 768 / 1440, launch checks, downloads, Library search + ZIP
//   node tools/qa.js --only=home,library   just these routes (launch + flow checks still run unless skipped)
//   node tools/qa.js --widths=375,1440     other widths          --no-flows   skip launch / downloads / Library flows
//   node tools/qa.js --no-sweep            skip the "every Download button on every route" sweep (1440)
//
// It serves apps/meet-conroy on a free port and, for every route and width:
//   loads #<route> with the launch marked as seen, waits for the view to finish mounting, scrolls once (reveals),
//   then checks: console errors + warnings, JS errors, failed / 4xx / 5xx requests, requests to anything but this
//   server and Google Fonts (vendor libraries must come from vendor/, never a CDN), horizontal page overflow and
//   content cut off at the right edge, images without alt, buttons / links / inputs without an accessible name,
//   visible tap targets under 44 × 44 px (the element's box, or a 44 × 44 hit test for stretched links; inline
//   links inside a sentence are exempt), exactly one <h1> per view, duplicate ids, reserved hash names.
//   Screenshot (full page): qa/<width>/<route>.png.
// Then, in fresh contexts: the cinematic launch (plays, Skip is the first Tab stop, Skip and Esc reveal at once,
// the app is in by 7 s, once per session, none under reduced motion); the first open landing on Welcome; real
// downloads (a download event with a non-empty file of the right type) for Create PNG (Download sheet), Invoice PDF, Library ZIP (select mode),
// Card vCard, QR SVG (Download sheet), My-data ZIP; Library search (live count, empty state) and select-to-ZIP;
// and a sweep that presses every visible Download button on every route (1440) and expects a real file.
// Round 2 (CHANGES 0.1 – 0.9): the word rule (never "free" / "no cost" in anything a person sees: the shell and shared
// sheets always count; text inside a view is listed as that builder's to-do, and counts with --strict), the ground's
// AA contrast proof (ground.js contrastReport over every hue × richness), house-style.js in sync with
// content/house-style.md, no empty dictionary files, and the shared pieces at 375 and 1440: the business switcher
// (switching re-mounts the screen; a starter business), the language sheet (20 languages, search), the colour circle
// (popover: keyboard, Esc, focus back; press-hold-move bloom), and right to left (Arabic) keeping the shell intact.
//   --strict    view text with "free" counts as a problem (the final round)
// Exit code 1 when anything is wrong.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'qa');
const DL_DIR = path.join(OUT, 'downloads');
const ROUTES = ['welcome', 'home', 'conroy', 'create', 'library', 'tools', 'invoice', 'card', 'qr', 'autopost', 'notes', 'brain', 'purchases', 'store', 'health', 'account', 'my-data'];
/** CHANGES 0.1: never in anything a person sees or hears */
const BANNED_WORDS = /\bfree\b|\bno[- ]cost\b|\bfree of charge\b/i;
const FORBIDDEN_HASH = /^(settings|sidebar|customize|upgrade|downloads|comment-)/;

const args = process.argv.slice(2);
const opt = k => { const a = args.find(x => x.startsWith(`--${k}=`)); return a ? a.split('=')[1] : null; };
const has = k => args.includes(`--${k}`);
const ONLY = opt('only') ? opt('only').split(',').map(s => s.replace(/^#/, '')) : ROUTES;
const WIDTHS = (opt('widths') || '375,768,1440').split(',').map(Number).filter(Boolean);
const FLOWS = !has('no-flows'), SWEEP = !has('no-sweep'), STRICT = has('strict');
const todos = [];                                                    // builder to-dos (view text), counted only with --strict

/* ------------------------------------------------------------------ static server (GET + HEAD, like any static host) */
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
  const size = fs.statSync(f).size;
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': size, 'Cache-Control': 'no-store' });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(f).pipe(res);
});

/* ------------------------------------------------------------------ problem log */
const problems = [];
const problem = (where, msg) => { problems.push(`[${where}] ${msg}`); console.log(`  ✗ ${msg}`); };
const ok = msg => console.log(`  ✓ ${msg}`);
const check = (cond, where, msg) => { if (cond) ok(msg); else problem(where, msg); return !!cond; };

function deviceFor(w) {
  const h = w < 768 ? 812 : w < 1200 ? 1024 : 900;
  const touch = w < 1024;
  return { viewport: { width: w, height: h }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch, acceptDownloads: true };
}
async function newContext(browser, w, { launchSeen = true, welcomed = true, reducedMotion = 'no-preference' } = {}) {
  const ctx = await browser.newContext({ ...deviceFor(w), reducedMotion });
  await ctx.addInitScript(({ launchSeen, welcomed }) => {
    try { if (launchSeen) sessionStorage.setItem('mc-launch-seen', '1'); if (welcomed) localStorage.setItem('mc-welcomed', 'true'); } catch (e) {}
  }, { launchSeen, welcomed });
  return ctx;
}
/** Wire console / error / network listeners; returns a function that drains what they caught. */
function watch(page, base) {
  const caught = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') caught.push(`console.${m.type()}: ${m.text()}`); });
  page.on('pageerror', e => caught.push(`js error: ${e.message}`));
  page.on('requestfailed', r => {
    const err = r.failure()?.errorText || '';
    if (/ERR_ABORTED/.test(err) && /\.(mp4|webm)$/.test(r.url())) return;     // a video element cancelling its own range request
    caught.push(`request failed: ${r.url().replace(base, '/')} ${err}`);
  });
  page.on('response', r => { if (r.status() >= 400) caught.push(`HTTP ${r.status()}: ${r.url().replace(base, '/')}`); });
  page.on('request', r => {
    const u = r.url();
    if (u.startsWith(base) || u.startsWith('data:') || u.startsWith('blob:')) return;
    if (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u)) return;
    caught.push(`external request (vendor files must come from vendor/): ${u}`);
  });
  return () => caught.splice(0);
}
const viewReady = (page, id, timeout = 12000) => page.waitForFunction(i => {
  const v = document.querySelector(`#view > [data-view="${i}"]`); return v && !v.hasAttribute('aria-busy');
}, id, { timeout });

/* ------------------------------------------------------------------ the in-page audit */
function audit() {
  const W = innerWidth, out = { overflow: [], noAlt: [], noName: [], small: [], h1: 0, dupIds: [], badHash: [], sw: document.documentElement.scrollWidth, words: [] };
  const view = document.getElementById('view');
  const shown = el => el.checkVisibility ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const live = el => !el.closest('[inert],[aria-hidden="true"],[hidden]') && shown(el);
  const desc = el => {
    const c = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 3).join('.') : '';
    const t = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${c ? '.' + c : ''}${t ? ` "${t}"` : ''}`;
  };
  // accessible name (close enough to the accname algorithm for these controls)
  const textOf = n => {
    if (n.nodeType === 3) return n.textContent;
    if (n.nodeType !== 1 || n.getAttribute('aria-hidden') === 'true') return '';
    if (n.tagName === 'IMG') return n.getAttribute('alt') || '';
    if (n.tagName.toLowerCase() === 'svg') { const t = n.querySelector('title'); return t ? t.textContent : ''; }
    if (n.tagName === 'CONROY-MARK') return n.getAttribute('label') || '';
    return [...n.childNodes].map(textOf).join(' ');
  };
  const nameOf = el => {
    const lb = el.getAttribute('aria-labelledby');
    if (lb) { const t = lb.split(/\s+/).map(i => document.getElementById(i)?.textContent || '').join(' ').trim(); if (t) return t; }
    const al = (el.getAttribute('aria-label') || '').trim(); if (al) return al;
    if (el.matches('input,select,textarea')) {
      if (el.id) { const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l && l.textContent.trim()) return l.textContent.trim(); }
      const wrap = el.closest('label'); if (wrap && wrap.textContent.trim()) return wrap.textContent.trim();
      if (/^(button|submit|reset)$/.test(el.type)) return el.value;
      return (el.getAttribute('title') || '').trim();
    }
    const t = textOf(el).replace(/\s+/g, ' ').trim(); if (t) return t;
    return (el.getAttribute('title') || '').trim();
  };

  // images without alt (anywhere in the document)
  document.querySelectorAll('img:not([alt])').forEach(i => out.noAlt.push(i.getAttribute('src')?.slice(0, 80) || desc(i)));

  // controls: accessible names + tap targets
  const smallOnes = [];
  const CTRL = 'a[href],button,input:not([type="hidden"]),select,textarea,summary,[role="button"],[role="link"],[role="tab"],[role="radio"],[role="checkbox"],[role="switch"],[role="slider"],[role="menuitem"],[role="option"],[tabindex]:not([tabindex="-1"])';
  document.querySelectorAll(CTRL).forEach(el => {
    if (!live(el)) return;
    const r = el.getBoundingClientRect();
    if (r.width <= 2 && r.height <= 2) return;                                   // .sr-only inputs (their label is the target)
    if (!/^(H[1-6]|SECTION|MAIN|DIV|ARTICLE|P|UL|OL|LI|FIGURE)$/.test(el.tagName) || el.matches('[role]')) {
      if (!nameOf(el)) out.noName.push(desc(el));
    }
    if (el.matches('[tabindex]:not(a,button,input,select,textarea,[role])')) return;   // scroll regions, focusable panels: not tap targets
    const cs = getComputedStyle(el);
    const inlineInText = cs.display === 'inline' && el.tagName === 'A' && (el.parentElement?.textContent || '').trim().length > (el.textContent || '').trim().length + 2;
    if (inlineInText) return;
    if ((r.width < 43.5 || r.height < 43.5)) smallOnes.push(el);
  });
  // a small box can still be a big target: a stretched link (an ::after covering its card) or a hit area larger than
  // the drawing. Hit-test a 44 × 44 square around its centre; every probe must land on the control itself.
  const scrollY0 = scrollY;
  smallOnes.forEach(el => {
    el.scrollIntoView({ block: 'center', inline: 'nearest' });
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const probes = [[0, 0], [-21, -21], [21, -21], [-21, 21], [21, 21]];
    const hits = probes.every(([dx, dy]) => { const h = document.elementFromPoint(cx + dx, cy + dy); return h && (h === el || el.contains(h)); });
    if (!hits) out.small.push(`${desc(el)} ${Math.round(r.width)}×${Math.round(r.height)}`);
  });
  scrollTo(0, scrollY0);

  // the word rule (CHANGES 0.1): text nodes + aria-label / placeholder / title / alt, anywhere in the page
  {
    const RX = BANNED_RX;
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: n => (n.nodeType === 1 && /^(SCRIPT|STYLE|TEMPLATE)$/.test(n.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    for (let n = tw.currentNode; n; n = tw.nextNode()) {
      const texts = n.nodeType === 3 ? [n.nodeValue] : ['aria-label', 'placeholder', 'title', 'alt'].map(a => n.getAttribute(a)).filter(Boolean);
      for (const t of texts) if (RX.test(t)) {
        const el = n.nodeType === 3 ? n.parentElement : n;
        out.words.push({ inView: !!(view && view.contains(el)), text: t.replace(/\s+/g, ' ').trim().slice(0, 90) });
      }
    }
  }
  // one h1 per view
  out.h1 = view ? view.querySelectorAll('h1').length : 0;
  // duplicate ids
  const seen = new Map();
  document.querySelectorAll('[id]').forEach(e => seen.set(e.id, (seen.get(e.id) || 0) + 1));
  seen.forEach((n, id) => { if (n > 1 && id) out.dupIds.push(`${id} ×${n}`); });
  // links to forbidden hash names
  document.querySelectorAll('a[href^="#"]').forEach(a => { const h = a.getAttribute('href').slice(1); if (FORBIDDEN.test(h)) out.badHash.push(h); });

  // content cut off at the right edge: an element in the view that runs past the viewport with no clipping/scrolling
  // ancestor of its own (so only #view / body would hide it). Decorative (aria-hidden) and fixed layers are skipped.
  if (view) {
    const all = view.querySelectorAll('*');
    for (const el of all) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || r.right <= W + 1) continue;
      if (el.closest('[aria-hidden="true"],[hidden]')) continue;
      if (/^(CANVAS|svg|path|g|circle|rect|line|polyline|polygon|ellipse|defs|linearGradient|stop|use)$/.test(el.tagName)) continue;
      let clipped = false;
      for (let a = el.parentElement; a && a !== view; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (s.overflowX !== 'visible' || s.position === 'fixed' || s.contain.includes('paint')) { clipped = true; break; }
      }
      if (clipped || getComputedStyle(el).position === 'fixed') continue;
      if (!shown(el)) continue;
      out.overflow.push(`${desc(el)} right edge at ${Math.round(r.right)}px`);
      if (out.overflow.length > 6) break;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ downloads */
fs.mkdirSync(DL_DIR, { recursive: true });
const MAGIC = { png: b => b.subarray(0, 8).toString('latin1').includes('PNG'), pdf: b => b.subarray(0, 4).toString('latin1') === '%PDF',
  zip: b => b.subarray(0, 2).toString('latin1') === 'PK', vcf: b => /BEGIN:VCARD/.test(b.toString('utf8', 0, 200)),
  svg: b => /<svg[\s>]/.test(b.toString('utf8', 0, 400)), mp4: b => b.subarray(4, 8).toString('latin1') === 'ftyp',
  jpg: b => b[0] === 0xff && b[1] === 0xd8, csv: b => b.length > 4, txt: b => b.length > 4, md: b => b.length > 4 };
/** Run trigger(); expect a real download. Returns { name, size, buf } or null. */
async function grab(page, trigger, where, label, kind, timeout = 25000) {
  const dlP = page.waitForEvent('download', { timeout }).catch(e => e);
  try { await trigger(); } catch (e) { problem(where, `${label}: could not press it (${e.message.split('\n')[0]})`); return null; }
  const d = await dlP;
  if (d instanceof Error) { problem(where, `${label}: no download happened`); return null; }
  const name = d.suggestedFilename(), file = path.join(DL_DIR, `${where.replace(/\W+/g, '-')}-${name}`);
  await d.saveAs(file);
  const buf = fs.readFileSync(file);
  const ext = (kind || name.split('.').pop() || '').toLowerCase();
  if (!buf.length) { problem(where, `${label}: ${name} is EMPTY`); return null; }
  if (MAGIC[ext] && !MAGIC[ext](buf)) { problem(where, `${label}: ${name} is not a real .${ext} file`); return null; }
  if (kind && !name.toLowerCase().endsWith('.' + kind) && !(kind === 'vcf' && /\.vcf$/i.test(name))) { problem(where, `${label}: expected a .${kind}, got ${name}`); return null; }
  ok(`${label}: ${name} (${buf.length.toLocaleString()} bytes)`);
  return { name, size: buf.length, buf };
}
const openSheet = page => page.waitForSelector('.sheet-layer.is-open .sheet', { timeout: 8000 }).then(() => page.waitForTimeout(450));
const sheetSave = page => page.locator('.sheet-layer.is-open').last().locator('.sheet__foot .dl').click();
async function closeSheets(page) {
  for (let i = 0; i < 4 && await page.$('.sheet-layer'); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(420); }
}

/* ------------------------------------------------------------------ main */
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const url = (route = '') => `${base}index.html${route ? '#' + route : ''}`;
  const browser = await chromium.launch();
  const t0 = Date.now();

  /* ============ 0. round 2 static checks */
  {
    const where = 'round 2 · static';
    console.log(`\n# ${where}`);
    const { pathToFileURL } = require('url');
    const ground = await import(pathToFileURL(path.join(ROOT, 'js', 'ground.js')).href);
    const rep = ground.contrastReport();
    check(rep.ok, where, rep.ok ? `ground: AA everywhere (${rep.checked} pairs, worst ${rep.worst.ratio.toFixed(2)}:1)` : `ground: ${rep.failures.length} pairs under 4.5:1, e.g. ${JSON.stringify(rep.failures[0])}`);
    const hs = require('child_process').spawnSync(process.execPath, [path.join(ROOT, 'tools', 'build_house_style.js'), '--check'], { encoding: 'utf8' });
    check(hs.status === 0, where, hs.status === 0 ? 'js/house-style.js is in sync with content/house-style.md' : `house style out of sync: ${(hs.stdout + hs.stderr).trim()}`);
    const dictDir = path.join(ROOT, 'js', 'i18n');
    const dicts = fs.existsSync(dictDir) ? fs.readdirSync(dictDir).filter(f => /\.js$/.test(f)) : [];
    const empty = dicts.filter(f => { const t = fs.readFileSync(path.join(dictDir, f), 'utf8'); return !/:\s*['"`]/.test(t); });
    check(!empty.length, where, empty.length ? `empty dictionary files: ${empty.join(', ')}` : `no empty dictionary files (${dicts.length} shipped)`);
    const shared = ['index.html', 'manifest.webmanifest', 'content/app.json', 'content/house-style.md', ...fs.readdirSync(path.join(ROOT, 'js')).filter(f => /\.js$/.test(f)).map(f => 'js/' + f)]
      .filter(f => fs.existsSync(path.join(ROOT, f)));
    const hits = [];
    for (const f of shared) fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').forEach((l, i) => { if (BANNED_WORDS.test(l)) hits.push(`${f}:${i + 1}`); });
    check(!hits.length, where, hits.length ? `banned word in shared files: ${hits.join(', ')}` : `no banned words in ${shared.length} shared files`);
  }

  /* ============ 1. every route × width */
  for (const w of WIDTHS) {
    const dir = path.join(OUT, String(w)); fs.mkdirSync(dir, { recursive: true });
    const ctx = await newContext(browser, w);
    for (const route of ONLY) {
      const where = `${route} @${w}`;
      console.log(`\n# ${where}`);
      const page = await ctx.newPage();
      const drain = watch(page, base);
      await page.goto(url(route), { waitUntil: 'networkidle' }).catch(e => problem(where, `page load: ${e.message.split('\n')[0]}`));
      await page.evaluate(() => document.fonts.ready);
      const mounted = await viewReady(page, route).then(() => true, () => false);
      if (!check(mounted, where, `view #${route} mounted`)) { await page.close(); continue; }
      // scroll once through the page so reveals and lazy media run, then come back up
      const H = page.viewportSize().height;
      const total = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < total; y += H * .6) { await page.evaluate(v => window.scrollTo(0, v), y); await page.waitForTimeout(80); }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(700);
      const a = await page.evaluate(`(${audit.toString().replace('FORBIDDEN.test', `${FORBIDDEN_HASH}.test`).replace('BANNED_RX', String(BANNED_WORDS))})()`);
      const shellWords = a.words.filter(x => !x.inView), viewWords = a.words.filter(x => x.inView);
      check(!shellWords.length, where, shellWords.length ? `banned word in the shell: ${shellWords.map(x => '"' + x.text + '"').join(' | ')}` : 'no banned words in the shell');
      if (viewWords.length) {
        const msg = `banned word in the view (builder to-do): ${[...new Set(viewWords.map(x => '"' + x.text + '"'))].join(' | ')}`;
        if (STRICT) problem(where, msg); else { todos.push(`[${where}] ${msg}`); console.log(`  ! ${msg}`); }
      }
      check(a.sw <= w + 1, where, a.sw <= w + 1 ? 'no horizontal page scroll' : `horizontal page scroll: page is ${a.sw}px wide`);
      check(!a.overflow.length, where, a.overflow.length ? `content cut off at the right edge: ${a.overflow.join(' | ')}` : 'nothing cut off at the right edge');
      check(!a.noAlt.length, where, a.noAlt.length ? `images without alt: ${a.noAlt.join(', ')}` : 'every image has alt');
      check(!a.noName.length, where, a.noName.length ? `controls without an accessible name: ${a.noName.join(' | ')}` : 'every control has a name');
      check(!a.small.length, where, a.small.length ? `tap targets under 44px: ${a.small.join(' | ')}` : 'tap targets ≥ 44px');
      check(a.h1 === 1, where, `one h1 in the view (${a.h1})`);
      check(!a.dupIds.length, where, a.dupIds.length ? `duplicate ids: ${a.dupIds.join(', ')}` : 'ids are unique');
      check(!a.badHash.length, where, a.badHash.length ? `links to reserved hash names: ${a.badHash.join(', ')}` : 'no reserved hash names');
      const title = await page.title();
      check(/· Meet Conroy$/.test(title), where, `title "${title}"`);
      await page.screenshot({ path: path.join(dir, `${route}.png`), fullPage: true });
      const caught = drain();
      check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console and network clean');
      await page.close();
    }
    await ctx.close();
  }

  if (FLOWS) {
    /* ============ 2. the cinematic launch (fresh contexts) */
    for (const w of [375, 1440]) {
      const where = `launch @${w}`;
      console.log(`\n# ${where}`);
      fs.mkdirSync(path.join(OUT, 'launch'), { recursive: true });
      let ctx = await newContext(browser, w, { launchSeen: false });
      let page = await ctx.newPage();
      let drain = watch(page, base);
      const start = Date.now();
      await page.goto(url('home'), { waitUntil: 'domcontentloaded' });
      check(await page.evaluate(() => document.documentElement.classList.contains('launch-on') && !!document.getElementById('launch')), where, 'the launch plays on the first open');
      await page.waitForTimeout(250);
      await page.keyboard.press('Tab');
      check(await page.evaluate(() => document.activeElement?.matches('.launch__skip')), where, 'Skip is the first Tab stop');
      const skipBox = await page.$eval('.launch__skip', e => { const r = e.getBoundingClientRect(); return [r.width, r.height]; }).catch(() => [0, 0]);
      check(skipBox[0] >= 44 && skipBox[1] >= 44, where, `Skip is ≥ 44px (${skipBox.map(Math.round).join('×')})`);
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(OUT, 'launch', `launch-${w}-mid.png`) });
      const inBy = await page.waitForFunction(() => !document.getElementById('launch') && !document.documentElement.classList.contains('launch-on'), null, { timeout: Math.max(500, 7000 - (Date.now() - start)) })
        .then(() => Date.now() - start, () => null);
      check(inBy != null && inBy <= 7000, where, inBy != null ? `the app is in after ${(inBy / 1000).toFixed(1)}s (≤ 7s)` : 'the app was NOT in by 7s');
      check(await page.evaluate(() => { try { return sessionStorage.getItem('mc-launch-seen') === '1'; } catch (e) { return false; } }), where, 'the launch is marked as seen for this session');
      await page.waitForTimeout(900);
      check(await page.evaluate(() => !document.getElementById('app').inert && !!document.querySelector('#view h1')), where, 'the app is interactive after the launch');
      await page.screenshot({ path: path.join(OUT, 'launch', `launch-${w}-after.png`) });
      await page.reload({ waitUntil: 'domcontentloaded' });
      check(await page.evaluate(() => !document.documentElement.classList.contains('launch-on')), where, 'once per session: no launch on reload');
      let caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean during the launch');
      await ctx.close();

      // Skip and Esc reveal at once
      for (const how of ['Skip', 'Esc']) {
        ctx = await newContext(browser, w, { launchSeen: false }); page = await ctx.newPage(); drain = watch(page, base);
        await page.goto(url('home'), { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(400);
        const t = Date.now();
        if (how === 'Skip') await page.click('.launch__skip'); else await page.keyboard.press('Escape');
        const gone = await page.waitForFunction(() => !document.getElementById('launch'), null, { timeout: 2500 }).then(() => Date.now() - t, () => null);
        check(gone != null, where, gone != null ? `${how} reveals the app at once (${gone}ms)` : `${how} did not reveal the app`);
        caught = drain(); if (caught.length) problem(where, `console / network after ${how}: ${[...new Set(caught)].join(' | ')}`);
        await ctx.close();
      }
      // reduced motion: never
      ctx = await newContext(browser, w, { launchSeen: false, reducedMotion: 'reduce' }); page = await ctx.newPage(); drain = watch(page, base);
      await page.goto(url('home'), { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(300);
      check(await page.evaluate(() => !document.documentElement.classList.contains('launch-on') && !document.querySelector('.launch:not([hidden])')?.offsetParent), where, 'no launch under reduced motion');
      await viewReady(page, 'home').catch(() => {});
      check(await page.evaluate(() => !document.getElementById('app').inert), where, 'reduced motion: the app is usable at once');
      caught = drain(); if (caught.length) problem(where, `console / network (reduced motion): ${[...new Set(caught)].join(' | ')}`);
      await ctx.close();
    }

    /* ============ 2b. first run: the bare URL lands on Welcome once, then Home */
    {
      const where = 'first run @375';
      console.log(`\n# ${where}`);
      const ctx = await newContext(browser, 375, { welcomed: false });
      const page = await ctx.newPage();
      const drain = watch(page, base);
      await page.goto(url(), { waitUntil: 'networkidle' });
      const landed = await viewReady(page, 'welcome').then(() => true, () => false);
      check(landed && /#welcome$/.test(page.url()), where, `the first open lands on Welcome (${page.url().replace(base, '/')})`);
      await page.goto(url(), { waitUntil: 'networkidle' });
      check(await viewReady(page, 'home').then(() => true, () => false), where, 'the next open goes straight Home');
      await page.waitForTimeout(3500);                  // long enough for Chromium's "preload not used" warnings
      const caught = drain();
      check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean on first run');
      await ctx.close();
    }

    /* ============ 2c. round 2 shared pieces: business switcher, language sheet, colour circle, right to left */
    for (const w of [375, 1440]) {
      const where = `shared pieces @${w}`;
      console.log(`\n# ${where}`);
      const ctx = await newContext(browser, w);
      const page = await ctx.newPage();
      const drain = watch(page, base);
      const auditNow = async label => {
        const a = await page.evaluate(`(${audit.toString().replace('FORBIDDEN.test', `${FORBIDDEN_HASH}.test`).replace('BANNED_RX', String(BANNED_WORDS))})()`);
        check(!a.noName.length, where, a.noName.length ? `${label}: controls without a name: ${a.noName.join(' | ')}` : `${label}: every control has a name`);
        check(!a.small.length, where, a.small.length ? `${label}: tap targets under 44px: ${a.small.join(' | ')}` : `${label}: tap targets ≥ 44px`);
        check(!a.words.length, where, a.words.length ? `${label}: banned word: ${a.words.map(x => x.text).join(' | ')}` : `${label}: no banned words`);
        check(a.sw <= w + 1, where, a.sw <= w + 1 ? `${label}: no sideways scroll` : `${label}: page is ${a.sw}px wide`);
      };
      await page.goto(url('home'), { waitUntil: 'networkidle' }); await viewReady(page, 'home');

      // the business switcher (phone chip / sidebar card) → switch to a starter business → the screen re-mounts
      const opener = w < 1024 ? '#biz-chip' : '#sidebar-biz';
      check(await page.$eval(opener, e => e.checkVisibility() && /Tasha/.test(e.textContent)), where, `the active business shows in the ${w < 1024 ? 'top-bar chip' : 'sidebar card'}`);
      await page.click(opener); await openSheet(page);
      check(await page.$$eval('.bizs__row', r => r.length >= 1 && r.some(x => x.getAttribute('aria-pressed') === 'true')), where, 'the switcher lists the businesses, the active one marked');
      await auditNow('business switcher');
      await page.screenshot({ path: path.join(OUT, `shared-switcher-${w}.png`) });
      await closeSheets(page);
      const before = await page.$eval('#view > [data-view="home"]', e => e.dataset.mountId || (e.dataset.mountId = String(Math.random())));
      await page.evaluate(async () => { const b = await import('/js/business.js'); b.add({ name: 'QA Starter Bakery', stage: 'starting', does: 'Bread and buns', industry: 'Food' }); });
      const remounted = await page.waitForFunction(id => { const v = document.querySelector('#view > [data-view="home"]'); return v && !v.hasAttribute('aria-busy') && v.dataset.mountId !== id; }, before, { timeout: 8000 }).then(() => true, () => false);
      check(remounted, where, 'adding / switching business re-mounts the screen');
      check(await page.$eval(opener, e => /QA Starter Bakery/.test(e.textContent)), where, 'the shell shows the new active business');
      await page.waitForTimeout(300);                    // the old screen fades out (160ms) and is gone
      check(await page.evaluate(() => document.querySelectorAll('#view h1').length === 1), where, 'one h1 after the re-mount (the faded-out screen is gone)');
      await page.evaluate(async () => { const b = await import('/js/business.js'); const id = b.list().find(p => p.name === 'QA Starter Bakery').id; b.setActive('sample'); b.remove(id); });
      await page.waitForTimeout(500);

      // the language sheet
      await page.evaluate(async () => { (await import('/js/i18n.js')).openLanguageSheet(); });
      await openSheet(page);
      check(await page.$$eval('.langs__row', r => r.length) === 20, where, 'the language sheet lists 20 languages');
      check(await page.$eval('.langs__row[aria-pressed="true"]', e => e.dataset.lang === 'en' && e.contains(document.activeElement) || e === document.activeElement), where, 'the current language is marked and focused');
      await auditNow('language sheet');
      await page.fill('#langs-q', 'swah'); await page.waitForTimeout(200);
      check(await page.$$eval('.langs__row', r => r.filter(x => !x.parentElement.hidden).map(x => x.dataset.lang).join()) === 'sw', where, 'search finds Kiswahili by its English name');
      await page.screenshot({ path: path.join(OUT, `shared-languages-${w}.png`) });
      await closeSheets(page);

      // the colour circle: popover (keyboard, Esc, focus back) and the press-hold-move bloom
      await page.evaluate(async () => {
        const { colorWheel } = await import('/js/color-wheel.js');
        const cw = colorWheel({ label: 'Background colour', mode: 'ground', value: { h: 190, c: .6 }, onChange: hex => { window.__cwChanged = hex; } });
        cw.id = 'qa-cw'; cw.style.margin = '16px'; document.querySelector('#view h1').after(cw);
      });
      await page.click('#qa-cw .cw__btn'); await page.waitForTimeout(350);
      check(await page.evaluate(() => !!document.querySelector('.cw-pop-layer.is-open') && document.activeElement?.matches('.cw-wheel[role="slider"]')), where, 'tap opens the colour popover with the wheel focused');
      await auditNow('colour popover');
      const v0 = await page.$eval('.cw-pop .cw-wheel', e => e.getAttribute('aria-valuetext'));
      await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowUp');
      const v1 = await page.$eval('.cw-pop .cw-wheel', e => e.getAttribute('aria-valuetext'));
      check(v1 && v1 !== v0 && /#[0-9A-F]{6}$/.test(v1), where, `arrow keys change the colour (${v0} → ${v1})`);
      await page.screenshot({ path: path.join(OUT, `shared-colour-${w}.png`) });
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      check(await page.evaluate(() => !document.querySelector('.cw-pop-layer') && document.activeElement?.matches('#qa-cw .cw__btn') && !!window.__cwChanged), where, 'Esc closes it, focus returns, onChange fired');
      const box = await page.$eval('#qa-cw .cw__btn', e => { const r = e.getBoundingClientRect(); return { x: r.left + 30, y: r.top + r.height / 2 }; });
      await page.mouse.move(box.x, box.y); await page.mouse.down(); await page.waitForTimeout(240);
      await page.mouse.move(box.x + 40, box.y + 10, { steps: 6 }); await page.waitForTimeout(120);
      check(await page.evaluate(() => !!document.querySelector('.cw-wheel--bloom.is-open')), where, 'press, hold and move blooms the wheel');
      await page.mouse.up(); await page.waitForTimeout(350);
      check(await page.evaluate(() => !document.querySelector('.cw-wheel--bloom') && !document.querySelector('.cw-pop-layer')), where, 'lifting chooses and the wheel goes (no popover)');
      await page.evaluate(() => document.getElementById('qa-cw')?.remove());

      // right to left: the shell mirrors and nothing spills sideways
      await page.evaluate(async () => { await (await import('/js/i18n.js')).setLang('ar'); });
      await page.waitForTimeout(400);
      check(await page.evaluate(() => document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar'), where, 'Arabic sets <html dir="rtl" lang="ar">');
      const rtl = await page.evaluate(w => {
        const r = s => document.querySelector(s)?.getBoundingClientRect();
        if (w >= 1024) { const sb = r('#sidebar'); return { ok: sb && sb.right >= innerWidth - 1 && sb.left > innerWidth / 2, what: 'the sidebar sits on the right' }; }
        const pill = r('.tabbar__pill'), home = r('.tabbar__item[data-tab="home"]');
        return { ok: pill && home && Math.abs(pill.left - home.left) < 12 && home.left > innerWidth / 2, what: 'Home is the rightmost tab and the pill sits on it' };
      }, w);
      check(rtl.ok, where, `right to left: ${rtl.what}`);
      await auditNow('right to left');
      await page.screenshot({ path: path.join(OUT, `shared-rtl-${w}.png`) });
      await page.evaluate(async () => { await (await import('/js/i18n.js')).setLang('en'); });
      check(await page.evaluate(() => document.documentElement.dir === 'ltr' && document.documentElement.lang === 'en'), where, 'back to English: ltr');
      const caught = drain();
      check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
      await ctx.close();
    }

    /* ============ 3. downloads that really work + Library search / select-to-ZIP */
    for (const w of [375, 1440]) {
      const ctx = await newContext(browser, w);
      const page = await ctx.newPage();
      const drain = watch(page, base);
      const go = async route => { await page.goto(url(route), { waitUntil: 'networkidle' }); await viewReady(page, route.split('?')[0]); await page.waitForTimeout(600); };
      let where = `downloads @${w}`;
      console.log(`\n# ${where}`);

      // Create → Download sheet → PNG
      await go('create');
      await page.click('.v-create [data-dl]');
      await openSheet(page);
      const pngChip = page.locator('.sheet-layer.is-open [role="radio"][data-fmt="png"]');
      if (await pngChip.count()) await pngChip.click();
      await grab(page, () => sheetSave(page), where, 'Create · Download sheet · PNG', 'png');
      check(await page.locator('.sheet-layer.is-open .dl[data-state="saved"], .sheet-layer.is-open .dl[data-state="settled"]').count() > 0, where, 'Create sheet shows the saved state');
      await closeSheets(page);

      // Invoice PDF
      await go('invoice');
      await grab(page, () => page.click('.v-invoice .iv-dl .dl'), where, 'Invoice · Download PDF', 'pdf');

      // Business Card vCard
      await go('card');
      await grab(page, () => page.click('.v-card .bc-vcf .dl'), where, 'Business Card · Download vCard', 'vcf');

      // QR → Download sheet → SVG
      await go('qr');
      await page.click('.v-qr .qr-dl');
      await openSheet(page);
      await page.locator('.sheet-layer.is-open [role="radio"][data-fmt="svg"]').click();
      await grab(page, () => sheetSave(page), where, 'QR · Download sheet · SVG', 'svg');
      await closeSheets(page);

      // My data → Prepare → Download ZIP
      await go('my-data');
      await page.click('.v-my-data [data-prepare]');
      const ready = await page.waitForSelector('.v-my-data .dl', { timeout: 20000 }).then(() => true, () => false);
      if (check(ready, where, 'My data: "Prepare my download" finishes')) await grab(page, () => page.click('.v-my-data .dl'), where, 'My data · Download ZIP', 'zip');

      // Library: search (live count + empty state) and select-to-ZIP
      where = `library flow @${w}`;
      console.log(`\n# ${where}`);
      await go('library');
      const visible = () => page.$$eval('.lib-item', ls => ls.filter(l => !l.hidden).length);
      const all = await visible();
      check(all > 3, where, `Library lists ${all} items`);
      check(await page.$eval('#lib-count', e => e.getAttribute('aria-live') === 'polite' && /\d/.test(e.textContent)), where, `live count: "${await page.$eval('#lib-count', e => e.textContent.trim())}"`);
      await page.fill('#lib-q', 'invoice'); await page.waitForTimeout(650);
      const hits = await visible();
      check(hits > 0 && hits < all, where, `search "invoice" narrows to ${hits}`);
      check(await page.$eval('#lib-count', e => /invoice/i.test(e.textContent)), where, `count follows the search: "${await page.$eval('#lib-count', e => e.textContent.trim())}"`);
      await page.fill('#lib-q', 'zzqx'); await page.waitForTimeout(650);
      check(await page.$eval('.lib-empty', e => !e.hidden) && await visible() === 0, where, 'empty state for a search with no hits');
      await page.fill('#lib-q', ''); await page.waitForTimeout(650);
      check(await visible() === all, where, 'clearing the search shows everything again');
      await page.click('.lib-select'); await page.waitForTimeout(450);
      check(await page.$eval('.lib-zip', e => !e.hidden), where, 'Select shows the ZIP bar');
      check(await page.evaluate(() => document.documentElement.classList.contains('fab-off') || !document.documentElement.classList.contains('has-fab')), where, 'the floating mic steps aside in select mode');
      const ids = await page.$$eval('.lib-item:not([hidden])', ls => ls.slice(0, 3).map(l => l.dataset.id));
      for (const id of ids) await page.click(`.lib-item[data-id="${id}"] .lib-card__open`);
      await page.waitForTimeout(300);
      const zipLabel = await page.$eval('[data-zip] .dl__label', e => e.textContent.trim());
      check(/Download 3 as ZIP/.test(zipLabel), where, `ZIP button: "${zipLabel}"`);
      await page.evaluate(() => document.querySelector('.lib-zip').scrollIntoView({ block: 'end' }));
      await page.waitForTimeout(250);
      const z = await grab(page, () => page.click('[data-zip]'), where, 'Library · Download 3 as ZIP', 'zip');
      if (z) {
        const JSZip = (() => { try { return require(path.join(ROOT, 'vendor', 'jszip.min.js')); } catch (e) { return null; } })();
        if (JSZip) {
          const zip = await JSZip.loadAsync(z.buf);
          const files = Object.values(zip.files).filter(f => !f.dir);
          const sizes = await Promise.all(files.map(f => f.async('uint8array').then(u => u.length)));
          check(files.length >= 3 && sizes.every(n => n > 0), where, `the ZIP holds ${files.length} non-empty files: ${files.map(f => f.name).join(', ')}`);
        }
      }
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      const caught = drain();
      check(!caught.length, `flows @${w}`, caught.length ? `console / network during the flows: ${[...new Set(caught)].join(' | ')}` : 'console clean during downloads and Library flows');
      await ctx.close();
    }

    /* ============ 4. sweep: every visible Download button on every route gives a real file (1440) */
    if (SWEEP) {
      const w = 1440;
      const ctx = await newContext(browser, w);
      const page = await ctx.newPage();
      const drain = watch(page, base);
      for (const route of ONLY) {
        const where = `sweep ${route} @${w}`;
        await page.goto(url(route), { waitUntil: 'networkidle' });
        if (!await viewReady(page, route).then(() => true, () => false)) { problem(where, 'view did not mount'); continue; }
        await page.waitForTimeout(500);
        // scroll once so lazily-built sections exist
        const total = await page.evaluate(() => document.documentElement.scrollHeight);
        for (let y = 0; y < total; y += 450) { await page.evaluate(v => window.scrollTo(0, v), y); await page.waitForTimeout(90); }
        await page.waitForTimeout(700);
        // screens whose files appear after a step: the health report (skip the scan), My data (prepare the ZIP)
        if (route === 'health') { await page.getByRole('button', { name: /skip to the report/i }).click().catch(() => {}); await page.waitForTimeout(1500); }
        if (route === 'my-data') { await page.click('.v-my-data [data-prepare]').catch(() => {}); await page.waitForSelector('.v-my-data .dl', { timeout: 20000 }).catch(() => {}); }
        const n = await page.evaluate(() => {
          const btns = [...document.querySelectorAll('#view button, #view a[download]')].filter(b => !b.disabled && !b.closest('[hidden],[inert]') && b.checkVisibility({ checkVisibilityCSS: true })
            && (b.classList.contains('dl') || /^\s*download\b/i.test(b.getAttribute('aria-label') || b.textContent || '')));
          btns.forEach((b, i) => b.setAttribute('data-qa-dl', i));
          return btns.length;
        });
        if (!n) continue;
        console.log(`\n# ${where}: ${n} Download button${n > 1 ? 's' : ''}`);
        for (let i = 0; i < n; i++) {
          const sel = `[data-qa-dl="${i}"]`;
          const btn = await page.$(sel);
          if (!btn || !await btn.isVisible()) continue;
          const label = await btn.evaluate(b => (b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60));
          const dlP = page.waitForEvent('download', { timeout: 15000 }).catch(e => e);
          await btn.scrollIntoViewIfNeeded().catch(() => {});
          await btn.click().catch(e => problem(where, `"${label}": could not press it (${e.message.split('\n')[0]})`));
          // either the file comes straight away, or a sheet opens with a Save button
          const first = await Promise.race([dlP.then(d => ({ d })), page.waitForSelector('.sheet-layer.is-open .sheet', { timeout: 15000 }).then(() => ({ sheet: true }), () => ({}))]);
          let d = first.d;
          if (!d && first.sheet) {
            await page.waitForTimeout(450);
            const save = page.locator('.sheet-layer.is-open').last().locator('.sheet__foot .dl, .sheet__body .dl').first();
            if (await save.count()) {
              const dl2 = page.waitForEvent('download', { timeout: 20000 }).catch(e => e);
              await save.click(); d = await dl2;
            } else d = await dlP;
          } else if (!d) d = await dlP;
          if (!d || d instanceof Error) problem(where, `"${label}": no file was downloaded`);
          else {
            const name = d.suggestedFilename(), file = path.join(DL_DIR, `sweep-${route}-${i}-${name}`);
            await d.saveAs(file);
            const buf = fs.readFileSync(file), ext = name.split('.').pop().toLowerCase();
            if (!buf.length) problem(where, `"${label}": ${name} is EMPTY`);
            else if (MAGIC[ext] && !MAGIC[ext](buf)) problem(where, `"${label}": ${name} is not a real .${ext}`);
            else ok(`"${label}" → ${name} (${buf.length.toLocaleString()} bytes)`);
          }
          await closeSheets(page);
          await page.waitForTimeout(150);
        }
      }
      const caught = drain();
      check(!caught.length, `sweep @${w}`, caught.length ? `console / network during the sweep: ${[...new Set(caught)].join(' | ')}` : 'console clean during the Download sweep');
      await ctx.close();
    }
  }

  await browser.close(); server.close();
  console.log(`\n${'='.repeat(72)}\nScreenshots: qa/<width>/<route>.png · launch: qa/launch/ · files: qa/downloads/ · ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  if (todos.length) console.log(`\n${todos.length} builder to-do${todos.length > 1 ? 's' : ''} (counted with --strict):\n- ${todos.join('\n- ')}`);
  if (problems.length) {
    console.log(`\n${problems.length} problem${problems.length > 1 ? 's' : ''}:\n- ${problems.join('\n- ')}\n\nQA: ${problems.length} problem${problems.length > 1 ? 's' : ''} found`);
    process.exit(1);
  }
  console.log('\nQA: no problems found');
})().catch(e => { console.error(e); server.close(); process.exit(2); });
