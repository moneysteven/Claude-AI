// tools/qa-heard.js · Welcome's "How did you hear about us?" (the owner, 26 December 2026: "I want persons to get that
// option after they go through all the process right before they sign up to the app", and the same day "put the option of
// Steven live stream"; docs/CHANGES-2026-12-26.md). Run through tools/qa.js (node tools/qa.js --r2=heard; the full run
// includes it), which passes its helpers in, or on its own: node tools/qa-heard.js (it runs node tools/qa.js --r2=heard
// and exits with its code). CommonJS.
//
// Every other check in tools/qa.js starts as a device that has already answered (newContext's heardSeen); this file turns
// that off, so each context here is a device that has never been asked.
//
//   H1  the business path @390 Night: hello → where → tell → read → plan → here → HEARD → pin, the panel exactly once and
//       right before the PIN; "Step 3 of 3"; 12 options in the owner's order (codes and English labels; "ChatGPT / chat
//       assistant", never AI); brand names and "Steven" kept out of translation (translate="no"); a real radio group (one
//       fieldset with its legend, 12 named radios, one name, the honest line as its description); the codes are the real
//       app's (twitter_x, chat_assistant, …: the server drops any other); Continue waits for a choice, the quiet Skip
//       shows in place of Welcome's Skip; Space and the arrow keys choose, one choice at a time; a tap anywhere on a row
//       chooses it; "Other" shows one optional box inside the group right after its row, says so to a screen reader, takes
//       80 characters counted as the server counts them (80 emoji, never half of one; typing over 80 in the middle keeps
//       the words already there), keeps "<" and ">" as typed and never shows them as markup, and hides again; every
//       control 44 px and named; no AI, free, emoji or "Want me to" in the panel; nothing spills sideways and Continue is on
//       screen and takes the tap with the list longer than the screen; the quiet "Demo: …" line in the panel (the preview
//       sends nothing: no request and no toast over the PIN pad on Continue); Continue → the PIN; Back from the
//       PIN keeps the choice; the answer in the draft, and after the PIN on the new profile and only then on this device
//       (the stand-in for "the sign-up succeeded"); the user's own data download carries it (js/views/my-data.js)
//   H2  Skip @360 (Night, then Day): no toast, the PIN next, the device not yet marked; after the PIN { skipped } on the
//       device, on the profile and in the download; then a new first run on the same device goes from "here" straight to
//       the PIN (never asked twice)
//   H3  a PIN already on @390 Day: "here" still says Continue, the question still comes once, and it says "Let's go"
//       (it is the last step), then the business is added with the answer
//   H4  the CRM path @1440 Day: company → owner → depts → seats → enterprise → HEARD → password → #crm; Back from the
//       password keeps the choice; the CRM business carries the answer
//   H5  never on the Skip-to-sample path, never in "Add a business" (?add=1) or "Open another account" (?account=new);
//       an answer, then Back to "tell" and Skip to the sample, leaves the device unasked (it was never signed up)
//   H6  in Spanish @390: the brand names and "Steven" stay as they are, the rest is Spanish; Day @390 and Night @360 fit
//   H7  js/heard.js keeps only what it knows: an unknown code (the old x and chatgpt among them) is dropped, a skip stays a
//       skip, the "Other" text loses control, invisible and direction characters, keeps the person's own "<" and ">", and
//       is cut to 80 characters as the server counts them (never half an emoji); the 14 new strings in all 19 dictionaries
//       hold no word for AI, no emoji, and keep "Meet Conroy" and {name}
const fs = require('fs'), path = require('path');

if (require.main === module) {
  const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'qa.js'), '--r2=heard', ...process.argv.slice(2)], { stdio: 'inherit' });
  process.exit(r.status == null ? 1 : r.status);
}

const ROOT = path.resolve(__dirname, '..');
// the real app's codes (HEARD_ABOUT_OPTIONS in packages/shared/src/schemas/heard-about.ts and the private.heard_about CHECK)
const CODES = ['twitter_x', 'google', 'chat_assistant', 'linkedin', 'cold_email', 'instagram', 'facebook', 'youtube', 'reddit', 'steven_live', 'friend', 'other'];
const LABELS = ['Twitter / X', 'Google / search engine', 'ChatGPT / chat assistant', 'LinkedIn', 'Cold email', 'Instagram', 'Facebook', 'YouTube', 'Reddit',
  'Steven’s live stream', 'Friend or colleague', 'Other'];
const KEPT = { twitter_x: 'Twitter / X', google: 'Google', chat_assistant: 'ChatGPT', linkedin: 'LinkedIn', instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube', reddit: 'Reddit', steven_live: 'Steven' };
const ES = ['Twitter / X', 'Google / buscador', 'ChatGPT / asistente de chat', 'LinkedIn', 'Correo en frío', 'Instagram', 'Facebook', 'YouTube', 'Reddit',
  'Transmisión en vivo de Steven', 'Amigo o colega', 'Otro'];
const NEW_STRINGS = ['{name}’s live stream', 'chat assistant', 'Cold email', 'Demo: in the real app this goes to the Meet Conroy team.', 'For example: a podcast or a flyer',
  'Friend or colleague', 'HEAR ABOUT US?', 'HOW DID YOU', 'How did you hear about us?', 'One quick question. Pick the one that fits best.', 'search engine', 'Skip this question',
  'Where did you hear about us?', 'Your answer goes to the Meet Conroy team, to help us reach more people like you.'];
// a word for "AI" in the languages that have a short one (the house rule is "Smart", never AI)
const AI_WORDS = /\bAI\b|\bA\.I\.|\bKI\b|\bIA\b|\bИИ\b|人工智能|人工知能|인공지능|\bYZ\b|kecerdasan buatan|akili bandia|trí tuệ nhân tạo|कृत्रिम बुद्धि|الذكاء الاصطناعي/;
const EMOJI = /\p{Extended_Pictographic}/u;
const FREE = /\bfree\b|\bno[- ]cost\b|\bfree of charge\b/i;
// the person's own words, "<", ">" and "&" kept as typed (review P2), never shown as markup
const OTHER_TEXT = 'The <b>Small Biz</b> podcast & a flyer';
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
const PIN = '582039', EMAIL = 'qa-owner@example.com', PW = 'river lantern 4 quiet mornings';

module.exports = async function heardQA({ browser, base, url, check, problem, newContext, watch, viewReady }) {
  /** a device that has never been asked, which writes down each Welcome panel it shows (window.__panels) */
  const fresh = async (w, { day = false, lang = '', welcomed = false } = {}) => {
    const ctx = await newContext(browser, w, { welcomed, heardSeen: false });
    await ctx.addInitScript(({ day, lang }) => {
      try { if (day) localStorage.setItem('mc-theme', JSON.stringify('day')); if (lang) localStorage.setItem('mc-lang', JSON.stringify(lang)); } catch (e) {}
      window.__panels = [];
      const note = el => { const v = el && el.getAttribute('data-panel'); if (v && window.__panels[window.__panels.length - 1] !== v) window.__panels.push(v); };
      new MutationObserver(ms => {
        for (const m of ms) {
          if (m.type === 'attributes') { if (m.target.matches?.('.wl[data-step]')) note(m.target); continue; }
          for (const n of m.addedNodes) if (n.nodeType === 1) note(n.matches('.wl[data-step]') ? n : n.querySelector('.wl[data-step]'));
        }
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-panel'] });
    }, { day, lang });
    const page = await ctx.newPage();
    return { ctx, page, drain: watch(page, base) };
  };
  const panels = page => page.evaluate(() => window.__panels.slice());
  const shown = (page, name, timeout = 6000) => page.waitForSelector(`.wl__panel[data-panel="${name}"]:not([hidden])`, { timeout }).then(() => true, () => false);
  const nextText = page => page.$eval('.wl__next', e => e.textContent.replace(/\s+/g, ' ').trim());
  /** tap a row as a finger does: scrolled to the middle of the screen, then a tap on its words (the row's radio covers it) */
  const pick = async (page, id, on = '.wl-heard__t') => {
    const el = await page.$(`.wl-heard__o[data-heard="${id}"] ${on}`);
    await el.evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(120);
    const b = await el.boundingBox(); await page.mouse.click(b.x + Math.min(12, b.width / 2), b.y + b.height / 2); await page.waitForTimeout(80);
  };
  /** wait until no toast is up (a toast from the step before can sit over the next button when a check jumps ahead) */
  const calm = page => page.waitForFunction(() => !document.querySelector('.toast'), null, { timeout: 10000 }).catch(() => {});
  const store = (page, k) => page.evaluate(k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, k);
  const passFive = async page => {
    const card = await page.waitForSelector('.wl__panel[data-panel="plan"]:not([hidden]) form.ask [data-ask-go], .wl__panel[data-panel="plan"]:not([hidden]) .wl-act', { timeout: 15000 }).catch(() => null);
    if (card && await card.evaluate(e => e.matches('[data-ask-go]'))) await card.click();
    await page.waitForSelector('.wl__panel[data-panel="plan"]:not([hidden]) .wl-act', { timeout: 15000 });
  };
  /** the business path from step 1 to "I'm here for you" */
  const toHere = async (page, name = 'QA Heard Juice Stall') => {
    await page.goto(url('welcome'), { waitUntil: 'networkidle' }); await viewReady(page, 'welcome');
    await page.click('.wl__next'); await page.click('.wl-path[data-path="have"]');
    await page.fill('#wl-does', 'Fresh juice and smoothies from my stall in the market'); await page.fill('#wl-name', name);
    await page.click('.wl__next');
    await page.waitForFunction(() => !!document.querySelector('[data-read] .wl-read__summary'), null, { timeout: 15000 });
    await page.click('.wl__next'); await passFive(page); await page.click('.wl__next');
    await page.waitForSelector('.wl__panel[data-panel="here"]:not([hidden])', { timeout: 6000 });
  };
  /** the CRM path from "where" to the plan */
  const crmToPlan = async (page, { co = 'QA Heard Traders Ltd', name = 'Dana Brown', email = 'dana@qa-heard.example' } = {}) => {
    await page.click('.wl-path[data-path="crm"]');
    await page.fill('#wl-co', co); await page.click('.wl__next');
    await page.fill('#wl-crm-name', name); await page.fill('#wl-crm-email', email); await page.click('.wl__next');
    await page.click('[data-dkey="Sales"]'); await page.click('.wl__next');
    await page.waitForSelector('[data-panel="seats"]:not([hidden]) [data-sn]'); await page.click('.wl__next');
    await page.waitForSelector('[data-panel="enterprise"]:not([hidden]) .wl-ent__sum');
  };
  const typePin = async page => {
    await page.waitForSelector('.wl__panel[data-panel="pin"]:not([hidden]) .pin', { timeout: 6000 });
    for (let round = 0; round < 2; round++) { for (const d of PIN) await page.keyboard.press(d); await page.waitForTimeout(150); }
    await page.waitForSelector('.wl-pin__email input', { timeout: 6000 });
    await page.fill('.wl-pin__email input', EMAIL); await page.click('.wl__next');
  };
  const profile = page => page.evaluate(async () => {
    const b = await import('/js/business.js'), md = await import('/js/views/my-data.js'); const p = b.active();
    return { name: p?.name, heard: p?.heard ?? null, out: p ? md.profileRecord(p).heardAboutUs ?? null : null };
  });
  /** what the panel shows, read the way a person and a screen reader meet it */
  const readPanel = page => page.evaluate(() => {
    const P = document.querySelector('.wl__panel[data-panel="heard"]'), fs = P.querySelector('fieldset.wl-heard'), radios = [...P.querySelectorAll('input[type="radio"]')];
    const note = document.getElementById(fs.getAttribute('aria-describedby') || '-');
    return {
      eyebrow: P.querySelector('.wl__speaker .eyebrow')?.textContent.trim(), h: P.querySelector('h2').textContent.replace(/\s+/g, ' ').trim(),
      legend: fs.querySelector('legend')?.textContent.trim(), note: note?.textContent.replace(/\s+/g, ' ').trim() || '',
      rows: [...P.querySelectorAll('.wl-heard__o')].map(l => ({ id: l.dataset.heard, v: l.querySelector('input').value, t: l.querySelector('[data-heard-t]').textContent.replace(/\s+/g, ' ').trim(),
        kept: [...l.querySelectorAll('bdi[translate="no"]')].map(b => b.textContent.trim()).join(' / '), tno: l.querySelector('[data-heard-t]').getAttribute('translate') })),
      names: [...new Set(radios.map(r => r.name))], types: [...new Set(radios.map(r => r.type))], checked: radios.filter(r => r.checked).map(r => r.value),
      next: { dis: document.querySelector('.wl__next').disabled, t: document.querySelector('.wl__next').textContent.replace(/\s+/g, ' ').trim() },
      skip: (() => { const s = document.querySelector('[data-heard-skip]'); return s ? { shown: !s.hidden && s.getClientRects().length > 0, label: s.getAttribute('aria-label'), t: s.textContent.trim() } : null; })(),
      sample: (() => { const s = document.querySelector('[data-skip]'); return !s || s.hidden || !s.getClientRects().length; })(),
      back: (() => { const b = document.querySelector('.wl__back'); return !!b && !b.hidden; })(),
      other: (() => { const b = P.querySelector('[data-heard-other]'), i = P.querySelector('#wl-heard-other');
        return { shown: !b.hidden && b.getClientRects().length > 0, label: P.querySelector('label[for="wl-heard-other"]')?.textContent.replace(/\s+/g, ' ').trim(), v: i.value,
          inGroup: fs.contains(b) && b.previousElementSibling?.matches('.wl-heard__o[data-heard="other"]'), markup: !!b.querySelector('b, img, script') }; })(),
      text: [P.textContent, ...[...P.querySelectorAll('[aria-label],[placeholder],[title]')].map(e => [e.getAttribute('aria-label'), e.getAttribute('placeholder'), e.getAttribute('title')].join(' ')),
        document.querySelector('[data-heard-skip]')?.getAttribute('aria-label') || ''].join(' ').replace(/\s+/g, ' '),
    };
  });
  /** sideways spill, 44 px targets, names, and whether Continue is on screen and takes the tap */
  const fit = page => page.evaluate(() => {
    const W = innerWidth, H = innerHeight, P = document.querySelector('.wl__panel[data-panel="heard"]'), out = [], small = [], noName = [];
    P.querySelectorAll('*').forEach(e => { const b = e.getBoundingClientRect(); if (b.width > 1 && (b.right > W + 1 || b.left < -1) && !e.closest('.sr-only,[hidden]') && getComputedStyle(e).position !== 'fixed') out.push(e.className || e.tagName); });
    const ctl = [...P.querySelectorAll('.wl-heard__o, #wl-heard-other'), document.querySelector('.wl__next'), document.querySelector('.wl__back'), document.querySelector('[data-heard-skip]')].filter(e => e && e.getClientRects().length);
    ctl.forEach(e => { const b = e.getBoundingClientRect(); if (b.height < 43.5 || (e.tagName !== 'INPUT' && b.width < 43.5)) small.push(`${e.className || e.id} ${Math.round(b.width)}x${Math.round(b.height)}`); });
    P.querySelectorAll('input').forEach(i => { const n = i.labels?.[0]?.textContent.trim() || i.getAttribute('aria-label'); if (!n) noName.push(i.id || i.value); });
    const nx = document.querySelector('.wl__next').getBoundingClientRect(), hit = document.elementFromPoint(nx.left + nx.width / 2, nx.top + nx.height / 2);
    return { out: out.slice(0, 4), small, noName, sw: document.documentElement.scrollWidth, W, longer: document.documentElement.scrollHeight > H + 40,
      nextOn: nx.top >= 0 && nx.bottom <= H + 0.5 && !!hit && document.querySelector('.wl__next').contains(hit) };
  });
  const words = (where, s) => {
    check(!AI_WORDS.test(s) && !FREE.test(s) && !EMOJI.test(s) && !/Want me to/i.test(s), where,
      `no AI, no "free", no emoji, no "Want me to" in the panel${AI_WORDS.test(s) ? ` (AI: ${s.match(AI_WORDS)[0]})` : ''}${FREE.test(s) ? ` (free: ${s.match(FREE)[0]})` : ''}${EMOJI.test(s) ? ` (emoji: ${s.match(EMOJI)[0]})` : ''}`);
  };
  const clean = (where, drain) => { const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean'); };
  const iso = v => typeof v === 'string' && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString() === v;

  /* ---------- H1 · the business path @390 Night */
  {
    const where = 'heard · business path @390';
    console.log(`\n# ${where}`);
    const { ctx, page, drain } = await fresh(390);
    try {
      await toHere(page);
      check(await nextText(page) === 'Continue', where, `"I'm here for you" goes on with "${await nextText(page)}" (the question comes next)`);
      await page.click('.wl__next');
      check(await shown(page, 'heard'), where, 'after "I\'m here for you": the "How did you hear about us?" panel');
      await page.waitForTimeout(500);
      const s = await readPanel(page);
      check(s.eyebrow === 'Step 3 of 3' && s.h === 'HOW DID YOU HEAR ABOUT US?', where, `"${s.h}" (${s.eyebrow})`);
      check(JSON.stringify(s.rows.map(r => r.id)) === JSON.stringify(CODES) && s.rows.every(r => r.v === r.id), where, `12 options in the owner's order: ${s.rows.map(r => r.id).join(', ')}`);
      check(JSON.stringify(s.rows.map(r => r.t)) === JSON.stringify(LABELS), where, `the labels word for word: ${s.rows.map(r => r.t).join(' · ')}`);
      const keptOk = Object.entries(KEPT).every(([id, b]) => s.rows.find(r => r.id === id)?.kept === b) && s.rows.every(r => r.tno === 'no');
      check(keptOk, where, 'Twitter / X, Google, ChatGPT, LinkedIn, Instagram, Facebook, YouTube, Reddit and Steven are never translated (translate="no"), the rest goes through t()');
      check(s.types.join() === 'radio' && s.names.length === 1 && s.legend === 'How did you hear about us?'
        && s.note === 'Your answer goes to the Meet Conroy team, to help us reach more people like you.', where,
        `a real radio group: one fieldset named "${s.legend}", 12 radios with one name, the honest line as its description`);
      const group = page.getByRole('group', { name: 'How did you hear about us?' });
      const named = await group.getByRole('radio').count(), li = await group.getByRole('radio', { name: 'LinkedIn', exact: true }).count();
      check(named === 12 && li === 1, where, `the screen reader meets 12 radios in the group, each named by its label (LinkedIn: ${li})`);
      check(s.next.dis && s.checked.length === 0, where, `nothing chosen at first, and Continue waits for a choice (disabled: ${s.next.dis})`);
      check(s.skip && s.skip.shown && s.skip.label === 'Skip this question' && s.sample && s.back, where, `the quiet Skip ("${s.skip?.t}", named "${s.skip?.label}") in place of Welcome's Skip; Back is there`);
      check(!s.other.shown, where, 'the "Other" box stays hidden until Other is chosen');
      words(where, s.text);
      const f = await fit(page);
      check(!f.out.length && f.sw <= f.W, where, f.out.length || f.sw > f.W ? `spills sideways: ${JSON.stringify(f)}` : `nothing spills sideways (scroll width ${f.sw} of ${f.W})`);
      check(!f.small.length && !f.noName.length, where, f.small.length || f.noName.length ? `targets / names: ${JSON.stringify({ small: f.small, noName: f.noName })}` : 'every row, the box, Skip, Back and Continue are 44 px or more and named');
      check(f.longer && f.nextOn, where, `the list is longer than the phone, and Continue is still on screen and takes the tap (${f.nextOn})`);
      // the keyboard: Space chooses, the arrows move the one choice
      await page.focus('.wl-heard__in[value="twitter_x"]'); await page.keyboard.press('Space');
      const k1 = (await readPanel(page)).checked;
      await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
      const k2 = await readPanel(page);
      check(k1.join() === 'twitter_x' && k2.checked.join() === 'chat_assistant' && !k2.next.dis, where, `Space chooses (${k1.join()}), the arrow keys move the one choice (${k2.checked.join()}), Continue is ready`);
      // a tap anywhere on a row
      await pick(page, 'linkedin');
      const t1 = await readPanel(page);
      check(t1.checked.join() === 'linkedin', where, `a tap on a row's words chooses it, and only it (${t1.checked.join()})`);
      // (then the icon tile, the dot and the words again: the whole row is the tap target)
      // Other: one optional box inside the group right after its row (a screen reader hears it open), 80 characters at most
      // as the server counts them, hidden again for another choice
      await page.evaluate(() => document.querySelectorAll('body > p.sr-only[aria-live="polite"]').forEach(e => { e.textContent = ''; }));
      await pick(page, 'other', '.wl-heard__ic');
      const o1 = await readPanel(page);
      check(o1.checked.join() === 'other' && o1.other.shown && o1.other.label === 'Where did you hear about us? (optional)' && o1.other.inGroup, where,
        `Other shows one optional box, "${o1.other.label}", inside the radio group right after the Other row (${o1.other.inGroup})`);
      const said = await page.waitForFunction(() => [...document.querySelectorAll('body > p.sr-only[aria-live="polite"]')].some(e => e.textContent.trim() === 'Where did you hear about us? (optional)'),
        null, { timeout: 2000 }).then(() => true, () => false);
      check(said, where, 'a polite line tells a screen reader the optional box is there');
      await page.fill('#wl-heard-other', ''); await page.click('#wl-heard-other'); await page.keyboard.type('x'.repeat(100));
      const long = await page.$eval('#wl-heard-other', i => i.value.length);
      check(long === 80, where, `typing 100 characters keeps ${long}`);
      await page.keyboard.press('Home'); await page.keyboard.type('AB');
      const mid = await page.$eval('#wl-heard-other', i => i.value);
      check(mid === 'x'.repeat(80), where, `typing more at the start of a full box cuts what was just typed and keeps the words already there (${mid.length}, ${mid.slice(0, 3)}…)`);
      await page.fill('#wl-heard-other', ''); await page.keyboard.insertText('\u{1F600}'.repeat(100)); await page.waitForTimeout(350);
      const emo = await page.$eval('#wl-heard-other', i => i.value), emoDraft = (await store(page, 'mc-welcome-draft'))?.heardUI?.other || '';
      check([...emo].length === 80 && emo.length === 160 && !LONE.test(emo) && [...emoDraft].length === 80 && !LONE.test(emoDraft), where,
        `80 characters as the server counts them: 100 emoji pasted keep ${[...emo].length} whole emoji (not 40), in the box and in the draft (${[...emoDraft].length})`);
      await page.fill('#wl-heard-other', OTHER_TEXT);
      await pick(page, 'youtube', '.wl-heard__dot');
      const o2 = await readPanel(page);
      await pick(page, 'other');
      const o3 = await readPanel(page);
      check(!o2.other.shown && o3.other.shown && o3.other.v === OTHER_TEXT && !o3.other.markup, where, `another choice hides the box; Other again shows it with the words still there, "<" and ">" as typed and never as markup (${o3.other.v})`);
      const fo = await fit(page);
      check(!fo.out.length && fo.sw <= fo.W && fo.nextOn, where, `with the box open: nothing spills (${fo.sw} of ${fo.W}) and Continue is on screen`);
      // the preview sends nothing: the panel says so, and Continue makes no request and puts no toast over the PIN pad
      const demo = await page.$eval('[data-heard-demo]', e => ({ t: e.textContent.trim(), shown: !e.hidden && e.getClientRects().length > 0 })).catch(() => null);
      check(demo && demo.shown && demo.t === 'Demo: in the real app this goes to the Meet Conroy team.', where, `the panel says it is a demo: "${demo?.t}"`);
      const sent = []; const onReq = r => { if (r.method() !== 'GET' || !r.url().startsWith(base)) sent.push(`${r.method()} ${r.url().replace(base, '/')}`); };
      page.on('request', onReq);
      await page.click('.wl__next');
      check(await shown(page, 'pin'), where, 'Continue → the app PIN step');
      await page.waitForTimeout(600); page.off('request', onReq);
      const toast = await page.$$eval('.toast .toast__text', x => x.map(e => e.textContent.trim()).join(' | '));
      check(!sent.length && !toast, where, sent.length || toast ? `on Continue: ${JSON.stringify({ sent, toast })}` : 'nothing is sent on Continue (no request leaves the page) and no toast covers the PIN pad');
      await page.waitForTimeout(450);                                   // the draft is saved 250 ms after a change
      const dev0 = await store(page, 'mc-heard'), draft = await store(page, 'mc-welcome-draft');
      check(dev0 === null, where, `the device is not marked as asked yet (no account until the PIN step ends): mc-heard ${JSON.stringify(dev0)}`);
      check(draft?.heard?.source === 'other' && draft.heard.other === OTHER_TEXT && iso(draft.heard.at), where, `kept in the draft: ${JSON.stringify(draft?.heard)}`);
      // Back from the PIN: the question with the choice kept
      await page.click('.wl__back');
      const b1 = await shown(page, 'heard') && await readPanel(page);
      check(b1 && b1.checked.join() === 'other' && b1.other.v === OTHER_TEXT, where, 'Back from the PIN comes to the question with the choice and the words kept');
      await page.click('.wl__next'); await shown(page, 'pin');
      await typePin(page);
      await page.waitForFunction(() => location.hash.startsWith('#home'), null, { timeout: 15000 });
      const p = await profile(page);
      check(p.name === 'QA Heard Juice Stall' && p.heard?.source === 'other' && p.heard.other === OTHER_TEXT && iso(p.heard.at), where, `saved on the new business: heard ${JSON.stringify(p.heard)}`);
      check(p.out && p.out.answer === 'Other' && p.out.code === 'other' && p.out.other === OTHER_TEXT && p.out.at === p.heard.at, where, `the user's own data download carries it: heardAboutUs ${JSON.stringify(p.out)}`);
      const dev = await store(page, 'mc-heard');
      check(dev && dev.skipped === false && dev.at === p.heard.at, where, `once the business is added, this device remembers it was asked (mc-heard: ${JSON.stringify(dev)}), so it is never asked again`);
      const seq = await panels(page), i = seq.indexOf('heard');
      check(i > 0 && seq[i - 1] === 'here' && seq.every((v, k) => v !== 'heard' || seq[k + 1] === 'pin') && seq.filter(v => v === 'heard').length === 2 && seq.lastIndexOf('heard') === seq.length - 2,
        where, `the panel comes only between "here" and the PIN (with one Back): ${seq.join(' → ')}`);
    } catch (e) { problem(where, `could not finish: ${e.message.split('\n')[0]}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ---------- H2 · Skip @360, then never asked twice on this device */
  {
    const where = 'heard · Skip, once per device @360';
    console.log(`\n# ${where}`);
    const { ctx, page, drain } = await fresh(360);
    try {
      await toHere(page, 'QA Heard Soap Shop');
      await page.click('.wl__next'); await shown(page, 'heard');
      const f = await fit(page);
      check(!f.out.length && f.sw <= f.W && !f.small.length && f.nextOn, where, f.out.length || f.sw > f.W || f.small.length || !f.nextOn ? `Night @360: ${JSON.stringify(f)}` : `Night @360: nothing spills (${f.sw} of ${f.W}), 44 px targets, Continue on screen`);
      await page.evaluate(async () => (await import('/js/ui.js')).setTheme('day')); await page.waitForTimeout(300);
      const fd = await fit(page);
      check(!fd.out.length && fd.sw <= fd.W && !fd.small.length && fd.nextOn, where, fd.out.length || fd.sw > fd.W || fd.small.length || !fd.nextOn ? `Day @360: ${JSON.stringify(fd)}` : `Day @360: nothing spills (${fd.sw} of ${fd.W}), 44 px targets, Continue on screen`);
      await page.click('[data-heard-skip]');
      check(await shown(page, 'pin'), where, 'Skip goes on to the PIN without an answer');
      const toast = await page.$$eval('.toast .toast__text', x => x.map(e => e.textContent.trim()).join(' | '));
      check(!toast, where, `no toast after Skip${toast ? ` ("${toast}")` : ''}`);
      const dev0 = await store(page, 'mc-heard');
      check(dev0 === null, where, `not marked on the device before the business is added: ${JSON.stringify(dev0)}`);
      await typePin(page);
      await page.waitForFunction(() => location.hash.startsWith('#home'), null, { timeout: 15000 });
      const p = await profile(page), dev = await store(page, 'mc-heard');
      check(dev && dev.skipped === true && dev.at === p.heard?.at, where, `then the skip is remembered on this device: ${JSON.stringify(dev)}`);
      check(p.heard && p.heard.skipped === true && iso(p.heard.at) && !('source' in p.heard), where, `the new business says it was skipped: ${JSON.stringify(p.heard)}`);
      check(p.out && p.out.skipped === true && p.out.at === p.heard.at && !p.out.answer, where, `and so does the download: ${JSON.stringify(p.out)}`);
      // a new first run on the same device (the PIN and the first run cleared, the device's answer kept)
      await page.evaluate(() => { for (const k of ['mc-pin', 'mc-welcomed', 'mc-welcome-draft']) localStorage.removeItem(k); });
      await page.goto(url('home'), { waitUntil: 'networkidle' }); await calm(page);
      await page.evaluate(() => { window.__panels = []; });
      await toHere(page, 'QA Heard Second Run');
      check(await nextText(page) === 'Continue', where, '"here" goes on with Continue (to the PIN)');
      await page.click('.wl__next');
      const pinNext = await shown(page, 'pin'), seq = await panels(page);
      check(pinNext && !seq.includes('heard'), where, `asked only once per device: the second first run goes from "here" straight to the PIN (${seq.slice(-3).join(' → ')})`);
    } catch (e) { problem(where, `could not finish: ${e.message.split('\n')[0]}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ---------- H3 · a PIN already on @390 Day: still once, before the business is added */
  {
    const where = 'heard · PIN already on @390 Day';
    console.log(`\n# ${where}`);
    const { ctx, page, drain } = await fresh(390, { day: true });
    try {
      await page.goto(url('welcome'), { waitUntil: 'networkidle' }); await viewReady(page, 'welcome');
      await page.evaluate(async ([p, e]) => (await import('/js/pin.js')).set(p, { email: e }), [PIN, EMAIL]);
      await toHere(page, 'QA Heard Pin On');
      check(await page.evaluate(() => document.documentElement.classList.contains('theme-day')), where, 'Day is on');
      check(await nextText(page) === 'Continue', where, `with a PIN already on, "here" still says "${await nextText(page)}" (the question is next)`);
      await page.click('.wl__next');
      check(await shown(page, 'heard'), where, 'the question still comes, once');
      await pick(page, 'steven_live'); await page.waitForTimeout(500);
      const s = await readPanel(page);
      check(s.checked.join() === 'steven_live' && s.next.t === 'Let’s go', where, `it is the last step, so it says "${s.next.t}"`);
      const look = await page.evaluate(() => { const on = document.querySelector('.wl-heard__o[data-heard="steven_live"]'), off = document.querySelector('.wl-heard__o[data-heard="twitter_x"]');
        const a = getComputedStyle(on), b = getComputedStyle(off), d = getComputedStyle(on.querySelector('.wl-heard__dot'), '::after');
        return { border: a.borderColor !== b.borderColor || a.backgroundImage !== b.backgroundImage, dot: d.transform };
      });
      check(look.border && look.dot && look.dot !== 'none' && !/matrix\(0, 0, 0, 0/.test(look.dot), where, `Day: the chosen row stands out (its border or fill and the filled dot: ${look.dot})`);
      const f = await fit(page);
      check(!f.out.length && f.sw <= f.W && f.nextOn, where, `Day @390: nothing spills (${f.sw} of ${f.W}), Continue on screen`);
      words(where, s.text);
      await page.click('.wl__next');
      await page.waitForFunction(() => location.hash.startsWith('#home'), null, { timeout: 15000 });
      const p = await profile(page), seq = await panels(page);
      check(p.name === 'QA Heard Pin On' && p.heard?.source === 'steven_live' && p.heard.other === '', where, `the business is added with the answer: ${JSON.stringify(p.heard)}`);
      check(seq.slice(-2).join() === 'here,heard' && !seq.includes('pin'), where, `no PIN step, and the question right before the business is added: ${seq.join(' → ')}`);
    } catch (e) { problem(where, `could not finish: ${e.message.split('\n')[0]}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ---------- H4 · the CRM path @1440 Day: after the plan, before "Create your password" */
  {
    const where = 'heard · CRM path @1440 Day';
    console.log(`\n# ${where}`);
    const { ctx, page, drain } = await fresh(1440, { day: true });
    try {
      await page.goto(url('welcome'), { waitUntil: 'networkidle' }); await viewReady(page, 'welcome');
      await page.click('.wl__next'); await crmToPlan(page);
      check(await nextText(page) === 'Continue', where, `the plan goes on with "${await nextText(page)}"`);
      await page.click('.wl__next');
      check(await shown(page, 'heard'), where, 'after the CRM plan: the question');
      const s = await readPanel(page);
      check(s.eyebrow === 'Step 3 of 3' && s.rows.length === 12 && s.next.dis && s.skip?.shown, where, `"${s.eyebrow}", 12 options, Continue waits, Skip is there`);
      words(where, s.text);
      await pick(page, 'chat_assistant');
      check(await nextText(page) === 'Continue', where, 'Continue (the password comes next)');
      const f = await fit(page);
      check(!f.out.length && f.sw <= f.W && f.nextOn, where, `@1440: nothing spills (${f.sw} of ${f.W}) and Continue is on screen with the long list`);
      await page.click('.wl__next');
      check(await shown(page, 'password'), where, 'then "Create your password"');
      await page.click('.wl__back');
      const b = await shown(page, 'heard') && await readPanel(page);
      check(b && b.checked.join() === 'chat_assistant', where, 'Back from the password comes to the question with the choice kept');
      await page.click('.wl__next');
      await page.waitForSelector('[data-panel="password"]:not([hidden]) .pw__input', { timeout: 6000 });
      await page.click('[data-panel="password"] .pw__input'); await page.keyboard.type(PW);
      await page.click('.wl__next');
      check(await page.waitForFunction(() => location.hash === '#crm', null, { timeout: 15000 }).then(() => true, () => false), where, '"Open my CRM" opens the CRM');
      const p = await profile(page), seq = await panels(page), dev = await store(page, 'mc-heard');
      check(p.heard?.source === 'chat_assistant' && p.heard.other === '' && iso(p.heard.at) && dev?.skipped === false, where, `the CRM business carries the answer (${JSON.stringify(p.heard)}), and the device remembers it`);
      check(p.out?.answer === 'ChatGPT / chat assistant' && p.out.code === 'chat_assistant' && !('other' in p.out), where, `the download: ${JSON.stringify(p.out)}`);
      const i = seq.indexOf('heard');
      check(i > 0 && seq[i - 1] === 'enterprise' && seq.every((v, k) => v !== 'heard' || seq[k + 1] === 'password'), where, `the panel comes only between the plan and the password: ${seq.join(' → ')}`);
    } catch (e) { problem(where, `could not finish: ${e.message.split('\n')[0]}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ---------- H5 · never on Skip, in "Add a business" or in "Open another account" */
  {
    const where = 'heard · Skip to the sample';
    console.log(`\n# ${where}`);
    const { ctx, page, drain } = await fresh(390);
    try {
      await page.goto(url('welcome'), { waitUntil: 'networkidle' }); await viewReady(page, 'welcome');
      await page.click('[data-skip]');
      await page.waitForFunction(() => location.hash.startsWith('#home'), null, { timeout: 10000 });
      await page.waitForTimeout(400);
      const seq = await panels(page), dev = await store(page, 'mc-heard');
      check(!seq.includes('heard') && dev === null, where, `Skip goes to the sample and never asks (${seq.join(' → ')}; nothing stored on the device)`);
    } catch (e) { problem(where, `could not finish: ${e.message.split('\n')[0]}`); }
    clean(where, drain);
    await ctx.close();
  }
  {
    const where = 'heard · Back, then Skip to the sample';
    console.log(`\n# ${where}`);
    const { ctx, page, drain } = await fresh(390);
    try {
      await toHere(page, 'QA Heard Left Early');
      await page.click('.wl__next'); await shown(page, 'heard');
      await pick(page, 'linkedin'); await page.click('.wl__next');
      check(await shown(page, 'pin'), where, 'an answer, then the PIN');
      const steps = [];
      for (const to of ['heard', 'here', 'plan', 'read', 'tell']) { await calm(page); await page.click('.wl__back'); steps.push(await shown(page, to) ? to : `not ${to}`); }
      check(steps.join() === 'heard,here,plan,read,tell', where, `Back all the way to the business words: ${steps.join(' → ')}`);
      await page.click('[data-skip]');
      await page.waitForFunction(() => location.hash.startsWith('#home'), null, { timeout: 10000 });
      await page.waitForTimeout(400);
      const dev = await store(page, 'mc-heard'), added = await page.evaluate(async () => (await import('/js/business.js')).list().some(x => x.name === 'QA Heard Left Early'));
      check(dev === null && !added, where, `Skip to the sample leaves this device unasked (mc-heard ${JSON.stringify(dev)}; no business added: ${!added}), so a real sign-up later still asks`);
    } catch (e) { problem(where, `could not finish: ${e.message.split('\n')[0]}`); }
    clean(where, drain);
    await ctx.close();
  }
  {
    const where = 'heard · Add a business (?add=1)';
    console.log(`\n# ${where}`);
    const { ctx, page, drain } = await fresh(390, { welcomed: true });
    try {
      await page.goto(url('welcome?add=1'), { waitUntil: 'networkidle' }); await viewReady(page, 'welcome');
      await page.click('.wl-path[data-path="have"]');
      await page.fill('#wl-does', 'Hand-made soaps and body butter'); await page.fill('#wl-name', 'QA Heard Added');
      await page.click('.wl__next');
      await page.waitForFunction(() => !!document.querySelector('[data-read] .wl-read__summary'), null, { timeout: 15000 });
      await page.click('.wl__next'); await passFive(page); await page.click('.wl__next');
      const back = await page.waitForFunction(() => !location.hash.startsWith('#welcome'), null, { timeout: 8000 }).then(() => true, () => false);
      const seq = await panels(page), dev = await store(page, 'mc-heard');
      const added = await page.evaluate(async () => { const b = await import('/js/business.js'); const p = b.list().find(x => x.name === 'QA Heard Added'); return p ? { heard: p.heard ?? null } : null; });
      check(back && added && added.heard === null && !seq.includes('heard') && dev === null, where,
        `the business is added without the question (${seq.join(' → ')} → ${page.url().replace(base, '/')}; added: ${JSON.stringify(added)}; device: ${JSON.stringify(dev)})`);
      // and the CRM path in "Add a business": the plan goes straight to the password
      await calm(page);
      await page.goto(url('welcome?add=1'), { waitUntil: 'networkidle' }); await viewReady(page, 'welcome');
      await page.evaluate(() => { window.__panels = []; });
      await crmToPlan(page, { co: 'QA Heard Added Ltd', email: 'dana@qa-heard-added.example' }); await page.click('.wl__next');
      const pw = await shown(page, 'password'), seq2 = await panels(page);
      check(pw && !seq2.includes('heard'), where, `the CRM path in "Add a business": the plan goes straight to the password (${seq2.slice(-2).join(' → ')})`);
    } catch (e) { problem(where, `could not finish: ${e.message.split('\n')[0]}`); }
    clean(where, drain);
    await ctx.close();
  }
  {
    const where = 'heard · Open another account (?account=new)';
    console.log(`\n# ${where}`);
    const { ctx, page, drain } = await fresh(390, { welcomed: true });
    try {
      await page.goto(url('welcome?account=new'), { waitUntil: 'networkidle' }); await viewReady(page, 'welcome');
      await page.fill('#wl-acct-email', 'staff@qa-heard.example'); await page.click('.wl__next');
      await crmToPlan(page, { co: 'QA Heard Second Account', name: 'Sam Staff', email: 'staff@qa-heard.example' }); await page.click('.wl__next');
      const pw = await shown(page, 'password'), seq = await panels(page), dev = await store(page, 'mc-heard');
      check(pw && !seq.includes('heard') && dev === null, where, `a new account goes from the plan to the password, never the question (${seq.join(' → ')})`);
    } catch (e) { problem(where, `could not finish: ${e.message.split('\n')[0]}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ---------- H6 · Spanish @390: brand names and "Steven" kept, the rest translated */
  {
    const where = 'heard · Spanish @390';
    console.log(`\n# ${where}`);
    const { ctx, page, drain } = await fresh(390, { lang: 'es' });
    try {
      await toHere(page, 'QA Heard Puesto');
      await page.click('.wl__next'); await shown(page, 'heard'); await page.waitForTimeout(500);
      const s = await readPanel(page);
      check(JSON.stringify(s.rows.map(r => r.t)) === JSON.stringify(ES), where, `in Spanish: ${s.rows.map(r => r.t).join(' · ')}`);
      check(s.h === '¿CÓMO TE ENTERASTE DE NOSOTROS?' && s.legend === '¿Cómo te enteraste de nosotros?', where, `the heading and the group's name follow the language: "${s.h}"`);
      words(where, s.text);
      const f = await fit(page);
      check(!f.out.length && f.sw <= f.W && f.nextOn, where, `Spanish @390: nothing spills (${f.sw} of ${f.W}), Continue on screen`);
    } catch (e) { problem(where, `could not finish: ${e.message.split('\n')[0]}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ---------- H7 · js/heard.js keeps only what it knows; the dictionaries */
  {
    const where = 'heard · the answer is checked';
    console.log(`\n# ${where}`);
    const { ctx, page, drain } = await fresh(390, { welcomed: true });
    try {
      await page.goto(url('home'), { waitUntil: 'networkidle' });
      const r = await page.evaluate(async () => {
        const h = await import('/js/heard.js');
        const nasty = h.heardRecord({ source: 'other', other: '<img src=x onerror=alert(1)>\u202e\u0007 ' + 'z'.repeat(200), at: 'nonsense' });
        return { ids: h.HEARD.map(o => o.id), unknown: h.heardRecord({ source: 'tiktok', other: 'x' }), junk: h.heardRecord('other'), none: h.heardRecord(null),
          old: [h.heardRecord({ source: 'x' }), h.heardRecord({ source: 'chatgpt' })],
          skip: h.heardRecord({ skipped: true, at: '2026-12-26T10:00:00.000Z' }), plain: h.heardRecord({ source: 'linkedin', other: 'should go' }), nasty, max: h.HEARD_OTHER_MAX, spaces: h.heardOther('  a \n\t  b  '),
          angle: h.heardOther('<b>Radio</b> 99.1 FM'), emoji: h.heardOther('\u{1F600}'.repeat(100)), edge: h.heardOther('a'.repeat(79) + '\u{1F600}\u{1F600}'),
          hidden: h.heardOther('\u200eabc\u200f d\u061ce\u2060f\u200b\u{E0041}\u{E007F}') };
      });
      check(JSON.stringify(r.ids) === JSON.stringify(CODES), where, `js/heard.js: the 12 codes in order (${r.ids.join(', ')})`);
      check(r.unknown === null && r.junk === null && r.none === null && r.old.every(v => v === null), where, 'an unknown code (the old x and chatgpt among them) or a broken value is dropped (null), never a reason to stop the sign-up');
      check(r.skip && r.skip.skipped === true && r.skip.at === '2026-12-26T10:00:00.000Z' && Object.keys(r.skip).length === 2, where, `a skip stays a skip: ${JSON.stringify(r.skip)}`);
      check(r.plain && r.plain.source === 'linkedin' && r.plain.other === '', where, 'words are kept only with "Other"');
      check(r.nasty && !/[\u202e\u0007]/.test(r.nasty.other) && r.nasty.other.startsWith('<img src=x onerror=alert(1)> zzz') && [...r.nasty.other].length === 80 && r.max === 80
        && !Number.isNaN(Date.parse(r.nasty.at)) && r.spaces === 'a b' && r.hidden === 'abc def', where,
        `the "Other" words lose control, invisible and direction characters (${JSON.stringify(r.hidden)}), are cut to 80 (${[...(r.nasty?.other || '')].length}) and a bad time is replaced`);
      check(r.angle === '<b>Radio</b> 99.1 FM' && r.nasty.other.includes('<img'), where, `the person's own "<" and ">" are kept as typed (${r.angle}); every place that shows them escapes them`);
      check([...r.emoji].length === 80 && !LONE.test(r.emoji) && r.edge === 'a'.repeat(79) + '\u{1F600}', where,
        `80 characters as the server counts them: 100 emoji keep ${[...r.emoji].length} whole ones, and 79 letters + 2 emoji keep one whole emoji, never half`);
    } catch (e) { problem(where, `could not finish: ${e.message.split('\n')[0]}`); }
    clean(where, drain);
    await ctx.close();
    // the 14 new strings in the 19 dictionaries
    const w2 = 'heard · the 19 dictionaries';
    console.log(`\n# ${w2}`);
    const src = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'strings.en.json'), 'utf8'));
    check(NEW_STRINGS.every(k => src.includes(k)) && !NEW_STRINGS.some(k => AI_WORDS.test(k) || EMOJI.test(k) || FREE.test(k)), w2, `the ${NEW_STRINGS.length} new strings are in the catalogue, in English with no AI, emoji or "free"`);
    const bad = [];
    for (const f of fs.readdirSync(path.join(ROOT, 'js', 'i18n')).filter(f => /^[a-z]+\.js$/.test(f))) {
      const code = f.replace('.js', ''), txt = fs.readFileSync(path.join(ROOT, 'js', 'i18n', f), 'utf8');
      const d = JSON.parse(txt.slice(txt.indexOf('export default ') + 15).replace(/;\s*$/, ''));
      for (const k of NEW_STRINGS) {
        const v = d[k];
        if (typeof v !== 'string' || !v.trim()) { bad.push(`${code}: missing "${k}"`); continue; }
        if (AI_WORDS.test(v) || EMOJI.test(v)) bad.push(`${code}: "${v}"`);
        if (/Meet Conroy/.test(k) && !/Meet Conroy/.test(v)) bad.push(`${code}: Meet Conroy lost in "${v}"`);
        if (/\{name\}/.test(k) && !/\{name\}/.test(v)) bad.push(`${code}: {name} lost in "${v}"`);
      }
    }
    check(!bad.length, w2, bad.length ? bad.slice(0, 6).join(' | ') : 'all 19 languages have the 14 strings, none says AI or holds an emoji, "Meet Conroy" and {name} kept');
  }
};
