// Meet Conroy · collect every English UI string for the translation dictionaries (CHANGES 0.3).
//
//   node tools/extract_strings.js            → content/strings.en.json (a sorted array of normalised source strings)
//   node tools/extract_strings.js --check    → also fails (exit 1) if the file on disk is out of date, and lists what changed
//   node tools/extract_strings.js --no-test  → skip the round-trip test at the end
//   node tools/extract_strings.js --verbose  → also list the crawled strings left out (the businesses' own data, name-split pieces)
//
// It crawls every route (Night theme) with the sample salon AND with each starter business (tools/fixtures.js:
// running, starting, exploring), at 375 and 1440, scrolls each screen, then opens the shared sheets and popovers
// (Download sheet, language sheet, business switcher, colour circle popover, Studio style sheet, lock screen) and
// collects text nodes + aria-label / placeholder / title / alt with js/i18n.js collectStrings() — the SAME walk and
// normalisation the runtime translator uses (numbers, money, dates and hex colours become {0} {1} …; whitespace
// trimmed and collapsed; [translate="no"] subtrees skipped). Crawled text that holds the active business's own name or
// words (its name, owner, what it does, Conroy's read of it) is left out: that is the person's data, and the sentence
// comes in through its t('… {name} …') template; so do the English pieces of such a sentence around a name kept as
// written (--verbose lists what was left out). It adds:
//   · every literal t('…') (and its wrappers tr / tKeep / withName), toast('…') and announce('…') string in js/
//   · every plain string literal in js/ that reads like an English UI sentence (uiLiterals: data the crawl never
//     shows, such as Health check questions, Welcome ideas, Conroy replies and sheets that only open on a tap)
//   · the colour names (js/color.js COLOR_NAMES), business stages and language English names
// Then the round-trip test: a tiny fake dictionary (3 strings) renders on the page and reverts to English.
// The crawl runs on a fixed clock (CRAWL_AT: Thursday 3 December 2026, 10:30 in Jamaica), so the list never depends on
// the day or the hour it is made: Home's date, the week's posts and "Open now · closes 7pm" are crawled the same way
// every time. (On screen those dates and times are already in the app's language, from Intl or a t('… {time} …')
// template, so the crawled English copy is only a stand-in key; without the fixed clock, --check failed on any other day.)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { bizStore, STARTERS } = require('./fixtures.js');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'content', 'strings.en.json');
const args = process.argv.slice(2);
const has = k => args.includes(`--${k}`);
const CRAWL_AT = new Date('2026-12-03T15:30:00Z');     // Thursday 3 December 2026, 10:30 in Jamaica (the salon is open)
const ROUTES = ['welcome', 'home', 'conroy', 'create', 'library', 'tools', 'invoice', 'card', 'qr', 'crm', 'autopost', 'notes', 'brain', 'purchases', 'store', 'money', 'health', 'account', 'my-data', 'run'];   // crm: round 3; money: CHANGES-2026-12-16; run: round 5 part D
const BIZ = ['sample', 'running', 'starting', 'exploring'];

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain', '.md': 'text/plain' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});

/** literal strings passed to t( and its wrappers (tr, tKeep, withName) / toast( / announce( in js/ (no ${} templates) */
function sourceLiterals() {
  const files = [];
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
    const f = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'i18n') walk(f); } else if (/\.js$/.test(e.name)) files.push(f);
  });
  walk(path.join(ROOT, 'js'));
  const out = new Set();
  const RX = /\b(?:t|tr|tKeep|withName|toast|announce)\(\s*(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\$]|\\.|\$(?!\{))*)`)/g;
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(RX)) {
      const s = (m[1] ?? m[2] ?? m[3] ?? '').replace(/\\(['"`\\])/g, '$1').replace(/\\n/g, '\n');
      if (s.trim()) out.add(s);
    }
  }
  return [...out];
}

/**
 * UI sentences that live in data, not in t() calls: the Health check questions and answers, Welcome's kinds of
 * business and their ideas and first steps, Conroy's replies, sheet titles the crawl never opens. Every plain string
 * literal in js/ (comments, regular expressions and ${} templates skipped) that reads like English UI text: starts
 * with a capital, has a lowercase letter and at least two words, and no code characters. A few extra keys
 * (an AI prompt sentence, a font name) only cost a translation; a missing one shows English on screen.
 */
function uiLiterals() {
  const files = [];
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
    const f = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'i18n') walk(f); } else if (/\.js$/.test(e.name)) files.push(f);
  });
  walk(path.join(ROOT, 'js'));
  const UI = s => s.length <= 400 && /^[A-Z¿¡“"‘]/.test(s) && /\p{Ll}/u.test(s) && /\S \S/.test(s)
    && !/[<>{}=;|\\#@\n]|\(\?|=>|https?:|\b[\w-]+\.(?:js|css|png|jpe?g|svg|json|webp|woff2)\b|system-ui|var\(--|^[A-Z_]+\b[ (]|", "|\b(?:Noto|Sans|Serif|Hiragino|YaHei|monospace|serif)\b/.test(s)
    && !/\b(?:free|no cost|json)\b/i.test(s) && !/^[A-Z]{2,}:|^You are (?:Conroy|the Studio)\b|\band nothing else\b|^Write one [^:]*\(/.test(s);   // AI instructions, never shown ("Write one … (under 70 words)"; a plan action like "Write one clear offer: …" is UI)
  const KW = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'yield', 'await', 'instanceof']);
  const out = new Set();
  // Static markup inside a template literal (the parts between ${}): whole text nodes (>Cancel<) and the translated
  // attributes. These are buttons, labels and headings in sheets and states the crawl never opens. Text that is
  // split by a ${} is not whole here; the crawl or a t('…{name}…') call covers it.
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', middot: '·', hellip: '…', times: '×', mdash: '—', ndash: '–' };
  const TEXT = s => /\p{L}{2}/u.test(s) && s.length <= 400 && !/[{}=;\\`]|=>|&&|\|\||^--|^\.|\b(?:free|no cost)\b/i.test(s);
  const markup = seg => {
    if (!seg.includes('<') && !/\b(?:aria-label|placeholder|title|alt)=/.test(seg)) return;
    const add = raw => { const v = raw.replace(/&(#?\w+);/g, (m, e) => ENT[e] ?? m).replace(/\s+/g, ' ').trim(); if (v && TEXT(v)) out.add(v); };
    for (const m of seg.matchAll(/>([^<>]+)</g)) add(m[1]);
    for (const m of seg.matchAll(/\b(?:aria-label|placeholder|title|alt)="([^"]+)"/g)) add(m[1]);
  };
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8'), n = src.length;
    // a small JS scanner: strings, templates (with nested ${}), regex literals, comments
    const scan = (i, untilBrace) => {
      let prev = '', depth = 0;
      while (i < n) {
        const c = src[i], d = src[i + 1];
        if (c === '/' && d === '/') { const e = src.indexOf('\n', i); i = e < 0 ? n : e; continue; }
        if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
        if (c === "'" || c === '"') {
          let j = i + 1, s = '';
          while (j < n && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\') { s += src[j + 1] === 'n' ? '\n' : src[j + 1]; j += 2; } else s += src[j++]; }
          if (UI(s)) out.add(s);
          i = j + 1; prev = 'str'; continue;
        }
        if (c === '`') {
          let j = i + 1, s = '', plain = true, seg = '';
          while (j < n && src[j] !== '`') {
            if (src[j] === '\\') { const e = src[j + 1] === 'n' ? '\n' : src[j + 1]; s += e; seg += e; j += 2; continue; }
            if (src[j] === '$' && src[j + 1] === '{') { plain = false; markup(seg); seg = ''; j = scan(j + 2, true); continue; }
            s += src[j]; seg += src[j++];
          }
          markup(seg);
          if (plain && UI(s)) out.add(s);
          i = j + 1; prev = 'str'; continue;
        }
        if (c === '/' && (prev === '' || KW.has(prev) || /^[(,=:[!&|?{};+\-*%<>~^]$/.test(prev))) {   // a regex literal
          let j = i + 1, cls = false;
          while (j < n && src[j] !== '\n') {
            const ch = src[j];
            if (ch === '\\') { j += 2; continue; }
            if (ch === '[') cls = true; else if (ch === ']') cls = false; else if (ch === '/' && !cls) break;
            j++;
          }
          i = j + 1; while (i < n && /[a-z]/i.test(src[i])) i++;
          prev = 'rx'; continue;
        }
        if (/\s/.test(c)) { i++; continue; }
        if (/[\w$]/.test(c)) { let j = i; while (j < n && /[\w$]/.test(src[j])) j++; prev = src.slice(i, j); i = j; continue; }
        if (untilBrace) { if (c === '{') depth++; else if (c === '}') { if (depth === 0) return i + 1; depth--; } }
        prev = c; i++;
      }
      return i;
    };
    scan(0, false);
  }
  return [...out];
}

/**
 * What the active business (the sample salon or a test business from tools/fixtures.js) is called and what its owner
 * wrote is the person's own data, never a dictionary key. It shows up inside code-built text the crawl reads
 * ("I'm here for you, Marcia.", aria-labels such as "Switch to Tasha's Beauty Salon", card alt text); those sentences
 * come in through their t('… {name} …') templates instead, and code literals are added back below.
 */
const ownData = page => page.evaluate(async () => {
  const bm = await import('/js/business.js'), b = bm.active() || {};
  const ai = b.ai || {};
  const text = [b.name, ...bm.list().map(p => p.name), b.does, b.about, ai.summary, ...(ai.focus || []), ...(ai.firstSteps || []),
    ...(ai.matches || []).flatMap(m => [m && m.name, m && m.why, m && m.firstStep])];
  return { text: text.filter(s => typeof s === 'string' && s.trim().length > 2).map(s => s.trim().replace(/[.!?]+$/, '')), owner: b.owner || '' };
});
const fold = s => s.replace(/[’‘]/g, "'");
const isOwnData = (s, own) => {
  const f = fold(s);
  if (own.text.some(v => f.includes(fold(v)))) return true;
  return !!own.owner && new RegExp(`(^|[^\\p{L}])${fold(own.owner).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'u').test(f);
};

const viewReady = (page, id) => page.waitForFunction(i => { const v = document.querySelector(`#view > [data-view="${i}"]`); return v && !v.hasAttribute('aria-busy'); }, id, { timeout: 15000 });
// collect(page, { quiet: true }) leaves the screen-reader announcer (js/ui.js announce(): a body-level
// p.sr-only[aria-live]) out of that one look. The colour circle uses it: it speaks the colour ~0.4 s after it opens
// ("Rich teal, #0F6B5E", built from a colour name already listed + its hex), so crawling it there only caught it on
// some runs. Elsewhere the announcer is crawled: an announcement written as plain English (the Health check's
// "Report ready. Your score is …") has no other way into the list.
// The colour circle's "<colour name>, #hex" can still be sitting in the announcer when a LATER screen is collected (it
// is spoken ~0.4 s after the circle opens), so that line is always left out: its name is t()'d before it is spoken.
const collect = (page, { quiet = false } = {}) => page.evaluate(async quiet => {
  const { collectStrings } = await import('/js/i18n.js');   // first: no await between clearing the announcer and the walk
  const live = [...document.querySelectorAll('body > p.sr-only[aria-live]')].filter(n => quiet || /,\s*#[0-9a-f]{3,8}\s*$/i.test(n.textContent)), said = live.map(n => n.textContent);
  live.forEach(n => { n.textContent = ''; });
  try { return collectStrings(document.body); } finally { live.forEach((n, i) => { n.textContent = said[i]; }); }
}, quiet);
async function closeAll(page) {
  for (let i = 0; i < 4; i++) {
    const open = await page.evaluate(() => !!document.querySelector('.sheet-layer, .cw-pop-layer'));
    if (!open) return;
    await page.keyboard.press('Escape'); await page.waitForTimeout(450);
  }
  await page.evaluate(() => document.querySelectorAll('.sheet-layer, .cw-pop-layer').forEach(n => n.remove()));
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const all = new Set();
  const add = list => list.forEach(s => all.add(s));
  const dropped = new Set();                       // the person's own data the crawl saw (reported with --verbose)
  let own = { text: [], owner: '' };
  // the English pieces of a t('… {name} …') sentence whose name is kept as written (ui.keepAsWritten splits the text
  // around it): the whole template is the key, so "Everything you make for" alone is not one
  // (a piece may hold another value filled in, as in "’s visit {when} (sample)…": that part matches anything)
  const NAMED = /\{[a-zA-Z_]\w*\}/g, rxEsc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pieces = sourceLiterals().filter(x => /\{[a-zA-Z_]\w*\}/.test(x)).flatMap(x => {
    const parts = x.split(/(\{[a-zA-Z_]\w*\})/);              // text, {a}, text, {b}, text …
    const out = [];
    for (let i = 1; i < parts.length; i += 2) out.push(parts.slice(0, i).join(''), parts.slice(i + 1).join(''));   // either side of one kept value
    return out;
  }).map(x => x.replace(/\s+/g, ' ').trim())
    .filter(x => /\p{L}\S*\s+\S*\p{L}/u.test(x.replace(NAMED, ' ')))   // two words of its own at least
    .map(x => new RegExp(`^${x.split(NAMED).map(rxEsc).join('.+?')}$`, 'u'));
  const isPiece = s => pieces.some(rx => rx.test(s));
  const addCrawl = list => list.forEach(s => (isOwnData(s, own) || isPiece(s) ? dropped.add(s) : all.add(s)));
  const errors = [];

  for (const kind of BIZ) {
    for (const w of kind === 'sample' ? [375, 1440] : [1440]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: w < 768 ? 812 : 900 }, hasTouch: w < 768, isMobile: w < 768 });
      await ctx.clock.setFixedTime(CRAWL_AT);
      await ctx.addInitScript(store => {
        try {
          sessionStorage.setItem('mc-launch-seen', '1'); localStorage.setItem('mc-welcomed', 'true');
          localStorage.removeItem('mc-lang'); localStorage.removeItem('mc-theme');
          if (store) localStorage.setItem('mc-businesses', store); else localStorage.removeItem('mc-businesses');
        } catch (e) {}
      }, bizStore(kind));
      const page = await ctx.newPage();
      page.on('pageerror', e => errors.push(`${kind}@${w}: ${e.message}`));
      for (const route of ROUTES) {
        await page.goto(`${base}index.html#${route}`, { waitUntil: 'networkidle' });
        if (!await viewReady(page, route).then(() => true, () => false)) { errors.push(`${kind}@${w}: #${route} did not mount`); continue; }
        if (route === ROUTES[0]) own = await ownData(page);
        const H = await page.evaluate(() => document.documentElement.scrollHeight);
        for (let y = 0; y < H; y += 600) { await page.evaluate(v => scrollTo(0, v), y); await page.waitForTimeout(40); }
        await page.waitForTimeout(250);
        addCrawl(await collect(page));
        if (route === 'health') {                     // the report is a second state of the screen
          await page.getByRole('button', { name: /skip to the report/i }).click().catch(() => {});
          await page.waitForTimeout(1200);
          addCrawl(await collect(page));
        }
      }
      // the shared sheets and popovers (once per business is plenty)
      await page.goto(`${base}index.html#home`, { waitUntil: 'networkidle' }); await viewReady(page, 'home');
      const sheets = [
        "(await import('/js/i18n.js')).openLanguageSheet()",
        "(await import('/js/business.js')).openBusinessSwitcher()",
        "(await import('/js/house-style.js')).openStudioStyleSheet()",
        "(await import('/js/ui.js')).openDownloadSheet({ title: 'Sample promo', eyebrow: 'Sample', formats: [{ id: 'png', label: 'PNG', ext: 'png', make: () => new Blob(['x']) }, { id: 'pdf', label: 'PDF', ext: 'pdf', make: () => new Blob(['x']) }] })",
      ];
      for (const js of sheets) {
        await page.evaluate(`(async () => { ${js}; })()`).catch(e => errors.push(`sheet: ${e.message}`));
        await page.waitForTimeout(500);
        addCrawl(await collect(page));
        await closeAll(page);
      }
      for (const mode of ['ground', 'any']) {
        await page.evaluate(async m => {
          const { colorWheel } = await import('/js/color-wheel.js');
          const cw = colorWheel({ label: m === 'ground' ? 'Background colour' : 'Brand colour', mode: m, value: m === 'ground' ? { h: 190, c: .6 } : '#0F6B5E' });
          cw.id = 'x-cw'; document.getElementById('view').prepend(cw); cw.open();
        }, mode);
        await page.waitForTimeout(400);
        addCrawl(await collect(page, { quiet: true }));
        await page.evaluate(() => { const c = document.getElementById('x-cw'); c.destroy(); c.remove(); });
        await page.waitForTimeout(300);
      }
      await ctx.close();
    }
  }

  // the lock screen (unlock switched on, fresh session)
  {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    await ctx.clock.setFixedTime(CRAWL_AT);
    await ctx.addInitScript(() => { try { sessionStorage.setItem('mc-launch-seen', '1'); localStorage.setItem('mc-welcomed', 'true'); localStorage.setItem('mc-unlock', JSON.stringify({ id: 'AAAA', label: 'Face ID', createdAt: '2026-12-03T00:00:00Z' })); } catch (e) {} });
    const page = await ctx.newPage();
    await page.goto(`${base}index.html#home`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#lock', { timeout: 5000 }).catch(() => errors.push('lock screen did not show'));
    await page.click('.lock__other').catch(() => {});
    await page.waitForTimeout(200);
    addCrawl(await collect(page));
    await ctx.close();
  }

  // code-built strings + fixed lists, normalised in the page exactly like the runtime
  const ctx = await browser.newContext();
  await ctx.clock.setFixedTime(CRAWL_AT);
  const page = await ctx.newPage();
  await page.goto(`${base}index.html#home`, { waitUntil: 'networkidle' });
  const extra = await page.evaluate(async ([lits, people]) => {
    const { normalize, LANGS } = await import('/js/i18n.js');
    const { COLOR_NAMES } = await import('/js/color.js');
    const { STAGES } = await import('/js/business.js');
    const list = [...lits, ...COLOR_NAMES, ...LANGS.map(l => l.english), ...Object.values(STAGES).flatMap(s => [s.label, s.short])];
    // names of people and businesses (the sample salon, its sample clients, the test businesses) are data: a name on
    // its own is never a key, so no dictionary can change it (the sample data in js/data.js is read as plain literals)
    const { DEMO } = await import('/js/data.js');
    const names = [DEMO.business.name, DEMO.business.owner, DEMO.account?.name, ...(DEMO.clients || []).map(c => c.name), ...people];
    // round 3: the sample salon's CRM team and customers (js/crm.js sample org) are names too
    try { const crm = await import('/js/crm.js'); const so = crm.get('sample'); if (so) names.push(so.company, ...crm.people(so).map(x => x.name), ...(so.customers || []).map(c => c.name), ...(so.deals || []).map(d => d.customer)); } catch (e) {}
    return { keys: list.map(s => normalize(s).key).filter(Boolean), names: names.filter(Boolean) };
  }, [[...sourceLiterals(), ...uiLiterals()], Object.values(STARTERS).flatMap(p => [p.name, p.owner])]);
  add(extra.keys);
  const NAMES = new Set(extra.names.map(fold));

  // the round-trip test: three strings render in "es" and revert to English
  let test = 'skipped';
  if (!has('no-test')) {
    await page.evaluate(() => { try { sessionStorage.setItem('mc-launch-seen', '1'); localStorage.setItem('mc-welcomed', 'true'); } catch (e) {} });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${base}index.html#home`, { waitUntil: 'networkidle' }); await viewReady(page, 'home');
    const r = await page.evaluate(async () => {
      const i18n = await import('/js/i18n.js');
      const link = id => document.querySelector(`.sidebar__link[data-nav="${id}"]`).textContent.trim();
      const ask = () => document.querySelector('.sidebar__ask strong').textContent.trim();
      const bizName = () => document.querySelector('#sidebar-biz [data-biz-name]').textContent.trim();
      const before = { home: link('home'), tools: link('tools'), ask: ask(), biz: bizName(), title: document.title };
      i18n.registerDictionary('es', { Home: 'Inicio', Tools: 'Herramientas', 'Talk to Conroy': 'Habla con Conroy' });
      await i18n.setLang('es');
      const on = { home: link('home'), tools: link('tools'), ask: ask(), biz: bizName(), lang: document.documentElement.lang, title: document.title };
      // a node added while Spanish is on is translated too (the observer)
      const p = document.createElement('p'); p.textContent = 'Tools'; document.body.appendChild(p);   // outside #view: the re-mount that mc:lang starts must not take it away
      await new Promise(r => setTimeout(r, 50));
      const added = p.textContent;
      await i18n.setLang('en');
      const after = { home: link('home'), tools: link('tools'), ask: ask(), biz: bizName(), lang: document.documentElement.lang, added: p.textContent, title: document.title };
      p.remove();
      return { before, on, added, after };
    });
    const pass = r.on.home === 'Inicio' && r.on.tools === 'Herramientas' && r.on.ask === 'Habla con Conroy' && r.on.lang === 'es'
      && r.on.biz === r.before.biz && r.added === 'Herramientas' && /^Inicio · /.test(r.on.title)
      && r.after.home === r.before.home && r.after.tools === r.before.tools && r.after.ask === r.before.ask && r.after.lang === 'en'
      && r.after.added === 'Tools' && r.after.title === r.before.title;
    test = pass ? 'PASS' : 'FAIL ' + JSON.stringify(r);
  }
  await browser.close(); server.close();

  const list = [...all].filter(s => !/^[\s{}\d·•|/:,.\-–—+×()]*$/.test(s) && !NAMES.has(fold(s))).sort((a, b) => a.localeCompare(b, 'en'));
  const json = JSON.stringify(list, null, 1) + '\n';
  const prev = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (has('check') && prev !== json) {
    console.log(`content/strings.en.json is out of date (${list.length} strings now). Run: node tools/extract_strings.js`);
    let was = []; try { was = JSON.parse(prev); } catch (e) {}
    const now = new Set(list), before = new Set(was);
    const plus = list.filter(s => !before.has(s)), minus = was.filter(s => !now.has(s));   // what changed, so it can be translated
    if (plus.length) console.log(`  new (${plus.length}):\n  + ${plus.join('\n  + ')}`);
    if (minus.length) console.log(`  gone (${minus.length}):\n  - ${minus.join('\n  - ')}`);
    process.exitCode = 1;
  }
  if (!has('check')) fs.writeFileSync(OUT, json);
  console.log(`${list.length} strings → ${path.relative(ROOT, OUT)}${has('check') ? ' (check only)' : ''}`);
  const gone = [...dropped].filter(s => !all.has(s));
  console.log(`left out ${gone.length} crawled strings: the businesses' own names and words, and pieces of t('… {name} …') sentences${has('verbose') ? (gone.length ? `:\n- ${gone.sort().join('\n- ')}` : '') : ' (--verbose lists them)'}`);
  if (errors.length) console.log(`notes:\n- ${errors.join('\n- ')}`);
  console.log(`round-trip test: ${test}`);
  if (/^FAIL/.test(test)) process.exitCode = 1;
})().catch(e => { console.error(e); server.close(); process.exit(2); });
