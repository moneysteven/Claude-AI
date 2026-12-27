// tools/qa-money-b.js · Build B's checks (docs/CHANGES-2026-12-16.md "QA checks to add", B1-B11). Run through
// tools/qa.js (node tools/qa.js --r2=money-b), which passes its helpers in. CommonJS.
//
//   Conroy (D5): each example sentence gives a money card; nothing is created before Confirm and Cancel changes
//   nothing; a receipt's Confirm waits for prices and "Paid by"; today's receipts download; the balance and the card
//   ask for the code first, show nothing before it, and turn into "Locked. Ask again to see it." after leaving; nothing
//   about them reaches storage; a refund asks for the code on Confirm (closing the pad leaves the card as it was);
//   a typed card number brings the privacy prompt ("I never need your card number.") and is never sent; Conroy's text
//   never holds a card-number-like run; the Smart path (a stubbed window.claude) fills a card from the person's words
//   only (no figures, no last four, no client data in what it is sent); typed markup shows as text.
//   Night or Day (D6): Welcome step 1 has the radio group beside Background (375, 768, 1440; Night, Day, Arabic), Day
//   sets the Day theme and says "Day theme on", arrows work (also right to left), Tab lands on the checked tile, the
//   new hint, no sideways scroll and no taller page than before, a plain swap under reduced motion; Account keeps
//   #acc-theme-h with its two radios. Home "Get paid" and the Tools "Money" tile (SEVEN TOOLS.) open #money.
// Screenshots: qa/shots/money-b-*.png.
const path = require('path');
const fs = require('fs');

const PIN = '582039';
const CARD_RUN = /\b(?:\d[ -]?){13,19}\b/;
const CLIENTS = ['Shanique', 'Kerry-Ann', 'Simone', 'Tanya', 'Natalie', 'Jodi-Ann', 'Shelly-Ann', 'Alicia', 'Monique', 'Shanice', 'Rochelle', 'Tamara'];
// Welcome step 1's page height before Night or Day joined it (CSS px): the step must not get taller
// the page height of Welcome step 1 before the Night or Day tiles came in; measured without the "Powered by" line at the
// end of the screen (27 December 2026, js/powered.js: on a tablet it follows Back / Continue, below the fold by design)
const WELCOME_H = { 375: 915, 768: 1025, 1440: 900 };
const OUT = path.join(__dirname, '..', 'qa', 'shots');

module.exports = async function moneyB(h) {
  const { browser, base, url, check, problem, ok, newContext, watch, viewReady, closeSheets, typeOnPad, grab } = h;
  try { fs.mkdirSync(OUT, { recursive: true }); } catch (e) {}
  const origin = base.replace(/\/$/, '');
  const why = e => String(e && e.message || e).split('\n')[0];

  /* ---------------------------------------------------------------- helpers for the chat */
  const lastCard = page => page.evaluate(() => {
    const li = [...document.querySelectorAll('.v-conroy [data-money-card]')].pop(); if (!li) return null;
    const msg = li.previousElementSibling;
    return { id: li.dataset.moneyCard, action: li.dataset.action, state: li.dataset.state, text: li.textContent.replace(/\s+/g, ' '), html: li.innerHTML,
      said: msg?.querySelector('.cx-msg__body')?.textContent.replace(/\s+/g, ' ').trim() || '', tag: msg?.querySelector('.cx-tag')?.textContent || '',
      vals: Object.fromEntries([...li.querySelectorAll('input[id],select[id],textarea[id]')].map(i => [i.name, i.value])),
      lines: [...li.querySelectorAll('[data-line]')].map(r => ({ desc: r.querySelector('[name="desc"]').value, qty: r.querySelector('[name="qty"]').value, price: r.querySelector('[name="price"]').value })),
      confirm: li.querySelector('[data-act="money-confirm"]') ? !li.querySelector('[data-act="money-confirm"]').disabled : null, boxes: li.querySelectorAll('input[name="sale"]').length };
  });
  const say = async (page, q) => {
    const n = await page.$$eval('.v-conroy .cx-msg--conroy', l => l.length);
    await page.fill('#cx-input', q); await page.keyboard.press('Enter'); await global.passAskSoon(page);   // round 5 B30 to B34: a money card may ask first
    await page.waitForFunction(k => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > k && !document.querySelector('.v-conroy .cx-msg--conroy.is-thinking'), n, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(350);
    return lastCard(page);
  };
  const cardBtn = (page, act) => page.locator('.v-conroy [data-money-card]').last().locator(`[data-act="${act}"]`);
  // a "Saved …" toast sits over the chat for a few seconds (and waits while the pointer is on it): let it go first
  const noToast = async page => { await page.mouse.move(1, 1).catch(() => {}); await page.waitForFunction(() => !document.querySelector('#toasts .toast'), null, { timeout: 12000 }).catch(() => {}); };
  // js/money.js (Build A's public API) called by name in the page: money(page, 'listLinks') → its (serialisable) result
  const money = (page, name, ...a) => page.evaluate(async ([n, args]) => (await import('/js/money.js'))[n](...args), [name, a]);
  const padOpen = page => page.waitForSelector('.sheet-layer.is-open .pin', { timeout: 6000 }).then(() => page.waitForTimeout(400)).then(() => true, () => false);
  const storageLeak = page => page.evaluate(() => {
    const out = [];
    for (const st of [localStorage, sessionStorage]) for (let i = 0; i < st.length; i++) { const k = st.key(i), v = st.getItem(k) || ''; if (/184\.20|\b18420\b|availableCents|last4|\b4821\b|4111\s?1111/.test(v)) out.push(k); }
    return out;
  });
  const pageRun = page => page.evaluate(src => { const m = (document.querySelector('#view')?.innerText || '').match(new RegExp(src)); return m ? m[0] : ''; }, CARD_RUN.source);

  /* ================================================================ 1. Conroy @1440, the sample salon, no Smart model */
  {
    const where = 'Conroy money @1440';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 1440);
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin }).catch(() => {});
    const page = await ctx.newPage(); const drain = watch(page, base);
    let dialogs = 0; page.on('dialog', d => { dialogs++; d.dismiss().catch(() => {}); });
    page.on('popup', p => p.close().catch(() => {}));
    try {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(500);
      await page.evaluate(async p => (await import('/js/pin.js')).set(p, { email: 'qa-owner@example.com' }), PIN);

      // B1 · a payment link: the card, US$38.80 (US$40 less the 3% fee, before Whop's), nothing made before Confirm; Cancel changes nothing
      const links0 = (await money(page, 'listLinks')).length;
      let c = await say(page, 'Make a payment link for my braids at US$40');
      check(c && c.action === 'link' && c.state === 'pending' && c.vals.price === '40.00' && /US\$38\.80/.test(c.text) && /3% fee, before Whop/.test(c.text) && !/8%/.test(c.text) && /Payments by Whop/i.test(c.text), where,
        `"Make a payment link for my braids at US$40" → a link card: price ${c?.vals.price}, "${(c?.text.match(/You.ll receive about US\$[\d.,]+/) || [''])[0]}", Payments by Whop`);
      check(c && /It runs through Whop\.$/.test(c.said) && c.tag === 'Demo reply', where, `Conroy's line ends "It runs through Whop." and is a Demo reply ("${c?.said}")`);
      check((await money(page, 'listLinks')).length === links0, where, 'no link exists before Confirm');
      await cardBtn(page, 'money-cancel').click(); await page.waitForTimeout(300);
      c = await lastCard(page);
      check(c.state === 'cancelled' && /Nothing was made/.test(c.text) && (await money(page, 'listLinks')).length === links0, where, 'Cancel → "Cancelled. Nothing was made." and still no new link');
      c = await say(page, 'mek a link fi mi braids, 40 US');
      check(c && c.action === 'link' && c.vals.title === 'Braids' && c.vals.price === '40.00', where, `Patois "mek a link fi mi braids, 40 US" → the same card (${c?.vals.title}, ${c?.vals.price})`);
      await cardBtn(page, 'money-confirm').click(); await page.waitForTimeout(500);
      c = await lastCard(page);
      const links1 = await money(page, 'listLinks').then(l => ({ n: l.length, by: l[0]?.by }));
      check(c.state === 'done' && links1.n === links0 + 1 && links1.by === 'conroy' && /Payment link ready/.test(c.text) && /https:\/\//.test(c.text), where, `Confirm → the link is made (${links0} → ${links1.n}, by ${links1.by}) with [Copy link] [Share] [QR code]`);

      // B2 · a receipt: buyer Tasha, 2 lines; Confirm waits for the prices and "Paid by"; a new R- receipt after
      const rc0 = (await money(page, 'listReceipts')).length;
      c = await say(page, 'Send Tasha a receipt for 2 wigs and a cap');
      check(c && c.action === 'receipt' && c.vals.buyer === 'Tasha' && c.lines.length === 2 && c.lines[0].desc === 'Wig' && c.lines[0].qty === '2' && c.lines[1].desc === 'Cap' && c.lines[1].qty === '1', where,
        `"Send Tasha a receipt for 2 wigs and a cap" → buyer ${c?.vals.buyer}, lines ${JSON.stringify(c?.lines)}`);
      check(c && c.confirm === false && c.vals.paidBy === '', where, 'Confirm is off while the prices and "Paid by" are empty ("Paid by" has no default)');
      const li = page.locator('.v-conroy [data-money-card]').last();
      await li.locator('[data-line="0"] [name="price"]').fill('25'); await li.locator('[data-line="1"] [name="price"]').fill('8.50');
      const half = await lastCard(page);
      await li.locator('[name="paidBy"]').selectOption('cash'); await page.waitForTimeout(150);
      const full = await lastCard(page);
      check(half.confirm === false && full.confirm === true && /Total paid/.test(full.text), where, `still off with prices but no "Paid by" (${half.confirm}); on once both are filled (${full.confirm})`);
      check((await money(page, 'listReceipts')).length === rc0, where, 'no receipt exists before Confirm');
      await cardBtn(page, 'money-confirm').click(); await page.waitForTimeout(500);
      c = await lastCard(page);
      const rc1 = await money(page, 'listReceipts').then(l => ({ n: l.length, id: l[0]?.id, buyer: l[0]?.buyer, total: l[0]?.totalCents, by: l[0]?.by }));
      check(c.state === 'done' && rc1.n === rc0 + 1 && /^R-\d{4}$/.test(rc1.id) && rc1.buyer === 'Tasha' && rc1.total === 5850 && /PDF/.test(c.text), where, `Confirm → ${rc1.id} for ${rc1.buyer} (${rc1.total} cents), with PDF, Image, WhatsApp and Email`);
      if (c.state === 'done') { await grab(page, () => cardBtn(page, 'money-pdf').click(), where, `Conroy · receipt ${rc1.id} PDF`, 'pdf'); await noToast(page); }

      // B3 · receipts for today's sales: a card with today's sales, Confirm → a download
      c = await say(page, "Make receipts for today's sales");
      check(c && c.action === 'receipts-today' && c.boxes >= 3 && /Has R-0002/.test(c.text), where, `"Make receipts for today's sales" → ${c?.boxes} of today's sales; one already on a receipt says "Has R-0002"`);
      const zipped = await grab(page, () => cardBtn(page, 'money-confirm').click(), where, "Conroy · today's receipts", 'zip');
      c = await lastCard(page);
      await noToast(page);
      check(!!zipped && c.state === 'done' && /receipts made/.test(c.text), where, `Confirm → receipts made and downloaded (${c.text.match(/\d+ receipts made/)?.[0] || c.state})`);

      // B4 · the balance: locked with nothing in the page; the code → figures; leave and come back → locked; storage clean
      c = await say(page, "What's my balance?");
      const v0 = await page.evaluate(() => document.querySelector('#view').innerHTML);
      check(c && c.action === 'balance' && c.state === 'locked' && !/184\.20|\b4821\b/.test(v0) && /Unlock to see it/.test(c.text), where, '"What\'s my balance?" → a locked card: no figures anywhere in the page, [Unlock to see it]');
      await cardBtn(page, 'money-unlock').click();
      const pad = await padOpen(page);
      if (pad) await typeOnPad(page, PIN, '.sheet-layer.is-open');
      await page.waitForFunction(() => [...document.querySelectorAll('.v-conroy [data-money-card]')].pop()?.dataset.state === 'open', null, { timeout: 6000 }).catch(() => {});
      c = await lastCard(page);
      check(pad && c.state === 'open' && /US\$184\.20/.test(c.text) && /On its way to your bank/.test(c.text), where, `[Unlock to see it] → the PIN pad → the balance (US$184.20) (pad ${pad}, ${c.state})`);
      check(!(await storageLeak(page)).length, where, 'nothing about the balance in localStorage or sessionStorage');
      await page.evaluate(() => { location.hash = '#home'; }); await viewReady(page, 'home'); await page.waitForTimeout(400);
      await page.evaluate(() => { location.hash = '#conroy'; }); await viewReady(page, 'conroy'); await page.waitForTimeout(600);
      const back = await page.evaluate(() => ({ gone: [...document.querySelectorAll('.v-conroy [data-money-card][data-action="balance"]')].map(l => l.dataset.state), html: document.querySelector('#view').innerHTML }));
      check(back.gone.length && back.gone.every(s => s === 'gone') && /Locked\. Ask again to see it\./.test(back.html) && !/184\.20/.test(back.html), where, `after #home and back: "Locked. Ask again to see it." and no figures (${back.gone.join(',')})`);
      check(!(await storageLeak(page)).length, where, 'still nothing about the balance in storage (the chat keeps only "money-locked")');

      // B5 · freeze: the code before the last four; Confirm → frozen
      c = await say(page, 'Freeze my card');
      check(c && c.action === 'card-freeze' && c.state === 'locked' && !/\b4821\b/.test(c.html), where, '"Freeze my card" → asks for the code first; the last four are not in the card');
      await cardBtn(page, 'money-unlock').click();
      if (await padOpen(page)) await typeOnPad(page, PIN, '.sheet-layer.is-open');
      await page.waitForTimeout(500);
      c = await lastCard(page);
      check(c.state === 'open' && /ending 4821/.test(c.text) && /Payments with it stop until you unfreeze it/.test(c.text), where, `after the code: "${(c.text.match(/Freeze your Whop card ending \d{4}\?/) || [''])[0]}"`);
      await cardBtn(page, 'money-confirm').click(); await page.waitForTimeout(400);
      c = await lastCard(page);
      const frozen = await page.evaluate(() => { try { return Object.keys(localStorage).filter(k => /^mc-money-sample-/.test(k)).some(k => JSON.parse(localStorage.getItem(k)).frozen === true); } catch (e) { return false; } });
      check(c.state === 'done' && /Card frozen/.test(c.text) && frozen, where, 'Confirm → "Card frozen (Sample)."');

      // B6 · "Refund that order": the picker; Confirm asks for the code; closing the pad leaves the card as it was
      await money(page, 'lockMoney', 'manual');
      await page.waitForTimeout(200);
      c = await say(page, 'Refund that order');
      check(c && c.action === 'refund' && c.state === 'pending' && /Which sale/.test(c.text) && c.vals.sale && c.vals.amount, where, `"Refund that order" → a sale picker (${c?.vals.sale}) and the amount (${c?.vals.amount})`);
      await cardBtn(page, 'money-confirm').click();
      const pad2 = await padOpen(page);
      await page.keyboard.press('Escape'); await page.waitForTimeout(500);
      const still = await lastCard(page);
      check(pad2 && still.state === 'pending' && still.vals.sale === c.vals.sale, where, 'Confirm asks for the code first; Escape leaves the card as it was');
      await cardBtn(page, 'money-confirm').click();
      if (await padOpen(page)) await typeOnPad(page, PIN, '.sheet-layer.is-open');
      await page.waitForTimeout(500);
      c = await lastCard(page);
      check(c.state === 'done' && /Refunded/.test(c.text), where, `with the code: "${c.text.match(/Refunded[^.]*\./)?.[0] || c.state}"`);

      // promo code (open) and withdraw (the code first)
      c = await say(page, 'Make a promo code for 10% off');
      check(c && c.action === 'promo' && c.vals.code === 'SAVE10' && c.vals.percent === '10', where, `"Make a promo code for 10% off" → ${c?.vals.code}, ${c?.vals.percent}%`);
      // the sample has a US$9 item, so 10% off everything would go below US$9: the card asks to leave it out (ticked),
      // and Confirm makes the code with that item left out (fix batch 1, U5; it used to fail on Confirm)
      const leave = await page.evaluate(() => { const li = [...document.querySelectorAll('.v-conroy [data-money-card]')].pop(); const fs = li.querySelector('.cx-money__leave');
        return fs ? { q: fs.querySelector('.cx-money__p')?.textContent || '', boxes: [...fs.querySelectorAll('input[name="leave"]')].map(b => ({ id: b.value, on: b.checked, label: b.closest('label')?.textContent.trim() })) } : null; });
      check(leave && /10% off would take .+ below US\$9\. Leave it out\?/.test(leave.q) && leave.boxes.length && leave.boxes.every(b => b.on), where,
        `10% off everything → "${leave?.q}" with ${leave?.boxes.map(b => `[x] ${b.label}`).join(', ')}`);
      await cardBtn(page, 'money-confirm').click(); await page.waitForTimeout(400);
      const promo = (await money(page, 'listPromos')).find(p => p.code === 'SAVE10');
      const left = promo && promo.leaveOut || [];
      check(promo && !promo.appliesTo && leave && leave.boxes.every(b => left.includes(b.id)) && (await lastCard(page)).state === 'done', where,
        `Confirm → SAVE10 exists for everything except ${left.join(', ') || 'nothing'}`);
      await money(page, 'lockMoney', 'manual');
      c = await say(page, 'Withdraw my money');
      check(c && c.action === 'withdraw' && c.state === 'locked' && !/184\.20/.test(c.html), where, '"Withdraw my money" → the code first, no figures before it');

      // B7 · a typed card number: the privacy prompt; it is never sent, never shown by Conroy, never stored
      await page.fill('#cx-input', 'My card is 4111 1111 1111 1111 is that ok'); await page.keyboard.press('Enter'); await global.passAskSoon(page); await page.waitForTimeout(300);   // round 5 B30 to B34: a money card may ask first
      const pv = await page.evaluate(() => ({ open: !document.querySelector('.cx-privacy')?.hidden, text: document.querySelector('[data-pv-what]')?.textContent || '', btn: document.querySelector('[data-act="pv-send"]')?.textContent.trim() }));
      check(pv.open && /I never need your card number\./.test(pv.text) && /Send without it/.test(pv.btn), where, `a 16-digit number → the privacy prompt: "${pv.text}" [${pv.btn}]`);
      await page.click('[data-act="pv-send"]');
      await page.waitForFunction(() => !document.querySelector('.v-conroy .cx-msg--conroy.is-thinking'), null, { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(600);
      const run1 = await pageRun(page), leak1 = await storageLeak(page);
      check(!run1 && !leak1.length, where, run1 || leak1.length ? `a card number is on the page ("${run1}") or in storage (${leak1.join(', ')})` : 'the number is taken out before sending: no 13-19 digit run on the page or in storage');

      // escaping: typed markup in a card shows as text
      c = await say(page, 'Make a payment link for my <img src=x onerror=alert(1)> at US$12');
      const xss = await page.evaluate(() => !!document.querySelector('#view img[src="x"], #view [onerror]'));
      check(c && c.vals.title && /onerror/.test(c.vals.title) && !xss && !dialogs, where, `typed "<img onerror>" stays text in the card (${JSON.stringify(c?.vals.title)}), no element, no dialog`);

      // the chat after a reload: pending cards come back pending, never confirmed by themselves; no figures
      const n0 = (await money(page, 'listLinks')).length;
      await page.reload({ waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(900);
      const after = await page.evaluate(() => ({ states: [...document.querySelectorAll('.v-conroy [data-money-card]')].map(l => `${l.dataset.action}:${l.dataset.state}`), html: document.querySelector('#view').innerHTML }));
      check(after.states.includes('link:pending') && after.states.includes('link:done') && after.states.includes('balance:gone') && !/184\.20|\b4821\b/.test(after.html) && (await money(page, 'listLinks')).length === n0, where,
        `after a reload: ${after.states.join(' · ')}; nothing confirmed by itself, no figures`);
      await page.screenshot({ path: path.join(OUT, 'money-b-conroy-1440.png'), fullPage: false });
      const caught = drain();
      check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    } catch (e) { problem(where, `stopped: ${why(e)}`); }
    await closeSheets(page).catch(() => {});
    await ctx.close();
  }

  /* ================================================================ 2. the Smart path (a stubbed window.claude) and Conroy's own words */
  {
    const where = 'Conroy money · Smart path @375';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 375);
    await ctx.addInitScript(() => {
      window.__asks = [];
      const fn = async (turns, opts) => { window.__asks.push(JSON.stringify(turns)); const text = 'Sure. Your old card 4242 4242 4242 4242 is not needed here. I can help with your prices.'; try { opts?.onText?.({ text }); } catch (e) {} return { text }; };
      fn.json = async turns => { const s = JSON.stringify(turns); window.__asks.push(s); return /MONEY:/.test(s) ? { action: 'link', fields: { title: 'Lash class', price: 55, billing: 'one_time', junk: '<b>x</b>' } } : {}; };
      window.claude = { use: async name => (name === 'sample' ? fn : null) };
    });
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(500);
      const c = await say(page, 'Can you sort out a link people can use for the lash class? Make it fifty-five.');
      const asks = await page.evaluate(() => window.__asks.slice());
      const money = asks.filter(a => /MONEY:/.test(a));
      check(c && c.action === 'link' && c.vals.title === 'Lash class' && c.vals.price === '55.00' && c.tag !== 'Demo reply', where, `the Smart path fills the card from the person's words: ${c?.vals.title}, ${c?.vals.price}`);
      const bad = money.filter(a => /184\.20|\b18420\b|\b4821\b|@|The person's business|Beauty Salon/.test(a) || CLIENTS.some(n => a.includes(n)));
      check(money.length === 1 && !bad.length, where, money.length !== 1 ? `${money.length} money asks were made` : bad.length ? 'the money ask held figures, a last four or client data' : 'what the Smart model was sent holds no figure, last four, email or client data');
      // Conroy's own text never shows a card-number-like run (the stub's answer has one)
      await say(page, 'How are my prices looking this week?');
      const run = await pageRun(page);
      const said = await page.evaluate(() => [...document.querySelectorAll('.v-conroy .cx-msg--conroy .cx-msg__body')].pop()?.textContent || '');
      check(!run && /card number removed/.test(said), where, run ? `Conroy showed "${run}"` : 'Conroy\'s answer had a card number in it: it shows "[card number removed]" instead');
      await page.screenshot({ path: path.join(OUT, 'money-b-conroy-375.png'), fullPage: false });
      const caught = drain();
      check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    } catch (e) { problem(where, `stopped: ${why(e)}`); }
    await ctx.close();
  }

  /* ================================================================ 3. Night or Day on Welcome step 1 (375, 768, 1440; Day; Arabic) */
  for (const [w, lang, theme] of [[375, 'en', 'night'], [768, 'en', 'night'], [1440, 'en', 'night'], [375, 'en', 'day'], [375, 'ar', 'night'], [1440, 'ar', 'day']]) {
    const where = `Welcome Night or Day @${w}${lang === 'ar' ? ' Arabic' : ''}${theme === 'day' ? ' Day' : ''}`;
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, w, { welcomed: false });
    await ctx.addInitScript(([lg, th]) => { try { if (lg !== 'en' && !sessionStorage.getItem('qa-lang')) { localStorage.setItem('mc-lang', JSON.stringify(lg)); sessionStorage.setItem('qa-lang', '1'); } if (th === 'day' && !sessionStorage.getItem('qa-th')) { localStorage.setItem('mc-theme', '"day"'); sessionStorage.setItem('qa-th', '1'); } } catch (e) {} }, [lang, theme]);
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('welcome'), { waitUntil: 'networkidle' }); await viewReady(page, 'welcome'); await page.waitForTimeout(900);
      const s0 = await page.evaluate(() => {
        const g = document.querySelector('.wl-mine [role="radiogroup"]'), radios = g ? [...g.querySelectorAll('[role="radio"]')] : [];
        const lab = g && document.getElementById(g.getAttribute('aria-labelledby'));
        return { n: radios.length, label: lab?.textContent.trim(), hint: document.querySelector('.wl-mine__hint')?.textContent.trim(), dir: document.documentElement.dir,
          sw: document.documentElement.scrollWidth, sh: (() => { const p = document.querySelector('.wl__powered'), d = p?.style.display; if (p) p.style.display = 'none'; const h = document.documentElement.scrollHeight; if (p) p.style.display = d; return h; })(), beside: (() => { const a = document.querySelector('.wl-mine__cw')?.getBoundingClientRect(), b = g?.getBoundingClientRect(); return a && b ? Math.abs(a.top - b.top) < 2 : false; })(),
          checked: radios.find(r => r.getAttribute('aria-checked') === 'true')?.dataset.theme, tabs: radios.map(r => r.tabIndex).join(','), small: radios.filter(r => { const b = r.getBoundingClientRect(); return b.width < 44 || b.height < 44; }).length };
      });
      check(s0.n === 2 && !!s0.label && s0.checked === theme && s0.tabs === (theme === 'day' ? '-1,0' : '0,-1') && !s0.small, where, `a radio group of 2 (named "${s0.label}"), ${s0.checked} checked, roving tabindex ${s0.tabs}, 44 px targets`);
      if (lang === 'en') check(s0.hint === 'Press and move on the circle to try a colour. Night or Day sets how light the app is.', where, `the new hint: "${s0.hint}"`);
      check(w < 360 || s0.beside, where, 'Night or Day sits beside Background');
      check(s0.sw <= w && (lang !== 'en' || s0.sh <= WELCOME_H[w] + 2), where, `no sideways scroll (${s0.sw}px) and no taller than before (${s0.sh} ≤ ${WELCOME_H[w] || '–'} px)`);
      if (lang === 'ar') check(s0.dir === 'rtl', where, 'right to left');
      // choose the other one with a click, then arrows back
      const other = theme === 'day' ? 'night' : 'day';
      await page.evaluate(() => { window.__vt = 0; const o = document.startViewTransition?.bind(document); if (o) document.startViewTransition = cb => { window.__vt++; return o(cb); }; });
      await page.click(`.wl-mine [role="radio"][data-theme="${other}"]`); await page.waitForTimeout(800);
      const s1 = await page.evaluate(() => ({ day: document.body.classList.contains('day'), stored: localStorage.getItem('mc-theme'), said: [...document.querySelectorAll('p.sr-only[aria-live]')].map(p => p.textContent).join(' | '), vt: window.__vt,
        checked: document.querySelector('.wl-mine [role="radio"][aria-checked="true"]')?.dataset.theme }));
      const wantDay = other === 'day';
      check(s1.day === wantDay && s1.stored === `"${other}"` && s1.checked === other, where, `tapping ${other} sets the ${other} theme (body.day ${s1.day}, stored ${s1.stored})`);
      if (lang === 'en') check(new RegExp(wantDay ? 'Day theme on' : 'Night theme on').test(s1.said), where, `it says "${wantDay ? 'Day' : 'Night'} theme on"`);
      check(s1.vt === 1, where, `the circular wipe runs once (${s1.vt})`);
      await page.focus(`.wl-mine [role="radio"][data-theme="${other}"]`);
      await page.keyboard.press(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight'); await page.waitForTimeout(800);
      const s2 = await page.evaluate(() => ({ checked: document.querySelector('.wl-mine [role="radio"][aria-checked="true"]')?.dataset.theme, focus: document.activeElement?.dataset.theme, day: document.body.classList.contains('day') }));
      check(s2.checked === theme && s2.focus === theme && s2.day === (theme === 'day'), where, `${lang === 'ar' ? 'ArrowLeft (right to left)' : 'ArrowRight'} moves to ${s2.focus} and chooses it`);
      // Tab from Background lands on the checked tile
      await page.focus('.wl-mine__cw .cw__btn'); await page.keyboard.press('Tab'); await page.waitForTimeout(100);
      const s3 = await page.evaluate(() => ({ role: document.activeElement?.getAttribute('role'), on: document.activeElement?.getAttribute('aria-checked') }));
      check(s3.role === 'radio' && s3.on === 'true', where, 'Tab from Background lands on the checked tile');
      await page.locator('.wl-mine__look').scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(OUT, `money-b-welcome-${w}${lang === 'ar' ? '-ar' : ''}${theme === 'day' ? '-day' : ''}.png`), fullPage: false });
      const caught = drain();
      check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    } catch (e) { problem(where, `stopped: ${why(e)}`); }
    await ctx.close();
  }
  // reduced motion: a plain swap (no View Transition)
  {
    const where = 'Welcome Night or Day @375 reduced motion';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 375, { welcomed: false, reducedMotion: 'reduce' });
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('welcome'), { waitUntil: 'networkidle' }); await viewReady(page, 'welcome'); await page.waitForTimeout(600);
      await page.evaluate(() => { window.__vt = 0; const o = document.startViewTransition?.bind(document); if (o) document.startViewTransition = cb => { window.__vt++; return o(cb); }; });
      await page.click('.wl-mine [role="radio"][data-theme="day"]'); await page.waitForTimeout(300);
      const r = await page.evaluate(() => ({ vt: window.__vt, day: document.body.classList.contains('day'), wipe: document.documentElement.classList.contains('theme-wipe') }));
      check(r.vt === 0 && r.day && !r.wipe, where, `Day at once with no wipe (View Transitions ${r.vt})`);
      const caught = drain();
      check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    } catch (e) { problem(where, `stopped: ${why(e)}`); }
    await ctx.close();
  }

  /* ================================================================ 4. Account › Appearance keeps its tiles; Home and Tools open Money */
  for (const w of [375, 768, 1440]) {
    const where = `Account, Home, Tools @${w}`;
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, w);
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('account'), { waitUntil: 'networkidle' }); await viewReady(page, 'account'); await page.waitForTimeout(500);
      const a = await page.evaluate(() => { const g = document.querySelector('[role="radiogroup"][aria-labelledby="acc-theme-h"]'); return { h: document.getElementById('acc-theme-h')?.textContent.trim(), n: g ? g.querySelectorAll('[role="radio"][data-theme]').length : 0 }; });
      check(a.h === 'Night or Day' && a.n === 2, where, `Account › Appearance: #acc-theme-h "${a.h}" labels 2 radios`);
      await page.click('.acc-look [role="radio"][data-theme="day"]'); await page.waitForTimeout(800);
      const d1 = await page.evaluate(() => document.body.classList.contains('day'));
      await page.click('.acc-look [role="radio"][data-theme="night"]'); await page.waitForTimeout(800);
      const d2 = await page.evaluate(() => document.body.classList.contains('day'));
      check(d1 && !d2, where, 'Account: Day, then Night, as before');

      await page.goto(url('home'), { waitUntil: 'networkidle' }); await viewReady(page, 'home'); await page.waitForTimeout(500);
      const hm = await page.evaluate(() => { const a = document.querySelector('.hh__chips a[href="#money"]'), row = a?.parentElement; return { t: a?.textContent.trim(), sw: document.documentElement.scrollWidth, fit: row ? row.scrollWidth <= row.clientWidth + 1 : false, after: a?.previousElementSibling?.getAttribute('href') }; });
      check(hm.t === 'Get paid' && hm.after === '#invoice' && hm.fit && hm.sw <= w, where, `Home: "Get paid" after "New invoice", the row fits (${hm.sw}px)`);
      await page.click('.hh__chips a[href="#money"]'); await viewReady(page, 'money').then(() => ok(`[${where}] Home "Get paid" → #money`), () => problem(where, 'Home "Get paid" did not open #money'));

      await page.goto(url('tools'), { waitUntil: 'networkidle' }); await viewReady(page, 'tools'); await page.waitForTimeout(700);
      const tl = await page.evaluate(() => ({ h1: document.querySelector('#view h1')?.textContent.replace(/\s+/g, ' ').trim(), tile: document.querySelector('a.tl-money[href="#money"]')?.textContent.replace(/\s+/g, ' ').trim(), sw: document.documentElement.scrollWidth }));
      check(/SEVEN TOOLS\./.test(tl.h1 || '') && /ALL YOURS\./.test(tl.h1 || '') && /Money/.test(tl.tile || '') && /By Whop/.test(tl.tile || '') && tl.sw <= w, where, `Tools: "${tl.h1}" and the Money tile ("${tl.tile}")`);
      if (w === 1440) await page.screenshot({ path: path.join(OUT, 'money-b-tools-1440.png'), fullPage: false });
      await page.click('a.tl-money'); await viewReady(page, 'money').then(() => ok(`[${where}] the Money tile → #money`), () => problem(where, 'the Money tile did not open #money'));
      const caught = drain();
      check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    } catch (e) { problem(where, `stopped: ${why(e)}`); }
    await ctx.close();
  }
};
