// tools/qa-money-fix2.js · fix batch 2 (16 December 2026 review, U6-U17): one check per finding, each failing on the build
// before the fix (the review's screenshots in scratchpad money/review) and passing after. Run through tools/qa.js
// (node tools/qa.js --r2=money-fix2), which passes its helpers in. CommonJS.
//
//   U6   phones and tablets (375, 768): "How payments work" sits right under the quick actions (it opens there); 5
//        customers, then "Show all"
//        laptops: it stays the open side card beside the tabs
//   U7   Arabic: a typed name ending in a full stop keeps the stop at its end (Money, today's receipts, Quotes & Invoices,
//        Conroy's receipt card, Storefront's sales); a link title ending in one too, in its row and as the title of its
//        Sales, More, Share and QR sheets
//   U8   Get paid with Whop: no "including to Jamaican bank accounts"; a separate "Coming when Whop allows it" row
//   U9   a business without Whop set up sees "Set up Whop first" in place of Withdraw (its button opens Get paid);
//        with US$0 Withdraw is off and says "Nothing to withdraw yet."; money.withdraw() refuses without Whop
//   U10  Instant payout is "Coming when Whop allows it" in Withdraw and in More from Whop (the Waiting on Whop group)
//   U11  Refund: an amount above the sale leaves the button "Refund" and off, and says "You can refund up to US$…"
//   U12  "Make the link" keeps the sheet open on a done step: the link, Copy, WhatsApp, Share, QR, Done
//   U13  More from Whop: an "In Meet Conroy now" row opens the feature itself
//   U14  Receipts for today's sales: each new receipt with WhatsApp, Email and Share; "Save all receipts in one file"
//   U15  after the code, focus lands on "Unlocked…" (not the page body); the next Tab is [Lock now]
//   U16  the Refunds card behind the code lists sales to refund, each with [Refund]
//   U17  Get paid with Whop: "Tick the box above to continue." under the greyed Continue, until the box is ticked
const PIN = '582039';

module.exports = async function moneyFix2(h) {
  const { browser, base, url, check, problem, newContext, bizContext, watch, viewReady, openSheet, closeSheets, typeOnPad } = h;
  const why = e => String(e && e.message || e).split('\n')[0];
  const origin = base.replace(/\/$/, '');
  const M = (page, name, ...a) => page.evaluate(async ([n, args]) => (await import('/js/money.js'))[n](...args), [name, a]);
  const padOpen = page => page.waitForSelector('.sheet-layer.is-open .pin', { timeout: 6000 }).then(() => page.waitForTimeout(450)).then(() => true, () => false);
  const setPin = page => page.evaluate(async p => (await import('/js/pin.js')).set(p, { email: 'qa-owner@example.com' }), PIN);
  const go = async (page, route) => { await page.goto(url(route), { waitUntil: 'networkidle' }); await viewReady(page, route.split('?')[0]); await page.waitForTimeout(450); };
  const hashGo = async (page, route) => { await page.evaluate(r => { location.hash = r; }, route); await viewReady(page, route.split('?')[0]); await page.waitForTimeout(450); };
  const clean = (where, drain) => { const c = drain(); check(!c.length, where, c.length ? `console / network: ${[...new Set(c)].join(' | ')}` : 'console clean'); };
  const toastsGone = async page => { await page.mouse.move(1, 1); await page.waitForFunction(() => !document.querySelector('#toasts .toast'), null, { timeout: 8000 }).catch(() => {}); };
  const unlockPin = async page => {
    await page.waitForTimeout(250);
    if (!await page.$('.sheet-layer.is-open .pin')) { if (await page.isVisible('#view [data-unlock]').catch(() => false)) await page.click('#view [data-unlock]'); else await page.click('#mo-t-locked'); }
    if (!await padOpen(page)) return false;
    await typeOnPad(page, PIN, '.sheet-layer.is-open');
    return page.waitForSelector('#view [data-mo-balance]', { timeout: 6000 }).then(() => true, () => false);
  };
  // U7: every shown text that is a typed name ending in a full stop ("Monique B.") must keep the stop at its end. For a
  // name in Latin letters that is to the right of its first letter, whatever the page's direction. → the names drawn wrong
  // (rx: another typed text to look for, such as a link title ending in a full stop)
  const badStops = (page, sel, rx = null) => page.evaluate(([s, src]) => {
    const bad = [], seen = [], want = src ? new RegExp(src) : /^[A-Z][A-Za-z'-]+(?: [A-Z][A-Za-z'-]+)* [A-Z]\.$/;
    document.querySelectorAll(s).forEach(root => {
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        const v = n.nodeValue, m = v.trim();
        if (!want.test(m)) continue;
        const i0 = v.indexOf(m), iz = i0 + m.length - 1, r = document.createRange();
        r.setStart(n, i0); r.setEnd(n, i0 + 1); const a = r.getBoundingClientRect();
        r.setStart(n, iz); r.setEnd(n, iz + 1); const z = r.getBoundingClientRect();
        if (!a.width || !z.width) continue;                            // not drawn (a hidden tab or sheet)
        seen.push(m);
        if (z.left < a.left) bad.push(m);
      }
    });
    return { bad: [...new Set(bad)], seen: seen.length };
  }, [sel, rx ? rx.source : null]);

  /* ================================================================ U6 · "How payments work" near the top on phones; 5 customers */
  for (const w of [375, 768, 1440]) {
    const where = `fix U6 How payments work @${w}`;
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, w);
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await go(page, 'money');
      const r = await page.evaluate(() => {
        const how = document.querySelector('#view .mo-how'), tabs = document.querySelector('#view .mo-tabs'), quick = document.querySelector('#view .mo-quick'), main = document.querySelector('#view .mo-main');
        const top = e => Math.round(e.getBoundingClientRect().top + scrollY), list = how?.querySelector('.mo-how__list');
        return { how: top(how), tabs: top(tabs), quickEnd: Math.round(quick.getBoundingClientRect().bottom + scrollY), howLeft: Math.round(how.getBoundingClientRect().left), mainRight: Math.round(main.getBoundingClientRect().right),
          listShown: !!list && list.checkVisibility(), cust: document.querySelectorAll('#view .mo-cust').length,
          all: document.querySelector('#view [data-act="all-customers"]')?.textContent.replace(/\s+/g, ' ').trim() || '', n: 0 };
      });
      r.toggle = await page.evaluate(() => { const t = document.querySelector('#view .mo-how summary, #view .mo-how [aria-expanded]'); return t ? { tab: t.tabIndex, exp: t.matches('summary') ? t.parentElement.open : t.getAttribute('aria-expanded') === 'true' } : null; });
      const custN = (await M(page, 'listCustomers')).length;
      if (w < 1280) {
        check(r.how < r.tabs && r.how - r.quickEnd < 80, where, `"How payments work" sits right under the quick actions (y ${r.how}; quick actions end at ${r.quickEnd}; tabs at ${r.tabs})`);
        check(r.toggle && !r.toggle.exp && !r.listShown, where, `it is one short row that opens on a tap (${JSON.stringify(r.toggle)})`);
        if (r.toggle) {
          await page.click('#view .mo-how summary, #view .mo-how [aria-expanded]'); await page.waitForTimeout(300);
          const o = await page.evaluate(() => { const l = document.querySelector('#view .mo-how__list'); return { shown: !!l && l.checkVisibility(), text: (l?.innerText || '').replace(/\s+/g, ' ') }; });
          check(o.shown && /3% of each sale/.test(o.text) && !/8%/.test(o.text) && /US\$9/.test(o.text), where, `opened, it explains the 3% fee and US$9 ("${o.text.slice(0, 70)}…")`);
          await page.focus('#view .mo-how summary, #view .mo-how [aria-expanded]'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
          check(!await page.evaluate(() => document.querySelector('#view .mo-how__list').checkVisibility()), where, 'Enter on it closes it again (keyboard)');
        }
        check(r.cust === Math.min(5, custN) && (custN <= 5 || /Show all \d+ customers/.test(r.all)), where, `customers: ${r.cust} of ${custN} shown, then [${r.all}]`);
        if (custN > 5) {
          await page.click('#view [data-act="all-customers"]'); await page.waitForTimeout(300);
          check(await page.$$eval('#view .mo-cust', l => l.length) === custN, where, `[Show all customers] shows all ${custN}`);
        }
      } else {
        check(r.howLeft >= r.mainRight && r.listShown && (!r.toggle || (r.toggle.exp && r.toggle.tab < 0)), where, `laptop: the open side card beside the tabs (left ${r.howLeft} ≥ ${r.mainRight}; ${JSON.stringify(r.toggle)})`);
      }
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ================================================================ U7 · Arabic: names ending in a full stop */
  {
    const where = 'fix U7 names right to left @375 (ar)';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 375);
    await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('qa-lang')) { localStorage.setItem('mc-lang', JSON.stringify('ar')); sessionStorage.setItem('qa-lang', '1'); } } catch (e) {} });
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await go(page, 'money');
      check(await page.evaluate(() => document.documentElement.dir) === 'rtl', where, 'the page is right to left');
      await page.click('#view [data-act="all-sales"]').catch(() => {}); await page.click('#view [data-act="all-customers"]').catch(() => {}); await page.waitForTimeout(300);
      const a = await badStops(page, '#view');
      check(a.seen >= 5 && !a.bad.length, where, `Money · Get paid: ${a.seen} names, the full stop at the end of each (${a.bad.join(', ') || 'none wrong'})`);
      await page.click('#view .mo-quick [data-act="today"]'); await openSheet(page);
      const b = await badStops(page, '.sheet-layer.is-open');
      check(b.seen >= 3 && !b.bad.length, where, `Receipts for today's sales: ${b.seen} names (${b.bad.join(', ') || 'none wrong'})`);
      await closeSheets(page);
      // a link title typed with a full stop: in the list, and as the title of its Sales, More, Share and QR sheets
      const LT = 'Silk press and trim.', LTX = /^Silk press and trim\.$/;
      const made = await M(page, 'makeLink', { title: LT, priceCents: 2500 });
      if (made && made.ok) {
        await hashGo(page, 'money?tab=more'); await hashGo(page, 'money');
        const row = `#view [data-link="${made.link.id}"]`;
        const l0 = await badStops(page, row, LTX);
        const sheets = [];
        for (const k of ['sales', 'more', 'share', 'qr']) {
          await page.click(`${row} [data-lk="${k}"]`); await openSheet(page); await page.waitForTimeout(250);
          const r = await badStops(page, '.sheet-layer.is-open .sheet__title', LTX);
          sheets.push(`${k}: ${r.seen ? (r.bad.length ? 'wrong' : 'right') : 'not seen'}`);
          await closeSheets(page);
        }
        check(l0.seen >= 1 && !l0.bad.length && sheets.every(x => /right$/.test(x)), where, `the link "${LT}": its row ${l0.seen ? (l0.bad.length ? 'wrong' : 'right') : 'not seen'}; sheet titles ${sheets.join(', ')}`);
      } else problem(where, `could not make a link to test (${JSON.stringify(made)})`);
      // Storefront: the sales list and the share sheet of a product
      await hashGo(page, 'store'); await page.waitForTimeout(400);
      await page.evaluate(() => document.querySelectorAll('#view .st-sale[hidden]').forEach(e => { e.hidden = false; }));
      const sf = await badStops(page, '#view .st-sales__list');
      check(sf.seen >= 5 && !sf.bad.length, where, `Storefront sales: ${sf.seen} names (${sf.bad.join(', ') || 'none wrong'})`);
      await hashGo(page, 'invoice?id=R-0002&from=money'); await page.waitForTimeout(500);
      const c = await badStops(page, '#view');
      check(c.seen >= 2 && !c.bad.length, where, `Quotes & Invoices: ${c.seen} names (${c.bad.join(', ') || 'none wrong'})`);
      // Conroy's receipt card, made for "Monique B."
      await hashGo(page, 'conroy');
      const n = await page.$$eval('.v-conroy .cx-msg--conroy', l => l.length);
      await page.fill('#cx-input', 'Send Tasha a receipt for 2 wigs and a cap'); await page.keyboard.press('Enter'); await global.passAskSoon(page);   // round 5 B30 to B34: a money card may ask first
      await page.waitForFunction(k => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > k && [...document.querySelectorAll('.v-conroy [data-money-card]')].pop()?.dataset.action === 'receipt', n, { timeout: 15000 });
      const li = page.locator('.v-conroy [data-money-card]').last();
      await li.locator('[name="buyer"]').fill('Monique B.');
      await li.locator('[data-line="0"] [name="price"]').fill('25'); await li.locator('[data-line="1"] [name="price"]').fill('8.50');
      await li.locator('[name="paidBy"]').selectOption('cash'); await page.waitForTimeout(150);
      await li.locator('[data-act="money-confirm"]').click(); await page.waitForTimeout(600);
      const d = await badStops(page, '.v-conroy [data-money-card][data-state="done"]');
      check(d.seen >= 1 && !d.bad.length, where, `Conroy's receipt card: ${d.seen} name (${d.bad.join(', ') || 'none wrong'})`);
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ================================================================ U8, U9, U17 · a starter business: Withdraw, Get paid */
  {
    const where = 'fix U8/U9/U17 starter @375';
    console.log(`\n# ${where}`);
    const ctx = await bizContext(browser, 375, 'starting');
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await go(page, 'money');
      const nr = await page.evaluate(async () => { const M = await import('/js/money.js'); return M.whopReady(); });
      await page.click('#mo-t-locked');
      await page.waitForSelector('.sheet-layer.is-open .mo-nocode', { timeout: 6000 }); await page.waitForTimeout(400);
      await page.click('.sheet-layer.is-open [data-none]');
      await page.waitForSelector('#view [data-mo-payouts]', { timeout: 6000 });
      const p0 = await page.evaluate(() => { const c = document.querySelector('#view [data-mo-payouts]'), wd = c.querySelector('[data-act="withdraw"]');
        return { wd: wd ? (wd.disabled ? 'off' : 'on') : 'none', text: c.innerText.replace(/\s+/g, ' '), setup: !!c.querySelector('[data-act="setup"]') }; });
      const api = await M(page, 'withdraw', { amountCents: 100 });
      check(!nr && p0.wd !== 'on' && /Set up Whop first/.test(p0.text) && p0.setup, where, `U9 · Whop not set up: no Withdraw (${p0.wd}); "Set up Whop first…" with [Get paid with Whop]`);
      check(!api.ok && api.error === 'not-ready', where, `U9 · money.withdraw() refuses before Whop is set up (${JSON.stringify(api)})`);
      if (p0.setup) {
        await page.click('#view [data-mo-payouts] [data-act="setup"]');
        const fn = await page.waitForSelector('.sheet-layer.is-open .mo-fraudnote', { timeout: 6000 }).then(() => true, () => false);
        check(fn, where, 'U9 · its button opens the Whop set-up (the fraud notice first)');
        if (fn) { await page.waitForTimeout(400); await page.click('.sheet-layer.is-open .mo-fraudnote [data-agree]'); }
      } else {
        await page.evaluate(() => { import('/js/money.js').then(M => M.openGetPaid()); });
        if (await page.waitForSelector('.sheet-layer.is-open .mo-fraudnote', { timeout: 6000 }).then(() => true, () => false)) { await page.waitForTimeout(400); await page.click('.sheet-layer.is-open .mo-fraudnote [data-agree]'); }
      }
      await page.waitForSelector('.sheet-layer.is-open .mo-gp', { timeout: 6000 }); await page.waitForTimeout(450);
      const gp = await page.evaluate(() => { const s = document.querySelector('.sheet-layer.is-open .mo-gp'), go = s.querySelector('[data-continue]'), ids = (go.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
        const hint = ids.map(i => document.getElementById(i)).find(e => e && /Tick the box above to continue/.test(e.textContent));
        return { text: s.textContent.replace(/\s+/g, ' '), off: go.disabled, hint: !!hint && hint.checkVisibility(),
          soon: [...s.querySelectorAll('.mo-soonrow, .mo-soon li')].map(e => e.textContent.replace(/\s+/g, ' ').trim()) }; });
      check(!/including to Jamaican bank accounts/.test(gp.text) && gp.soon.some(x => /Payouts to Jamaican bank accounts/.test(x) && /Coming when Whop allows it/.test(x)), where,
        `U8 · no "including to Jamaican bank accounts" as fact; its own row: ${JSON.stringify(gp.soon)}`);
      check(gp.off && gp.hint, where, 'U17 · Continue is greyed with "Tick the box above to continue." under it (aria-describedby)');
      await page.click('.sheet-layer.is-open .mo-gp .mo-getpaid__agree');
      const gp2 = await page.evaluate(() => { const go = document.querySelector('.sheet-layer.is-open .mo-gp [data-continue]'); const hint = [...document.querySelectorAll('.sheet-layer.is-open .mo-gp *')].find(e => e.children.length === 0 && /Tick the box above to continue/.test(e.textContent));
        return { on: !go.disabled, hint: !!hint && hint.checkVisibility() }; });
      check(gp2.on && !gp2.hint, where, `U17 · ticked: Continue is on and the hint is gone (${JSON.stringify(gp2)})`);
      await page.click('.sheet-layer.is-open .mo-gp [data-continue]'); await page.waitForTimeout(600);
      await toastsGone(page);
      const p1 = await page.evaluate(() => { const c = document.querySelector('#view [data-mo-payouts]'), wd = c?.querySelector('[data-act="withdraw"]'), ids = (wd?.getAttribute('aria-describedby') || '').split(/\s+/);
        return { wd: wd ? (wd.disabled ? 'off' : 'on') : 'none', why: ids.map(i => document.getElementById(i)?.textContent.trim() || '').join(' '), setup: !!c?.querySelector('[data-act="setup"]') }; });
      check(p1.wd === 'off' && /Nothing to withdraw yet\./.test(p1.why) && !p1.setup, where, `U9 · set up, US$0: Withdraw is off and says why ("${p1.why}")`);
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ================================================================ U10, U11, U13, U14, U16 · the sample salon @375 */
  {
    const where = 'fix U10/U11/U13/U14/U16 @375';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 375);
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    const page = await ctx.newPage(); const drain = watch(page, base);
    // each part on its own, so one finding that fails never hides the next
    const part = async (name, fn) => { try { await fn(); } catch (e) { problem(where, `${name}: could not finish: ${why(e)}`); } await closeSheets(page); };
    let ip = null;
    await part('U13', async () => {
      await go(page, 'money?tab=more');
      // U10 · Instant payout in More from Whop (compared with the Withdraw sheet below)
      ip = await page.evaluate(() => { const b = [...document.querySelectorAll('#view [data-more]')].find(x => /Instant payout/.test(x.textContent));
        return b ? { group: b.closest('section')?.querySelector('h2')?.id || '', pill: b.querySelector('.pill')?.textContent.trim() || '' } : null; });
      // U13 · "In Meet Conroy now" rows open the feature
      await page.click('#view [data-more="now:0"]'); await page.waitForTimeout(600);
      const u13a = await page.evaluate(() => ({ maker: !!document.querySelector('.sheet-layer.is-open .mo-lk'), info: /You can do this in Money now/.test(document.querySelector('.sheet-layer.is-open')?.textContent || '') }));
      check(u13a.maker && !u13a.info, where, `U13 · "Payment links" (In Meet Conroy now) opens the link maker (${JSON.stringify(u13a)})`);
      await closeSheets(page);
      await page.click('#view [data-more="now:11"]'); await page.waitForTimeout(700);
      const u13b = await page.evaluate(() => { const hh = document.getElementById('mo-cu-h'), r = hh?.getBoundingClientRect();
        return { tab: document.querySelector('#view [role="tab"][aria-selected="true"]')?.dataset.tab, top: r ? Math.round(r.top) : null, focus: document.activeElement === hh, sheet: !!document.querySelector('.sheet-layer.is-open') }; });
      check(u13b.tab === 'paid' && u13b.top != null && u13b.top >= 0 && u13b.top < 400 && u13b.focus && !u13b.sheet, where, `U13 · "Customers" goes to the customers list, its heading in view and focused (${JSON.stringify(u13b)})`);
      await closeSheets(page);
      await setPin(page);
      await page.click('#mo-t-more'); await page.waitForTimeout(300);
      await page.click('#view [data-more="now:7"]');
      const pad = await padOpen(page);
      if (pad) await typeOnPad(page, PIN, '.sheet-layer.is-open');
      await page.waitForTimeout(700);
      const u13c = await page.evaluate(() => { const hh = document.getElementById('mo-card-h'), r = hh?.getBoundingClientRect();
        return { tab: document.querySelector('#view [role="tab"][aria-selected="true"]')?.dataset.tab, top: r ? Math.round(r.top) : null, focus: document.activeElement === hh }; });
      check(pad && u13c.tab === 'locked' && u13c.top != null && u13c.top >= 0 && u13c.top < 500 && u13c.focus, where, `U13 · "Whop card" asks for the code, then shows the card (${JSON.stringify(u13c)})`);
      await closeSheets(page);
      await page.click('#mo-t-more'); await page.waitForTimeout(300);
      await page.click('#view [data-more="wait:0"]'); await openSheet(page);
      check(/Provided by Whop/.test(await page.$eval('.sheet-layer.is-open', e => e.textContent)), where, 'U13 · a "Waiting on Whop" row still explains itself (Provided by Whop)');
    });
    await part('U10', async () => {
      await go(page, 'money'); await setPin(page);
      if (!ip) { await page.click('#mo-t-more'); await page.waitForTimeout(300);
        ip = await page.evaluate(() => { const b = [...document.querySelectorAll('#view [data-more]')].find(x => /Instant payout/.test(x.textContent)); return b ? { group: b.closest('section')?.querySelector('h2')?.id || '', pill: b.querySelector('.pill')?.textContent.trim() || '' } : null; }); }
      await page.click('#mo-t-locked'); await page.waitForTimeout(300);
      if (!await page.$('#view [data-mo-balance]')) await unlockPin(page);
      await page.click('#view [data-act="withdraw"]'); await page.waitForSelector('.sheet-layer.is-open #mo-wd-amt', { timeout: 6000 }); await page.waitForTimeout(400);
      const wdPill = await page.evaluate(() => { const r = [...document.querySelectorAll('.sheet-layer.is-open .mo-soonrow')].find(x => /Instant payout/.test(x.textContent)); return r?.querySelector('.pill')?.textContent.trim() || ''; });
      check(ip && ip.group === 'mo-more-wait' && ip.pill === 'Coming when Whop allows it' && wdPill === ip.pill, where, `U10 · Instant payout: "${wdPill}" in Withdraw, "${ip?.pill}" in More from Whop (${ip?.group})`);
    });
    await part('U16/U11', async () => {
      if (!await page.$('#view [data-mo-balance]')) { await go(page, 'money'); await setPin(page); await page.click('#mo-t-locked'); await unlockPin(page); }
      // U16 · the Refunds card lists sales to refund
      const rf = await page.evaluate(() => { const c = document.querySelector('#view [data-mo-refunds]'); return { n: c ? c.querySelectorAll('[data-sale] [data-sl="refund"]').length : 0, old: /Refund a sale from the sales list under Get paid/.test(c?.textContent || '') }; });
      check(rf.n >= 1 && !rf.old, where, `U16 · the Refunds card lists ${rf.n} sales with [Refund] (no "Refund a sale from the sales list under Get paid")`);
      // U11 · an amount above the sale: the button stays "Refund" and off; plain words say the most
      let sel = '#view [data-mo-refunds] [data-sale] [data-sl="refund"]';
      if (!rf.n) { await page.click('#mo-t-paid'); await page.waitForTimeout(300); sel = '#view #mo-p-paid [data-sale] [data-sl="refund"]'; }
      const id = await page.$eval(sel, e => e.closest('[data-sale]').dataset.sale);
      await page.click(sel);
      const sh = await page.waitForSelector('.sheet-layer.is-open #mo-rf-form', { timeout: 4000 }).then(() => true, () => false);
      if (rf.n) check(sh && !await page.$('.sheet-layer.is-open .pin'), where, 'U16 · [Refund] there opens the refund sheet at once (Money is open)');
      if (!sh) return;
      await page.waitForTimeout(400);
      const sale = (await M(page, 'listSales', { limit: 500 })).find(s => s.id === id);
      const left = sale.totalCents - (sale.refundedCents || 0), most = `US$${(left / 100).toFixed(2)}`, big = String(Math.round(left / 4));   // "500" on a US$20 sale
      await page.click('.sheet-layer.is-open [data-rf="part"]'); await page.fill('#mo-rf-amt', big); await page.waitForTimeout(200);
      const st = () => page.evaluate(() => { const b = document.querySelector('.sheet-layer.is-open [data-go]'); return { label: b.textContent.trim(), off: b.disabled, err: document.getElementById('mo-rf-amt-e').textContent.trim() }; });
      const a = await st();
      check(a.label === 'Refund' && a.off && a.err === `You can refund up to ${most}.`, where, `U11 · ${big} on a ${most} sale: [${a.label}]${a.off ? ' (off)' : ''}, "${a.err}"`);
      await page.fill('#mo-rf-amt', '5'); await page.waitForTimeout(200);
      const b = await st();
      check(b.label === 'Refund US$5.00' && !b.off && !b.err, where, `U11 · 5 → [${b.label}]${b.off ? ' (off)' : ''}${b.err ? `, "${b.err}"` : ', no message'}`);
      // a half-typed "3." is not called wrong while typing; leaving the field says how to write it, and the button stays off
      await page.fill('#mo-rf-amt', '3.'); await page.waitForTimeout(150);
      const h1 = await st();
      await page.keyboard.press('Tab'); await page.waitForTimeout(150);
      const h2 = await st();
      check(h1.label === 'Refund' && h1.off && !h1.err && h2.off && h2.err.length > 10, where, `U11 · "3." while typing: [${h1.label}] off, no message; after leaving the field: "${h2.err}"`);
      await page.fill('#mo-rf-amt', ''); await page.waitForTimeout(150);
      const c = await st();
      check(c.label === 'Refund' && c.off, where, `U11 · empty → [${c.label}]${c.off ? ' (off)' : ''}`);
    });
    await part('U14', async () => {
      await go(page, 'money');
      await page.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(String(u)); return null; }; });
      await page.click('#view .mo-quick [data-act="today"]'); await openSheet(page);
      await page.click('.sheet-layer.is-open [data-td-make]'); await page.waitForTimeout(500);
      const td = await page.evaluate(() => { const d = document.querySelector('.sheet-layer.is-open [data-td-done]');
        const rows = [...d.querySelectorAll('[data-rcpt]')].map(r => ({ id: r.dataset.rcpt, wa: !!r.querySelector('[data-rc="whatsapp"]'), em: !!r.querySelector('[data-rc="email"]'), sh: !!r.querySelector('[data-rc="device"]') }));
        return { rows, made: (d.querySelector('.mo-today__ok')?.textContent.match(/R-\d{4}/g) || []).length, all: (d.querySelector('[data-td-all]') || d.querySelector('.dl'))?.textContent.replace(/\s+/g, ' ').trim() || '' }; });
      check(td.rows.length >= 2 && td.rows.length === td.made && td.rows.every(r => r.wa && r.em && r.sh), where, `U14 · ${td.made} new receipts; ${td.rows.length} listed, each with WhatsApp, Email and Share (${td.rows.map(r => r.id).join(', ')})`);
      check(/^Save all receipts in one file/.test(td.all), where, `U14 · the one-file button says "${td.all}"`);
      if (td.rows.length) {
        await page.click(`.sheet-layer.is-open [data-td-done] [data-rcpt="${td.rows[0].id}"] [data-rc="whatsapp"]`); await page.waitForTimeout(300);
        const wa = await page.evaluate(() => window.__opened[0] || '');
        check(/^https:\/\/wa\.me\//.test(wa) && decodeURIComponent(wa).includes(td.rows[0].id), where, `U14 · its WhatsApp opens wa.me with ${td.rows[0].id} (${wa.slice(0, 40)}…)`);
      }
    });
    clean(where, drain);
    await ctx.close();
  }

  /* ================================================================ U12 · the link maker's done step */
  {
    const where = 'fix U12 link done @375';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 375);
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await go(page, 'money');
      await page.click('#view .mo-quick [data-act="link"]'); await page.waitForSelector('.sheet-layer.is-open .mo-lk', { timeout: 6000 }); await page.waitForTimeout(450);
      await page.fill('#mo-lk-title', 'Coconut hair oil'); await page.fill('#mo-lk-price', '12');
      await page.click('.sheet-layer.is-open [data-make]'); await page.waitForTimeout(700);
      const d = await page.evaluate(() => { const s = [...document.querySelectorAll('.sheet-layer.is-open')].pop(), done = s?.querySelector('[data-lk-done]');
        const wa = done?.querySelector('[data-done="whatsapp"]');
        return { open: !!s, done: !!done, url: done?.querySelector('[data-done-url]')?.textContent.trim() || '', wa: wa?.getAttribute('href') || '',
          btns: done ? ['copy', 'whatsapp', 'share', 'qr'].filter(k => done.querySelector(`[data-done="${k}"]`)) : [], doneBtn: !!s?.querySelector('[data-sheet-close]'),
          focus: !!done && done.contains(document.activeElement), listed: [...document.querySelectorAll('#view .mo-link .mo-item__t')].some(e => e.textContent.trim() === 'Coconut hair oil') }; });
      check(d.open && d.done && /whop\.example\//.test(d.url) && d.btns.length === 4 && d.doneBtn, where, `U12 · after "Make the link" the sheet stays open with the link (${d.url}) and [${d.btns.join('] [')}] [Done]`);
      check(d.focus && d.listed, where, `U12 · focus moves to the done step; the new link is already in the list behind (${JSON.stringify({ focus: d.focus, listed: d.listed })})`);
      check(/^https:\/\/wa\.me\/\?text=/.test(d.wa) && decodeURIComponent(d.wa).includes(d.url), where, 'U12 · WhatsApp opens wa.me with the link in the message');
      if (d.done) {
        await page.click('.sheet-layer.is-open [data-done="copy"]'); await page.waitForTimeout(300);
        const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
        check(clip === `https://${d.url.replace(/^https:\/\//, '')}`, where, `U12 · Copy puts it on the clipboard (${clip})`);
        await toastsGone(page);
        await page.click('.sheet-layer.is-open [data-done="qr"]'); await page.waitForTimeout(600);
        const qr = await page.waitForSelector('.sheet-layer.is-open .mo-qr', { timeout: 5000 }).then(() => true, () => false);
        await page.keyboard.press('Escape'); await page.waitForTimeout(500);
        const back = await page.evaluate(() => !!document.querySelector('.sheet-layer.is-open [data-lk-done]'));
        check(qr && back, where, 'U12 · QR opens the QR code; closing it comes back to the done step');
        await page.click('.sheet-layer.is-open .sheet__foot [data-sheet-close]'); await page.waitForTimeout(600);
        const after = await page.evaluate(() => { const a = document.activeElement;
          return { open: !!document.querySelector('.sheet-layer'), on: a && a !== document.body ? (a.closest('[data-link]') ? 'the new link' : a.dataset.act || a.tagName) : 'BODY',
            mine: !!a?.closest('[data-link]') && [...a.closest('[data-link]').querySelectorAll('.mo-item__t')].some(e => e.textContent.trim() === 'Coconut hair oil') }; });
        check(!after.open && after.on !== 'BODY', where, `U12 · [Done] closes it; focus lands on ${after.on}${after.mine ? ' (Coconut hair oil)' : ''}, not the page body`);
      }
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ================================================================ U15 · focus after the code (keyboard only) @1440 */
  {
    const where = 'fix U15 focus after the code @1440';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 1440);
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await go(page, 'money');
      await setPin(page);
      await page.focus('#mo-t-paid'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(200);    // the Balance and card tab, by arrow
      await page.focus('#view [data-unlock]'); await page.keyboard.press('Enter');
      const pad = await padOpen(page);
      if (pad) await typeOnPad(page, PIN, '.sheet-layer.is-open');
      await page.waitForSelector('#view [data-mo-balance]', { timeout: 6000 }); await page.waitForTimeout(1200);
      const f = await page.evaluate(() => { const a = document.activeElement; return { tag: a?.tagName, cls: a?.className || '', text: (a?.textContent || '').trim().slice(0, 50), inPanel: !!a?.closest('#mo-p-locked') }; });
      check(pad && /mo-open__t/.test(f.cls) && f.inPanel, where, `U15 · after the code, focus is on "${f.text}" (${f.tag}), not the page body`);
      await page.keyboard.press('Tab'); await page.waitForTimeout(150);
      const nx = await page.evaluate(() => document.activeElement?.dataset?.act || document.activeElement?.tagName);
      check(nx === 'lock-now', where, `U15 · the next Tab is [Lock now] (${nx})`);
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain);
    await ctx.close();
  }
};
