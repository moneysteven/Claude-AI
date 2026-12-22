// Meet Conroy · the Thinking Brain: one look for every wait (docs/design-2026-12-22/thinking-brain.md).
// The gold C emblem with its brain gently pulsing, plus a few plain words that say what is happening. CSS layers over the
// emblem picture (no canvas, no JavaScript per frame), one 1.6 s beat that every brain on the page shares, a slow fade
// for people who ask for less motion, the words read once by screen readers.
//
//   <conroy-thinking size="medium" label="Making your plan…"></conroy-thinking>
//   import { createThinking, withThinking, WORDS, STEPS } from './thinking.js';
//   const tb = createThinking({ size: 'medium', label: t('Making your plan…'), steps: STEPS.plan(), slowAfter: 15, onRetry,
//                               actions: [{ label: t('Use my quick plan instead'), onClick: quick, after: 4 }] });
//   panel.append(tb);  tb.step = 1;  tb.progress = .4;  await tb.done({ glint: true });  tb.fail();
//   await withThinking(promise, { host: button, label: t('Saving…') });   // only if it takes over 300 ms; at least 600 ms
//   const tries = retryable(stop); … onRetry: tries.retry … await tries.run(signal => ask({ …, signal }));   // Try again
//   const end = slowWatch({ say, box, label, onRetry });   // slow + Try again where a lit <conroy-mark> is the brain
//
// Attributes: size (small | medium | large), px (an exact size a screen already uses), label, label-hidden (only when
// words right next to it say the same), announce (polite | off), steps ("a|b|c" or .steps = [...]), step, progress
// (0..1, real progress only), slow-after (seconds | off; default 20), delay (ms; default 300). Events: retry, slow.
// The four waits that are on the person (Face ID, fingerprint, face lock, recording) show the calm idle
// <conroy-mark state="idle"> with words instead: idleWait() builds that.
import { brainGraph, watchVisible, syncBeat } from './orb.js';
import { t, getLang } from './i18n.js';

// FADE_SLOW: the fade in and out for people who ask for less motion (an opacity fade, never a hard on and off; the CSS
// in css/components.css's reduced-motion exception uses the same .4 s)
export const BEAT = 1600, SLOW_BEAT = 3200, SHOW_DELAY = 300, MIN_SHOW = 600, FADE = 200, FADE_SLOW = 400;
const asset = p => new URL('../' + p, import.meta.url).href;
const escH = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ------------------------------------------------------------------ the words (all through t(), in all 19 languages) */
export const WORDS = {
  thinking: () => t('Conroy is thinking…'),
  ready: () => t('Getting it ready…'),
  loading: () => t('Loading…'),
  checking: () => t('Checking…'),
  saving: () => t('Saving…'),
  sending: () => t('Sending…'),
  slow: () => t('This is taking longer than usual.'),
  retry: () => t('Try again'),
  offline: () => t("You're offline. I'll try again when you're back online."),
  failed: () => t('I could not finish this right now. Please try again in a minute.'),
  prompt: () => t('Follow the prompt on your phone'),
  soFar: () => t('Show what you have so far'),
  recording: n => t('Recording… {n} seconds', { n }),
  checkout: () => t("Taking you to Whop's secure checkout…"),
  payment: () => t('Checking your payment…'),
  balance: () => t('Getting your balance…'),
  refund: () => t('Sending your refund…'),
  customers: () => t('Loading your customers…'),
  report: () => t('Making your report…'),
  qr: () => t('Making your QR code…'),
  website: () => t('Building your website…'),
  researching: () => t('Researching…'),
  leave: () => t("You can leave this screen. I'll tell you when it's ready."),
  done: () => t('done'),
  writing: () => t('Conroy is writing…'),
};
/** The step lists (the research list is the one list parts B and D use too). */
export const STEPS = {
  read: () => [t('Reading what you wrote'), t('Finding what kind of business it is'), t('Writing it back to you')],
  plan: () => [t('Reading your answers'), t('Choosing your five things'), t('Putting them in order')],
  website: () => [t('Writing your pages'), t('Choosing pictures'), t('Checking it on a phone')],
  research: () => [t('Understanding your question'), t('Finding sources'), t('Checking the facts'), t('Writing your answer')],
};
/** "Loading…" in every language, for the first screen before that language's dictionary has loaded (A2). */
const LOADING = 'en:Loading…|jam:Wi a load…|es:Cargando…|fr:Chargement…|ht:Ap chaje…|pt:Carregando…|nl:Laden…|de:Wird geladen…|it:Caricamento…|tr:Yükleniyor…|zh:正在加载…|hi:लोड हो रहा है…|ar:جارٍ التحميل…|ja:読み込み中…|ko:불러오는 중…|ru:Загрузка…|fil:Naglo-load…|sw:Inapakia…|yo:Ó ń gbé e wá…|vi:Đang tải…';
const LOADING_BY = new Map(LOADING.split('|').map(s => { const i = s.indexOf(':'); return [s.slice(0, i), s.slice(i + 1)]; }));
export const loadingWord = (code = getLang()) => LOADING_BY.get(code) || LOADING_BY.get('en');

/* ------------------------------------------------------------------ the picture: emblem + three rings of the brain network */
let ringCache = null;
/** Three small SVGs of dots and lines (the brain graph from orb.js, 45 nodes, 83 lines), nearest the spark first. */
function rings() {
  if (ringCache) return ringCache;
  const G = brainGraph();
  const order = [...G.nodes].sort((a, b) => a.d - b.d), per = Math.ceil(order.length / 3), ringOf = new Map();
  order.forEach((n, i) => ringOf.set(n, Math.min(2, Math.floor(i / per))));
  const P = v => (v * 100).toFixed(2), rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
  ringCache = [0, 1, 2].map(r => {
    const lines = G.edges.filter(e => ringOf.get(e.a) === r).map(e => `<line x1="${P(e.a.x)}" y1="${P(e.a.y)}" x2="${P(e.b.x)}" y2="${P(e.b.y)}" stroke="${rgb(e.c)}"/>`).join('');
    const dots = order.filter(n => ringOf.get(n) === r).map(n => `<circle cx="${P(n.x)}" cy="${P(n.y)}" r="1.5" fill="${rgb(n.c)}"/>`).join('');
    return `<svg class="tb__ring tb__ring--${r + 1}" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-opacity=".85">${lines}</g>${dots}</svg>`;
  });
  return ringCache;
}
/** The art alone (also used inside <conroy-mark> and the Download button): halo, emblem, glow, rings, spark. */
export function brainArtHTML({ size = 'small', px = 0, rings: withRings = size !== 'small', img = true } = {}) {
  const shown = px || { small: 32, medium: 80, large: 160 }[size] || 80;
  const pic = shown <= 32 ? 'assets/brand/emblem-96.webp' : shown <= 85 ? 'assets/brand/emblem-256.webp' : 'assets/brand/emblem-512.webp';
  const imgHTML = img ? `<img class="tb__img" alt="" decoding="async" draggable="false" width="${shown}" height="${shown}" src="${asset(pic)}"
    srcset="${asset('assets/brand/emblem-96.webp')} 96w, ${asset('assets/brand/emblem-256.webp')} 256w, ${asset('assets/brand/emblem-512.webp')} 512w" sizes="${shown}px">` : '';
  return `<span class="tb__halo"></span>${imgHTML}<span class="tb__glow"></span>${withRings ? rings().join('') : ''}<span class="tb__spark"></span>`;
}

/* ------------------------------------------------------------------ the beat: every brain on the page in step (TB-1) */
/** Set the shared beat on an element that holds brain layers (a .tb, a lit <conroy-mark>, a Download button). */
export function joinBeat(el, { restart = false } = {}) {
  if (!el) return;
  if (restart) { el.setAttribute('data-restart', ''); void el.offsetWidth; el.removeAttribute('data-restart'); }
  syncBeat(el);              // js/orb.js: a first guess now, the exact page-clock value once the layers have a start time
}

/* ------------------------------------------------------------------ <conroy-thinking> */
const all = new Set();
document.addEventListener('visibilitychange', () => all.forEach(b => b._vis()));
addEventListener('offline', () => all.forEach(b => b._net(false)));
addEventListener('online', () => all.forEach(b => b._net(true)));
const TICK = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

class ConroyThinking extends HTMLElement {
  static get observedAttributes() { return ['label', 'step', 'progress', 'steps']; }
  constructor() {
    super();
    this._phase = 'new'; this._timers = []; this._actions = []; this._steps = null; this._step = 0; this._progress = null;
    this._live = ''; this.onRetry = null; this._seen = true;
  }
  get size() { return ['small', 'medium', 'large'].includes(this.getAttribute('size')) ? this.getAttribute('size') : 'medium'; }
  get label() { return this.getAttribute('label') || WORDS.thinking(); }
  set label(v) { this.setAttribute('label', v); }
  get steps() { return this._steps || (this.getAttribute('steps') ? this.getAttribute('steps').split('|') : null); }
  set steps(v) { this._steps = Array.isArray(v) ? v : null; this._paintSteps(); }
  get step() { return this._step; }
  set step(v) { const n = Math.max(0, Number(v) || 0); if (n !== this._step) { this._step = n; this._paintSteps(); this._armSlow(); } }
  get progress() { return this._progress; }
  set progress(v) {
    const p = v == null || v === '' ? null : Math.max(0, Math.min(1, Number(v)));
    if (p != null && this._progress != null && p <= this._progress) return;       // only real forward progress resets the clock
    this._progress = p; this._paintBar(); if (p != null) this._armSlow();
  }
  set actions(list) { this._actions = Array.isArray(list) ? list : []; if (this._built) this._paintActions(); }
  get actions() { return this._actions; }

  connectedCallback() {
    all.add(this);
    if (!this._built) this._build();
    if (this._phase === 'done') return;
    if (this._phase === 'new') {
      this._phase = 'wait'; this.dataset.phase = 'wait';
      const d = this.hasAttribute('delay') ? Number(this.getAttribute('delay')) || 0 : SHOW_DELAY;
      if (d > 0) this._later(() => this._show(), d); else this._show();
    } else if (this._phase === 'on') { this._armSlow(); joinBeat(this, { restart: true }); }
    this._unwatch = watchVisible(this, vis => { this._seen = vis; this._vis(); });
  }
  disconnectedCallback() {
    all.delete(this); this._unwatch?.(); this._unwatch = null;
    clearTimeout(this._slowT); this._slowT = 0;
  }
  attributeChangedCallback(name, old, val) {
    if (!this._built || old === val) return;
    if (name === 'label' && this._phase === 'on' && !this._slowShown && !this._failed) this._say(this.label);
    if (name === 'steps') this._paintSteps();
    if (name === 'step') this.step = val;
    if (name === 'progress') this.progress = val;
  }

  _build() {
    this._built = true;
    const size = this.size, px = Number(this.getAttribute('px')) || 0;
    this.classList.add('tb', `tb--${size}`);
    if (px) this.style.setProperty('--tb-px', px + 'px');
    const off = this.getAttribute('announce') === 'off', hidden = this.hasAttribute('label-hidden');
    if (off && hidden) this.setAttribute('aria-hidden', 'true');
    this.innerHTML = `<span class="tb__art" aria-hidden="true">${brainArtHTML({ size, px })}</span>`
      + `<p class="tb__live${hidden ? ' sr-only' : ''}"${off ? '' : ' role="status" aria-live="polite"'}></p>`
      + '<ol class="tb__steps" hidden></ol><span class="tb__bar" aria-hidden="true" hidden><i></i></span>'
      + '<div class="tb__slow" hidden></div><div class="tb__actions" hidden></div>';
    this._liveEl = this.querySelector('.tb__live');
    this._paintSteps(); this._paintBar(); this._paintActions();
  }
  _later(fn, ms) { const id = setTimeout(fn, ms); this._timers.push(id); return id; }
  _say(text) { if (this._live === text) return; this._live = text; this._liveEl.textContent = text; }
  _show() {
    if (this._phase !== 'wait') return;
    this._phase = 'on'; this.dataset.phase = 'on'; this._shownAt = performance.now();
    joinBeat(this);
    this._say(this.label);                                   // the words, written once, into a status that already exists
    this._armSlow();
    this._paintActions();
    if (navigator.onLine === false && this.onRetry) this._net(false);
  }
  _vis() {
    const paused = document.hidden || !this._seen;
    const was = this.hasAttribute('data-paused');
    this.toggleAttribute('data-paused', paused);
    if (was && !paused && this._phase === 'on') joinBeat(this, { restart: true });   // back on screen: re-join the beat
  }
  _armSlow() {
    clearTimeout(this._slowT); this._slowT = 0;
    if (this._phase !== 'on' || this._slowShown || this._failed) return;
    const s = this.getAttribute('slow-after');
    if (s === 'off') return;
    const sec = s == null ? 20 : Number(s);
    if (!(sec > 0)) return;
    this._slowT = setTimeout(() => this._slow(), sec * 1000);
  }
  _slow() {
    if (this._phase !== 'on' || this._slowShown) return;
    this._slowShown = true;
    this._say(navigator.onLine === false ? WORDS.offline() : WORDS.slow());
    this._paintSlow();
    this.dispatchEvent(new CustomEvent('slow'));
  }
  _net(online) {
    if (this._phase !== 'on' || !this.onRetry) return;
    if (!online) { this._say(WORDS.offline()); this._offline = true; return; }
    if (this._offline) { this._offline = false; this.retry(); }
  }
  _paintSlow() {
    const box = this.querySelector('.tb__slow'); if (!box) return;
    const canRetry = typeof this.onRetry === 'function';
    box.hidden = !canRetry;
    box.innerHTML = canRetry ? `<button type="button" class="btn btn--ghost btn--sm tb__retry">${escH(WORDS.retry())}</button>` : '';
    box.querySelector('.tb__retry')?.addEventListener('click', () => this.retry());
  }
  /** Try again: one new attempt (the caller cancels the old one in onRetry; money waits re-check, never pay twice). */
  retry() {
    if (this._phase === 'done') return;
    const box = this.querySelector('.tb__slow'); if (box) { box.hidden = true; box.innerHTML = ''; }
    this._slowShown = false; this._failed = false; this.removeAttribute('data-failed');
    if (this._phase === 'on') { this._say(this.label); this._armSlow(); }
    this.dispatchEvent(new CustomEvent('retry'));
    try { this.onRetry?.(); } catch (e) { console.error(e); }
  }
  _paintSteps() {
    const ol = this.querySelector('.tb__steps'); if (!ol) return;
    const list = this.steps;
    ol.hidden = !list || !list.length;
    if (!list || !list.length) { ol.innerHTML = ''; return; }
    const at = Math.min(this._step, list.length);
    ol.innerHTML = list.map((s, i) => `<li class="tb__step${i < at ? ' is-done' : i === at ? ' is-now' : ''}"${i === at ? ' aria-current="step"' : ''}>`
      + `<span class="tb__tick" aria-hidden="true">${i < at ? TICK : ''}</span><span>${escH(s)}${i < at ? `<span class="sr-only">, ${escH(WORDS.done())}</span>` : ''}</span></li>`).join('');
  }
  _paintBar() {
    const bar = this.querySelector('.tb__bar'); if (!bar) return;
    bar.hidden = this._progress == null;
    if (this._progress != null) bar.style.setProperty('--p', this._progress);
  }
  _paintActions() {
    const box = this.querySelector('.tb__actions'); if (!box) return;
    box.innerHTML = ''; box.hidden = true;
    if (this._phase !== 'on') return;
    this._actions.forEach(a => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = `btn ${a.variant ? 'btn--' + a.variant : 'btn--quiet'} btn--sm tb__act`; b.textContent = a.label; b.hidden = true;
      b.addEventListener('click', e => a.onClick?.(e));
      box.append(b);
      const reveal = () => { b.hidden = false; box.hidden = false; };
      if (a.after > 0) this._later(reveal, a.after * 1000); else reveal();
    });
  }
  /** Resolves once a brain that showed has been on screen 600 ms in all (at once if it never showed). For the router. */
  settle() {
    if (this._phase !== 'on') { this._timers.forEach(clearTimeout); this._timers = []; return Promise.resolve(); }
    return new Promise(r => setTimeout(r, Math.max(0, MIN_SHOW - (performance.now() - this._shownAt))));
  }
  /**
   * Finished: removes itself. If it showed, it stays at least 600 ms in all, plays the gold glint if asked, fades out
   * over 0.2 s (0.4 s with reduced motion: a slow fade, never gone in one frame). A wait that was over before 300 ms
   * never showed anything. → a promise that resolves once it is gone.
   */
  done({ glint = false, label = '', keep = false, focus = null } = {}) {
    if (this._phase === 'done') return this._doneP || Promise.resolve();
    const wasOn = this._phase === 'on';
    this._phase = 'done';
    this._timers.forEach(clearTimeout); this._timers = []; clearTimeout(this._slowT);
    const hadFocus = this.contains(document.activeElement);
    this._doneP = new Promise(resolve => {
      const finish = () => {
        if (hadFocus && focus) { if (!focus.hasAttribute('tabindex')) focus.setAttribute('tabindex', '-1'); focus.focus({ preventScroll: true }); }
        if (!keep) this.remove();
        resolve();
      };
      if (!wasOn) { this.dataset.phase = 'done'; return finish(); }
      if (label && performance.now() - this._shownAt > 5000) this._say(label);
      const left = Math.max(0, MIN_SHOW - (performance.now() - this._shownAt));
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTimeout(() => {
        if (glint && !reduce) this.setAttribute('data-glint', '');
        setTimeout(() => { this.dataset.phase = 'out'; setTimeout(finish, reduce ? FADE_SLOW : FADE); }, glint && !reduce ? 600 : 0);
      }, left);
    });
    return this._doneP;
  }
  /** Could not finish: the words say so (third and last change of the live text); Try again if the caller can retry. */
  fail(message) {
    if (this._phase === 'done') return;
    if (this._phase === 'wait') { this._timers.forEach(clearTimeout); this._timers = []; this._phase = 'on'; this.dataset.phase = 'on'; this._shownAt = performance.now(); }
    this._failed = true; this.setAttribute('data-failed', ''); clearTimeout(this._slowT);
    this._say(message || WORDS.failed());
    this._paintSlow();
  }
}
if (!customElements.get('conroy-thinking')) customElements.define('conroy-thinking', ConroyThinking);

/**
 * Make a Thinking Brain from code.
 * createThinking({ size, px, label, labelHidden, announce, steps, step, progress, slowAfter, delay, onRetry, actions, inButton })
 */
export function createThinking({ size = 'medium', px = 0, label = '', labelHidden = false, announce = 'polite', steps = null, step = 0, progress = null,
  slowAfter = 20, delay = SHOW_DELAY, onRetry = null, actions = null, inButton = false, className = '' } = {}) {
  const el = document.createElement('conroy-thinking');
  el.setAttribute('size', size);
  if (px) el.setAttribute('px', px);
  el.setAttribute('label', label || WORDS.thinking());
  if (labelHidden) el.setAttribute('label-hidden', '');
  if (announce === 'off') el.setAttribute('announce', 'off');
  el.setAttribute('slow-after', slowAfter === 'off' || slowAfter === false ? 'off' : String(slowAfter));
  el.setAttribute('delay', String(delay));
  if (inButton) el.classList.add('tb--in-btn');
  if (className) el.classList.add(...className.split(/\s+/).filter(Boolean));
  if (steps) el._steps = steps;
  if (step) el._step = step;
  if (progress != null) el._progress = progress;
  if (onRetry) el.onRetry = onRetry;
  if (actions) el._actions = actions;
  return el;
}

/**
 * Try again for a Smart wait (thinking-brain.md 3.4): one AbortController per attempt, under the screen's own stop.
 *   const tries = retryable(stopSignal);                         // Stop, closing the sheet, leaving the screen
 *   box.append(createThinking({ …, onRetry: tries.retry }));
 *   const r = await tries.run(signal => ask({ …, signal }));     // Try again aborts this attempt and runs it once more
 * The result is the last attempt's (an attempt aborted by Try again is thrown away, whatever it returned).
 */
export function retryable(stop = null) {
  let cur = null, again = false;
  return {
    get busy() { return !!cur; },
    retry() { if (!cur || stop?.aborted) return; again = true; cur.abort(); },
    async run(fn) {
      for (;;) {
        again = false;
        const a = cur = new AbortController(), relay = () => a.abort();
        if (stop?.aborted) a.abort(); else stop?.addEventListener('abort', relay, { once: true });
        let r, err = null;
        try { r = await fn(a.signal); } catch (e) { err = e; } finally { stop?.removeEventListener('abort', relay); }
        if (again && !stop?.aborted) continue;
        cur = null;
        if (err) throw err;
        return r;
      }
    },
  };
}

/**
 * The slow message, the offline words and Try again for a wait whose brain is a lit <conroy-mark> (the Account mark
 * A40, the Auto Post idea card A46), where there is no <conroy-thinking> to do it: after slowAfter seconds say(words)
 * gets "This is taking longer than usual." (or the offline words) and a Try again button goes into box; offline, the
 * words say so and coming back online tries again by itself. Try again: say(label), the clock starts again, onRetry().
 * → stop(): call it when the wait is over (it removes the button).
 */
export function slowWatch({ say, box, label = '', slowAfter = 20, onRetry = null }) {
  let timer = 0, off = false, btn = null, over = false;
  const drop = () => { btn?.remove(); btn = null; };
  const arm = () => { clearTimeout(timer); if (slowAfter > 0) timer = setTimeout(slow, slowAfter * 1000); };
  function paint() {
    if (btn || !box || typeof onRetry !== 'function') return;
    btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn btn--ghost btn--sm tb__retry'; btn.textContent = WORDS.retry();
    btn.addEventListener('click', again);
    box.append(btn);
  }
  function slow() { if (over) return; say(navigator.onLine === false ? WORDS.offline() : WORDS.slow()); paint(); }
  function again() { if (over) return; drop(); if (label) say(label); arm(); try { onRetry?.(); } catch (e) { console.error(e); } }
  const goneOff = () => { if (over || typeof onRetry !== 'function') return; off = true; say(WORDS.offline()); };
  const backOn = () => { if (over || !off) return; off = false; again(); };
  addEventListener('offline', goneOff); addEventListener('online', backOn);
  arm();
  return function stop() { over = true; clearTimeout(timer); drop(); removeEventListener('offline', goneOff); removeEventListener('online', backOn); };
}

/** The small floating status for waits that have no place of their own on screen (A5: opening storage, fonts, a picture). */
function floatHost() {
  let f = document.querySelector('.tb-float');
  if (!f) { f = document.createElement('div'); f.className = 'tb-float'; document.body.append(f); }
  f._n = (f._n || 0) + 1;
  return f;
}
function floatDone(f) { if (f && --f._n <= 0) f.remove(); }

/**
 * Wait on a promise with a brain that shows only if it takes longer than 300 ms, stays at least 600 ms, then goes.
 * withThinking(promise | () => promise, { host, size: 'small', label, labelHidden, announce, delay: 300, slowAfter: 'off' })
 * host: where the brain goes. A button (or switch, or pill) gets aria-busy and a 20 px brain in place of its icon, with
 * its own words (announce off). No host: a small floating line with the words. swap: an element (the button's label)
 * whose text says the words while the brain shows, and comes back after.
 */
export async function withThinking(work, { host = null, size = 'small', label = '', labelHidden, announce, delay = SHOW_DELAY, slowAfter = 'off', onRetry = null, swap = null } = {}) {
  const p = Promise.resolve(typeof work === 'function' ? work() : work);
  let tb = null, fh = null, settled = false, was = null;
  const ctl = host && host.matches?.('button,.btn,[role="switch"],.pill,.chip');
  if (ctl) host.setAttribute('aria-busy', 'true');
  const timer = setTimeout(() => {
    if (settled) return;
    const where = host && host.isConnected ? host : (fh = floatHost());
    tb = createThinking({ size, label: label || WORDS.ready(), labelHidden: labelHidden ?? !!ctl, announce: announce || (ctl ? 'off' : 'polite'), slowAfter, delay: 0, onRetry, inButton: !!ctl });
    if (ctl) where.prepend(tb); else where.append(tb);
    if (swap) { was = swap.textContent; swap.textContent = label || WORDS.ready(); }   // swap: the button's own words say it too
  }, delay);
  try { return await p; }
  finally {
    settled = true; clearTimeout(timer);
    if (tb) await tb.done();
    if (swap && was != null && swap.textContent === (label || WORDS.ready())) swap.textContent = was;
    floatDone(fh);
    if (ctl && host.getAttribute('aria-busy') === 'true') host.removeAttribute('aria-busy');
  }
}

/**
 * The calm idle emblem with words, for waits that are on the person, not on Conroy (TB-4: Face ID, fingerprint, face
 * lock, recording). Never pulses. idleWait({ label, size: 24, announce: 'polite' }) → an element to place.
 */
export function idleWait({ label = '', size = 24, announce = 'polite', className = '' } = {}) {
  const el = document.createElement('span');
  el.className = `tb-idle${className ? ' ' + className : ''}`;
  el.innerHTML = `<conroy-mark size="${size}" state="idle" static aria-hidden="true"></conroy-mark><span class="tb-idle__t"${announce === 'off' ? '' : ' role="status" aria-live="polite"'}></span>`;
  const words = el.querySelector('.tb-idle__t');
  requestAnimationFrame(() => { words.textContent = label || WORDS.prompt(); });   // into a status that already exists
  return el;
}
