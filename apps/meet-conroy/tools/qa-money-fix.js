// tools/qa-money-fix.js · fix batch 1 (16 December 2026 review): one check per finding, each failing on the build before
// the fix (the review's evidence in scratchpad money/attack/out) and passing after. Run through tools/qa.js
// (node tools/qa.js --r2=money-fix), which passes its helpers in. CommonJS.
//
//   F1  Face ID only: the Money sheet has no way in without Face ID (no "Use another way" → "Continue")
//   F2  Money locking (background, 2 minutes idle) closes open sheets that hold figures; a code pad closes on leaving
//   F3  the US$9 rule for promo codes runs both ways: code first then link, off then on, Storefront prices, own businesses
//   F4  one amount reader: a decimal comma is the decimal point ("9,99" is US$9.99), on links, withdraw and refunds
//   F5  "Card through Whop" receipts only from Whop sales; a sale receipt's lines can't be changed
//   F6  wrong-PIN waits are kept when storage is full
//   U1  a card number or CVC typed to Conroy is never kept as a draft
//   U2  Welcome 375 × 812: Night or Day sits above "Get started"; U27 its visible label
//   U3  Home: no quick chip under a visible Conroy button (375, 320)
//   U4  segmented choices centred; U5 10% off for everything leaves out the US$9 items (Money sheet and Conroy)
//   U18 receipt link 44 px; U19 no value-like placeholders; U20 "Pause the link" row; U21 "No invoices waiting.";
//   U22 quick actions start-aligned in every language; U23 short tab names on phones; U25 plain download words;
//   U26 numbered "How payments work"; U28 the receipt card shows its currency, the refund picker groups sales
const PIN = '582039';
// the card numbers these checks type (a 13-digit timestamp elsewhere in storage is not one of them)
const CARD_RUN = /4111[ -]?1111[ -]?1111[ -]?1111|4000[ -]?0000[ -]?0000[ -]?0002/;

module.exports = async function moneyFix(h) {
  const { browser, base, url, check, problem, newContext, bizContext, watch, viewReady, openSheet, closeSheets, typeOnPad } = h;
  const why = e => String(e && e.message || e).split('\n')[0];
  const { bizStore } = require('./fixtures.js');
  const M = (page, name, ...a) => page.evaluate(async ([n, args]) => (await import('/js/money.js'))[n](...args), [name, a]);
  const padOpen = page => page.waitForSelector('.sheet-layer.is-open .pin', { timeout: 6000 }).then(() => page.waitForTimeout(450)).then(() => true, () => false);
  const setPin = page => page.evaluate(async p => (await import('/js/pin.js')).set(p, { email: 'qa-owner@example.com' }), PIN);
  const askUnlock = async page => {
    await page.waitForTimeout(250);
    if (await page.$('.sheet-layer.is-open .pin')) return;
    if (await page.isVisible('#view [data-unlock]').catch(() => false)) await page.click('#view [data-unlock]'); else await page.click('#mo-t-locked');
  };
  const unlockPin = async page => {
    await askUnlock(page);
    if (!await padOpen(page)) return false;
    await typeOnPad(page, PIN, '.sheet-layer.is-open');
    return page.waitForSelector('#view [data-mo-balance]', { timeout: 6000 }).then(() => true, () => false);
  };
  const hide = page => page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  const unhide = page => page.evaluate(() => { delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); });
  const figuresInSheets = page => page.evaluate(() => [...document.querySelectorAll('.sheet-layer')].some(l => /184\.20|4821/.test(l.innerHTML)));
  const go = async (page, route) => { await page.goto(url(route), { waitUntil: 'networkidle' }); await viewReady(page, route.split('?')[0]); await page.waitForTimeout(450); };
  const hashGo = async (page, route) => { await page.evaluate(r => { location.hash = r; }, route); await viewReady(page, route.split('?')[0]); await page.waitForTimeout(450); };
  const clean = (where, drain, skip = null) => { const c = drain().filter(x => !(skip && skip.test(x))); check(!c.length, where, c.length ? `console / network: ${[...new Set(c)].join(' | ')}` : 'console clean'); };

  /* ================================================================ F1 · Face ID is the only lock */
  {
    const where = 'fix F1 Face ID only @375';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 375);
    await ctx.addInitScript(() => { try { localStorage.setItem('mc-unlock', JSON.stringify({ id: 'cred-qa', label: 'Face ID', createdAt: '2026-12-01T10:00:00Z' })); sessionStorage.setItem('mc-unlocked', JSON.stringify(['a-main'])); } catch (e) {} });
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await go(page, 'money');
      const kind = await page.evaluate(async () => (await import('/js/lock.js')).lockKind());
      await askUnlock(page);
      const bio = await page.waitForSelector('.sheet-layer.is-open [data-bio]', { timeout: 6000 }).then(() => true, () => false);
      const ways = await page.evaluate(() => ({ other: !!document.querySelector('.sheet-layer.is-open [data-other]'), cont: !!document.querySelector('.sheet-layer.is-open [data-continue]') }));
      check(kind === 'face' && bio && !ways.other && !ways.cont, where, `Face ID only ("${kind}"): the sheet offers Face ID / fingerprint, with no "Use another way" and no "Continue" (${JSON.stringify(ways)})`);
      await page.waitForTimeout(400);
      await page.click('.sheet-layer.is-open [data-bio]');
      await page.waitForFunction(() => !document.querySelector('.sheet-layer.is-open [data-bio]')?.disabled, null, { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(300);
      const after = await page.evaluate(() => ({ bal: !!document.querySelector('#view [data-mo-balance]'), btn: document.querySelector('.sheet-layer.is-open [data-bio]')?.textContent.trim() || '',
        set: !document.querySelector('.sheet-layer.is-open [data-alt]')?.hidden && !!document.querySelector('.sheet-layer.is-open [data-alt] [data-set]'), cont: !!document.querySelector('.sheet-layer.is-open [data-continue]') }));
      const st = await M(page, 'lockState');
      check(!after.bal && !after.cont && !st.unlocked && /Try again/.test(after.btn), where, `a Face ID that can't pass here leaves Money locked, with [${after.btn}]${after.set ? ' and [Set my app PIN]' : ''} (lockState ${JSON.stringify(st)})`);
      await page.keyboard.press('Escape'); await page.waitForTimeout(500);
      check(!await page.$('#view [data-mo-balance]') && !(await M(page, 'lockState')).unlocked, where, 'closing the sheet leaves it locked: no balance, no card');
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ================================================================ F2 + F4 (screens) · figures in sheets after locking; the decimal comma */
  {
    const where = 'fix F2/F4 sheets @375';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 375);
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.clock.install();
      await go(page, 'money');
      await setPin(page);
      check(await unlockPin(page), where, 'the app PIN opens Money');
      // F2 (a) the Withdraw sheet, then the app goes to the background
      await page.click('#view [data-act="withdraw"]'); await page.waitForSelector('.sheet-layer.is-open #mo-wd-amt', { timeout: 6000 }); await page.waitForTimeout(450);
      await hide(page); await page.waitForTimeout(450);
      const a = { st: await M(page, 'lockState'), fig: await figuresInSheets(page), open: await page.$$eval('.sheet-layer.is-open', l => l.length) };
      check(!a.st.unlocked && !a.fig && !a.open, where, `background with Withdraw open: Money locks and the sheet closes, no US$184.20 left in any sheet (${JSON.stringify(a)})`);
      await unhide(page); await closeSheets(page);
      check(await unlockPin(page), where, 'unlocked again');
      // F2 (b) Card details, then 2 minutes untouched
      await page.click('#view [data-act="card-details"]'); await openSheet(page);
      await page.clock.runFor(121000); await page.waitForTimeout(450);
      const b = { st: await M(page, 'lockState'), fig: await figuresInSheets(page), open: await page.$$eval('.sheet-layer.is-open', l => l.length) };
      check(!b.st.unlocked && !b.fig && !b.open, where, `2 minutes untouched with Card details open: it closes, no •••• 4821 left (${JSON.stringify(b)})`);
      await closeSheets(page);
      // F4 · Withdraw "1,50" reads US$1.50 on the button and goes through; "2,00" is two dollars
      check(await unlockPin(page), where, 'unlocked again');
      await page.click('#view [data-act="withdraw"]'); await page.waitForSelector('.sheet-layer.is-open #mo-wd-amt', { timeout: 6000 }); await page.waitForTimeout(450);
      await page.fill('#mo-wd-amt', '1,50'); await page.waitForTimeout(150);
      const wd = await page.$eval('.sheet-layer.is-open [data-wd-go]', e => e.textContent.trim());
      await page.fill('#mo-wd-amt', '1.234'); await page.click('.sheet-layer.is-open [data-wd-go]'); await page.waitForTimeout(250);
      const wdBad = await page.$eval('#mo-wd-e', e => e.textContent.trim()).catch(() => '');
      await page.fill('#mo-wd-amt', '2,00'); await page.click('.sheet-layer.is-open [data-wd-go]'); await page.waitForTimeout(500);
      const wdOk = !await page.$('.sheet-layer.is-open #mo-wd-amt');
      check(/Withdraw US\$1\.50/.test(wd) && /Use a dot for cents/.test(wdBad) && wdOk, where, `Withdraw: "1,50" → [${wd}]; "1.234" → "${wdBad}"; "2,00" goes through as US$2.00`);
      await closeSheets(page);
      // F4 · a part refund of "4,5" on a US$20 sale is US$4.50
      await page.click('#mo-t-paid'); await page.waitForTimeout(300);
      const sale = await page.$$eval('#view [data-sale] [data-sl="refund"]', bs => (bs.length ? bs[0].closest('[data-sale]').dataset.sale : ''));
      await page.click(`#view [data-sale="${sale}"] [data-sl="refund"]`);
      if (await page.waitForSelector('.sheet-layer.is-open .pin', { timeout: 1500 }).then(() => true, () => false)) { await page.waitForTimeout(400); await typeOnPad(page, PIN, '.sheet-layer.is-open'); }
      await page.waitForSelector('.sheet-layer.is-open #mo-rf-amt', { state: 'attached', timeout: 6000 }); await page.waitForTimeout(450);
      await page.click('.sheet-layer.is-open [data-rf="part"]'); await page.fill('#mo-rf-amt', '4,5'); await page.waitForTimeout(250);
      const rf = await page.$eval('.sheet-layer.is-open [data-go]', e => e.textContent.trim());
      check(/US\$4\.50/.test(rf), where, `Refund part "4,5" → [${rf}]`);
      await closeSheets(page);
      // F2 (c) a code pad Conroy opened closes when the person leaves Conroy
      await M(page, 'lockMoney', 'manual');
      await hashGo(page, 'conroy');
      await page.fill('#cx-input', "What's my balance?"); await page.keyboard.press('Enter'); await global.passAskSoon(page);   // round 5 B30 to B34: a money card may ask first
      await page.waitForSelector('.v-conroy [data-money-card] [data-act="money-unlock"]', { timeout: 10000 }).catch(() => {});
      await page.locator('.v-conroy [data-money-card]').last().locator('[data-act="money-unlock"]').click().catch(() => {});
      const pad = await padOpen(page);
      await hashGo(page, 'home'); await page.waitForTimeout(500);
      check(pad && !await page.$('.sheet-layer.is-open .pin'), where, `Conroy's code pad (${pad ? 'opened' : 'did not open'}) closes on leaving for Home`);
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ================================================================ F3 + F4 (rules) · own business, Whop set up */
  {
    const where = 'fix F3 US$9 rule @1440 (own business)';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 1440);
    await ctx.addInitScript(v => {
      try { if (!sessionStorage.getItem('qa-fix-biz')) { localStorage.setItem('mc-businesses', v); localStorage.setItem('mc-whop-ok-b-fixture-running', JSON.stringify({ notice: 1, agreed: 1, at: '2026-12-16T10:00:00Z' }));
        localStorage.setItem('mc-store-products-b-fixture-running', JSON.stringify([{ id: 'p1', title: 'Patty recipe e-book', price: 9, status: 'live', file: { name: 'book.pdf' } }])); sessionStorage.setItem('qa-fix-biz', '1'); } } catch (e) {}
    }, bizStore('running'));
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await go(page, 'money');
      const r = await page.evaluate(async () => {
        const m = await import('/js/money.js'), A = await import('/js/amount.js').catch(() => null), C = await import('/js/conroy-money.js');
        const out = { own: !m.isSampleBiz(), half: m.makePromo({ code: 'HALFOFF', percentOff: 50 }).error, minus: m.makePromo({ code: 'MINUS50', amountOffCents: 5000 }).error };
        localStorage.setItem('mc-store-products-b-fixture-running', '[]');                     // no products, no links
        out.big = m.makePromo({ code: 'BIGDEAL', percentOff: 90 }).ok;
        const l = m.makeLink({ title: 'Lunch box', priceCents: 900 });
        out.link = l.ok; out.leftOutOf = l.leftOutOf || [];
        const big = m.listPromos().find(p => p.code === 'BIGDEAL');
        out.bigLeaves = !!(big && l.link && (big.leaveOut || []).includes(l.link.id));
        const off = m.setPromoActive('BIGDEAL', false), on = m.setPromoActive('BIGDEAL', true); out.off = !!(off && off.ok); out.on = !!(on && on.ok);
        const p2 = m.makeLink({ title: 'Patty box', priceCents: 2000 });
        out.scoped = m.makePromo({ code: 'SCOPE50', percentOff: 50, appliesTo: p2.link.id }).ok;
        out.clash = m.promoClash ? m.promoClash({ items: [{ id: p2.link.id, title: 'Patty box', priceCents: 1500 }] }) : null;
        // F4 · the one amount reader, everywhere
        out.amt = ['9,99', '1,50', '1,234.50', '1.234,50', '12.5', '1.234', '1,2345'].map(x => { const a = A ? A.parseAmount(x) : m.checkPrice(x); return a.ok ? a.cents : a.error; });
        out.price = m.checkPrice('9,99').cents; out.conroy = C.centsOf('9,99');
        return out;
      });
      check(r.own && r.half === 'below-min' && r.minus === 'below-min', where, `with a US$9 Storefront e-book on an own business: 50% off and US$50 off are refused (${r.half}, ${r.minus})`);
      check(r.big && r.link && r.leftOutOf.join() === 'BIGDEAL' && r.bigLeaves, where, `code first (BIGDEAL 90%), then a US$9 link: the link is made and BIGDEAL leaves it out (${JSON.stringify(r.leftOutOf)})`);
      check(r.off && r.on, where, 'BIGDEAL off and on again: allowed, because it leaves the US$9 link out');
      check(r.scoped && r.clash && r.clash.code === 'SCOPE50', where, `a code kept to one link refuses a price that would go below US$9 (${JSON.stringify(r.clash)})`);
      check(JSON.stringify(r.amt) === JSON.stringify([999, 150, 123450, 123450, 1250, 'format', 'format']) && r.price === 999 && r.conroy === 999, where, `amounts: 9,99 · 1,50 · 1,234.50 · 1.234,50 · 12.5 · 1.234 · 1,2345 → ${JSON.stringify(r.amt)}; price and Conroy read 9,99 as 999 cents`);
      // the Storefront: a product's price that a code kept to it would take below US$9 is refused on save
      await page.evaluate(async () => {
        localStorage.setItem('mc-store-products-b-fixture-running', JSON.stringify([{ id: 'p2', title: 'Patty guide', kind: 'Guide', price: 20, status: 'live', file: { name: 'g.pdf', ext: 'pdf' } }]));
        const m = await import('/js/money.js'); m.makePromo({ code: 'GUIDE50', percentOff: 50, appliesTo: 'sf-p2' });
      });
      await hashGo(page, 'store');
      await page.click('#view [data-open="p2"]'); await openSheet(page);
      await page.click('.sheet-layer.is-open [data-ps-edit]'); await page.waitForSelector('.sheet-layer.is-open #stf-price', { timeout: 6000 }); await page.waitForTimeout(450);
      await page.fill('#stf-price', '15'); await page.click('.sheet-layer.is-open [data-save]'); await page.waitForTimeout(400);
      const sf = await page.evaluate(() => ({ open: !!document.querySelector('.sheet-layer.is-open #stf-price'), err: [...document.querySelectorAll('.sheet-layer.is-open [id$="-e"], .sheet-layer.is-open .field__err, .sheet-layer.is-open [role="status"]')].map(e => e.textContent.trim()).filter(Boolean).join(' | '),
        price: JSON.parse(localStorage.getItem('mc-store-products-b-fixture-running'))[0].price }));
      check(sf.open && /GUIDE50 would take this below US\$9/.test(sf.err) && sf.price === 20, where, `Storefront: US$15 on a product with GUIDE50 (50%) kept to it is refused ("${sf.err.slice(0, 90)}"), the price stays US$20`);
      await closeSheets(page);
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ================================================================ F5, U5 (Money), U4, U18-U21, U25, U26 · the sample salon @1440 */
  {
    const where = 'fix F5/U @1440';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 1440);
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await go(page, 'money');
      const r = await page.evaluate(async () => {
        const m = await import('/js/money.js');
        const forged = m.makeReceipt({ buyer: 'Any Buyer', paidBy: 'whop', items: [{ desc: 'Gold package', qty: 1, unitCents: 250000 }] });
        const open2 = m.listSales({ limit: 500 }).filter(s => !s.receiptId && s.status === 'paid'), sale = open2[0], other = open2[1];
        // another sale with no receipt yet: a "Card through Whop" receipt for it with other lines and price is refused
        const wrong = other ? m.makeReceipt({ buyer: other.buyer, paidBy: 'whop', saleIds: [other.id], items: [{ desc: 'Anything', qty: 1, unitCents: 100 }] }) : { ok: true };
        const lr = sale ? m.receiptsForSales([sale.id]) : null;
        return { forged: forged.ok, forgedMsg: forged.message, id: lr && lr.ok ? lr.receipts[0].id : null, total: lr && lr.ok ? lr.receipts[0].totalCents : null, wrong: wrong && wrong.ok };
      });
      check(!r.forged && /only for sales paid through Whop/.test(r.forgedMsg || ''), where, `"Card through Whop" with no Whop sale is refused ("${r.forgedMsg}")`);
      check(r.id && !r.wrong, where, `a receipt for a Whop sale is made from the sale (${r.id}); one with other lines for that sale is refused`);
      if (r.id) {
        await hashGo(page, 'tools'); await hashGo(page, `invoice?id=${r.id}&from=money`); await page.waitForTimeout(400);
        const ed = await page.evaluate(() => ({ p: document.querySelector('#iv-p0')?.readOnly, d: document.querySelector('#iv-d0')?.readOnly, note: !!document.querySelector('.iv-locked'),
          cash: document.querySelector('[data-paidby="cash"]')?.disabled, whop: document.querySelector('[data-paidby="whop"]')?.getAttribute('aria-checked') }));
        await page.evaluate(() => { const i = document.querySelector('#iv-p0'); if (i) { i.value = '1'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); } });
        await page.waitForTimeout(900);
        await hashGo(page, 'money');
        const after = await page.evaluate(async id => { const m = await import('/js/money.js'); const x = m.listReceipts().find(z => z.id === id); return x && { total: x.totalCents, paidBy: x.paidBy }; }, r.id);
        check(ed.p && ed.d && ed.note && ed.cash && ed.whop === 'true' && after && after.total === r.total && after.paidBy === 'whop', where,
          `the Whop-sale receipt's lines are read-only with the "stays as it was" note; an edit changes nothing (${JSON.stringify({ ed, after, was: r.total })})`);
      }
      await hashGo(page, 'invoice?type=receipt&from=money'); await page.waitForTimeout(300);
      check(await page.$eval('[data-paidby="whop"]', b => b.disabled).catch(() => null) === true, where, 'a new receipt: "Card through Whop" is off (it comes from a Whop sale in Money)');

      // U5 · the promo sheet: 10% off everything asks to leave the US$9 guide out, and makes the code
      await hashGo(page, 'money');
      await page.click('#view [data-act="promo"]'); await openSheet(page);
      await page.fill('#mo-pr-code', 'TENALL'); await page.fill('#mo-pr-amount', '10'); await page.waitForTimeout(200);
      const lv = await page.evaluate(() => ({ q: document.querySelector('.sheet-layer.is-open .mo-leave p')?.textContent || '', on: [...document.querySelectorAll('.sheet-layer.is-open .mo-leave input[name="leave"]')].map(b => b.checked),
        ph: [document.querySelector('#mo-pr-code')?.placeholder || '', document.querySelector('#mo-pr-amount')?.placeholder || ''] }));
      const seg = await page.$eval('.sheet-layer.is-open .mo-seg > button', b => { const s = getComputedStyle(b); return { ta: s.textAlign, pad: parseFloat(s.paddingInlineStart) }; });
      await page.click('.sheet-layer.is-open [type="submit"][form="mo-pr-form"]'); await page.waitForTimeout(400);
      const ten = (await M(page, 'listPromos')).find(p => p.code === 'TENALL');
      check(/below US\$9\. Leave it out\?/.test(lv.q) && lv.on.length && lv.on.every(Boolean) && ten && (ten.leaveOut || []).includes('sf-sp-aftercare'), where, `U5 · 10% off everything: "${lv.q}" (ticked) → TENALL made, leaving out ${ten ? (ten.leaveOut || []).join(', ') || 'nothing' : '–'}`);
      const w10 = (await M(page, 'listPromos')).find(p => p.code === 'WELCOME10');
      check(w10 && (w10.leaveOut || []).includes('sf-sp-aftercare'), where, 'U5 · the sample WELCOME10 leaves out the US$9 guide');
      check(seg.ta === 'center' && seg.pad >= 8, where, `U4 · segmented choices are centred with room inside (${JSON.stringify(seg)})`);
      check(!lv.ph[0] && !lv.ph[1], where, 'U19 · the promo code field has no value-like placeholder');
      await closeSheets(page);
      // the screen itself
      const sc = await page.evaluate(() => {
        const link = document.querySelector('#view .mo-item__link'), lr = link?.getBoundingClientRect();
        const how = document.querySelector('.mo-how__list');
        return { link: lr ? Math.round(lr.height) : null, how: how ? getComputedStyle(how).listStyleType : '', csv: document.querySelector('#view [data-dl="sales"]')?.textContent.replace(/\s+/g, ' ').trim() || '' };
      });
      check(sc.link == null || sc.link >= 44, where, `U18 · receipt links are ${sc.link} px tall (44 or more)`);
      check(sc.how === 'decimal', where, `U26 · "How payments work" is numbered (${sc.how})`);
      check(/Download sales \(spreadsheet\)/.test(sc.csv), where, `U25 · "${sc.csv}"`);
      // U19 · the link maker's price has no "9.00" placeholder, the hint says the lowest price; U20 · "Pause the link" row
      await page.click('#view .mo-quick [data-act="link"]'); await openSheet(page);
      const lk = await page.evaluate(() => ({ ph: document.querySelector('#mo-lk-price')?.placeholder || '', hint: document.querySelector('#mo-lk-price-h')?.textContent.trim() || '' }));
      check(!lk.ph && /Lowest price US\$9/.test(lk.hint), where, `U19 · link price: no placeholder, hint "${lk.hint}"`);
      await closeSheets(page);
      const more = await page.$('#view .mo-link [data-lk="more"]');
      if (more) {
        await more.click(); await openSheet(page);
        const lm = await page.$eval('.sheet-layer.is-open .sheet', e => e.innerText.replace(/\s+/g, ' '));
        check(/Pause the link/.test(lm) && /Coming when Whop allows it/.test(lm) && /Stopping a link is for good\./.test(lm) && !/is Coming/.test(lm), where, 'U20 · "Pause the link" [Coming when Whop allows it], then "Stopping a link is for good."');
        await closeSheets(page);
      }
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ================================================================ U21 · a starter business has no invoices waiting */
  {
    const where = 'fix U21 @375 (starter)';
    console.log(`\n# ${where}`);
    const ctx = await bizContext(browser, 375, 'starting');
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await go(page, 'money');
      const inv = await page.$eval('#view .mo-inv', e => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => '');
      check(/No invoices waiting\./.test(inv) && !/\b0 invoices/.test(inv), where, `U21 · "${inv}"`);
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ================================================================ U1, U5 (Conroy), U28 · Conroy @375 */
  {
    const where = 'fix U1/U28 Conroy @375';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 375);
    // a draft kept by the build before U1 (a card number in plain text): it must be dropped, not restored
    await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('qa-old-draft')) { localStorage.setItem('mc-conroy-draft-sample', JSON.stringify('old draft 4000 0000 0000 0002')); sessionStorage.setItem('qa-old-draft', '1'); } } catch (e) {} });
    const page = await ctx.newPage(); const drain = watch(page, base);
    const leak = () => page.evaluate(src => { const re = new RegExp(src), out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), v = localStorage.getItem(k) || ''; if (re.test(v) || /cvc\s*123/i.test(v)) out.push(k); } return out; }, CARD_RUN.source);
    try {
      await go(page, 'conroy');
      const old = await page.$eval('#cx-input', e => e.value);
      check(!old && !(await leak()).length, where, `U1 · an old draft with a card number is dropped, not restored ("${old}")`);
      await page.click('#cx-input'); await page.keyboard.type('my card is 4111 1111 1111 1111 exp 08/29 cvc 123', { delay: 5 }); await page.waitForTimeout(700);
      const l1 = await leak();
      await hashGo(page, 'home'); await hashGo(page, 'conroy');
      const back = await page.$eval('#cx-input', e => e.value);
      check(!l1.length && !CARD_RUN.test(back), where, `U1 · a typed card number and CVC are never kept as a draft (storage: ${l1.join(', ') || 'clean'}; after leaving: "${back}")`);
      await page.fill('#cx-input', 'Make a promo code for 10% off'); await page.keyboard.press('Enter'); await global.passAskSoon(page);   // round 5 B30 to B34: a money card may ask first
      await page.waitForSelector('.v-conroy [data-money-card] .cx-money__leave', { timeout: 10000 }).catch(() => {});
      const pc = await page.evaluate(() => { const li = [...document.querySelectorAll('.v-conroy [data-money-card]')].pop(); const fs = li?.querySelector('.cx-money__leave');
        const lab = fs?.querySelector('label'); return { q: fs?.querySelector('.cx-money__p')?.textContent || '', wraps: lab ? getComputedStyle(lab).whiteSpace !== 'nowrap' && lab.scrollWidth <= lab.clientWidth + 1 : false }; });
      check(/would take Silk Press Aftercare Guide below US\$9\. Leave it out\?/.test(pc.q) && pc.wraps, where, `U5 · Conroy's 10% card asks in plain words, the name in full: "${pc.q}"`);
      await page.fill('#cx-input', 'Make a receipt for Shanique for 2 braids'); await page.keyboard.press('Enter'); await global.passAskSoon(page);   // round 5 B30 to B34: a money card may ask first
      await page.waitForFunction(() => { const li = [...document.querySelectorAll('.v-conroy [data-money-card]')].pop(); return li && li.dataset.action === 'receipt'; }, null, { timeout: 10000 }).catch(() => {});
      const rc = await page.evaluate(() => { const li = [...document.querySelectorAll('.v-conroy [data-money-card]')].pop(); return { sign: li?.querySelector('[data-cur-sign]')?.textContent.trim() || '', aria: li?.querySelector('[name="price"]')?.getAttribute('aria-label') || '' }; });
      check(/J\$|US\$/.test(rc.sign) && /J\$|US\$/.test(rc.aria), where, `U28 · the receipt card shows the currency by "Price each" (${rc.sign}; "${rc.aria}")`);
      await page.fill('#cx-input', 'Refund that order'); await page.keyboard.press('Enter'); await global.passAskSoon(page);   // round 5 B30 to B34: a money card may ask first
      await page.waitForFunction(() => { const li = [...document.querySelectorAll('.v-conroy [data-money-card]')].pop(); return li && li.dataset.action === 'refund'; }, null, { timeout: 10000 }).catch(() => {});
      const groups = await page.evaluate(() => [...[...document.querySelectorAll('.v-conroy [data-money-card]')].pop().querySelectorAll('select[name="sale"] optgroup')].map(g => g.label));
      check(groups.length >= 1 && groups.every(g => /^(Today|Earlier)$/.test(g)), where, `U28 · the refund card groups sales (${groups.join(', ')})`);
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ================================================================ U2, U27 · Welcome @375 × 812; U3 · Home @375 and 320 */
  {
    const where = 'fix U2/U3/U27 layout';
    console.log(`\n# ${where}`);
    for (const [w, ht] of [[375, 812], [375, 667]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: ht }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
      await ctx.addInitScript(() => { try { sessionStorage.setItem('mc-launch-seen', '1'); } catch (e) {} });
      const page = await ctx.newPage(); const drain = watch(page, base);
      try {
        await go(page, 'welcome'); await page.waitForTimeout(800);
        const r = await page.evaluate(() => { const b = s => document.querySelector(s)?.getBoundingClientRect();
          const tiles = b('.wl-mine [role="radiogroup"]'), foot = b('.wl__foot'), next = b('.wl__next'), lab = document.querySelector('.wl-mine .theme-tiles__h');
          return { tiles: tiles && [Math.round(tiles.top), Math.round(tiles.bottom)], foot: foot && Math.round(foot.top), next: next && Math.round(next.top),
            label: lab ? lab.textContent.trim() : '', shown: lab ? lab.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && lab.getBoundingClientRect().width > 4 && getComputedStyle(lab).clip === 'auto' : false }; });
        check(r.tiles && r.tiles[1] <= Math.min(r.foot, r.next), where, `U2 · ${w} × ${ht}: Night or Day (y ${r.tiles && r.tiles.join('-')}) is above "Get started" (y ${r.next}) on first paint`);
        if (ht === 812) check(/Night or Day/i.test(r.label) && r.shown, where, `U27 · the tiles have a visible "${r.label}" label`);
      } catch (e) { problem(where, `could not finish: ${why(e)}`); }
      clean(where, drain);
      await ctx.close();
    }
    for (const w of [375, 320]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 320 ? 640 : 812 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
      await ctx.addInitScript(() => { try { sessionStorage.setItem('mc-launch-seen', '1'); localStorage.setItem('mc-welcomed', 'true'); } catch (e) {} });
      const page = await ctx.newPage(); const drain = watch(page, base);
      try {
        await go(page, 'home'); await page.waitForTimeout(1300);
        const under = async () => page.evaluate(() => { const fe = document.querySelector('.fab-mic'); if (!fe) return [];
          const s = getComputedStyle(fe); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0 || document.documentElement.classList.contains('fab-off')) return [];
          const f = fe.getBoundingClientRect();
          return [...document.querySelectorAll('.hh__chips .chip')].filter(c => { const r = c.getBoundingClientRect(); return !(r.right <= f.left || r.left >= f.right || r.bottom <= f.top || r.top >= f.bottom); }).map(c => c.textContent.trim()); });
        const u0 = await under();
        await page.mouse.wheel(0, 400); await page.waitForTimeout(500);
        const u1 = await under();
        const fabBack = await page.evaluate(() => !document.documentElement.classList.contains('fab-off'));
        check(!u0.length && !u1.length, where, `U3 · Home @${w}: no quick chip under a visible Conroy button (${[...u0, ...u1].join(', ') || 'none'})`);
        check(fabBack, where, `U3 · Home @${w}: the Conroy button is back once the chips scroll away`);
      } catch (e) { problem(where, `could not finish: ${why(e)}`); }
      clean(where, drain);
      await ctx.close();
    }
  }

  /* ================================================================ U22, U23 · Patois @375 */
  {
    const where = 'fix U22/U23 Money @375 (jam)';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 375);
    await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('qa-lang')) { localStorage.setItem('mc-lang', JSON.stringify('jam')); sessionStorage.setItem('qa-lang', '1'); } } catch (e) {} });
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await go(page, 'money'); await page.waitForTimeout(400);
      const r = await page.evaluate(() => {
        const q = document.querySelector('#view .mo-quick .mo-quick__b');
        // lines of text in each tab: the distinct tops of its visible text boxes
        const lines = b => { const tops = new Set(); const tw = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); for (let n = tw.nextNode(); n; n = tw.nextNode()) { if (!n.nodeValue.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n); [...rg.getClientRects()].filter(r => r.width > 0).forEach(r => tops.add(Math.round(r.top / 4))); } return tops.size; };
        const tabs = [...document.querySelectorAll('#view [role="tab"]')].map(b => ({ h: Math.round(b.getBoundingClientRect().height), lines: lines(b), text: b.innerText.replace(/\s+/g, ' ').trim() }));
        return { lang: document.documentElement.lang, align: q ? getComputedStyle(q).textAlign : '', tabs, sw: document.documentElement.scrollWidth };
      });
      check(/^(start|left)$/.test(r.align), where, `U22 · quick actions are start-aligned in Patois (${r.align})`);
      check(r.tabs.length === 3 && r.tabs.every(x => x.lines === 1) && r.sw <= 375, where, `U23 · the three Money tabs fit one row each (${JSON.stringify(r.tabs)})`);
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ================================================================ F6 · wrong-PIN waits when storage is full */
  {
    const where = 'fix F6 storage full @375';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 375);
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await go(page, 'money');
      await setPin(page);
      await page.evaluate(() => { const chunk = 'x'.repeat(64 * 1024); try { for (let n = 0; n < 2000; n++) localStorage.setItem(`qa-fill-${n}`, chunk); } catch (e) {} try { for (let m = 0; m < 5000; m++) localStorage.setItem(`qa-f2-${m}`, 'y'.repeat(256)); } catch (e) {} try { for (let k = 0; k < 5000; k++) localStorage.setItem(`qa-f3-${k}`, 'z'); } catch (e) {} });
      const rounds = [];
      for (let round = 0; round < 3; round++) {
        await askUnlock(page);
        if (!await padOpen(page)) { rounds.push('no pad'); break; }
        const before = await page.$eval('.sheet-layer.is-open .pin', e => /Try again in/.test(e.innerText)).catch(() => false);
        for (let i = 0; i < (round === 0 ? 5 : 1); i++) await typeOnPad(page, String(100000 + round * 10 + i), '.sheet-layer.is-open');
        const stored = await page.evaluate(() => { try { const r = JSON.parse(localStorage.getItem('mc-pin')); return { fails: r.fails, wait: r.waitUntil > Date.now() }; } catch (e) { return null; } });
        rounds.push({ round, waitingOnOpen: before, stored });
        await page.keyboard.press('Escape'); await page.waitForTimeout(500);
      }
      check(rounds.length === 3 && rounds.slice(1).every(x => x.waitingOnOpen) && rounds.every(x => x.stored && x.stored.fails >= 5 && x.stored.wait), where, `5 wrong PINs with storage full: the 30-second wait is kept on every reopening (${JSON.stringify(rounds)})`);
      await page.evaluate(async () => (await import('/js/pin.js')).clearTries());
      check(await unlockPin(page), where, 'after the wait, the right PIN still opens Money with storage full');
      await page.evaluate(() => { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (/^qa-f/.test(k)) localStorage.removeItem(k); } });
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain, /QuotaExceeded|quota|exceeded the quota/i);
    await ctx.close();
  }
};
