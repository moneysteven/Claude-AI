// tools/qa-money-release.js · the release check of 17 December 2026 (docs/CHANGES-2026-12-16.md): one check per small fix,
// each failing on the build before the fix and passing after. Run through tools/qa.js (node tools/qa.js
// --r2=money-release), which passes its helpers in. CommonJS. (sw.js caching every shared module, R1, is checked in the
// Money flow of tools/qa.js.)
//
//   R2  Conroy's money cards in Arabic: [Confirm], the receipt card's "Then" and the promo card's "Code" are in Arabic
//   R3  Money in Arabic: a stopped payment link's pill says "Stopped" in Arabic (and Ended has a translation too)
//   R4  a receipt PDF in Arabic: the title and "Paid by" are in Arabic ("Receipt for …" and "Cash" were English); the
//       English PDF still says "Receipt for Tasha Reid" and "Cash"
//   R5  Money in Arabic: the full stop of "Whop, Inc." stays beside "Inc" (it showed on the far side, ".Whop, Inc"); the
//       Arabic dictionary puts an invisible left-to-right mark after every "Whop, Inc."
//   R6  Conroy's receipt card in Patois: the "How many" column says "How much" (the page translator took that Patois word
//       for the English key "How much" and made it "How much money"); the column row is marked translate="no"
const zlib = require('zlib');
const PIN = '582039';

function pdfUnesc(s) { return s.replace(/\\([nrtbf()\\]|[0-7]{1,3})/g, (m, c) => ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' }[c] ?? String.fromCharCode(parseInt(c, 8)))); }
/** The Latin text a PDF draws (Tj / TJ strings in its content streams). Arabic glyphs are not read; English words are. */
function pdfText(buf) {
  // a stream starts at "stream" that is not the end of "endstream", and the next search starts after this one's
  // "endstream" (it used to start inside that word, find "stream" there and skip every second stream: page 2 of a
  // two-page PDF went unread)
  const src = buf.toString('latin1'), out = [], re = /(?<!end)stream\r?\n/g;
  for (let m; (m = re.exec(src));) {
    const start = m.index + m[0].length, end = src.indexOf('endstream', start); if (end < 0) break;
    const raw = Buffer.from(src.slice(start, end).replace(/\r?\n$/, ''), 'latin1');
    let s = ''; try { s = zlib.inflateSync(raw).toString('latin1'); } catch (e) { s = raw.toString('latin1'); }
    for (const x of s.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj|\[((?:\\.|[^\]\\])*)\]\s*TJ/g)) {
      out.push(x[1] != null ? pdfUnesc(x[1]) : [...x[2].matchAll(/\(((?:\\.|[^\\)])*)\)/g)].map(y => pdfUnesc(y[1])).join(''));
    }
    re.lastIndex = end + 9;
  }
  return out.join(' ').replace(/\s+/g, ' ');
}

module.exports = async function moneyRelease(h) {
  const { browser, url, check, problem, newContext, watch, viewReady, grab, base } = h;
  const why = e => String(e && e.message || e).split('\n')[0];
  const go = async (page, route) => { await page.goto(url(route), { waitUntil: 'networkidle' }); await viewReady(page, route.split('?')[0]); await page.waitForTimeout(450); };
  const clean = (where, drain) => { const c = drain(); check(!c.length, where, c.length ? `console / network: ${[...new Set(c)].join(' | ')}` : 'console clean'); };
  const langContext = async (w, code) => {
    const ctx = await newContext(browser, w);
    await ctx.addInitScript(c => { try { if (!sessionStorage.getItem('qa-lang')) { localStorage.setItem('mc-lang', JSON.stringify(c)); sessionStorage.setItem('qa-lang', '1'); } } catch (e) {} }, code);
    return ctx;
  };
  const arContext = w => langContext(w, 'ar');
  const tAr = (page, s) => page.evaluate(async k => (await import('/js/i18n.js')).t(k), s);

  /* ================================================================ R2 · Conroy's cards in Arabic */
  {
    const where = 'release R2 Conroy cards @375 (ar)';
    console.log(`\n# ${where}`);
    const ctx = await arContext(375); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await go(page, 'conroy');
      const say = async q => {
        const n = await page.$$eval('.v-conroy .cx-msg--conroy', l => l.length);
        await page.fill('#cx-input', q); await page.keyboard.press('Enter'); await global.passAskSoon(page);   // round 5 B30 to B34: a money card may ask first
        await page.waitForFunction(k => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > k && !document.querySelector('.v-conroy .cx-msg--conroy.is-thinking'), n, { timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(500);
      };
      const card = () => page.evaluate(() => {
        const li = [...document.querySelectorAll('.v-conroy [data-money-card]')].pop(); if (!li) return null;
        return { action: li.dataset.action, confirm: li.querySelector('[data-act="money-confirm"]')?.textContent.trim(),
          labels: [...li.querySelectorAll('label.label')].map(l => l.textContent.trim()) };
      });
      const want = { confirm: await tAr(page, 'Confirm'), then: await tAr(page, 'Then'), code: await tAr(page, 'Code') };
      check(want.confirm !== 'Confirm' && want.then !== 'Then' && want.code !== 'Code', where, `the Arabic dictionary has Confirm "${want.confirm}", Then "${want.then}" and Code "${want.code}"`);
      await say('Send Tasha a receipt for 2 wigs and a cap');
      const rc = await card();
      check(rc && rc.action === 'receipt' && rc.confirm === want.confirm && rc.labels.includes(want.then) && !rc.labels.includes('Then'), where,
        `the receipt card: [${rc?.confirm}], and "${want.then}" among its labels (${rc ? rc.labels.slice(-4).join(' | ') : 'no card'})`);
      await say('Make a promo code for 10% off');
      const pc = await card();
      check(pc && pc.action === 'promo' && pc.confirm === want.confirm && pc.labels.includes(want.code) && !pc.labels.includes('Code'), where,
        `the promo card: [${pc?.confirm}], and "${want.code}" among its labels (${pc ? pc.labels.join(' | ') : 'no card'})`);
      await say('Make a payment link for my braids at US$40');
      const lk = await card();
      check(lk && lk.action === 'link' && lk.confirm === want.confirm, where, `the link card's button is "${lk?.confirm}"`);
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain); await ctx.close();
  }

  /* ================================================================ R3 · a stopped link's pill in Arabic */
  {
    const where = 'release R3 link pills @1440 (ar)';
    console.log(`\n# ${where}`);
    const ctx = await arContext(1440); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await go(page, 'money');
      const made = await page.evaluate(async () => {
        const M = await import('/js/money.js');
        const r = M.makeLink({ title: 'Stop me', priceCents: 1500 }); if (!r.ok) return { err: r.message };
        const s = M.stopLink(r.link.id); return { id: r.link.id, stopped: !!(s && s.ok !== false) };
      });
      await page.evaluate(() => { location.hash = '#home'; }); await viewReady(page, 'home');
      await page.evaluate(() => { location.hash = '#money'; }); await viewReady(page, 'money'); await page.waitForTimeout(500);
      const want = { stopped: await tAr(page, 'Stopped'), ended: await tAr(page, 'Ended') };
      const pill = made.id ? await page.evaluate(id => [...(document.querySelector(`#view [data-link="${id}"]`)?.querySelectorAll('.mo-item__tags .pill') || [])].map(p => p.textContent.trim()), made.id) : [];
      check(made.stopped && want.stopped !== 'Stopped' && want.ended !== 'Ended' && pill.includes(want.stopped) && !pill.includes('Stopped'), where,
        `a stopped link's pills read ${JSON.stringify(pill)} (Stopped is "${want.stopped}", Ended is "${want.ended}")${made.err ? ` · ${made.err}` : ''}`);
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain); await ctx.close();
  }

  /* ================================================================ R4 · the receipt PDF in Arabic and in English */
  for (const lang of ['ar', 'en']) {
    const where = `release R4 receipt PDF @1440 (${lang})`;
    console.log(`\n# ${where}`);
    const ctx = lang === 'ar' ? await arContext(1440) : await newContext(browser, 1440); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await go(page, 'invoice?type=receipt&from=money');
      await page.fill('#iv-client', 'Tasha Reid');
      for (let i = await page.$$eval('.iv-line', l => l.length); i < 2; i++) { await page.click('#view [data-add="blank"]'); await page.waitForTimeout(150); }
      await page.fill('#iv-d0', 'Silk press'); await page.fill('#iv-p0', '65');
      await page.fill('#iv-d1', 'Edge control gel'); await page.fill('#iv-p1', '12');
      await page.click('#view [data-paidby="cash"]'); await page.waitForTimeout(700);
      const f = await grab(page, () => page.click('.iv-dl .dl'), where, 'Receipt · PDF', 'pdf');
      if (f) {
        const tx = pdfText(f.buf);
        if (lang === 'ar') {
          check(!/Receipt for/.test(tx) && !/\bCash\b/.test(tx) && /Tasha Reid/.test(tx) && /Silk press/.test(tx), where,
            `the Arabic receipt PDF has no English "Receipt for" or "Cash", and keeps the typed "Tasha Reid" and "Silk press" (${tx.slice(0, 160)}…)`);
        } else {
          check(/Receipt for Tasha Reid/.test(tx) && /\bCash\b/.test(tx), where, 'the English receipt PDF still says "Receipt for Tasha Reid" and "Cash"');
        }
      }
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain); await ctx.close();
  }

  /* ================================================================ R5 · "Whop, Inc." keeps its full stop in Arabic */
  {
    const where = 'release R5 Whop, Inc. @768 (ar)';
    console.log(`\n# ${where}`);
    const ctx = await arContext(768); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await go(page, 'money');
      const dict = await page.evaluate(async () => {
        const d = (await import('/js/i18n/ar.js')).default;
        const vals = Object.values(d).filter(v => v.includes('Whop, Inc.'));
        return { n: vals.length, bare: vals.filter(v => /Whop, Inc\.(?!\u200E)/.test(v)).length };
      });
      check(dict.n > 0 && !dict.bare, where, `${dict.n} Arabic strings name "Whop, Inc."; ${dict.bare} without the left-to-right mark after it`);
      // on screen: the full stop's box sits just after the "c" of "Inc", on the same line (not at the far end of "Whop")
      const pos = await page.evaluate(() => {
        const w = document.createTreeWalker(document.querySelector('#view'), NodeFilter.SHOW_TEXT);
        for (let n; (n = w.nextNode());) {
          const i = n.nodeValue.indexOf('Whop, Inc.'); if (i < 0 || !n.parentElement.getClientRects().length) continue;
          const box = k => { const r = document.createRange(); r.setStart(n, k); r.setEnd(n, k + 1); return r.getBoundingClientRect(); };
          const c = box(i + 8), dot = box(i + 9), W = box(i);
          return { cRight: Math.round(c.right), dotLeft: Math.round(dot.left), wLeft: Math.round(W.left), sameLine: Math.abs(c.top - dot.top) < 4, text: n.nodeValue.slice(Math.max(0, i - 12), i + 16) };
        }
        return null;
      });
      check(pos && pos.sameLine && pos.dotLeft >= pos.cRight - 2 && pos.dotLeft - pos.cRight < 12, where,
        pos ? `"Whop, Inc." in Arabic: its full stop starts at x ${pos.dotLeft}; "Inc" ends at x ${pos.cRight} and "Whop" starts at x ${pos.wLeft} (the stop belongs right after "Inc")` : 'no "Whop, Inc." on the Money screen');
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain); await ctx.close();
  }

  /* ================================================================ R6 · the receipt card's columns in Patois */
  {
    const where = 'release R6 Conroy receipt columns @375 (jam)';
    console.log(`\n# ${where}`);
    const ctx = await langContext(375, 'jam'); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await go(page, 'conroy');
      const n = await page.$$eval('.v-conroy .cx-msg--conroy', l => l.length);
      await page.fill('#cx-input', 'Send Tasha a receipt for 2 wigs and a cap'); await page.keyboard.press('Enter'); await global.passAskSoon(page);   // round 5 B30 to B34: a money card may ask first
      await page.waitForFunction(k => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > k && !document.querySelector('.v-conroy .cx-msg--conroy.is-thinking'), n, { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(600);
      const want = await page.evaluate(async () => { const { t } = await import('/js/i18n.js'); return [t('What'), t('How many'), t('Price each')]; });
      const cols = await page.evaluate(() => { const r = [...document.querySelectorAll('.v-conroy [data-money-card] .cx-money__cols')].pop();
        return r ? [...r.children].map(s => s.firstChild?.nodeValue?.trim() || s.textContent.trim()) : null; });
      check(cols && cols[0] === want[0] && cols[1] === want[1] && cols[2].startsWith(want[2]) && !cols.some(c => /How much money/.test(c)), where,
        `the receipt card's columns read ${JSON.stringify(cols)} (want ${JSON.stringify(want)})`);
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain); await ctx.close();
  }
};
