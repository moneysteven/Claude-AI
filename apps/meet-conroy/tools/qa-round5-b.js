// tools/qa-round5-b.js · round 5, part B: asking before guessing, in Conroy
// (docs/design-2026-12-22/BUILD-BRIEF-preview-round5.md B.3, docs/design-2026-12-22/ask-first.md). Run through
// tools/qa.js (node tools/qa.js --r2=round5-b; the full run includes it), which passes its helpers in. CommonJS.
//
//   B1  the question bank and the card's frame: every B.2 example is a bank question word for word; every bank and frame
//       string is in content/strings.en.json and in all 19 dictionaries; none says "free", "no cost" or "AI", or has an emoji
//   B2  a card (a running business, no Smart assistant): at most 3 questions; at most 6 taps on a pick-one question and 8 on
//       a pick-all one; every question has "Type my own" and "Skip, use your best judgement"; each question is a labelled
//       group; the main button says what it does; while it waits the status reads "I'm here for you"
//   B3  the main button works with nothing answered and gives a result (a finished message with a "Based on" line, never a
//       list of options to choose from)
//   B4  a saved business fact is never asked twice: answer once, ask the same job again, no card
//   B5  money and legal jobs after "just do it": no card, and "I used: …" (the payment link's Confirm card, the legal answer)
//   B6  "Want me to" and "Would you like me to" never appear in Conroy's own replies (every reply here, and the source)
//   B7  the sample salon asks "Which day?" for the message where it used to assume Sunday (B13), with its open days
//   B8  research: the card has "Start research" and the usage line; the sample result has the seven headings in order,
//       "Sample", "Look deeper"; rules and tax add "General guidance, not legal advice. For legal decisions, speak to a lawyer."
//   B9  reduced motion: the card appears with no sliding (no transform in its animation)
//   and: on a phone, a card taller than the screen opens at its first question (between the bar and the message box)
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const CODES = ['ar', 'de', 'es', 'fil', 'fr', 'hi', 'ht', 'it', 'ja', 'jam', 'ko', 'nl', 'pt', 'ru', 'sw', 'tr', 'vi', 'yo', 'zh'];
const loadDict = code => { const s = fs.readFileSync(path.join(ROOT, 'js/i18n', `${code}.js`), 'utf8'); return JSON.parse(s.slice(s.indexOf('export default ') + 15, s.lastIndexOf('}') + 1)); };
const norm = s => String(s).replace(/(?<![\w{])\d[\d,.]*(?![\w}])/g, '{0}');   // the extractor's key for numbers in a string
// B.2: the examples that must match the bank word for word
const B2 = ["What's the price?", 'Who are you sending it to?', 'Is there a real offer right now?', 'Do customers book a time with you, or order something?',
  'What do happy customers say they love about it?', 'Where do customers find you now?', 'About how many people could you message today?',
  'How much can you put in to start? You can skip this.', 'How many hours a week can you give it?', 'What do you want most in the next 30 days?',
  'Which currency do your customers pay in?', 'Which country is the business in, or will it be?', 'In a few words, what do you sell?', 'Is this right: {industry}?',
  'Do you have a name yet?', 'How much, and in which currency?', 'What should people type at checkout?', 'One payment, or every month?',
  'Which sale, and how much back?', 'When did they pay, and in which currency?', 'What are you selling?', 'What will they be able to do after?',
  'What do people often ask you for help with?', 'Which days are you open?', 'Where do you post?', 'When do your customers look at their phones most?',
  'After people see your post, what should they do?', 'Who leads this department?', 'What should they be able to do?', 'Which day?',
  'Which times are still open?', 'What will this help you decide?', 'Which country or area?'];
const FRAME = ['A few quick questions, so I get this right.', 'Type my own', 'Skip, use your best judgement', 'Then I’ll {result}.',
  'Write it', 'Make the quote', 'Start research', 'Look deeper', 'Build my website', 'Make the link', 'Make my plan',
  "I'll remember your answers about the business, so I don't ask again.", 'This uses about {amount} of your plan. Nothing is used until you tap {button}.',
  'Based on:', '(you said)', '(your usual)', '(my choice)', 'Same as last time: {value}', 'Remember {price} as your price for {product}?',
  'Working out what I need to ask…', 'I used: {facts}. Change any of these before you confirm.', 'I used: {facts}. Tap any of these to change it.',
  'price left for you to fill in', 'Nobody owes you money right now.',
  'Your question', 'Where and when', 'The answer', 'What I found', 'Sources', 'How sure I am', 'Next step', 'I looked into: {what}',
  'For {place}. Checked on {date}.', 'Sure', 'Fairly sure', 'Not sure', 'no date shown', 'General guidance, not legal advice. For legal decisions, speak to a lawyer.'];
const BAD = /\bfree\b|\bno cost\b|\bAI\b|[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const OFFER = /\b(?:want me to|would you like me to|do you want me to)\b/i;

module.exports = async function round5B(h) {
  const { browser, url, check, problem, newContext, bizContext, watch, base, viewReady } = h;

  /* ---------- B1: the bank, word for word, in 20 languages, with no banned word */
  {
    const where = 'round5-b · strings';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390); const page = await ctx.newPage();
    try {
      await page.goto(url('home'), { waitUntil: 'networkidle' });
      const bank = await page.evaluate(async () => {
        const A = await import('/js/ask.js');
        const v = { price: 'US$40', industry: '{industry}', tax: 'GCT', local: 'J$', amount: '40', percent: '10', products: [], customers: [], sales: [], days: [], slots: [], people: [], departments: [], buyers: [] };
        const qs = [], taps = [];
        for (const [k, B] of Object.entries(A.BANK)) { if (k === 'custom') continue; qs.push(B.q(v)); (B.taps(v) || []).forEach(x => taps.push(x.label)); (B.taps2 ? B.taps2(v) : []).forEach(x => taps.push(x.label)); }
        const wills = Object.entries(A.JOBS).map(([, j]) => j.will({}, { channel: 'WhatsApp', day: 'Thursday', followDay: 'Thursday', time: '10:00', countryName: 'Jamaica', name: 'Marcia' }));
        return { qs, taps, wills, n: Object.keys(A.BANK).length };
      });
      const qs = bank.qs.map(s => s.replace(/’/g, "'"));
      const missing = B2.filter(s => !qs.includes(s.replace(/’/g, "'")));
      check(!missing.length, where, `every B.2 example is a bank question word for word (${B2.length - missing.length}/${B2.length})${missing.length ? `: missing ${missing.join(' | ')}` : ''}`);
      const all = [...bank.qs, ...bank.taps, ...bank.wills, ...FRAME];
      const bad = all.filter(s => BAD.test(s));
      check(!bad.length, where, `no bank, tap, "Then I'll" or frame string says "free", "no cost" or "AI", or has an emoji (${all.length} strings)${bad.length ? `: ${bad.slice(0, 3).join(' | ')}` : ''}`);
      const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/strings.en.json'), 'utf8'));
      const enKeys = new Set(Array.isArray(en) ? en : Object.keys(en.strings || en));
      const keyOf = s => norm(s.replace(/'/g, '’'));
      const want = [...new Set([...FRAME, ...B2.filter(s => s !== 'Is this right: {industry}?')].map(s => s))];
      const inEn = s => enKeys.has(s) || enKeys.has(s.replace(/'/g, '’')) || enKeys.has(keyOf(s)) || enKeys.has(norm(s));
      const noEn = want.filter(s => !inEn(s));
      check(!noEn.length, where, `the frame and the B.2 questions are in content/strings.en.json (${want.length - noEn.length}/${want.length})${noEn.length ? `: ${noEn.slice(0, 4).join(' | ')}` : ''}`);
      let gaps = 0; const gapList = [];
      for (const code of CODES) {
        const d = loadDict(code);
        for (const s of want) { const k = [s, s.replace(/'/g, '’'), keyOf(s), norm(s)].find(x => x in d); if (!k || !String(d[k]).trim()) { gaps++; if (gapList.length < 4) gapList.push(`${code}: ${s}`); } }
      }
      check(!gaps, where, `the frame and the B.2 questions are translated in all 19 languages${gaps ? ` (${gaps} gaps: ${gapList.join(' | ')})` : ''}`);
      // the source: no offer in a string Conroy says (the ASK rule names the phrase only to forbid it)
      const files = ['js/views/conroy.js', 'js/advice.js', 'js/data.js', 'js/views/autopost.js', 'js/views/invoice.js', 'js/ask.js', 'js/conroy-money.js'];
      const hits = [];
      for (const f of files) fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').forEach((l, i) => { if (OFFER.test(l) && !/no "would you like me to"|never says|OFFER\b/.test(l)) hits.push(`${f}:${i + 1}`); });
      check(!hits.length, where, `"Want me to" and "Would you like me to" are in none of Conroy's strings (${files.length} files)${hits.length ? `: ${hits.join(', ')}` : ''}`);
    } catch (e) { problem(where, e.message); }
    await ctx.close();
  }

  /* ---------- B2 to B6: the card in chat, a running business, no Smart assistant */
  for (const w of [390, 1440]) {
    const where = `round5-b · chat @${w}`;
    console.log(`\n# ${where}`);
    const ctx = await bizContext(browser, w, 'running'); const page = await ctx.newPage(); const drain = watch(page, base);
    const said = [];
    const newest = () => page.evaluate(() => {
      const m = [...document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)')].pop();
      const f = m?.querySelector('form.ask');
      return { id: m?.dataset.id || '', text: (m?.querySelector('.cx-msg__body')?.textContent || '').replace(/\s+/g, ' ').trim(), card: !!f && !f.classList.contains('is-done'),
        drafts: [...(m?.querySelectorAll('.cx-draft__text, .cx-draft textarea, .cx-draft p') || [])].map(x => x.value || x.textContent).join(' '),
        based: (m?.querySelector('.ask-based')?.textContent || '').replace(/\s+/g, ' ').trim(),
        used: [...document.querySelectorAll('.v-conroy .ask-used')].map(x => x.textContent).pop() || '' };
    });
    const send = async q => {
      const n0 = await page.$$eval('.v-conroy .cx-msg--conroy:not(.is-thinking)', e => e.length);
      await page.fill('#cx-input', q); await page.keyboard.press('Enter');
      await page.waitForFunction(n => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > n && !document.querySelector('.v-conroy .cx-caret'), n0, { timeout: 12000 }).catch(() => {});
      await page.waitForTimeout(450);
      const r = await newest(); said.push(r.text, r.drafts); return r;
    };
    const go = async () => {
      const n0 = await page.$$eval('.v-conroy .cx-msg--conroy:not(.is-thinking)', e => e.length);
      await page.click('.v-conroy form.ask:not(.is-done) [data-ask-go]');
      await page.waitForFunction(n => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > n && !document.querySelector('.v-conroy .cx-caret') && !document.querySelector('.v-conroy conroy-thinking'), n0, { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(450);
      const r = await newest(); said.push(r.text, r.drafts); return r;
    };
    try {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      // B2: the sales message card
      const c1 = await send('Write a sales message for my business');
      const shape = await page.evaluate(() => {
        const f = [...document.querySelectorAll('.v-conroy form.ask')].pop(); if (!f) return null;
        const sets = [...f.querySelectorAll('fieldset.ask__set')];
        return { n: sets.length, sets: sets.map(fs => {
          const lab = document.getElementById(fs.getAttribute('aria-labelledby') || '');
          const taps = [...fs.querySelectorAll('.ask__taps:not(.ask__taps--2) input')].filter(i => i.value !== '__own' && i.value !== '__skip' && i.value !== '__last');
          const words = [...fs.querySelectorAll('.ask__tap span')].map(s => s.textContent.trim());
          const small = [...fs.querySelectorAll('.ask__tap span')].filter(s => s.getBoundingClientRect().height < 44 && s.offsetParent).length;
          return { label: (lab?.textContent || '').trim(), multi: fs.dataset.multi === '1', taps: taps.length, own: words.includes('Type my own'), skip: words.includes('Skip, use your best judgement'), small };
        }), btn: (f.querySelector('[data-ask-go]')?.textContent || '').trim(), will: (f.querySelector('[data-will]')?.textContent || '').trim(),
          live: f.querySelector('[data-will]')?.getAttribute('aria-live'), status: [...document.querySelectorAll('[data-presence-text]')].map(x => x.textContent.trim()) };
      });
      if (!shape) problem(where, `"Write a sales message" shows no question card ("${c1.text.slice(0, 80)}")`);
      else {
        check(shape.n >= 1 && shape.n <= 3, where, `a card has 1 to 3 questions (${shape.n})`);
        check(shape.sets.every(s => s.taps <= (s.multi ? 8 : 6)), where, `at most 6 taps on a pick-one question and 8 on a pick-all one (${shape.sets.map(s => `${s.multi ? 'all' : 'one'}:${s.taps}`).join(', ')})`);
        check(shape.sets.every(s => s.own && s.skip), where, 'every question has "Type my own" and "Skip, use your best judgement"');
        check(shape.sets.every(s => s.label.length > 3), where, `each question is a group labelled by its question ("${shape.sets.map(s => s.label).join('" · "')}")`);
        check(shape.sets.every(s => !s.small), where, 'every tap answer is at least 44 px tall');
        check(shape.btn === 'Write it' && /^Then I.ll /.test(shape.will) && shape.live === 'polite', where, `the main button says what it does ("${shape.btn}"), with the "Then I'll" line read politely ("${shape.will.slice(0, 70)}")`);
        check(shape.status.every(s => s === "I'm here for you"), where, `while the card waits the status reads "I'm here for you" (${[...new Set(shape.status)].join(' | ')})`);
      }
      // the card is Conroy's answer: on a phone it opens at its first question, between the bar and the message box
      if (shape && w === 390) {
        const seen = await page.waitForFunction(() => {
          const f = [...document.querySelectorAll('.v-conroy form.ask')].pop(), lg = f?.querySelector('.ask__legend');
          const bar = document.querySelector('.v-conroy .cx-bar'), dock = document.querySelector('.v-conroy .cx-dock');
          if (!lg || !bar || !dock) return false;
          const r = lg.getBoundingClientRect();
          return r.top >= bar.getBoundingClientRect().bottom - 1 && r.bottom <= dock.getBoundingClientRect().top + 1;
        }, null, { timeout: 4000 }).then(() => true, () => false);
        check(seen, where, 'a card taller than the phone screen opens at its first question, not scrolled past it');
      }
      // B3: nothing answered, the main button still gives the finished result
      if (shape) {
        const r1 = await go();
        check(!r1.card && (r1.drafts.length > 20 || r1.text.length > 40) && /Based on:/.test(r1.based), where, `nothing answered: the main button gives the finished message and a "Based on" line ("${r1.based.slice(0, 80)}")`);
        check(!/\b(?:option|options)\b.*\?|which one would you like/i.test(r1.text), where, 'the result is the result, not a list of options to choose from');
      }
      // B4: answer once (price typed, WhatsApp, 10 to 30), then the same job: no card
      const c2 = await send('Get my first 10 customers online');
      if (c2.card) {
        await page.evaluate(() => {
          const f = [...document.querySelectorAll('.v-conroy form.ask')].pop();
          const tap = (key, val) => { const i = f.querySelector(`fieldset[data-key="${key}"] input[value="${val}"]`); if (i && !i.checked) i.click(); };
          tap('biz.channels', 'whatsapp'); tap('biz.reach', '10');
          const own = f.querySelector('fieldset[data-key="offer.price"] input[value="__own"]'); if (own) { own.click(); const b = f.querySelector('fieldset[data-key="offer.price"] .ask__box'); b.value = 'US$25'; b.dispatchEvent(new Event('input', { bubbles: true })); }
        });
        await page.waitForTimeout(150);
        const r2 = await go();
        check(/US\$25/.test(`${r2.text} ${r2.drafts} ${r2.based}`) && /\(you said\)/.test(r2.based), where, `the answers are used and shown ("${r2.based.slice(0, 90)}")`);
        const saved = await page.evaluate(async () => { const b = await import('/js/business.js'); const f = b.active().facts || {}; return Object.keys(f); });
        check(['biz.channels', 'biz.reach', 'offer.price'].every(k => saved.includes(k)), where, `the business answers are kept on the profile (${saved.join(', ')})`);
        const again = await send('Get my first 10 customers online');
        check(!again.card, where, 'the same job again: the saved facts are not asked twice (no card)');
      } else problem(where, `"Get my first 10 customers online" shows no card ("${c2.text.slice(0, 80)}")`);
      // B5: "just do it" on a money job and a legal job
      const m1 = await send('Make a payment link for my rum cake at US$40, just do it');
      await page.waitForSelector('.v-conroy [data-money-card] .ask-used', { timeout: 6000 }).catch(() => {});
      const used = await page.evaluate(() => [...document.querySelectorAll('.v-conroy [data-money-card] .ask-used')].map(x => x.textContent.trim()).pop() || '');
      check(!m1.card && /^I used: .*one payment.*Change any of these before you confirm\.$/.test(used), where, `a payment link after "just do it": no card, and the Confirm card says "${used.slice(0, 90)}"`);
      const l1 = await send('How do I register my business? Just do it, no questions');
      // (review B-18: a legal answer has no Confirm button, so its line says each fact can be tapped, and the fact is
      // there to tap in "Based on"; this replaces the older check for "… before you confirm." on a legal answer)
      check(!l1.card && /I used: .+\. Tap any of these to change it\./.test(l1.text) && !/before you confirm/.test(l1.text) && /\(my choice\)|\(your usual\)/.test(l1.based), where, `a legal answer after "just do it" says what it used, and each one can be tapped ("${(l1.text.match(/I used:[^\n]*/) || [''])[0]}" · "${l1.based}")`);
      const tapFact = await page.evaluate(() => { const m = [...document.querySelectorAll('.v-conroy .cx-msg--conroy')].pop(); return !!m?.querySelector('.ask-based button, .ask-based [data-based-key], .ask-based [role="button"]'); });
      check(tapFact, where, 'the country it used is a button in "Based on" (tap to change it)');
      // B8: research, the card and the sample result
      const rs = await send('Find me suppliers for candle wax');
      const rsCard = await page.evaluate(() => { const f = [...document.querySelectorAll('.v-conroy form.ask')].pop(); return f && !f.classList.contains('is-done') ? { btn: f.querySelector('[data-ask-go]')?.textContent.trim(), usage: f.querySelector('.ask__usage')?.textContent.trim() || '' } : null; });
      check(!!rsCard && rsCard.btn === 'Start research' && /^This uses about .+ of your plan\. Nothing is used until you tap Start research\.$/.test(rsCard.usage), where, `research asks first: "${rsCard?.btn}", "${(rsCard?.usage || '').slice(0, 70)}"`);
      if (rsCard) {
        const n0 = await page.$$eval('.v-conroy .cx-msg--conroy', e => e.length);
        await page.click('.v-conroy form.ask:not(.is-done) [data-ask-go]');
        const brain = await page.waitForSelector('.v-conroy .cx-rs-brain conroy-thinking', { timeout: 3000 }).then(() => true).catch(() => false);
        await page.waitForSelector('.v-conroy .cx-rs', { timeout: 12000 }).catch(() => {});
        const res = await page.evaluate(() => { const r = [...document.querySelectorAll('.v-conroy .cx-rs')].pop(); return r ? { hs: [...r.querySelectorAll('.cx-rs__h')].map(x => x.textContent.trim()), tag: r.querySelector('.cx-rs__tag')?.textContent.trim(), deeper: !!r.querySelector('[data-act="rs-deeper"]'), text: r.textContent } : null; });
        check(brain, where, 'while research "runs", the medium brain shows with the research steps');
        check(!!res && res.hs.join('|') === 'Your question|Where and when|The answer|What I found|Sources|How sure I am|Next step', where, `the sample result has the seven headings in order (${res?.hs.join(' · ')})`);
        check(!!res && /Sample/.test(res.tag) && res.deeper && /Not sure/.test(res.text), where, 'the result is labelled "Sample", says "Not sure" (nothing was looked up) and offers "Look deeper"');
        void n0;
      }
      const rl = await send('Look up the rules for selling food in Jamaica');
      if (rl.card) await go();
      const legal = await page.evaluate(() => [...document.querySelectorAll('.v-conroy .cx-rs .ask-legal')].map(x => x.textContent.trim()).pop() || '');
      check(legal === 'General guidance, not legal advice. For legal decisions, speak to a lawyer.', where, `rules research carries the legal line ("${legal}")`);
      // B6: no offer anywhere in what Conroy said here
      const offers = said.filter(s => OFFER.test(s || ''));
      check(!offers.length, where, `"Want me to" / "Would you like me to" in none of Conroy's ${said.length / 2} replies${offers.length ? `: "${offers[0].slice(0, 80)}"` : ''}`);
    } catch (e) { problem(where, e.message); }
    drain(where); await ctx.close();
  }

  /* ---------- B7: the sample salon asks "Which day?" (B13) */
  {
    const where = 'round5-b · sample salon';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      const n0 = await page.$$eval('.v-conroy .cx-msg--conroy:not(.is-thinking)', e => e.length);
      await page.fill('#cx-input', 'Text Shanique to come in'); await page.keyboard.press('Enter');
      await page.waitForFunction(n => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > n, n0, { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(400);
      const card = await page.evaluate(() => { const f = [...document.querySelectorAll('.v-conroy form.ask')].pop(); return f ? { q: [...f.querySelectorAll('.ask__qt')].map(x => x.textContent.trim()), taps: [...f.querySelectorAll('fieldset[data-key="job.day"] .ask__tap span')].map(x => x.textContent.trim()) } : null; });
      check(!!card && card.q[0] === 'Which day?' && card.taps.includes('Tuesday') && !card.taps.includes('Monday'), where, `the message to Shanique asks "Which day?" with the open days, not Monday (${card ? card.taps.join(', ') : 'no card'})`);
      if (card) {
        await page.click('.v-conroy form.ask:not(.is-done) fieldset[data-key="job.day"] .ask__tap:has(input[value="tue"])');
        await page.waitForSelector('.v-conroy form.ask:not(.is-done) fieldset[data-key="job.day"] input[value="tue"]:checked', { timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(200);
        await page.click('.v-conroy form.ask:not(.is-done) [data-ask-go]');
        await page.waitForSelector('.v-conroy .ask-based', { timeout: 8000 }).catch(() => {});
        const out = await page.evaluate(() => { const m = [...document.querySelectorAll('.v-conroy .cx-msg--conroy')].pop(); return { d: m?.querySelector('.cx-drafts')?.textContent || '', b: m?.querySelector('.ask-based')?.textContent.replace(/\s+/g, ' ') || '' }; });
        check(/Tuesday/.test(out.d) && /Tuesday \(you said\)/.test(out.b), where, `the message uses the day they picked, and says so ("${out.b.trim()}")`);
      }
    } catch (e) { problem(where, e.message); }
    drain(where); await ctx.close();
  }

  /* ---------- review fixes (round 5 fix-B): prices per product, "your usual", who owes, links, skips, captions */
  {
    const where = 'round5-b · review fixes';
    console.log(`\n# ${where}`);
    const ctx = await bizContext(browser, 390, 'running'); const page = await ctx.newPage(); const drain = watch(page, base);
    const last = () => page.evaluate(() => {
      const m = [...document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)')].pop();
      const f = m?.querySelector('form.ask');
      return { text: (m?.querySelector('.cx-msg__body')?.innerText || '').trim(), card: !!f && !f.classList.contains('is-done'),
        qs: f ? [...f.querySelectorAll('fieldset[data-key]')].map(fs => ({ key: fs.dataset.key, q: (fs.querySelector('.ask__qt')?.textContent || '').trim() })) : [],
        drafts: [...(m?.querySelectorAll('.cx-draft') || [])].map(x => x.innerText).join(' ').replace(/\s+/g, ' '), nDrafts: m?.querySelectorAll('.cx-draft').length || 0,
        based: (m?.querySelector('.ask-based')?.textContent || '').replace(/\s+/g, ' ').trim(), chips: m?.querySelectorAll('.cx-chips, .chips').length || 0 };
    });
    const count = () => page.$$eval('.v-conroy .cx-msg--conroy:not(.is-thinking)', e => e.length);
    const send = async q => {
      const n0 = await count();
      await page.fill('#cx-input', q); await page.keyboard.press('Enter');
      await page.waitForFunction(n => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > n && !document.querySelector('.v-conroy .cx-caret'), n0, { timeout: 12000 }).catch(() => {});
      await page.waitForTimeout(400); return last();
    };
    const go = async () => {
      const n0 = await count();
      await page.locator('.v-conroy form.ask:not(.is-done) [data-ask-go]').last().click();   // the newest card
      await page.waitForFunction(n => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > n && !document.querySelector('.v-conroy .cx-caret') && !document.querySelector('.v-conroy .cx-msg conroy-thinking'), n0, { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(450); return last();
    };
    const tapIn = (key, val) => page.evaluate(({ key, val }) => { const f = [...document.querySelectorAll('.v-conroy form.ask:not(.is-done)')].pop(); const i = f?.querySelector(`fieldset[data-key="${key}"] input[value="${val}"]`); if (i && !i.checked) i.click(); return !!i; }, { key, val });
    const facts = () => page.evaluate(async () => (await import('/js/business.js')).active().facts || {});
    try {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      // B-01: a price saved 91 days ago is confirmed with "Yes": the price stays the price, never the word "Yes"
      await page.evaluate(async () => { const b = await import('/js/business.js'); const p = b.active(); b.update(p.id, { facts: { 'offer.price': { value: 'J$350', id: '', at: new Date(Date.now() - 91 * 864e5).toISOString() } } }); });
      const s1 = await send('Write a sales message for my business');
      const stillQ = s1.qs.find(q => q.key === 'offer.price')?.q || '';
      check(s1.card && stillQ === 'Still J$350?', where, `a price older than 90 days is confirmed, not asked again ("${stillQ}")`);
      if (s1.card) {
        const tapped = await tapIn('offer.price', 'usual');
        const r1 = await go(), f1 = (await facts())['offer.price'] || {};
        check(tapped && f1.value === 'J$350' && /J\$350 \(your usual\)/.test(r1.based) && !/\bYes \(your usual\)/.test(r1.based) && /J\$350/.test(r1.drafts),
          where, `"Yes" keeps the saved price (fact "${f1.value}", "${r1.based.slice(0, 80)}")`);
        check(Date.now() - Date.parse(f1.at || 0) < 864e5, where, 'confirming the price makes it current again (90 more days before it is asked)');
      }
      // B-02: a saved price in the draft is "(your usual)" in "Based on", never "[YOUR PRICE] (my choice)"
      let s2 = await send('Write a sales message for my business');
      if (s2.card) s2 = await go();
      check(/J\$350 \(your usual\)/.test(s2.based) && !/\[YOUR PRICE\]/.test(`${s2.based} ${s2.drafts}`), where, `the saved price is used and marked "(your usual)" ("${s2.based.slice(0, 80)}")`);
      // B-03 and B-20: the patty price is never used for lunch boxes; the price is asked for lunch boxes, and a skip leaves a gap
      await page.evaluate(async () => { const A = await import('/js/ask.js'); const b = await import('/js/business.js'); A.rememberPrice(b.active(), 'J$350', 'Beef and callaloo patties'); });
      const s3 = await send('Write a sales message for my lunch boxes');
      check(s3.card && s3.qs.some(q => q.key === 'offer.price' && q.q === 'What’s the price?') && !s3.qs.some(q => q.key === 'sale.product'), where, `lunch boxes: the price is asked for them ("${s3.qs.map(q => q.q).join(' · ')}")`);
      const r3 = s3.card ? await go() : s3;
      check(!/J\$350/.test(`${r3.drafts} ${r3.based}`) && !/patties|callaloo/i.test(`${r3.drafts} ${r3.based}`) && /lunch box/i.test(r3.drafts), where, `a lunch-box message never shows the patty price or patties ("${r3.drafts.slice(0, 70)}")`);
      check(/price left for you to fill in/.test(r3.based) && !/\[YOUR PRICE\] \(my choice\)/.test(r3.based), where, `a skipped price is a gap to fill in, not "(my choice)" ("${r3.based.slice(0, 80)}")`);
      // B-04: who owes me money, "Get paid" on the card, a follow-up by name: answers, never a menu of options
      const o1 = await send('who owes me money');
      check(!o1.card && /Nobody owes you money right now\./.test(o1.text) && !o1.chips, where, `"who owes me money" with nothing owed says so ("${o1.text.slice(0, 50)}")`);
      await page.evaluate(async () => { const b = await import('/js/business.js'); const id = b.active().id; localStorage.setItem(`mc-invoices-${id}`, JSON.stringify([{ id: 'INV-0007', type: 'invoice', client: 'Andre Brown', issued: '2026-12-01', due: '2026-12-08', status: 'made', items: [{ desc: 'Lunch boxes', qty: 10, price: 900 }] }, { id: 'INV-0008', type: 'invoice', client: 'Paid Person', issued: '2026-12-02', due: '2026-12-09', status: 'paid', items: [{ desc: 'Patties', qty: 2, price: 350 }] }])); });
      const o2 = await send('Who owes me money?');
      check(!o2.card && /INV-0007/.test(o2.text) && !/INV-0008/.test(o2.text) && /Andre/.test(o2.drafts) && !o2.chips, where, `the invoices still owed are listed, with a reminder (${o2.nDrafts} draft)`);
      const u1 = await send('Can you sort out my thing please');
      if (u1.card && u1.qs.some(q => q.key === 'goal.result')) {
        await tapIn('goal.result', 'paid');
        const u2 = await go();
        check(!u2.chips && /INV-0007|Nobody owes you money right now/.test(u2.text) && /Get paid \(you said\)/.test(u2.based), where, `"Get paid" on the card gives the invoices still owed, not a menu ("${u2.text.slice(0, 60)}")`);
      } else problem(where, `an unclear request shows no "What do you want this to get you?" card ("${u1.text.slice(0, 60)}")`);
      const fu = await send('Follow up with Marcia');
      check(!fu.qs.some(q => q.key === 'fu.who') && (fu.card || /Marcia/.test(fu.drafts)), where, `"Follow up with Marcia" is the follow-up job, without asking who (${fu.qs.map(q => q.key).join(', ') || 'no card'})`);
      if (fu.card) { const f2 = await go(); check(/Hi Marcia/.test(f2.drafts) && /Marcia \(you said\)/.test(f2.based), where, `the follow-up is written to Marcia ("${f2.drafts.slice(0, 60)}")`); }
      // B-12: a goal said in the message is the answer: no card
      const g1 = await send('I want more orders');
      check(!g1.card && /More orders \(you said\)/.test(g1.based) && g1.nDrafts >= 1, where, `"I want more orders" is not asked again ("${g1.based}")`);
      // B-08: a caption is written at once, with "Based on"
      const c1 = await send('Write a caption for this photo');
      check(!c1.card && c1.nDrafts >= 1 && /Based on:/.test(c1.based), where, `a caption comes at once, with what it used ("${c1.based.slice(0, 70)}")`);
      // B-09: a post about a special asks what the offer is and when it ends
      const p1 = await send('Post about our Saturday special');
      check(p1.card && p1.qs[0]?.key === 'po.offer' && !p1.qs.some(q => q.key === 'po.about'), where, `"Post about our Saturday special" asks the offer first (${p1.qs.map(q => q.key).join(', ')})`);
      if (p1.card) {
        await page.evaluate(() => { const f = [...document.querySelectorAll('.v-conroy form.ask:not(.is-done)')].pop(); f.querySelector('fieldset[data-key="po.offer"] input[value="__own"]').click(); const b = f.querySelector('fieldset[data-key="po.offer"] .ask__box'); b.value = '2 patties for J$600'; b.dispatchEvent(new Event('input', { bubbles: true })); });
        const p2 = await go();
        check(/2 patties for J\$600/.test(p2.drafts), where, `the post leads with the offer ("${p2.drafts.slice(0, 60)}")`);
      }
      // B-11: "just do it" on a sales message still says what it used
      const j1 = await send('Write a sales message for my coco bread, just do it');
      check(!j1.card && /Based on:/.test(j1.based) && /\(my choice\)|\(you said\)/.test(j1.based), where, `"just do it" gives the result with a "Based on" line ("${j1.based.slice(0, 70)}")`);
      // B-05: "for 40" is the amount, not what the link is for
      const k1 = await send('Make a payment link for 40');
      check(k1.card && k1.qs.some(q => q.key === 'link.for' && q.q === 'What is the payment for?'), where, `"Make a payment link for 40" asks what it is for (${k1.qs.map(q => q.q).join(' · ')})`);
      if (k1.card) await go();
      // B-14: a receipt's currency Conroy picked is in "I used"
      const rc = await send('Make a receipt for Andre, 2500');
      if (rc.card) {
        await go(); await page.waitForSelector('.v-conroy [data-money-card] .ask-used', { timeout: 6000 }).catch(() => {});
        const used = await page.evaluate(() => [...document.querySelectorAll('.v-conroy [data-money-card] .ask-used')].map(x => x.textContent.trim()).pop() || '');
        check(/^I used: .*paid today.*·\s*(?:J\$|US\$).*Change any of these before you confirm\.$/.test(used), where, `a skipped receipt lists the day and the currency it used ("${used}")`);
      } else problem(where, `"Make a receipt for Andre, 2500" shows no card ("${rc.text.slice(0, 60)}")`);
      // B-06: two skips turn asking off for posts; taking it out of Memory turns it back on until two new skips
      for (let i = 0; i < 2; i++) { const x = await send('Write a post for this week'); if (x.card) await go(); }
      const off = await send('Write a post for this week');
      await page.evaluate(async () => { const br = await import('/js/brain.js'); const b = await import('/js/business.js'); const r = br.list(b.active().id).find(x => String(x.source?.ref || '') === 'ask-go:mkt.post'); if (r) br.forget(r.id); });
      const on1 = await send('Write a post for this week'); if (on1.card) await go();
      const on2 = await send('Write a post for this week');
      check(!off.card && on1.card && on2.card, where, `asking comes back after "go ahead" is removed from Memory, and one skip does not turn it off again (${!off.card}, ${on1.card}, ${on2.card})`);
      // B-16: the card's heading is read once
      const heads = await page.evaluate(() => { const f = [...document.querySelectorAll('.v-conroy form.ask')].pop(); const m = f?.closest('.cx-msg'); return (m?.innerText.match(/A few quick questions, so I get this right\./g) || []).length; });
      check(heads === 1, where, `the card's heading is said once (${heads})`);
    } catch (e) { problem(where, e.message); }
    drain(where); await ctx.close();
  }
  /* ---------- review fixes: the sample salon's message to Shanique (B-15) and "Which day?" from tomorrow (B-19) */
  {
    const where = 'round5-b · sample follow-up';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      const n0 = await page.$$eval('.v-conroy .cx-msg--conroy:not(.is-thinking)', e => e.length);
      await page.fill('#cx-input', 'Text Shanique'); await page.keyboard.press('Enter');
      await page.waitForFunction(n => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > n, n0, { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(400);
      const days = await page.evaluate(() => [...document.querySelectorAll('.v-conroy form.ask:not(.is-done) fieldset[data-key="job.day"] .ask__tap input')].map(i => i.value).filter(v => !/^__/.test(v)));
      const tomorrow = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][(new Date().getDay() + 1) % 7];
      check(days.length >= 1 && days.length <= 6 && (days[0] === tomorrow || !days.includes(tomorrow)), where, `"Which day?" starts from tomorrow (${days.join(', ')})`);
      await page.click('.v-conroy form.ask:not(.is-done) [data-ask-go]');
      await page.waitForSelector('.v-conroy .ask-based', { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(300);
      const out = await page.evaluate(() => { const m = [...document.querySelectorAll('.v-conroy .cx-msg--conroy')].pop(); return { n: m?.querySelectorAll('.cx-draft').length || 0, d: m?.querySelector('.cx-drafts')?.textContent || '', b: m?.querySelector('.ask-based')?.textContent.replace(/\s+/g, ' ') || '' }; });
      check(out.n === 2 && /Sunday/.test(out.d) && /Sunday \(my choice\)/.test(out.b), where, `a skip uses the day her notes say she likes, and the promised follow-up comes too (${out.n} drafts, "${out.b.trim()}")`);
    } catch (e) { problem(where, e.message); }
    drain(where); await ctx.close();
  }

  /* ---------- whole-app review R-1: a price in a question or a what-if is never offered as "your price" (B21) */
  {
    const where = 'round5-b · price chip';
    console.log(`\n# ${where}`);
    const ctx = await bizContext(browser, 390, 'running'); const page = await ctx.newPage(); const drain = watch(page, base);
    const send = async q => {
      const n0 = await page.$$eval('.v-conroy .cx-msg--conroy:not(.is-thinking)', e => e.length);
      await page.fill('#cx-input', q); await page.keyboard.press('Enter');
      await page.waitForFunction(n => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > n && !document.querySelector('.v-conroy .cx-caret') && !document.querySelector('.v-conroy .cx-msg[aria-busy]'), n0, { timeout: 12000 }).catch(() => {});
      await page.waitForTimeout(450);
      return page.evaluate(() => { const m = [...document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)')].pop(); const c = m?.querySelector('.cx-price');
        return { chip: c ? (c.querySelector('.cx-price__q')?.textContent || '').trim() : '', text: (m?.querySelector('.cx-msg__body')?.textContent || '').replace(/\s+/g, ' ').trim() }; });
    };
    try {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      // the reader itself: questions and what-ifs give nothing; a price said as theirs gives the price and the product
      const pm = await page.evaluate(async () => {
        const b = await import('/js/brain.js');
        const asks = ['If I sell something for US$20 on my storefront, how much do I get?', 'How much is the fee if I sell at US$50?', 'Is US$9 too low for my cake?',
          'What if I charge US$30 for the class?', 'Should I charge $40 for braids', 'Can I sell it for US$9', 'Braids are $40, is that too low', 'If we charge J$2000 for delivery'];
        const says = [['My rum cake is J$2,500', 'J$2,500', 'rum cake'], ['I charge $40 for braids', '$40', 'braids'], ['The price for a box is US$15', 'US$15', 'a box'], ['I sell my patties for J$300', 'J$300', 'patties']];
        return { asked: asks.filter(s => b.priceMention(s) != null), said: says.filter(([s, p, w]) => { const r = b.priceMention(s); return !r || r.price !== p || r.product !== w; }).map(x => x[0]) };
      });
      check(!pm.asked.length, where, `a question or a what-if with a price in it is not a price to remember${pm.asked.length ? `: ${pm.asked.join(' | ')}` : ''}`);
      check(!pm.said.length, where, `a price said as theirs is found with its product${pm.said.length ? `: ${pm.said.join(' | ')}` : ''}`);
      // the chat: the reviewer's question gets its answer and no "Remember US$20 as your price for …?" chip
      const q1 = await send('If I sell something for US$20 on my storefront, how much do I get?');
      check(!q1.chip && q1.text.length > 20, where, `the fee question is answered with no price chip${q1.chip ? ` ("${q1.chip}")` : ''}`);
      const q2 = await send('Is US$9 too low for my cake?');
      check(!q2.chip, where, `"Is US$9 too low for my cake?" shows no price chip${q2.chip ? ` ("${q2.chip}")` : ''}`);
      const s1 = await send('I charge $40 for braids');
      check(s1.chip === 'Remember $40 as your price for braids?', where, `a price said as theirs is offered with one tap ("${s1.chip}")`);
      if (s1.chip) {
        await page.locator('.v-conroy .cx-price [data-act="price-yes"]').last().click(); await page.waitForTimeout(400);
        const kept = await page.evaluate(async () => { const A = await import('/js/ask.js'), b = await import('/js/business.js'); return { price: A.priceFor(b.active(), 'braids'), chip: !!document.querySelector('.v-conroy .cx-price') }; });
        check(/40/.test(kept.price) && !kept.chip, where, `Yes keeps it as the price for braids ("${kept.price}"), and the chip goes`);
      }
    } catch (e) { problem(where, e.message); }
    drain(where); await ctx.close();
  }

  /* ---------- whole-app review R-3 (B46): "Who leads this department?" is asked, and its answer heads the department */
  {
    const where = 'round5-b · department lead';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390); const page = await ctx.newPage(); const drain = watch(page, base);
    const st = () => page.evaluate(async () => {
      const c = await import('/js/crm.js'), b = await import('/js/business.js'); const o = c.get(b.activeId());
      const f = document.querySelector('.v-crm .crm-lead form.ask:not(.is-done)');
      return { card: !!f, dept: (document.querySelector('.v-crm .crm-lead__now')?.textContent || '').trim(), q: (f?.querySelector('.ask__qt')?.textContent || '').trim(),
        taps: f ? [...f.querySelectorAll('.ask__tap input')].map(i => i.dataset.label) : [], desc: f?.getAttribute('aria-describedby') || '',
        depts: (o?.departments || []).map(d => ({ name: d.name, roles: d.people.map(p => `${p.name || 'open'}:${p.role}`), lead: d.lead || '', asked: !!d.leadAsked })),
        done: [...document.querySelectorAll('.v-crm .crm-lead__done li')].map(x => x.textContent.replace(/\s+/g, ' ').trim()) };
    });
    try {
      await page.goto(url('home'), { waitUntil: 'networkidle' }); await viewReady(page, 'home');
      // a CRM-only sign-up as Welcome makes it: departments with seats, nobody chosen to lead (B46)
      await page.evaluate(async () => {
        const b = await import('/js/business.js'), c = await import('/js/crm.js');
        const p = b.add({ kind: 'crm', name: 'QA Lead Co', nameFrom: 'owner', stage: 'running', owner: 'Marcia', country: 'JM', currency: 'JMD' });
        c.create({ businessId: p.id, company: 'QA Lead Co', owner: { name: 'Marcia Grant', email: 'marcia@example.com' }, departments: [{ name: 'Sales', seats: 3 }, { name: 'Deliveries', seats: 2 }] });
        const o = c.get(p.id); c.updatePerson(p.id, o.departments[0].people[1].id, { name: 'Andre Brown' });
      });
      await page.goto(url('crm'), { waitUntil: 'networkidle' }); await viewReady(page, 'crm'); await page.waitForTimeout(400);
      const s0 = await st();
      check(s0.depts.every(d => d.roles.every(r => !/:manager$/.test(r))), where, `the sign-up makes nobody a manager without asking (${s0.depts.map(d => `${d.name}: ${d.roles.join(',')}`).join(' · ')})`);
      check(s0.card && s0.dept === 'Sales' && s0.q === 'Who leads this department?' && s0.taps[0] === 'Me for now' && s0.taps.includes('Andre Brown') && s0.desc === 'crm-lead-d',
        where, `the first open of #crm asks "${s0.q}" for ${s0.dept} (${s0.taps.join(', ')})`);
      await page.locator('.v-crm .crm-lead form.ask .ask__tap', { hasText: 'Andre Brown' }).click();
      await page.locator('.v-crm .crm-lead [data-ask-go]').click(); await page.waitForTimeout(500);
      const s1 = await st(), sales = s1.depts.find(d => d.name === 'Sales');
      check(sales.roles.includes('Andre Brown:manager') && sales.roles.filter(r => /:manager$/.test(r)).length === 1 && /Based on: Andre Brown \(you said\)/.test(s1.done[0] || ''), where, `the answer makes Andre Brown the manager of Sales, and says so ("${s1.done[0] || ''}")`);
      const head = await page.evaluate(() => (document.querySelector('.v-crm .crm-dept[data-dept] .crm-dept__lead')?.textContent || '').replace(/\s+/g, ' ').trim());
      check(/Andre Brown/.test(head) && /Manager/.test(head), where, `the chart heads Sales with its manager ("${head.slice(0, 50)}")`);
      check(s1.card && s1.dept === 'Deliveries', where, `then the next department is asked (${s1.dept || 'no card'})`);
      // a skip: Conroy's choice is the owner, for now, said in "Based on"
      await page.locator('.v-crm .crm-lead [data-ask-go]').click(); await page.waitForTimeout(500);
      const s2 = await st(), del = s2.depts.find(d => d.name === 'Deliveries');
      check(!s2.card && del.lead === 'owner' && del.asked && del.roles.every(r => /:staff$/.test(r)) && /Based on: Me for now \(my choice\)/.test(s2.done[1] || ''), where, `a skip leaves the owner leading Deliveries for now ("${s2.done[1] || ''}")`);
      // a person in Sales sees their manager
      await page.evaluate(async () => { const c = await import('/js/crm.js'), b = await import('/js/business.js'); const o = c.get(b.activeId()); sessionStorage.setItem(`mc-crm-viewas-${b.activeId()}`, JSON.stringify(o.departments[0].people[0].id)); });
      await page.goto(url('home'), { waitUntil: 'networkidle' }); await viewReady(page, 'home');
      await page.goto(url('crm'), { waitUntil: 'networkidle' }); await viewReady(page, 'crm'); await page.waitForTimeout(300);
      const mgr = await page.evaluate(() => (document.querySelector('.v-crm .crm-place')?.textContent || '').replace(/\s+/g, ' '));
      check(/Your manager: Andre Brown/.test(mgr), where, `a person in Sales sees "Your manager: Andre Brown" ("${mgr.trim().slice(0, 70)}")`);
      const back = page.locator('.v-crm [data-act="viewas-off"]'); if (await back.count()) { await back.click(); await page.waitForTimeout(300); }
      // a department added in #crm is asked too; a typed name heads it
      await page.click('.v-crm [data-act="add-dept"]'); await page.waitForSelector('#crm-nd', { timeout: 4000 });
      await page.fill('#crm-nd', 'Kitchen'); await page.keyboard.press('Enter'); await page.waitForTimeout(600);
      const s3 = await st();
      check(s3.card && s3.dept === 'Kitchen', where, `a new department is asked who leads it (${s3.dept || 'no card'})`);
      if (s3.card) {
        await page.locator('.v-crm .crm-lead form.ask .ask__tap--own').click();
        await page.fill('.v-crm .crm-lead form.ask .ask__box', 'Shanique Lee'); await page.locator('.v-crm .crm-lead [data-ask-go]').click(); await page.waitForTimeout(500);
        const k = (await st()).depts.find(d => d.name === 'Kitchen');
        check(k && k.roles.join() === 'Shanique Lee:manager', where, `"Type my own" names the department's manager (${k ? k.roles.join(',') : 'none'})`);
      }
    } catch (e) { problem(where, e.message); }
    drain(where); await ctx.close();
  }

  /* ---------- B9: reduced motion, the card appears with no sliding */
  {
    const where = 'round5-b · reduced motion';
    console.log(`\n# ${where}`);
    const ctx = await bizContext(browser, 390, 'running', { reducedMotion: 'reduce' }); const page = await ctx.newPage();
    try {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      await page.fill('#cx-input', 'Write a post for this week'); await page.keyboard.press('Enter');
      await page.waitForSelector('.v-conroy form.ask', { timeout: 10000 }).catch(() => {});
      const m = await page.evaluate(() => {
        const f = document.querySelector('.v-conroy form.ask'); if (!f) return null;
        const cs = getComputedStyle(f), name = cs.animationName;
        let kf = '';
        for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch (e) { continue; } const walk = rs => { for (const r of rs) { if (r.type === 7 && r.name === name) kf += r.cssText; if (r.cssRules) walk(r.cssRules); } }; walk(rules); }
        return { name, dur: parseFloat(cs.animationDuration), transform: cs.transform, kfTransform: /transform|translate|scale/.test(kf) };
      });
      check(!!m && m.transform === 'none' && !m.kfTransform && (m.name === 'none' || m.dur >= 0.4), where, `the card fades (${m ? `${m.name} ${m.dur}s` : 'no card'}), with no transform`);
    } catch (e) { problem(where, e.message); }
    await ctx.close();
  }
};
