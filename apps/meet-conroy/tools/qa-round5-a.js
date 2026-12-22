// tools/qa-round5-a.js · round 5, part A: the Thinking Brain and every wait it replaces
// (docs/design-2026-12-22/BUILD-BRIEF-preview-round5.md A.3, docs/design-2026-12-22/thinking-brain.md). Run through
// tools/qa.js (node tools/qa.js --r2=round5-a; the full run includes it), which passes its helpers in. CommonJS.
//
//   A1  every A.2 string is in content/strings.en.json and in all 19 dictionaries; none says "AI", "free" or "no cost" or
//       has an emoji; the built-in "Loading…" list in js/thinking.js matches each dictionary's "Loading…"
//   A2  the 300 ms rule: a wait under a third of a second shows nothing; a longer one shows the brain for at least 600 ms
//   A3  TB-1, one beat: every brain on the kit page reports the same (currentTime − delay) mod 1.6 s (within 50 ms), and
//       ring 2 and ring 3 lag ring 1 by 0.2 s and 0.4 s
//   A4  no brain animation repeats faster than once a second, and nothing on a waiting screen repeats under 0.34 s
//   A5  frames (paused at T = 0, 0.48, 0.68, 0.8, 0.88, 1.6 s): the glow smallest at 0 and largest at 0.8, the rings
//       brightest in turn at 0.48, 0.68 and 0.88, frames 0 and 1.6 the same
//   A6  reduced motion: only the 3.2 s fade runs on .tb__glow and .tb__halo, no transform, no rings, the words show on
//       every size; frames at 0, 0.8, 1.6, 2.4, 3.2 s change only the opacity; the chat's large mark fades while thinking;
//       a brain fades in and out (never on or off in one frame); a 250 ms download never shows the Download button's
//       brain (the 300 ms rule), a longer one fades it in
//   A7  Arabic: the small brain sits to the right of its words and progress fills from the right
//   A8  every aria-busy area (watched on every screen this file opens) holds a brain, or is a busy control with words
//   A9  time-out: ai.ask() stubbed to wait 24 s: "This is taking longer than usual." and Try again at 20 s in the chat,
//       15 s for the Welcome read and the notes summary, 17 s for the design maker (Try again between the words and "Use
//       the quick design instead"); each Try again starts exactly one new attempt; the chat says "Conroy is thinking" to a
//       screen reader once; a job question ("What should I post this week?") keeps the status on "Thinking…" and the
//       chat's marks lit until its card or answer shows, never "I'm here for you" while Conroy works
//   A10 TB-4: the Face ID (Account), face lock (lock screen), fingerprint (PIN pad key) and recording (Create) waits show
//       the calm idle emblem with its words, and no pulsing brain
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const CODES = ['ar', 'de', 'es', 'fil', 'fr', 'hi', 'ht', 'it', 'ja', 'jam', 'ko', 'nl', 'pt', 'ru', 'sw', 'tr', 'vi', 'yo', 'zh'];
const SLOW = 'This is taking longer than usual.';
// the brief's A.2 list, word for word
const A2 = ['Conroy is thinking…', 'Getting it ready…', 'Loading…', 'Checking…', 'Saving…', 'Sending…', SLOW, 'Try again',
  "You're offline. I'll try again when you're back online.", 'I could not finish this right now. Please try again in a minute.',
  'Follow the prompt on your phone', 'Show what you have so far', 'Recording… {n} seconds', "Taking you to Whop's secure checkout…",
  'Checking your payment…', 'Getting your balance…', 'Sending your refund…', 'Loading your customers…', 'Making your report…',
  'Making your QR code…', 'Building your website…', 'Researching…', "You can leave this screen. I'll tell you when it's ready.", 'done',
  'Reading what you wrote', 'Finding what kind of business it is', 'Writing it back to you',
  'Reading your answers', 'Choosing your five things', 'Putting them in order',
  'Writing your pages', 'Choosing pictures', 'Checking it on a phone',
  'Understanding your question', 'Finding sources', 'Checking the facts', 'Writing your answer',
  'Conroy is writing…'];
const loadDict = code => { const s = fs.readFileSync(path.join(ROOT, 'js/i18n', `${code}.js`), 'utf8'); return JSON.parse(s.slice(s.indexOf('export default ') + 15, s.lastIndexOf('}') + 1)); };

/* every element that turns aria-busy is looked at 350 ms later (after the 300 ms rule): a brain inside, or a busy control
   with words. Live regions are recorded too, so "heard once" can be counted. */
function pageWatch() {
  window.__busy = { seen: 0, bad: [] }; window.__said = [];
  const BRAIN = 'conroy-thinking, .tb, .tb-idle, conroy-mark[state="thinking"], conroy-mark[data-light], .dl[data-state="preparing"]';
  const CTL = 'button, [role="button"], [role="switch"], a[href], input';
  const named = el => (el.textContent || '').trim() || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby');
  const test = el => {
    if (!el.isConnected || el.getAttribute('aria-busy') !== 'true') return;
    window.__busy.seen++;
    if (el.matches(BRAIN) || el.querySelector(BRAIN)) return;
    if (el.matches(CTL) && named(el)) return;
    window.__busy.bad.push(`${el.tagName.toLowerCase()}.${String(el.className).trim().split(/\s+/).slice(0, 2).join('.')}`);
  };
  const look = el => { if (el.nodeType === 1 && el.getAttribute('aria-busy') === 'true') setTimeout(() => test(el), 350); };
  const LIVE = '[aria-live="polite"], [aria-live="assertive"], [role="status"], [role="alert"]';
  const said = n => { const el = n.nodeType === 1 ? n : n.parentElement; const r = el && el.closest(LIVE); if (!r || r.closest('[aria-hidden="true"]') || r.getAttribute('aria-live') === 'off') return; const t = r.textContent.trim(); if (t) window.__said.push(t); };
  const go = () => new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === 'attributes') look(m.target);
      else { said(m.target); m.addedNodes.forEach(n => { if (n.nodeType === 1) { look(n); n.querySelectorAll('[aria-busy="true"]').forEach(look); } }); }
    }
  }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-busy'] });
  if (document.documentElement) go(); else document.addEventListener('DOMContentLoaded', go);
  // the phone's own prompt (a passkey): held open for qa-cred-delay ms, so the wait can be looked at
  try {
    const c = navigator.credentials, wrap = k => { const f = c[k].bind(c); c[k] = async o => { const ms = +localStorage.getItem('qa-cred-delay') || 0; if (ms) await new Promise(r => setTimeout(r, ms)); return f(o); }; };
    if (c) { wrap('create'); wrap('get'); }
  } catch (e) {}
}
/** ai.ask() that waits 24 s (and stops on abort), counting each attempt. */
function slowAI() {
  window.__calls = 0;
  window.claude = { use: async () => (turns, opts) => new Promise((res, rej) => {
    window.__calls++;
    const t = setTimeout(() => res('{}'), 24000);
    opts?.signal?.addEventListener?.('abort', () => { clearTimeout(t); rej(Object.assign(new Error('abort'), { name: 'AbortError' })); });
  }) };
}
// in the page: the brain animations that pulse (the 1.6 s beat or its reduced-motion fade) under a root
const PULSE = `root => {
  const as = root.getAnimations({ subtree: true }).filter(a => a.playState === 'running');
  const bad = as.filter(a => /^tb(Glow|Halo|Ring|Fade|Spark)$/.test(a.animationName) || (a.animationName === 'cmBreathe' && a.effect.getTiming().duration < 5000));
  return { anims: [...new Set(bad.map(a => a.animationName))], marks: root.querySelectorAll('conroy-mark[state="thinking"], conroy-mark[data-light]').length,
    brains: [...root.querySelectorAll('conroy-thinking')].filter(b => b.dataset.phase === 'on').length };
}`;
// in the page: every endless animation running now, with the brain ones marked
const ENDLESS = () => document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.getTiming().iterations === Infinity)
  .map(a => ({ name: a.animationName || a.id || '?', ms: +a.effect.getTiming().duration, brain: /^(tb[A-Z]|cmBreathe)/.test(a.animationName || '') }));

module.exports = async function round5A(h) {
  const { browser, base, url, check, problem, newContext, bizContext, watch, viewReady } = h;
  const why = e => String(e && e.message || e).split('\n')[0];
  const clean = (where, drain) => { const c = drain(); check(!c.length, where, c.length ? `console / network: ${[...new Set(c)].join(' | ')}` : 'console clean'); };
  const kitURL = `${base}docs/kit.html`;
  const busyOf = new Map();
  const speedOf = [];
  const noteBusy = async (page, where) => { try { const b = await page.evaluate(() => window.__busy); if (b) busyOf.set(where, b); } catch (e) {} };
  const noteSpeed = async (page, where) => { try { speedOf.push(...(await page.evaluate(ENDLESS)).map(a => ({ ...a, where }))); } catch (e) {} };
  const ctxFor = async (w, o = {}) => {
    const ctx = o.biz ? await bizContext(browser, w, o.biz, o) : await newContext(browser, w, o);
    await ctx.addInitScript(pageWatch);
    if (o.lang) await ctx.addInitScript(c => { try { localStorage.setItem('mc-lang', JSON.stringify(c)); } catch (e) {} }, o.lang);
    if (o.slow) await ctx.addInitScript(slowAI);
    return ctx;
  };

  /* ---------------------------------------------------------------- A1 the words */
  {
    const where = 'round5-a words';
    console.log(`\n# ${where}`);
    const en = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'content/strings.en.json'), 'utf8')));
    const notEn = A2.filter(s => !en.has(s));
    check(!notEn.length, where, notEn.length ? `A.2 strings missing from content/strings.en.json: ${notEn.join(' | ')}` : `all ${A2.length} A.2 strings are in content/strings.en.json`);
    const bad = A2.filter(s => /\bAI\b|\bfree\b|\bno[- ]cost\b/i.test(s) || /\p{Extended_Pictographic}/u.test(s));
    check(!bad.length, where, bad.length ? `A.2 strings break the word rules: ${bad.join(' | ')}` : 'no A.2 string says "AI", "free" or "no cost", or has an emoji');
    const src = fs.readFileSync(path.join(ROOT, 'js/thinking.js'), 'utf8');
    const built = new Map((src.match(/const LOADING = '([^']+)'/) || [, ''])[1].split('|').filter(Boolean).map(s => [s.slice(0, s.indexOf(':')), s.slice(s.indexOf(':') + 1)]));
    const gaps = [], words = [], loading = [];
    for (const code of CODES) {
      let d; try { d = loadDict(code); } catch (e) { gaps.push(`${code}: ${why(e)}`); continue; }
      const miss = A2.filter(s => !d[s] || !String(d[s]).trim());
      if (miss.length) gaps.push(`${code} (${miss.length}): ${miss.slice(0, 4).join(' | ')}`);
      const w = A2.filter(s => d[s] && (/\bAI\b/.test(d[s]) || /\p{Extended_Pictographic}/u.test(d[s])));
      if (w.length) words.push(`${code}: ${w.map(s => d[s]).join(' | ')}`);
      if (built.get(code) !== d['Loading…']) loading.push(`${code}: built-in "${built.get(code)}" vs dictionary "${d['Loading…']}"`);
    }
    check(!gaps.length, where, gaps.length ? `A.2 strings missing in: ${gaps.join(' ; ')}` : `all ${A2.length} A.2 strings are translated in all ${CODES.length} languages`);
    check(!words.length, where, words.length ? `translations with "AI" or an emoji: ${words.join(' ; ')}` : 'no translation of them says "AI" or has an emoji');
    check(!loading.length && built.size === CODES.length + 1, where, loading.length ? `js/thinking.js "Loading…" list differs: ${loading.join(' ; ')}` : `js/thinking.js has "Loading…" for English and the ${CODES.length} languages, the same as each dictionary`);
  }

  /* ---------------------------------------------------------------- A2–A5 the kit page: the 300 ms rule, the beat, frames */
  {
    const where = 'round5-a brain @1440';
    console.log(`\n# ${where}`);
    const ctx = await ctxFor(1440);
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(kitURL, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => document.querySelectorAll('#tb-sizes .tb[data-phase="on"]').length >= 3, null, { timeout: 8000 });
      await page.evaluate(() => document.querySelector('#tb-sizes').scrollIntoView({ block: 'start' }));   // off screen, brains pause
      await page.waitForTimeout(1300);                     // the beat's exact value is set once each layer has a start time
      // A2: the 300 ms rule
      const rule = await page.evaluate(async () => {
        const { withThinking } = await import('/js/thinking.js');
        const seen = [];
        const mo = new MutationObserver(ms => ms.forEach(m => { const el = m.target; if (el.closest && el.closest('.tb-float') && m.attributeName === 'data-phase') seen.push([el.dataset.phase, performance.now()]); }));
        mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-phase'] });
        await withThinking(new Promise(r => setTimeout(r, 120)), { label: 'Saving…' });
        await new Promise(r => setTimeout(r, 450));
        const quick = seen.filter(s => s[0] === 'on').length;
        seen.length = 0;
        const t0 = performance.now();
        await withThinking(new Promise(r => setTimeout(r, 420)), { label: 'Saving…' });
        await new Promise(r => setTimeout(r, 900));
        mo.disconnect();
        const on = seen.find(s => s[0] === 'on'), off = seen.find(s => s[0] === 'out' || s[0] === 'done');
        return { quick, onAt: on ? Math.round(on[1] - t0) : null, shown: on && off ? Math.round(off[1] - on[1]) : null };
      });
      check(rule.quick === 0, where, `the 300 ms rule: a 120 ms wait shows no brain (${rule.quick} shown)`);
      check(rule.onAt != null && rule.onAt >= 280 && rule.shown >= 590, where, `a 420 ms wait shows the brain at ${rule.onAt} ms and keeps it ${rule.shown} ms (at least 600 ms, no flash)`);

      // A3: one beat (TB-1)
      const beat = await page.evaluate(() => {
        const ph = a => { const d = a.effect.getTiming().delay; return (((a.currentTime - d) % 1600) + 1600) % 1600; };
        const run = el => el.getAnimations().filter(a => a.playState === 'running');
        const out = [];
        for (const b of document.querySelectorAll('.tb[data-phase="on"], conroy-mark[data-light]')) {
          if (!b.getClientRects().length || b.hasAttribute('data-paused')) continue;
          const g = b.querySelector('.tb__glow'), ga = g && run(g).find(a => a.animationName === 'tbGlow'); if (!ga) continue;
          const rings = [...b.querySelectorAll('.tb__ring')].map(r => run(r).find(a => a.animationName === 'tbRing')).filter(Boolean).map(ph);
          out.push({ who: b.tagName.toLowerCase() + '.' + (b.getAttribute('size') || ''), glow: ph(ga), rings });
        }
        // the big canvas marks breathe on the same beat while thinking
        for (const m of document.querySelectorAll('conroy-mark[state="thinking"]:not([data-light])')) {
          const a = m.getAnimations({ subtree: true }).find(x => x.animationName === 'cmBreathe' && x.playState === 'running' && +x.effect.getTiming().duration === 1600);
          if (a) out.push({ who: 'conroy-mark.' + m.getAttribute('size'), glow: ph(a), rings: [] });
        }
        return out;
      });
      const circ = (a, b) => { const d = Math.abs(a - b) % 1600; return Math.min(d, 1600 - d); };
      const ref = beat[0]?.glow ?? 0, off = beat.map(b => circ(b.glow, ref)), worst = Math.max(0, ...off);
      check(beat.length >= 4 && worst <= 50, where, `one beat: ${beat.length} brains and lit marks on the kit page are within ${Math.round(worst)} ms of each other (at most 50 ms; ${beat.map(b => b.who).join(', ')})`);
      const lags = beat.filter(b => b.rings.length === 3).map(b => [(b.rings[0] - b.rings[1] + 1600) % 1600, (b.rings[0] - b.rings[2] + 1600) % 1600]);
      check(lags.length >= 2 && lags.every(([a, b]) => Math.abs(a - 200) <= 20 && Math.abs(b - 400) <= 20), where, `ring 2 and ring 3 lag ring 1 by 0.2 s and 0.4 s (${lags.map(l => l.map(Math.round).join('/')).join(', ')} ms)`);

      // A5: frames, the large brain paused at T
      const frames = await page.evaluate(() => {
        const b = document.querySelector('#tb-sizes .tb--large'), g = b.querySelector('.tb__glow'), rings = [...b.querySelectorAll('.tb__ring')];
        const as = b.getAnimations({ subtree: true }), base = as.find(a => a.animationName === 'tbGlow').effect.getTiming().delay;
        const scale = el => { const m = getComputedStyle(el).transform; if (!m || m === 'none') return 1; return +m.slice(7).split(',')[0]; };
        // + 6400 ms (4 beats): a negative current time is always "before" an animation, whatever its delay
        const at = T => { as.forEach(a => { a.pause(); a.currentTime = T + base + 6400; }); const ga = as.find(a => a.effect.target === g), ct = ga?.effect.getComputedTiming();
          return { T, glow: +scale(g).toFixed(3), op: +(+getComputedStyle(g).opacity).toFixed(3), rings: rings.map(r => +(+getComputedStyle(r).opacity).toFixed(3)), dbg: ga ? `${ga.playState} lt ${Math.round(ct.localTime)} p ${ct.progress} n ${as.length} b ${Math.round(base)} ${b.hasAttribute('data-paused') ? 'P' : ''}${b.hasAttribute('data-restart') ? 'R' : ''}` : 'no glow anim' }; };
        const out = [0, 480, 680, 800, 880, 1600].map(at);
        as.forEach(a => a.play());
        return out;
      });
      const F = Object.fromEntries(frames.map(f => [f.T, f]));
      const sc = frames.map(f => f.glow);
      check(F[0].glow === Math.min(...sc) && F[800].glow === Math.max(...sc) && F[800].glow > F[0].glow, where, `frames: the glow is smallest at 0 (${F[0].glow}) and largest at 0.8 s (${F[800].glow})${F[800].glow > F[0].glow ? '' : ` [${F[800].dbg}]`}`);
      const top = T => { const r = F[T].rings; return r.indexOf(Math.max(...r)); };
      check(top(480) === 0 && top(680) === 1 && top(880) === 2 && F[480].rings[0] > .8 && F[680].rings[1] > .8 && F[880].rings[2] > .8, where, `frames: the rings are brightest in turn at 0.48, 0.68 and 0.88 s (${[480, 680, 880].map(T => F[T].rings.join('/')).join(' · ')})`);
      check(JSON.stringify({ ...F[0], T: 0, dbg: 0 }) === JSON.stringify({ ...F[1600], T: 0, dbg: 0 }), where, 'frames: 0 and 1.6 s are the same (a clean loop)');

      await noteSpeed(page, 'kit');
      await noteBusy(page, 'kit');
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ---------------------------------------------------------------- A6 reduced motion: the slow fade */
  {
    const where = 'round5-a reduced motion @1440';
    console.log(`\n# ${where}`);
    const ctx = await ctxFor(1440, { reducedMotion: 'reduce' });
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(kitURL, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => document.querySelectorAll('#tb-sizes .tb[data-phase="on"]').length >= 3, null, { timeout: 8000 });
      await page.evaluate(() => document.querySelector('#tb-sizes').scrollIntoView({ block: 'start' }));
      await page.waitForTimeout(700);
      const rm = await page.evaluate(() => [...document.querySelectorAll('#tb-sizes .tb, #tb-more .tb')].filter(b => b.dataset.phase === 'on').map(b => {
        const g = b.querySelector('.tb__glow'), h = b.querySelector('.tb__halo');
        const an = el => el.getAnimations().filter(a => a.playState === 'running').map(a => `${a.animationName}:${a.effect.getTiming().duration}`);
        return { size: b.getAttribute('size'), glow: an(g), halo: an(h), tf: [getComputedStyle(g).transform, getComputedStyle(h).transform],
          rings: [...b.querySelectorAll('.tb__ring')].filter(r => getComputedStyle(r).display !== 'none' || r.getAnimations().length).length,
          other: b.getAnimations({ subtree: true }).filter(a => a.playState === 'running' && a.animationName !== 'tbFade').map(a => a.animationName),
          words: b.hasAttribute('label-hidden') ? 'hidden' : (b.querySelector('.tb__live')?.textContent || '').trim() };
      }));
      check(rm.length >= 4 && rm.every(b => b.glow.join() === 'tbFade:3200' && b.halo.join() === 'tbFade:3200'), where, `only the 3.2 s fade runs on .tb__glow and .tb__halo (${rm.map(b => `${b.size}: ${b.glow.join('+') || 'none'}`).join(', ')})`);
      check(rm.every(b => b.tf.every(t => t === 'none') && !b.rings && !b.other.length), where, `no transform, no rings and nothing else moving (${rm.filter(b => b.rings || b.other.length || b.tf.some(t => t !== 'none')).map(b => b.size + ':' + b.other.join('+')).join(', ') || 'all still'})`);
      check(rm.every(b => b.words === 'hidden' || b.words.length > 1) && ['small', 'medium', 'large'].every(s => rm.some(b => b.size === s && b.words.length > 1 && b.words !== 'hidden')), where, 'the words show on every size');
      const fr = await page.evaluate(() => {
        const b = document.querySelector('#tb-sizes .tb--large'), g = b.querySelector('.tb__glow'), as = b.getAnimations({ subtree: true }), base = as[0].effect.getTiming().delay;
        const out = [0, 800, 1600, 2400, 3200].map(T => { as.forEach(a => { a.pause(); a.currentTime = T + base + 6400; }); return { T, op: +(+getComputedStyle(g).opacity).toFixed(3), tf: getComputedStyle(g).transform }; });
        as.forEach(a => a.play()); return out;
      });
      check(fr.every(f => f.tf === 'none') && fr[2].op > fr[0].op && Math.abs(fr[0].op - fr[4].op) < .01, where, `frames at 0, 0.8, 1.6, 2.4, 3.2 s change only the opacity (${fr.map(f => f.op).join(' → ')})`);
      // a slow fade, never a hard flash: the Download button's brain keeps the 300 ms rule, and a brain fades in and out
      const fade = await page.evaluate(async () => {
        const ui = await import('/js/ui.js'), { createThinking } = await import('/js/thinking.js');
        const frames = (ms, f) => new Promise(res => { const t0 = performance.now(), out = []; const s = () => { out.push(f()); if (performance.now() - t0 < ms) requestAnimationFrame(s); else res(out); }; s(); });
        const mid = l => l.filter(o => o > .05 && o < .95).length;
        const b = document.querySelector('#dl-row .dl'), busy = () => +getComputedStyle(b.querySelector('.dl__i-busy')).opacity, arrow = () => +getComputedStyle(b.querySelector('.dl__i-idle')).opacity;
        ui.setDlState(b, 'preparing', { label: 'Getting it ready…' });
        const quick = await frames(250, () => [busy(), arrow()]);
        ui.setDlState(b, 'idle', { label: 'Download PDF' });
        await new Promise(r => setTimeout(r, 400));
        const back = [busy(), arrow()];
        ui.setDlState(b, 'preparing', { label: 'Getting it ready…' });
        const long = await frames(900, busy);
        ui.setDlState(b, 'idle', { label: 'Download PDF' });
        const host = document.createElement('div'); document.querySelector('#tb-sizes').append(host);
        const tb = createThinking({ size: 'medium', label: 'Saving…', slowAfter: 'off' }); host.append(tb);
        const fin = await frames(950, () => +getComputedStyle(tb.querySelector('.tb__art')).opacity);
        const gone = tb.done();
        const fout = await frames(700, () => (tb.isConnected ? +getComputedStyle(tb).opacity : -1));
        await gone; host.remove();
        return { quickBusy: Math.max(...quick.map(q => q[0])), quickArrow: Math.min(...quick.map(q => q[1])), back, longTop: Math.max(...long), longMid: mid(long), finTop: Math.max(...fin), finMid: mid(fin), foutMid: mid(fout) };
      });
      check(fade.quickBusy < .01 && fade.quickArrow > .99 && fade.back[0] < .01 && fade.back[1] > .99, where, `a 250 ms download never shows its brain (brain at most ${fade.quickBusy}, arrow at least ${fade.quickArrow}): the 300 ms rule holds with less motion`);
      check(fade.longTop > .95 && fade.longMid >= 2, where, `a longer download fades its brain in (${fade.longMid} frames in between, up to ${fade.longTop})`);
      check(fade.finTop > .95 && fade.finMid >= 3 && fade.foutMid >= 3, where, `a brain fades in and out slowly, never on or off in one frame (${fade.finMid} frames fading in, ${fade.foutMid} fading out)`);
      await noteSpeed(page, 'kit, reduced');
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain);
    await ctx.close();
    // the chat's large mark, thinking, under reduced motion
    const w2 = 'round5-a reduced motion chat @390';
    console.log(`\n# ${w2}`);
    const c2 = await ctxFor(390, { reducedMotion: 'reduce', slow: true });
    const p2 = await c2.newPage(); const d2 = watch(p2, base);
    try {
      await p2.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(p2, 'conroy');
      await p2.fill('#cx-input', 'What should I post this week?'); await p2.keyboard.press('Enter');
      await p2.waitForTimeout(1500);
      const big = await p2.evaluate(() => {
        const marks = [...document.querySelectorAll('.v-conroy conroy-mark[state="thinking"]')].filter(m => m.getClientRects().length).sort((a, b) => +b.getAttribute('size') - +a.getAttribute('size'));
        const m = marks[0]; if (!m) return null;
        const as = m.getAnimations({ subtree: true }).filter(a => a.playState === 'running');
        return { size: m.getAttribute('size'), names: [...new Set(as.map(a => `${a.animationName}:${a.effect.getTiming().duration}`))] };
      });
      check(big && big.names.length && big.names.every(n => n === 'tbFade:3200'), w2, big ? `the chat's largest thinking mark (${big.size} px) fades slowly and nothing else (${big.names.join(', ') || 'nothing running'})` : 'the chat shows a thinking mark');
      await noteBusy(p2, 'chat, reduced');
    } catch (e) { problem(w2, `could not finish: ${why(e)}`); }
    clean(w2, d2);
    await c2.close();
  }

  /* ---------------------------------------------------------------- A7 Arabic: right-to-left */
  {
    const where = 'round5-a Arabic @390';
    console.log(`\n# ${where}`);
    const ctx = await ctxFor(390, { lang: 'ar' });
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(kitURL, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => document.documentElement.dir === 'rtl' && document.querySelectorAll('#tb-sizes .tb[data-phase="on"]').length >= 3, null, { timeout: 8000 });
      await page.waitForTimeout(900);
      const r = await page.evaluate(() => {
        const s = document.querySelector('#tb-sizes .tb--small'), a = s.querySelector('.tb__art').getBoundingClientRect(), w = s.querySelector('.tb__live').getBoundingClientRect();
        const bar = document.querySelector('#tb-more .tb__bar:not([hidden])'), bi = bar.querySelector('i').getBoundingClientRect(), br = bar.getBoundingClientRect();
        return { art: Math.round(a.left), words: Math.round(w.right), text: s.querySelector('.tb__live').textContent.trim(), barR: Math.round(br.right), fillR: Math.round(bi.right), fillL: Math.round(bi.left), barL: Math.round(br.left) };
      });
      check(r.art >= r.words - 1 && /[\u0600-\u06FF]/.test(r.text), where, `the small brain sits to the right of its Arabic words ("${r.text}", brain at ${r.art} px, words end at ${r.words} px)`);
      check(Math.abs(r.fillR - r.barR) <= 1 && r.fillL > r.barL + 4, where, `progress fills from the right (bar ${r.barL}–${r.barR}, fill ${r.fillL}–${r.fillR})`);
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ---------------------------------------------------------------- A9 time-out, in the chat, the Welcome read and the design maker */
  {
    const where = 'round5-a time-out';
    console.log(`\n# ${where} (ai.ask() stubbed to wait 24 s)`);
    // the design maker on a business of the person's own (the sample's video is a sample file: Save does not record it)
    const cc = await ctxFor(390, { slow: true }), cw = await ctxFor(390, { slow: true, welcomed: false }), cd = await ctxFor(1440, { slow: true, biz: 'running' }), cn = await ctxFor(390, { slow: true, biz: 'running' });
    const [pc, pw, pd, pn] = await Promise.all([cc.newPage(), cw.newPage(), cd.newPage(), cn.newPage()]);
    const drains = [watch(pc, base), watch(pw, base), watch(pd, base), watch(pn, base)];
    const sec = t0 => ((Date.now() - t0) / 1000).toFixed(1);
    try {
      const chat = (async () => {
        await pc.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(pc, 'conroy');
        await pc.fill('#cx-input', 'What should I post this week?'); await pc.keyboard.press('Enter');
        const t0 = Date.now();
        // a job question: while Conroy works out what to ask, the status stays "Thinking…" and the marks stay lit (A6);
        // "I'm here for you" and the idle emblem only once the question card or the answer shows (B.2)
        const look = [];
        for (const ms of [600, 1500, 4000]) {
          await pc.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
          look.push(await pc.evaluate(ms => {
            const busy = !!document.querySelector('.v-conroy .cx-msg--conroy.is-thinking'), card = !!document.querySelector('.v-conroy .cx-msg form.ask');
            const words = [...document.querySelectorAll('.v-conroy [data-presence-text]')].map(e => e.textContent.trim());
            const hero = document.querySelector('.v-conroy .cx-hero__mark'), bar = document.querySelector('.v-conroy .cx-brain--bar conroy-mark');
            const bubble = [...document.querySelectorAll('.v-conroy .cx-msg.is-thinking .cx-think')].map(e => e.textContent.trim()).join('|');
            return { ms, busy, card, words: [...new Set(words)].join('|'), hero: hero?.state, bar: bar?.state, lit: bar?.hasAttribute('data-light'), bubble };
          }, ms));
        }
        const working = look.filter(l => l.busy && !l.card);
        check(working.length === 3 && working.every(l => l.words === 'Thinking…' && l.hero === 'thinking' && l.bar === 'thinking' && l.lit) && working.some(l => /Working out what I need to ask/.test(l.bubble)), 'round5-a chat',
          `chat, a job question: the status stays "Thinking…" and both marks stay lit while Conroy works out what to ask (${look.map(l => `${l.ms} ms "${l.words}" hero ${l.hero}, bar ${l.bar}${l.lit ? ' lit' : ''}${l.bubble ? `, bubble "${l.bubble}"` : ''}`).join(' · ')})`);
        await pc.waitForFunction(() => document.querySelector('.v-conroy .cx-think__slow'), null, { timeout: 26000 });
        const at = +sec(t0);
        const s = await pc.evaluate(() => { const m = [...document.querySelectorAll('.cx-msg')].pop(); return { text: m.querySelector('.cx-think__slow')?.textContent.trim(), retry: !!m.querySelector('[data-act="retry-ask"]'), calls: window.__calls, said: window.__said.filter(x => /Conroy is thinking/i.test(x)).length }; });
        check(at >= 19.5 && at <= 22 && s.text === SLOW && s.retry, 'round5-a chat', `chat: "${s.text}" and Try again at ${at} s (20 s)`);
        check(s.said === 1, 'round5-a chat', `chat: "Conroy is thinking" is heard once (${s.said})`);
        await pc.click('[data-act="retry-ask"]');
        await pc.waitForTimeout(1500);
        const r = await pc.evaluate(() => ({ calls: window.__calls, slow: !!document.querySelector('.v-conroy .cx-think__slow'), thinking: !!document.querySelector('.v-conroy .cx-msg--conroy.is-thinking') }));
        check(r.calls === s.calls + 1 && !r.slow && r.thinking, 'round5-a chat', `chat: Try again starts one new attempt (${s.calls} → ${r.calls} asks)`);
        await noteBusy(pc, 'chat'); await noteSpeed(pc, 'chat');
      })();
      const welcome = (async () => {
        await pw.goto(url('welcome'), { waitUntil: 'networkidle' });
        await pw.waitForSelector('.wl__next');
        await pw.click('.wl__next'); await pw.click('.wl-path[data-path="have"]');
        await pw.fill('#wl-does', 'Fresh juice and smoothies from my stall in the market'); await pw.fill('#wl-name', 'QA Juice Stall');
        await pw.click('.wl__next');
        const t0 = Date.now();
        await pw.waitForFunction(() => document.querySelector('[data-read] conroy-thinking .tb__retry'), null, { timeout: 22000 });
        const at = +sec(t0);
        const s = await pw.evaluate(() => { const tb = document.querySelector('[data-read] conroy-thinking'); return { live: tb.querySelector('.tb__live').textContent.trim(), slow: (tb.querySelector('.tb__slow')?.textContent || '').trim(), calls: window.__calls, quick: !document.querySelector('[data-quick]')?.hidden }; });
        check(at >= 14.5 && at <= 17 && (s.live === SLOW || s.slow.includes(SLOW)) && s.quick, 'round5-a welcome', `Welcome read: "${SLOW}" with Try again at ${at} s (15 s), the quick read offered`);
        await pw.click('[data-read] conroy-thinking .tb__retry');
        await pw.waitForTimeout(800);
        const r = await pw.evaluate(() => ({ calls: window.__calls, n: document.querySelectorAll('[data-read] conroy-thinking').length, retry: !!document.querySelector('[data-read] .tb__retry') }));
        check(r.calls === s.calls + 1 && r.n === 1 && !r.retry, 'round5-a welcome', `Welcome read: Try again starts one new attempt in the same brain (${s.calls} → ${r.calls} asks, ${r.n} brain)`);
        await noteBusy(pw, 'welcome'); await noteSpeed(pw, 'welcome');
      })();
      const design = (async () => {
        await pd.goto(url('create'), { waitUntil: 'networkidle' }); await viewReady(pd, 'create');
        await pd.fill('[data-prompt]', 'A flyer for fresh juice, classy and gold');
        await pd.click('[data-makeit]');
        // round 5 B43: a business of its own is asked its call to action once first; its main button (nothing answered) goes on
        const ask = await pd.waitForSelector('.cr-ask form.ask [data-ask-go]', { timeout: 2000 }).catch(() => null);
        if (ask) await ask.click();
        const t0 = Date.now();
        await pd.waitForFunction(s => document.querySelector('.cr-make__step')?.textContent.trim() === s && document.querySelector('[data-make] .tb__retry'), SLOW, { timeout: 22000 });
        const at = +sec(t0);
        const s = await pd.evaluate(() => ({ stop: !!document.querySelector('[data-make] [data-stop]'), brain: !!document.querySelector('[data-make] conroy-thinking'), calls: window.__calls,
          order: [...document.querySelectorAll('[data-make] .cr-make__step, [data-make] .tb__retry, [data-make] [data-stop]')].map(e => e.matches('.cr-make__step') ? 'words' : e.matches('.tb__retry') ? 'retry' : 'quick').join(' > ') }));
        check(at >= 16.5 && at <= 19 && s.stop && s.brain && s.order === 'words > retry > quick', 'round5-a design', `design maker: "${SLOW}" and Try again at ${at} s (17 s), the brain and "Use the quick design instead" stay (${s.order})`);
        await noteBusy(pd, 'create'); await noteSpeed(pd, 'create');
        await pd.click('[data-make] .tb__retry');
        await pd.waitForTimeout(800);
        const r = await pd.evaluate(() => ({ calls: window.__calls, n: document.querySelectorAll('[data-make] conroy-thinking').length, retry: !!document.querySelector('[data-make] .tb__retry'), words: document.querySelector('.cr-make__step')?.textContent.trim() }));
        check(r.calls === s.calls + 1 && r.n === 1 && !r.retry && r.words !== SLOW, 'round5-a design', `design maker: Try again starts one new attempt in the same brain (${s.calls} → ${r.calls} asks, ${r.n} brain, words "${r.words}")`);
        // A10, recording: the quick design, then Save on the video tab records it (the phone works, Conroy does not)
        await pd.click('[data-make] [data-stop]');
        await pd.waitForFunction(() => document.querySelector('[data-makeit]')?.getAttribute('aria-busy') === 'false', null, { timeout: 8000 });
        await pd.click('#cr-t-video'); await pd.waitForTimeout(500);
        await pd.click('[data-save]');
        const rec = await pd.waitForSelector('.cr-rec', { timeout: 6000 }).then(() => true, () => false);
        if (!rec) { problem('round5-a TB-4', 'recording: Save on the video tab did not start a recording (no .cr-rec)'); return; }
        await pd.waitForTimeout(700);
        const p = await pd.evaluate(`(${PULSE})(document.querySelector('.cr-studio'))`);
        const words = await pd.evaluate(() => ({ t: document.querySelector('.cr-rec .tb-idle__t')?.textContent.trim(), idle: !!document.querySelector('.cr-rec .tb-idle conroy-mark[state="idle"][static]'), bar: !!document.querySelector('.cr-rec .cr-rec__bar') }));
        check(words.idle && /^Recording… \d+ seconds$/.test(words.t || '') && words.bar && !p.anims.length && !p.marks && !p.brains, 'round5-a TB-4', `recording: the calm idle emblem with "${words.t}" and a bar, no pulsing brain (${p.anims.join(', ') || 'none'})`);
      })();
      // a Smart wait outside the chat, Welcome and Create (A39, the notes summary of a business of its own): Try again at
      // 15 s, one new attempt
      const notes = (async () => {
        await pn.goto(url('notes'), { waitUntil: 'networkidle' }); await viewReady(pn, 'notes');
        await pn.fill('#nt-text', 'Order 20 bottles of ginger beer on Friday for the weekend market.');
        await pn.click('[data-save]');
        const t0 = Date.now();
        await pn.waitForFunction(() => document.querySelector('.nt-note__reading .tb__retry'), null, { timeout: 19000 });
        const at = +sec(t0);
        const s = await pn.evaluate(() => ({ live: document.querySelector('.nt-note__reading .tb__live')?.textContent.trim(), calls: window.__calls }));
        check(at >= 14.5 && at <= 17 && s.live === SLOW, 'round5-a notes', `notes summary: "${s.live}" and Try again at ${at} s (15 s)`);
        await pn.click('.nt-note__reading .tb__retry');
        await pn.waitForTimeout(800);
        const r = await pn.evaluate(() => ({ calls: window.__calls, n: document.querySelectorAll('.nt-note__reading conroy-thinking').length, retry: !!document.querySelector('.nt-note__reading .tb__retry') }));
        check(r.calls === s.calls + 1 && r.n === 1 && !r.retry, 'round5-a notes', `notes summary: Try again starts one new attempt (${s.calls} → ${r.calls} asks, ${r.n} brain)`);
        await noteBusy(pn, 'notes'); await noteSpeed(pn, 'notes');
      })();
      const res = await Promise.allSettled([chat, welcome, design, notes]);
      res.forEach((r, i) => { if (r.status === 'rejected') problem(where, `${['chat', 'Welcome read', 'design maker', 'notes summary'][i]}: could not finish: ${why(r.reason)}`); });
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    drains.forEach((d, i) => clean(`${where} · ${['chat', 'welcome', 'create', 'notes'][i]}`, d));
    await Promise.all([cc.close(), cw.close(), cd.close(), cn.close()]);
  }

  /* ---------------------------------------------------------------- A10 TB-4: Face ID, face lock, fingerprint (a passkey needs localhost) */
  {
    const where = 'round5-a TB-4 @390';
    console.log(`\n# ${where}`);
    const lbase = base.replace('127.0.0.1', 'localhost');
    const ctx = await ctxFor(390);
    const page = await ctx.newPage(); const drain = watch(page, lbase);
    const calm = async (sel, label) => { const p = await page.evaluate(`(${PULSE})(document.querySelector(${JSON.stringify(sel)}) || document.body)`); return [!p.anims.length && !p.marks && !p.brains, `${label}: no pulsing brain (${p.anims.join(', ') || 'none'}${p.marks ? `, ${p.marks} lit mark` : ''}${p.brains ? `, ${p.brains} brain` : ''})`]; };
    try {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('WebAuthn.enable');
      await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
      await page.goto(lbase + 'index.html#account', { waitUntil: 'networkidle' }); await viewReady(page, 'account');
      await page.waitForFunction(() => document.querySelector('[data-unlock]')?.getAttribute('aria-disabled') === 'false', null, { timeout: 5000 });
      await page.evaluate(() => localStorage.setItem('qa-cred-delay', '2600'));
      // Face ID, turned on in Account (A41)
      await page.click('[data-unlock]');
      await page.waitForSelector('.v-account .tb-idle', { timeout: 3000 });
      await page.waitForTimeout(500);
      const a = await page.evaluate(() => { const i = document.querySelector('.v-account .tb-idle'); const card = i.closest('.card, section, li') || i.parentElement; card.setAttribute('data-qa-tb4', ''); return { t: i.textContent.trim(), idle: !!i.querySelector('conroy-mark[state="idle"][static]') }; });
      const [ok1, m1] = await calm('[data-qa-tb4]', `Face ID in Account: the idle emblem with "${a.t}"`);
      check(a.idle && /Follow the prompt on your device/.test(a.t) && ok1, where, m1);
      const on = await page.waitForFunction(() => { try { return !!localStorage.getItem('mc-unlock') && document.querySelector('[data-unlock]')?.getAttribute('aria-checked') === 'true'; } catch (e) { return false; } }, null, { timeout: 9000 }).then(() => true, () => false);
      if (!on) throw new Error('Face ID did not turn on');
      // the face lock (A19)
      await page.evaluate(() => sessionStorage.removeItem('mc-unlocked'));
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForSelector('#lock .lock__go', { timeout: 6000 }); await page.waitForTimeout(400);
      await page.click('.lock__go'); await page.waitForTimeout(700);
      const lt = await page.evaluate(() => document.getElementById('lock')?.textContent.replace(/\s+/g, ' ') || '');
      const [ok2, m2] = await calm('#lock', 'face lock: "Follow the prompt on your phone"');
      check(/Follow the prompt on your phone/.test(lt) && ok2, where, m2);
      await page.waitForFunction(() => !document.getElementById('lock'), null, { timeout: 8000 });
      // the fingerprint key on the PIN pad (A19 with a PIN)
      await page.evaluate(async () => (await import('/js/pin.js')).set('582039', { email: 'qa-owner@example.com' }));
      await page.evaluate(() => { sessionStorage.removeItem('mc-pin-open'); sessionStorage.removeItem('mc-unlocked'); });
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForSelector('#lock .pin [data-bio]', { timeout: 6000 }); await page.waitForTimeout(400);
      await page.click('#lock [data-bio]'); await page.waitForTimeout(700);
      const pt = await page.evaluate(() => document.getElementById('lock')?.textContent.replace(/\s+/g, ' ') || '');
      const [ok3, m3] = await calm('#lock', 'fingerprint key: "Follow the prompt on your phone"');
      check(/Follow the prompt on your phone/.test(pt) && ok3, where, m3);
      await page.waitForFunction(() => !document.getElementById('lock'), null, { timeout: 8000 }).catch(() => {});
      await noteBusy(page, 'account + lock');
      await page.evaluate(async () => { localStorage.removeItem('qa-cred-delay'); await (await import('/js/pin.js')).turnOff('582039'); await (await import('/js/unlock.js')).disable(); });
    } catch (e) { problem(where, `could not finish: ${why(e)}`); }
    clean(where, drain);
    await ctx.close();
  }

  /* ---------------------------------------------------------------- A8 aria-busy, A4 speed: over every screen above */
  {
    const where = 'round5-a every wait';
    console.log(`\n# ${where}`);
    const seen = [...busyOf.values()].reduce((n, b) => n + b.seen, 0), bad = [...busyOf].flatMap(([w, b]) => b.bad.map(x => `${w}: ${x}`));
    check(seen >= 5 && !bad.length, where, bad.length ? `aria-busy with no brain and no words: ${[...new Set(bad)].join(', ')}` : `every aria-busy area holds a brain or is a busy control with words (${seen} looked at, on ${busyOf.size} screens)`);
    const brainFast = speedOf.filter(a => a.brain && a.ms < 1000), flash = speedOf.filter(a => a.ms < 340);
    check(speedOf.some(a => a.brain) && !brainFast.length, where, brainFast.length ? `brain animations faster than once a second: ${[...new Set(brainFast.map(a => `${a.where} ${a.name} ${a.ms} ms`))].join(', ')}` : `no brain animation repeats faster than once a second (${new Set(speedOf.filter(a => a.brain).map(a => a.name + ' ' + a.ms + ' ms')).size} kinds seen)`);
    check(!flash.length, where, flash.length ? `endless animations under 0.34 s: ${[...new Set(flash.map(a => `${a.where} ${a.name} ${a.ms} ms`))].join(', ')}` : 'nothing on a waiting screen repeats faster than 0.34 s');
  }
};
