// tools/qa-footer.js · "Powered by StevenScaleSolutions.com" at the end of every screen (the owner, 26 December 2026: "put
// at the bottom, all over the app, powered by Stevenscalesolutions.com in a nice style"; docs/CHANGES-2026-12-27.md).
// Run through tools/qa.js (node tools/qa.js --r2=footer; the full run includes it), which passes its helpers in, or on its
// own: node tools/qa-footer.js (it runs node tools/qa.js --r2=footer and exits with its code). CommonJS.
//
// Every screen is checked scrolled to its very end, at 360, 390, 768 (the tablet layout, where Welcome's Back / Continue
// sit in the page) and 1440, in Night and in Day:
//   F1  every route of the router (js/app.js ROUTES, the 20 of them) plus Run my business's board and week check (they
//       re-render the screen in place): exactly one line on the screen; on screen at the end of the scroll; never under
//       the bottom menu or the floating mic, nothing on top of it (document.elementFromPoint at the centre of the link,
//       of the "Powered by" words and of the hairline lands inside the line); nothing spills sideways; the link is
//       https://stevenscalesolutions.com, target _blank, rel noopener noreferrer, 44 px tall; the name is exactly
//       StevenScaleSolutions.com, translate="no", left to right, on one line, and only the name is translate="no" (the
//       words are not); the line is no landmark (never a <footer>); the words and the name pass WCAG AA (4.5:1)
//       against the pixels behind them (measured on a screenshot with the text made see-through, so gradients and the
//       person's ground count); no console errors
//   F2  every Welcome panel: the business path (hello, where, tell, read, plan, here, heard, pin), the CRM path (company,
//       owner, depts, seats, enterprise, heard, password) and "Open another account" (acct): the same checks, and the line
//       sits just above Back / Continue while they are pinned to the bottom, after them where they sit in the flow
//   F3  the locks: the app PIN and the password (CRM accounts): the same checks inside the lock, the app behind it does
//       not show a second line, no "contentinfo" landmark in the lock's accessibility tree, and Tab reaches the link inside
//       the lock and comes back round (the focus trap holds it); then the locks in Spanish, Arabic and Hindi with the
//       dictionary slowed to 1.5 s (the lock is built at start-up, before it arrives): the words and "(opens a new tab)"
//       end up in the language (review P1, 27 December 2026)
//   F4  every language (English and the 19): the name never translated, "Powered by" in the language (the dictionary's
//       words, around the name where the language puts it), "(opens a new tab)" read out in the language, nothing spills
//       sideways at 360; Arabic and Hindi words are not letter-spaced (joined scripts); Arabic mirrors (the words on the
//       right, the arrow turned) and keeps the name left to right;
//       a language change on Welcome (which stays mounted) says the line again in the new language; a first screen whose
//       dictionary takes 1.8 s (longer than the router's 1.2 s wait: #home and #welcome in Spanish) says it once it is in
//   F5  the link opens the site in a new tab with no way back to the app (window.opener is null, no referrer); a screen
//       that re-renders itself keeps exactly one line at its end; moving between screens leaves exactly one; on Conroy
//       (390 × 812, 900 and 1000, a running business), a question card never opens with its top under the bar because of
//       the line between the conversation and the composer (round 5 B; review P2): it opens at its top, or at the end of
//       the page with the line in view
//   F6  screens only: js/powered.js is imported by the shell (js/app.js, js/lock.js) and nothing else, so no document,
//       PDF, e-book, email or shared card can carry it; the 19 translations keep {site}, hold no emoji and no word for AI
const fs = require('fs'), path = require('path');

if (require.main === module) {
  const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'qa.js'), '--r2=footer', ...process.argv.slice(2)], { stdio: 'inherit' });
  process.exit(r.status == null ? 1 : r.status);
}

const ROOT = path.resolve(__dirname, '..');
const SITE = 'StevenScaleSolutions.com', HREF = 'https://stevenscalesolutions.com';
const ROUTES = ['welcome', 'home', 'conroy', 'create', 'library', 'tools', 'invoice', 'money', 'card', 'qr', 'crm', 'autopost', 'notes', 'brain', 'purchases', 'store', 'health', 'run', 'account', 'my-data'];
const EXTRA = ['run?view=board', 'run?view=week'];
const WIDTHS = [360, 390, 768, 1440];
const THEMES = ['night', 'day'];
const LANGS = ['en', 'jam', 'es', 'fr', 'ht', 'pt', 'nl', 'de', 'it', 'tr', 'zh', 'hi', 'ar', 'ja', 'ko', 'ru', 'fil', 'sw', 'yo', 'vi'];
const PIN = '246813', EMAIL = 'qa-owner@example.com', PW = 'river lantern 4 quiet mornings';
const AI_WORDS = /\bAI\b|\bA\.I\.|\bKI\b|\bIA\b|\bИИ\b|人工智能|人工知能|인공지능|\bYZ\b|akili bandia|trí tuệ nhân tạo|कृत्रिम बुद्धि|الذكاء الاصطناعي/;
const EMOJI = /\p{Extended_Pictographic}/u;
const label = (w, theme) => `@${w} ${theme === 'day' ? 'Day' : 'Night'}`;

module.exports = async function footerQA({ browser, base, url, check, problem, newContext, bizContext, watch, viewReady }) {
  const { pinRecord } = require('./fixtures.js');
  const { pathToFileURL } = require('url');
  const dicts = {};
  for (const c of LANGS.filter(l => l !== 'en')) dicts[c] = (await import(pathToFileURL(path.join(ROOT, 'js', 'i18n', `${c}.js`)).href)).default;

  /** a context in this theme and language; first: 'welcome' (a device on its first run, never asked how it heard of us) */
  const open = async (w, { theme = 'night', lang = '', first = false, pin = '' } = {}) => {
    const ctx = await newContext(browser, w, first ? { welcomed: false, heardSeen: false } : {});
    await ctx.addInitScript(({ day, lang, pin }) => {
      try {
        if (day) localStorage.setItem('mc-theme', JSON.stringify('day'));
        if (lang) localStorage.setItem('mc-lang', JSON.stringify(lang));
        if (pin && !sessionStorage.getItem('qa-pin')) { localStorage.setItem('mc-pin', pin); sessionStorage.removeItem('mc-pin-open'); sessionStorage.setItem('qa-pin', '1'); }
      } catch (e) {}
    }, { day: theme === 'day', lang, pin });
    const page = await ctx.newPage();
    return { ctx, page, drain: watch(page, base) };
  };
  const settle = page => page.waitForFunction(() => !document.querySelector('.view-ghost'), null, { timeout: 6000 }).catch(() => {})
    .then(() => page.evaluate(() => document.fonts.ready.then(() => new Promise(r => setTimeout(r, 450)))));
  /** the dictionaries answer this much later than usual (a slow phone network) */
  const slowDict = (ctx, ms) => ctx.route(/\/js\/i18n\/[a-z]+\.js$/, async r => { await new Promise(res => setTimeout(res, ms)); await r.continue(); });
  /** what the line says in this language: the words around the name, and "(opens a new tab)" */
  const expect = lang => {
    const tpl = lang === 'en' ? 'Powered by {site}' : dicts[lang]['Powered by {site}'];
    const at = tpl.indexOf('{site}');
    return { words: [tpl.slice(0, at).trim(), tpl.slice(at + 6).trim()].filter(Boolean), sr: lang === 'en' ? '(opens a new tab)' : dicts[lang]['(opens a new tab)'] };
  };
  const pool = async (jobs, n = 4) => { const out = new Array(jobs.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const j = i++; out[j] = await jobs[j](); } })); return out; };

  /**
   * The line as a person meets it at the end of the screen (inLock: inside the lock, which scrolls on its own).
   * Marks the line it measured with data-qa-f for contrast().
   */
  const probe = (page, inLock = false) => page.evaluate(async inLock => {
    const vis = el => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && !el.closest('[hidden],.view-ghost,[inert]:not(#lock)');
    const all = [...document.querySelectorAll('[data-powered]')];
    const shown = all.filter(vis);
    document.querySelectorAll('[data-qa-f]').forEach(e => e.removeAttribute('data-qa-f'));
    const f = shown[0];
    if (!f) return { n: 0, total: all.length };
    f.setAttribute('data-qa-f', '');
    const lock = document.getElementById('lock');
    const end = () => { if (inLock && lock) lock.scrollTop = lock.scrollHeight; else window.scrollTo(0, document.documentElement.scrollHeight); };
    end(); await new Promise(r => setTimeout(r, 500)); end();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const R = e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, b: r.bottom, r: r.right }; };
    const a = f.querySelector('a.powered__link'), site = f.querySelector('.powered__site'), by = [...f.querySelectorAll('.powered__by')], rule = f.querySelector('.powered__gem');
    const fr = R(f), ar = R(a);
    const name = e => e ? (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : '') || e.tagName : 'nothing';
    const pts = [['link', ar.x + ar.w / 2, ar.y + ar.h / 2], ...by.map((b, i) => { const r = R(b); return [`words ${i + 1}`, r.x + r.w / 2, r.y + r.h / 2]; })];
    if (rule) { const r = R(rule); pts.push(['hairline', r.x + r.w / 2, r.y + r.h / 2]); }
    const cover = pts.map(([k, x, y]) => { const e = document.elementFromPoint(x, y); return e && f.contains(e) ? '' : `${k}: ${name(e)}`; }).filter(Boolean);
    const box = sel => { const e = document.querySelector(sel); return e && vis(e) && getComputedStyle(e).display !== 'none' ? R(e) : null; };
    const tab = box('#tabbar'), fab = box('#fab-mic');
    const foot = document.querySelector('.wl__foot'); const pinned = foot && vis(foot) && getComputedStyle(foot).position === 'sticky' ? R(foot) : null;
    const meets = (p, q) => !!(p && q && p.x < q.r - 0.5 && q.x < p.r - 0.5 && p.y < q.b - 0.5 && q.y < p.b - 0.5);
    const rel = (a.getAttribute('rel') || '').split(/\s+/);
    return {
      n: shown.length, total: all.length, top: Math.round(fr.y), bottom: Math.round(fr.b), ih: innerHeight,
      inView: fr.y >= -0.5 && fr.b <= innerHeight + 0.5 && fr.h > 20, cover,
      underTab: meets(fr, tab), underFab: meets(ar, fab) || by.some(b => meets(R(b), fab)), underFoot: pinned ? fr.b > pinned.y + 0.5 : false,
      sw: document.documentElement.scrollWidth, iw: innerWidth, lockSpill: lock ? lock.scrollWidth - lock.clientWidth : 0, fitsX: fr.x >= -0.5 && fr.r <= innerWidth + 0.5,
      href: a.getAttribute('href'), target: a.getAttribute('target'), rel: rel.includes('noopener') && rel.includes('noreferrer'), linkH: Math.round(ar.h),
      site: site.textContent, siteTr: site.getAttribute('translate'), siteDir: site.getAttribute('dir'), siteLines: site.getClientRects().length,
      wordsTr: by.some(b => !!b.closest('[translate="no"]')), tag: f.tagName, role: f.getAttribute('role') || '',
      by: by.map(b => b.textContent.trim()), sr: a.querySelector('.sr-only')?.textContent.trim() || '',
      colours: { by: by.map(b => getComputedStyle(b).color), site: getComputedStyle(site).color },
      byX: by.map(b => R(b).x), linkX: ar.x, dir: document.documentElement.dir || 'ltr', lang: document.documentElement.lang,
      mirror: getComputedStyle(f.querySelector('.powered__go')).scale,
      track: by.map(b => parseFloat(getComputedStyle(b).letterSpacing) || 0),
    };
  }, inLock);

  /** WCAG contrast of each text piece of the marked line against the pixels behind it (the text made see-through). */
  const contrast = async (page, colours) => {
    await page.evaluate(() => { const s = document.createElement('style'); s.id = 'qa-ink';
      s.textContent = '[data-qa-f] .powered__line,[data-qa-f] .powered__line *{color:transparent!important;text-decoration:none!important;text-shadow:none!important}[data-qa-f] svg{visibility:hidden!important}';
      document.head.append(s); });
    await page.waitForTimeout(60);
    const parse = c => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
    const out = [];
    try {
      const targets = [...colours.by.map((c, i) => ({ sel: '[data-qa-f] .powered__by', i, c, k: 'Powered by' })), { sel: '[data-qa-f] .powered__site', i: 0, c: colours.site, k: SITE }];
      for (const t of targets) {
        const buf = await page.locator(t.sel).nth(t.i).screenshot({ animations: 'disabled', timeout: 5000 });
        const ratio = await page.evaluate(async ({ b64, fg }) => {
          const blob = await (await fetch('data:image/png;base64,' + b64)).blob(); const bmp = await createImageBitmap(blob);
          const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d'); g.drawImage(bmp, 0, 0);
          const d = g.getImageData(0, 0, bmp.width, bmp.height).data;
          const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
          const L = (r, g2, b) => 0.2126 * lin(r) + 0.7152 * lin(g2) + 0.0722 * lin(b);
          let worst = 99;
          for (let i = 0; i < d.length; i += 4) {
            const r = fg.r * fg.a + d[i] * (1 - fg.a), g2 = fg.g * fg.a + d[i + 1] * (1 - fg.a), b = fg.b * fg.a + d[i + 2] * (1 - fg.a);
            const l1 = L(r, g2, b), l2 = L(d[i], d[i + 1], d[i + 2]);
            const q = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); if (q < worst) worst = q;
          }
          return worst;
        }, { b64: buf.toString('base64'), fg: parse(t.c) });
        out.push({ k: t.k, ratio });
      }
    } finally { await page.evaluate(() => document.getElementById('qa-ink')?.remove()); }
    return out;
  };

  /** the faults of one screen, in words (empty: all good) */
  const faults = (p, { pinnedFoot = false } = {}) => {
    const f = [];
    if (!p || p.n !== 1) { f.push(`${p ? p.n : 0} lines on the screen (${p?.total ?? 0} in the page)`); return f; }
    if (!p.inView) f.push(`not on screen at the end of the scroll (${p.top}–${p.bottom} of ${p.ih})`);
    if (p.cover.length) f.push(`covered: ${p.cover.join(', ')}`);
    if (p.underTab) f.push('under the bottom menu');
    if (p.underFab) f.push('under the floating mic');
    if (p.underFoot || pinnedFoot) f.push('under the pinned Back / Continue');
    if (p.sw > p.iw || p.lockSpill > 0 || !p.fitsX) f.push(`spills sideways (${p.sw} > ${p.iw}${p.lockSpill > 0 ? `, lock +${p.lockSpill}` : ''})`);
    if (p.href !== HREF || p.target !== '_blank' || !p.rel) f.push(`link: ${p.href} target=${p.target} rel ok=${p.rel}`);
    if (p.linkH < 44) f.push(`link ${p.linkH} px tall`);
    if (p.site !== SITE || p.siteTr !== 'no' || p.siteDir !== 'ltr') f.push(`name: "${p.site}" translate=${p.siteTr} dir=${p.siteDir}`);
    if (p.siteLines !== 1) f.push(`the name breaks over ${p.siteLines} lines`);
    if (p.wordsTr) f.push('the words are translate="no" (only the name is)');
    if (p.tag === 'FOOTER' || p.role === 'contentinfo') f.push(`the line is a landmark (<${p.tag.toLowerCase()}${p.role ? ` role="${p.role}"` : ''}>)`);
    return f;
  };
  const lowContrast = cs => cs.filter(c => !(c.ratio >= 4.5)).map(c => `${c.k} ${c.ratio.toFixed(2)}:1`);

  /* ---------- F1 · every route, 360 / 390 / 1440, Night and Day */
  {
    const where = 'footer · every screen';
    console.log(`\n# ${where} (${ROUTES.length} routes + ${EXTRA.length} re-rendered screens × ${WIDTHS.length} widths × Night and Day)`);
    const jobs = [];
    for (const w of WIDTHS) for (const theme of THEMES) for (const route of [...ROUTES, ...EXTRA]) jobs.push({ w, theme, route });
    const res = await pool(jobs.map(j => async () => {
      const { ctx, page, drain } = await open(j.w, { theme: j.theme });
      try {
        await page.goto(url(j.route), { waitUntil: 'networkidle' }); await viewReady(page, j.route.split('?')[0]); await settle(page);
        const p = await probe(page);
        const cs = p.n === 1 ? await contrast(page, p.colours) : [];
        return { ...j, p, f: faults(p), low: lowContrast(cs), worst: cs.length ? Math.min(...cs.map(c => c.ratio)) : 0, caught: drain() };
      } catch (e) { return { ...j, f: [e.message.split('\n')[0]], low: [], worst: 0, caught: drain() }; } finally { await ctx.close(); }
    }), 4);
    for (const w of WIDTHS) for (const theme of THEMES) {
      const mine = res.filter(r => r.w === w && r.theme === theme), at = `${where} ${label(w, theme)}`;
      const bad = mine.filter(r => r.f.length).map(r => `#${r.route}: ${r.f.join('; ')}`);
      check(!bad.length, at, bad.length ? `${bad.length} of ${mine.length}: ${bad.slice(0, 5).join(' | ')}`
        : `all ${mine.length} screens: one line at the very end, on screen and uncovered${w < 1024 ? ' (above the bottom menu and the mic)' : ''}, nothing sideways, the link to ${HREF} in a new tab (noopener noreferrer), "${SITE}" untranslated on one line`);
      const low = mine.filter(r => r.low.length).map(r => `#${r.route}: ${r.low.join(', ')}`);
      check(!low.length, at, low.length ? `below AA: ${low.slice(0, 5).join(' | ')}` : `contrast AA on every screen (the lowest ${Math.min(...mine.map(r => r.worst || 99)).toFixed(2)}:1, measured on the pixels behind the text)`);
      const noisy = mine.filter(r => r.caught.length).map(r => `#${r.route}: ${[...new Set(r.caught)].join(' | ')}`);
      check(!noisy.length, at, noisy.length ? `console / network: ${noisy.slice(0, 3).join(' || ')}` : 'console clean on every screen');
    }
  }

  /* ---------- F2 · every Welcome panel */
  {
    const where = 'footer · Welcome';
    console.log(`\n# ${where} (every panel of the business path, the CRM path and "Open another account" × ${WIDTHS.length} widths × Night and Day)`);
    const shown = (page, name, timeout = 8000) => page.waitForSelector(`.wl__panel[data-panel="${name}"]:not([hidden])`, { timeout }).then(() => true, () => false);
    const pick = async (page, id) => {
      const el = await page.$(`.wl-heard__o[data-heard="${id}"] .wl-heard__t`);
      await el.evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(120);
      const b = await el.boundingBox(); await page.mouse.click(b.x + Math.min(12, b.width / 2), b.y + b.height / 2); await page.waitForTimeout(80);
    };
    const passFive = async page => {
      const card = await page.waitForSelector('.wl__panel[data-panel="plan"]:not([hidden]) form.ask [data-ask-go], .wl__panel[data-panel="plan"]:not([hidden]) .wl-act', { timeout: 15000 }).catch(() => null);
      if (card && await card.evaluate(e => e.matches('[data-ask-go]'))) await card.click();
      await page.waitForSelector('.wl__panel[data-panel="plan"]:not([hidden]) .wl-act', { timeout: 15000 });
    };
    const walk = async (w, theme, kind) => {
      const { ctx, page, drain } = await open(w, { theme, first: true });
      const seen = [];
      const at = async name => {
        const ok = await shown(page, name); await page.waitForTimeout(450);
        if (!ok) { seen.push({ name, f: [`the "${name}" panel did not show`], low: [] }); return false; }
        const p = await probe(page);
        const slot = await page.evaluate(() => { const s = document.querySelector('[data-powered-slot]'), foot = document.querySelector('.wl__foot');
          const pinned = getComputedStyle(foot).position === 'sticky'; return { pinned, before: s?.nextElementSibling === foot, after: foot.nextElementSibling === s, inSlot: !!s?.querySelector('[data-powered]') }; });
        const f = faults(p);
        if (!slot.inSlot) f.push('not in Welcome\'s place for it');
        else if (slot.pinned ? !slot.before : !slot.after) f.push(slot.pinned ? 'Back / Continue are pinned but the line is not just above them' : 'Back / Continue sit in the flow but the line is not after them');
        const cs = p.n === 1 ? await contrast(page, p.colours) : [];
        seen.push({ name, f, low: lowContrast(cs), pinned: slot.pinned, worst: cs.length ? Math.min(...cs.map(c => c.ratio)) : 0 });
        return true;
      };
      try {
        if (kind === 'acct') {
          await page.goto(url('welcome?account=new'), { waitUntil: 'networkidle' }); await viewReady(page, 'welcome'); await at('acct');
        } else {
          await page.goto(url('welcome'), { waitUntil: 'networkidle' }); await viewReady(page, 'welcome'); await at('hello');
          await page.click('.wl__next'); await at('where');
          if (kind === 'business') {
            await page.click('.wl-path[data-path="have"]'); await at('tell');
            await page.fill('#wl-does', 'Fresh juice and smoothies from my stall in the market'); await page.fill('#wl-name', 'QA Footer Juice Stall');
            await page.click('.wl__next');
            await page.waitForFunction(() => !!document.querySelector('[data-read] .wl-read__summary'), null, { timeout: 15000 }); await at('read');
            await page.click('.wl__next'); await passFive(page); await at('plan');
            await page.click('.wl__next'); await at('here');
            await page.click('.wl__next'); await at('heard');
            await pick(page, 'google'); await page.click('.wl__next'); await at('pin');
          } else {
            await page.click('.wl-path[data-path="crm"]'); await at('company');
            await page.fill('#wl-co', 'QA Footer Traders Ltd'); await page.click('.wl__next'); await at('owner');
            await page.fill('#wl-crm-name', 'Dana Brown'); await page.fill('#wl-crm-email', 'dana@qa-footer.example'); await page.click('.wl__next'); await at('depts');
            await page.click('[data-dkey="Sales"]'); await page.click('.wl__next');
            await page.waitForSelector('[data-panel="seats"]:not([hidden]) [data-sn]'); await at('seats');
            await page.click('.wl__next'); await page.waitForSelector('[data-panel="enterprise"]:not([hidden]) .wl-ent__sum'); await at('enterprise');
            await page.click('.wl__next'); await at('heard');
            await pick(page, 'google'); await page.click('.wl__next'); await at('password');
          }
        }
      } catch (e) { seen.push({ name: '(walk)', f: [e.message.split('\n')[0]], low: [] }); }
      const caught = drain(); await ctx.close();
      return { w, theme, kind, seen, caught };
    };
    const jobs = [];
    for (const w of WIDTHS) for (const theme of THEMES) for (const kind of ['business', 'crm', 'acct']) jobs.push(() => walk(w, theme, kind));
    const res = await pool(jobs, 3);
    for (const w of WIDTHS) for (const theme of THEMES) {
      const mine = res.filter(r => r.w === w && r.theme === theme), at = `${where} ${label(w, theme)}`;
      const panels = mine.flatMap(r => r.seen.map(s => ({ ...s, kind: r.kind })));
      const bad = panels.filter(s => s.f.length).map(s => `${s.kind} ${s.name}: ${s.f.join('; ')}`);
      const pinnedOnes = panels.filter(s => s.pinned).map(s => s.name);
      check(!bad.length && panels.length >= 16, at, bad.length ? `${bad.length} of ${panels.length} panels: ${bad.slice(0, 5).join(' | ')}`
        : `all ${panels.length} panels (${[...new Set(panels.map(s => s.name))].join(', ')}): one line at the end, uncovered, ${pinnedOnes.length ? `just above the pinned Back / Continue (${[...new Set(pinnedOnes)].join(', ')})` : 'after Back / Continue in the flow'}, the link and the name as they should be`);
      const low = panels.filter(s => s.low.length).map(s => `${s.kind} ${s.name}: ${s.low.join(', ')}`);
      check(!low.length, at, low.length ? `below AA: ${low.slice(0, 5).join(' | ')}` : `contrast AA on every panel (the lowest ${Math.min(...panels.map(s => s.worst || 99)).toFixed(2)}:1)`);
      const noisy = mine.filter(r => r.caught.length).map(r => `${r.kind}: ${[...new Set(r.caught)].join(' | ')}`);
      check(!noisy.length, at, noisy.length ? `console / network: ${noisy.slice(0, 3).join(' || ')}` : 'console clean');
    }
  }

  /* ---------- F3 · the PIN lock and the password lock */
  {
    const where = 'footer · the locks';
    console.log(`\n# ${where} (the app PIN and the password × ${WIDTHS.length} widths × Night and Day)`);
    const newSession = page => page.evaluate(() => ['mc-pin-open', 'mc-pin-bg', 'mc-pw-open', 'mc-pw-bg', 'mc-unlocked'].forEach(k => sessionStorage.removeItem(k)))
      .then(() => page.reload({ waitUntil: 'networkidle' }));
    const one = async (w, theme, kind, { lang = '', slow = 0 } = {}) => {
      const { ctx, page, drain } = await open(w, { theme, lang, pin: kind === 'pin' ? pinRecord(PIN, { email: EMAIL }) : '' });
      if (slow) await slowDict(ctx, slow);
      try {
        await page.goto(url('home'), { waitUntil: 'networkidle' });
        if (kind === 'password') {
          await viewReady(page, 'home');
          const stored = await page.evaluate(async ({ pw, email }) => { const p = await import('/js/password.js'); const prep = await p.prepare(pw); return p.store(prep, { email }); }, { pw: PW, email: EMAIL });
          if (!stored) return { w, theme, kind, f: ['the password could not be kept'], low: [], caught: drain() };
          await newSession(page);
        }
        const sel = kind === 'pin' ? '#lock .pin' : '#lock.lock--pw .pw__input';
        if (!await page.waitForSelector(sel, { timeout: 10000 }).then(() => true, () => false)) return { w, theme, kind, f: ['the lock did not show'], low: [], caught: drain() };
        await page.evaluate(ms => document.fonts.ready.then(() => new Promise(r => setTimeout(r, ms))), 600 + slow);
        const p = await probe(page, true);
        const f = faults(p);
        const inLock = await page.evaluate(() => !!document.querySelector('#lock [data-qa-f]'));
        if (p.n === 1 && !inLock) f.push('the line shown is not the lock\'s own');
        if (lang && p.n === 1) {
          const e = expect(lang);
          if (p.by.join(' | ') !== e.words.join(' | ')) f.push(`words "${p.by.join(' | ')}", the dictionary says "${e.words.join(' | ')}"`);
          if (p.sr !== e.sr) f.push(`read out "${p.sr}", not "${e.sr}"`);
        }
        // the line is no landmark: a <footer> outside <main> would be the page's "contentinfo" inside the dialog
        const ax = await (await ctx.newCDPSession(page)).send('Accessibility.getFullAXTree');
        const landmarks = ax.nodes.filter(n => !n.ignored && n.role?.value === 'contentinfo').length;
        if (landmarks) f.push(`${landmarks} "contentinfo" landmark(s) while the lock is up`);
        const cs = p.n === 1 ? await contrast(page, p.colours) : [];
        // the focus trap: Tab reaches the link and stays inside the lock
        let reached = false, escaped = false;
        for (let i = 0; i < 24 && !reached; i++) {
          await page.keyboard.press('Tab');
          const s = await page.evaluate(() => ({ site: !!document.activeElement?.matches('#lock .powered__link'), inside: !!document.activeElement?.closest('#lock') }));
          reached = s.site; if (!s.inside) escaped = true;
        }
        await page.keyboard.press('Tab');
        const after = await page.evaluate(() => !!document.activeElement?.closest('#lock') && !document.activeElement.matches('.powered__link'));
        if (!reached) f.push('Tab never reaches the link');
        if (escaped || !after) f.push('Tab leaves the lock');
        return { w, theme, kind, lang, f, by: p.by, low: lowContrast(cs), worst: cs.length ? Math.min(...cs.map(c => c.ratio)) : 0, caught: drain() };
      } catch (e) { return { w, theme, kind, lang, f: [e.message.split('\n')[0]], low: [], caught: drain() }; } finally { await ctx.close(); }
    };
    const jobs = [];
    for (const w of WIDTHS) for (const theme of THEMES) for (const kind of ['pin', 'password']) jobs.push(() => one(w, theme, kind));
    const res = await pool(jobs, 3);
    for (const w of WIDTHS) for (const theme of THEMES) {
      const mine = res.filter(r => r.w === w && r.theme === theme), at = `${where} ${label(w, theme)}`;
      const bad = mine.filter(r => r.f.length).map(r => `${r.kind}: ${r.f.join('; ')}`);
      check(!bad.length, at, bad.length ? bad.join(' | ') : 'the PIN lock and the password lock: one line at the foot of the lock (none from the app behind it), on screen at the end, uncovered, nothing sideways, Tab reaches the link and stays in the lock');
      const low = mine.filter(r => r.low.length).map(r => `${r.kind}: ${r.low.join(', ')}`);
      check(!low.length, at, low.length ? `below AA: ${low.join(' | ')}` : `contrast AA on both locks (the lowest ${Math.min(...mine.map(r => r.worst || 99)).toFixed(2)}:1)`);
      const noisy = mine.filter(r => r.caught.length).map(r => `${r.kind}: ${[...new Set(r.caught)].join(' | ')}`);
      check(!noisy.length, at, noisy.length ? `console / network: ${noisy.join(' || ')}` : 'console clean');
    }
    // the locks in another language, the dictionary 1.5 s late: the lock is built at start-up, before the dictionary is in
    // (and its arrival fires no 'mc:lang'), and the line must still end up in the language (review P1, 27 December 2026)
    const langs = await pool([[390, 'night', 'pin', 'es'], [360, 'day', 'pin', 'ar'], [390, 'night', 'password', 'ar'], [768, 'day', 'password', 'es'], [360, 'night', 'pin', 'hi']]
      .map(([w, theme, kind, lang]) => () => one(w, theme, kind, { lang, slow: 1500 })), 3);
    const lbad = langs.filter(r => r.f.length || r.low.length).map(r => `${r.kind} ${r.lang} ${label(r.w, r.theme)}: ${[...r.f, ...r.low].join('; ')}`);
    check(!lbad.length, `${where} · other languages`, lbad.length ? lbad.join(' | ')
      : `with the dictionary 1.5 s late, the lock's line still ends up in the language: ${langs.map(r => `${r.kind} ${r.lang} "${(r.by || []).join(' … ')}"`).join(', ')}; "(opens a new tab)" read out in the language; every other lock check and AA hold`);
    const lnoisy = langs.filter(r => r.caught.length).map(r => `${r.kind} ${r.lang}: ${[...new Set(r.caught)].join(' | ')}`);
    check(!lnoisy.length, `${where} · other languages`, lnoisy.length ? `console / network: ${lnoisy.join(' || ')}` : 'console clean');
  }

  /* ---------- F4 · every language */
  {
    const where = 'footer · languages';
    console.log(`\n# ${where} (English and the 19 at 360 Night; Arabic also at 390 Day, 1440 and on Welcome)`);
    const res = await pool(LANGS.map(lang => async () => {
      const { ctx, page, drain } = await open(360, { lang });
      try {
        await page.goto(url('home'), { waitUntil: 'networkidle' }); await viewReady(page, 'home'); await settle(page);
        const p = await probe(page); const f = faults(p); const e = expect(lang);
        if (p.n === 1) {
          if (p.by.join(' | ') !== e.words.join(' | ')) f.push(`words "${p.by.join(' | ')}", the dictionary says "${e.words.join(' | ')}"`);
          if (lang !== 'en' && p.by.join(' ') === 'Powered by') f.push('"Powered by" left in English');
          if (p.sr !== e.sr) f.push(`read out "${p.sr}", not "${e.sr}"`);
          // joined scripts are never tracked (Arabic letters join, the Devanagari head-stroke runs on; css/base.css)
          if (['ar', 'hi'].includes(lang) && p.track.some(x => Math.abs(x) > 0.01)) f.push(`"Powered by" is letter-spaced (${p.track.join(', ')} px)`);
          if (lang === 'ar') {
            if (p.dir !== 'rtl') f.push('the page is not right to left');
            if (!(p.byX[0] > p.linkX)) f.push('the words are not on the right of the name');
            if (!/^-1\s/.test(p.mirror || '')) f.push(`the arrow is not turned (${p.mirror})`);
          }
        }
        return { lang, f, by: p.by, caught: drain() };
      } catch (err) { return { lang, f: [err.message.split('\n')[0]], caught: drain() }; } finally { await ctx.close(); }
    }), 4);
    const bad = res.filter(r => r.f.length).map(r => `${r.lang}: ${r.f.join('; ')}`);
    check(!bad.length, where, bad.length ? `${bad.length} of ${res.length}: ${bad.slice(0, 6).join(' | ')}`
      : `all ${res.length} languages: "${SITE}" exactly as written, "Powered by" in the language (${res.filter(r => ['es', 'zh', 'hi', 'ar'].includes(r.lang)).map(r => `${r.lang} "${r.by.join(' … ')}"`).join(', ')}), read out "(opens a new tab)" in the language, nothing sideways at 360; Arabic and Hindi words not letter-spaced; Arabic mirrors and keeps the name left to right`);
    const noisy = res.filter(r => r.caught.length).map(r => `${r.lang}: ${[...new Set(r.caught)].join(' | ')}`);
    check(!noisy.length, where, noisy.length ? `console / network: ${noisy.slice(0, 3).join(' || ')}` : 'console clean in every language');

    // Arabic at 390 Day and 1440 Night (every check, contrast too), and a language change on Welcome
    for (const [w, theme] of [[390, 'day'], [1440, 'night']]) {
      const { ctx, page, drain } = await open(w, { theme, lang: 'ar' });
      try {
        await page.goto(url('crm'), { waitUntil: 'networkidle' }); await viewReady(page, 'crm'); await settle(page);
        const p = await probe(page); const f = faults(p); const cs = p.n === 1 ? await contrast(page, p.colours) : [];
        if (p.dir !== 'rtl' || !(p.byX[0] > p.linkX)) f.push('not mirrored');
        check(!f.length && !lowContrast(cs).length, `${where} ar ${label(w, theme)}`, f.length || lowContrast(cs).length ? `#crm in Arabic: ${[...f, ...lowContrast(cs)].join('; ')}`
          : `#crm in Arabic: mirrored ("${p.by.join(' ')}" on the right), "${SITE}" left to right on one line, AA (${Math.min(...cs.map(c => c.ratio)).toFixed(2)}:1)`);
        const caught = drain(); check(!caught.length, `${where} ar ${label(w, theme)}`, caught.length ? `console: ${[...new Set(caught)].join(' | ')}` : 'console clean');
      } finally { await ctx.close(); }
    }
    {
      const { ctx, page, drain } = await open(390, { first: true });
      try {
        await page.goto(url('welcome'), { waitUntil: 'networkidle' }); await viewReady(page, 'welcome'); await settle(page);
        const before = await page.evaluate(() => { window.__wl = document.querySelector('.wl'); return [...document.querySelectorAll('[data-powered] .powered__by')].map(e => e.textContent.trim()).join(' '); });
        await page.evaluate(async () => { const i = await import('/js/i18n.js'); await i.setLang('es'); });
        await page.waitForTimeout(700);
        const es = await page.evaluate(() => ({ same: window.__wl === document.querySelector('.wl'), by: [...document.querySelectorAll('[data-powered] .powered__by')].map(e => e.textContent.trim()).join(' '),
          site: document.querySelector('[data-powered] .powered__site')?.textContent, n: document.querySelectorAll('[data-powered]').length }));
        await page.evaluate(async () => { const i = await import('/js/i18n.js'); await i.setLang('en'); });
        await page.waitForTimeout(500);
        const back = await page.evaluate(() => [...document.querySelectorAll('[data-powered] .powered__by')].map(e => e.textContent.trim()).join(' '));
        const want = expect('es').words.join(' ');
        check(before === 'Powered by' && es.same && es.by === want && es.site === SITE && es.n === 1 && back === 'Powered by', `${where} · a language change`,
          `Welcome stays mounted through a language change and the line follows it: "${before}" → "${es.by}" → "${back}", "${es.site}" kept (${es.same ? 'same screen' : 'remounted'}, ${es.n} line)`);
        const caught = drain(); check(!caught.length, `${where} · a language change`, caught.length ? `console: ${[...new Set(caught)].join(' | ')}` : 'console clean');
      } finally { await ctx.close(); }
    }
    // a first screen whose dictionary takes 1.8 s: the router waits 1.2 s for it, then the screen (and its line) is built in
    // English and the page is translated when the words arrive; the line is said again then (review P1)
    for (const [route, first] of [['home', false], ['welcome', true]]) {
      const { ctx, page, drain } = await open(390, { lang: 'es', first });
      try {
        await slowDict(ctx, 1800);
        await page.goto(url(route), { waitUntil: 'networkidle' }); await viewReady(page, route, 15000);
        await page.waitForFunction(() => document.documentElement.lang === 'es' && !!document.querySelector('#view h1'), null, { timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(1500); await settle(page);
        const p = await probe(page); const f = faults(p); const e = expect('es');
        if (p.n === 1 && p.by.join(' | ') !== e.words.join(' | ')) f.push(`words "${p.by.join(' | ')}", the dictionary says "${e.words.join(' | ')}"`);
        if (p.n === 1 && p.sr !== e.sr) f.push(`read out "${p.sr}", not "${e.sr}"`);
        check(!f.length, `${where} · a slow dictionary`, f.length ? `#${route} in Spanish, the dictionary 1.8 s late: ${f.join('; ')}`
          : `#${route} in Spanish with the dictionary 1.8 s late (past the router's 1.2 s wait): the line says "${p.by.join(' … ')}" and reads out "${p.sr}" once the words are in`);
        const caught = drain(); check(!caught.length, `${where} · a slow dictionary`, caught.length ? `console: ${[...new Set(caught)].join(' | ')}` : 'console clean');
      } catch (err) { problem(`${where} · a slow dictionary`, `#${route}: ${err.message.split('\n')[0]}`); } finally { await ctx.close(); }
    }
  }

  /* ---------- F5 · the link, re-rendered screens, moving between screens */
  {
    const where = 'footer · behaviour';
    console.log(`\n# ${where}`);
    const { ctx, page, drain } = await open(390);
    try {
      await ctx.route(/^https:\/\/stevenscalesolutions\.com\//, r => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Steven Scale Solutions</title><p>stand-in</p>' }));
      await page.goto(url('home'), { waitUntil: 'networkidle' }); await viewReady(page, 'home'); await settle(page);
      await probe(page);
      const [pop] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }), page.click('[data-qa-f] .powered__link')]);
      await pop.waitForLoadState('domcontentloaded').catch(() => {});
      const popInfo = await pop.evaluate(() => ({ opener: window.opener === null, ref: document.referrer })).catch(e => ({ err: e.message }));
      const stayed = await page.evaluate(() => location.hash);
      check(/^https:\/\/stevenscalesolutions\.com\/?$/.test(pop.url()) && popInfo.opener && popInfo.ref === '' && stayed === '#home', where,
        `the name opens ${pop.url()} in a new tab, with no way back to the app (window.opener ${popInfo.opener ? 'null' : 'set'}, referrer "${popInfo.ref}"); the app stays on #home`);
      await pop.close();

      // Run my business re-renders its screen in place: still one line, at the end
      await page.goto(url('run'), { waitUntil: 'networkidle' }); await viewReady(page, 'run'); await settle(page);
      await page.click('.v-run a[href="#run?view=board"]'); await page.waitForTimeout(900); await settle(page);
      const run = await page.evaluate(() => { const v = document.querySelector('#view > .view:not(.view-ghost)'); return { n: document.querySelectorAll('#view [data-powered]').length, last: v?.lastElementChild?.matches('[data-powered]'), board: !!v?.querySelector('.rn--board') }; });
      // and any view that replaces everything in it gets the line back at its end
      const redo = await page.evaluate(async () => { const v = document.querySelector('#view > .view:not(.view-ghost)'); v.innerHTML = '<div class="qa-new">new</div>'; v.append(document.createElement('div'));
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return { n: v.querySelectorAll('[data-powered]').length, last: v.lastElementChild?.matches('[data-powered]') }; });
      check(run.board && run.n === 1 && run.last && redo.n === 1 && redo.last, where, `Run my business → the board (re-rendered in place): ${run.n} line, at the end; a screen that replaces everything in it: ${redo.n} line, back at the end`);

      // moving between screens with the bottom menu: never two
      const counts = [];
      for (const r of ['library', 'tools', 'home', 'create']) {
        await page.click(`#tabbar a[href="#${r}"]`); await viewReady(page, r); await settle(page);
        counts.push(await page.evaluate(() => document.querySelectorAll('#view [data-powered]').length));
      }
      check(counts.every(n => n === 1), where, `the bottom menu through Library, Tools, Home and Create: ${counts.join(', ')} line(s) on each screen once it has settled`);
      const caught = drain(); check(!caught.length, where, caught.length ? `console: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    } catch (e) { problem(where, e.message.split('\n')[0]); } finally { await ctx.close(); }
  }

  /* ---------- F5 · Conroy's question cards and the line above the composer (round 5 B; review P2) */
  {
    const where = 'footer · Conroy question cards';
    console.log(`\n# ${where} (390 × 812, 900 and 1000, a running business, "Text Shanique to come in")`);
    const seen = [];
    for (const h of [812, 900, 1000]) {
      const ctx = await bizContext(browser, 390, 'running'); const page = await ctx.newPage(); const drain = watch(page, base);
      try {
        await page.setViewportSize({ width: 390, height: h });
        await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
        const n0 = await page.$$eval('.v-conroy .cx-msg--conroy:not(.is-thinking)', e => e.length);
        await page.fill('#cx-input', 'Text Shanique to come in'); await page.keyboard.press('Enter');
        await page.waitForFunction(n => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > n && !document.querySelector('.v-conroy .cx-caret'), n0, { timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(1500);
        const m = await page.evaluate(() => {
          const li = [...document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)')].pop();
          const bar = document.querySelector('.v-conroy .cx-bar').getBoundingClientRect(), dock = document.querySelector('.v-conroy .cx-dock').getBoundingClientRect();
          const line = document.querySelector('.v-conroy [data-powered]')?.getBoundingClientRect(), r = li.getBoundingClientRect();
          return { card: !!li.querySelector('form.ask'), top: Math.round(r.top), height: Math.round(r.height), bar: Math.round(bar.bottom), dock: Math.round(dock.top),
            atEnd: innerHeight + scrollY >= document.documentElement.scrollHeight - 2, line: line ? [Math.round(line.top), Math.round(line.bottom)] : null };
        });
        const f = [];
        if (!m.card) f.push('no question card');
        if (m.top < m.bar - 1) f.push(`its top at ${m.top}, under the bar (which ends at ${m.bar})`);
        else if (m.atEnd ? !(m.line && m.line[0] >= m.bar && m.line[1] <= m.dock + 1) : Math.abs(m.top - (m.bar + 8)) > 3) f.push(m.atEnd ? `at the end but the line is not in view (${m.line} between ${m.bar} and ${m.dock})` : `neither at its top (${m.top}, the bar ends at ${m.bar}) nor at the end`);
        seen.push({ h, f, how: m.atEnd ? 'at the end, the line in view' : `at its top (${m.top} px, under the bar at ${m.bar})`, height: m.height, caught: drain() });
      } catch (e) { seen.push({ h, f: [e.message.split('\n')[0]], caught: drain() }); } finally { await ctx.close(); }
    }
    const bad = seen.filter(s => s.f.length).map(s => `390 × ${s.h}: ${s.f.join('; ')}`);
    check(!bad.length, where, bad.length ? bad.join(' | ') : `the ${seen[0].height} px card never opens with its top under the bar: ${seen.map(s => `390 × ${s.h} ${s.how}`).join('; ')}`);
    const noisy = seen.filter(s => s.caught.length).map(s => `390 × ${s.h}: ${[...new Set(s.caught)].join(' | ')}`);
    check(!noisy.length, where, noisy.length ? `console / network: ${noisy.join(' || ')}` : 'console clean');
  }

  /* ---------- F6 · screens only; the 19 translations */
  {
    const where = 'footer · screens only';
    console.log(`\n# ${where}`);
    const js = [];
    const walkDir = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== 'i18n') walkDir(p); } else if (e.name.endsWith('.js')) js.push(p); });
    walkDir(path.join(ROOT, 'js'));
    // real imports only (a static import at the start of a line, or import('…powered.js')), never the module's own usage note
    const importers = js.filter(f => !f.endsWith(`${path.sep}powered.js`) && /^\s*import\s[^;]*?from\s*['"][./]*powered\.js['"]|\bimport\(\s*['"][./]*powered\.js['"]\s*\)/m.test(fs.readFileSync(f, 'utf8'))).map(f => path.relative(ROOT, f)).sort();
    const named = js.filter(f => !f.endsWith('powered.js') && fs.readFileSync(f, 'utf8').includes(SITE)).map(f => path.relative(ROOT, f));
    check(importers.join() === 'js/app.js,js/lock.js' && !named.length, where, importers.join() === 'js/app.js,js/lock.js' && !named.length
      ? 'js/powered.js is used by the shell only (js/app.js after every screen, js/lock.js under every lock): no document, PDF, e-book, email or shared card carries the line'
      : `importers: ${importers.join(', ')}; "${SITE}" also written in ${named.join(', ') || 'nothing else'}`);
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    check(/'js\/powered\.js'/.test(sw), where, 'sw.js caches js/powered.js (the app opens offline with it)');
    const bad = Object.entries(dicts).filter(([, d]) => { const v = d['Powered by {site}'] || ''; return !v.includes('{site}') || v.split('{site}').length !== 2 || EMOJI.test(v) || AI_WORDS.test(v) || /stevenscale/i.test(v); }).map(([c]) => c);
    check(!bad.length, where, bad.length ? `"Powered by {site}" is wrong in ${bad.join(', ')}` : '"Powered by {site}" in all 19 dictionaries: {site} once, no emoji, no word for AI, the name left to the app');
  }
};
