// #welcome · first run only · no shell chrome. Owned by the Welcome builder. Contract: docs/VIEW-CONTRACT.md.
// CSS: css/views/welcome.css (.v-welcome).
// A three-step story, Skip always visible:
//   1. Meet Conroy: the living logo (the real emblem as <conroy-mark> + the real wordmark files), caps headline, marquee
//   2. "What kind of business?": a radio group of big tiles; Conroy answers in one line
//   3. Three promises: plain words or Patois · everything you make is yours to download · works when data is bad
// "Let's go" plays the gold glint on the mark and lands on #home. Swipe left/right on phones; Back on steps 2–3.
// The one orchestrated moment: each step's words rise through line masks while the mark changes state.
import { dialSVG } from './home.js';

export const meta = { title: 'Welcome', chrome: 'none' };

const FOOD = '<svg class="i i-food" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 11.5h17c0 4.7-3.8 8.5-8.5 8.5s-8.5-3.8-8.5-8.5Z"/><path d="M8.5 3.5c-.9 1.1.9 2.1 0 3.6M12 3c-.9 1.1.9 2.1 0 3.6M15.5 3.5c-.9 1.1.9 2.1 0 3.6"/></svg>';

const BIZ = [
  { id: 'beauty', label: 'Beauty & hair', icon: 'scissors', fit: 'bookings and regulars' },
  { id: 'food', label: 'Food & drink', svg: FOOD, fit: 'orders and busy hours' },
  { id: 'shop', label: 'Shop & retail', icon: 'store', fit: 'stock and sales' },
  { id: 'trades', label: 'Trades & repairs', icon: 'hammer', fit: 'quotes and jobs' },
  { id: 'creator', label: 'Creator & media', icon: 'video', fit: 'posts and clients' },
  { id: 'services', label: 'Services & advice', icon: 'users', fit: 'clients and invoices' },
  { id: 'other', label: 'Something else', icon: 'sparkle', fit: '' },
];
const NEXT = ['Get started', 'Next', "Let’s go"];

export function mount(root, ctx) {
  const { ui, data, icon, esc } = ctx;
  root.classList.add('view--bleed');
  const saved = ui.store.get('welcome-business', null);

  root.innerHTML = `
  <div class="wl" data-step="1">
    <div class="wl__bg" aria-hidden="true"><div class="ambient ambient--gold"></div><div class="wl__circuit"></div><div class="vignette"></div></div>

    <header class="wl__bar">
      <ol class="wl__progress" aria-hidden="true"><li class="is-on is-now"></li><li></li><li></li></ol>
      <div class="wl__bar-end">
        <button class="demo-badge" type="button" data-demo aria-label="Demo. What does this mean?"><span>DEMO</span></button>
        <a class="btn btn--ghost btn--sm wl__skip" href="#home">Skip${icon('arrow-right', { cls: 'arrow' })}</a>
      </div>
    </header>

    <h1 class="sr-only">Welcome to Meet Conroy</h1>
    <p class="sr-only" aria-live="polite" data-live></p>

    <div class="wl__main">
      <div class="wl__stage" data-launch="hero" aria-hidden="true">
        <div class="wl__orb">
          <div class="wl__halo"></div>
          ${dialSVG()}
          <conroy-mark class="wl__mark"></conroy-mark>
        </div>
        <div class="wl__words">
          <span class="mask wl__name"><span><img src="${esc(data.MEDIA.wordmark.name)}" width="856" height="108" alt=""></span></span>
          <img class="wl__tag" src="${esc(data.MEDIA.wordmark.tag)}" width="856" height="54" alt="">
        </div>
      </div>

      <div class="wl__col">
        <div class="wl__panels">
          <!-- 1 · meet Conroy -->
          <section class="wl__panel" data-panel="1" aria-labelledby="wl-t1">
            <p class="eyebrow eyebrow--gold eyebrow--diamond wl__in" style="--i:0">Your business best friend</p>
            <h2 class="display wl__title" id="wl-t1" tabindex="-1">
              <span class="mask"><span>${'HI, I’M'}</span></span>
              <span class="mask"><span class="gold">CONROY.</span></span>
            </h2>
            <p class="wl__lede wl__in" style="--i:2">Tell me about your business and I’ll help you run it, in plain words or Patois.</p>
            <div class="wl__mq wl__in" style="--i:3">${ui.marquee(data.MEDIA.capabilities, { band: true, speed: 40 })}</div>
          </section>

          <!-- 2 · what kind of business -->
          <section class="wl__panel" data-panel="2" aria-labelledby="wl-t2" hidden>
            <div class="wl__speaker wl__in" style="--i:0"><conroy-mark class="wl__mini" size="48" static></conroy-mark><p class="eyebrow eyebrow--gold">Step 2 of 3</p></div>
            <h2 class="display wl__title wl__title--sm" id="wl-t2" tabindex="-1">
              <span class="mask"><span>WHAT KIND OF</span></span>
              <span class="mask"><span class="gold">BUSINESS?</span></span>
            </h2>
            <p class="wl__lede wl__in" style="--i:2">Pick the closest one, so my tips fit.</p>
            <div class="wl-biz wl__in" style="--i:3" role="radiogroup" aria-labelledby="wl-t2">
              ${BIZ.map(b => `<button class="wl-biz__opt" type="button" role="radio" data-biz="${b.id}" aria-checked="${saved === b.id}" tabindex="-1">
                <span class="wl-biz__ic">${b.svg || icon(b.icon)}</span><span class="wl-biz__label">${esc(b.label).replace(' &amp; ', ' &amp;\u00A0')}</span>
                <span class="wl-biz__tick" aria-hidden="true">${icon('check', { size: 16, stroke: 2.8 })}</span></button>`).join('')}
            </div>
            <p class="wl-biz__reply wl__in" style="--i:4" aria-live="polite"></p>
          </section>

          <!-- 3 · three promises -->
          <section class="wl__panel" data-panel="3" aria-labelledby="wl-t3" hidden>
            <div class="wl__speaker wl__in" style="--i:0"><conroy-mark class="wl__mini" size="48" static></conroy-mark><p class="eyebrow eyebrow--gold">Step 3 of 3</p></div>
            <h2 class="display wl__title wl__title--sm" id="wl-t3" tabindex="-1">
              <span class="mask"><span>MY THREE</span></span>
              <span class="mask"><span class="gold">PROMISES.</span></span>
            </h2>
            <ul class="wl-pr" role="list">
              <li class="wl-pr__item wl__in" style="--i:2">
                <span class="icon-tile icon-tile--lg icon-tile--neural">${icon('chat')}</span>
                <div><h3>Plain words or Patois</h3><p>Talk to me the way you talk. I understand Patois.</p></div>
              </li>
              <li class="wl-pr__item wl__in" style="--i:3">
                <span class="icon-tile icon-tile--lg icon-tile--gold">${icon('download')}</span>
                <div><h3>Everything you make is yours</h3><p>Download any promo, invoice, note or report to your phone. It’s free and doesn’t use your plan.</p></div>
              </li>
              <li class="wl-pr__item wl__in" style="--i:4">
                <span class="icon-tile icon-tile--lg">${icon('wifi-off')}</span>
                <div><h3>Works when data is bad</h3><p>Your tools keep working offline, and sync when you’re back.</p></div>
              </li>
            </ul>
            <p class="wl__demo wl__in" style="--i:5">${icon('info', { size: 16 })}<span>This is a demo. ${esc(ctx.DEMO.business.name)} and its numbers are sample data.</span></p>
          </section>
        </div>

        <div class="wl__foot">
          <button class="btn btn--ghost btn--lg wl__back" type="button" hidden>${icon('chevron-left')}<span>Back</span></button>
          <button class="btn btn--gold btn--lg wl__next" type="button"><span>${NEXT[0]}</span>${icon('arrow-right', { cls: 'arrow' })}</button>
        </div>
      </div>
    </div>
  </div>`;

  const wl = root.querySelector('.wl');
  const panels = [...root.querySelectorAll('.wl__panel')];
  const dots = [...root.querySelectorAll('.wl__progress li')];
  const mark = root.querySelector('.wl__mark');
  const next = root.querySelector('.wl__next'), back = root.querySelector('.wl__back');
  const live = root.querySelector('[data-live]');
  const reply = root.querySelector('.wl-biz__reply');
  let step = 1, busy = false;

  /* ---------------------------------------------------------------- steps */
  function enterPanel(p) {
    if (ctx.reduceMotion) { p.classList.add('is-in'); return; }
    p.classList.remove('is-in'); void p.offsetWidth;
    requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add('is-in')));
  }
  function goTo(n, { focus = true } = {}) {
    if (n < 1 || n > 3 || n === step || busy) return;
    const from = panels[step - 1], to = panels[n - 1];
    busy = true;
    const done = () => {
      from.hidden = true; from.classList.remove('is-leaving', 'is-in');
      to.hidden = false; wl.dataset.step = n; step = n;
      dots.forEach((d, i) => { d.classList.toggle('is-on', i < n); d.classList.toggle('is-now', i === n - 1); });
      back.hidden = n === 1;
      next.querySelector('span').textContent = NEXT[n - 1];
      mark.state = n === 2 ? 'listening' : 'idle';
      enterPanel(to);
      live.textContent = `Step ${n} of 3`;
      if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
      if (focus) to.querySelector('h2').focus({ preventScroll: true });
      busy = false;
    };
    if (ctx.reduceMotion) return done();
    from.classList.add('is-leaving');
    setTimeout(done, 200);
  }

  next.addEventListener('click', () => {
    if (step < 3) return goTo(step + 1);
    // Let's go: the gold glint, then Home
    ui.haptic([10, 40, 16]);
    if (!ctx.reduceMotion) { mark.success(); wl.classList.add('is-leaving'); setTimeout(() => ctx.navigate('#home'), 620); }
    else ctx.navigate('#home');
  }, { signal: ctx.signal });
  back.addEventListener('click', () => goTo(step - 1), { signal: ctx.signal });

  root.querySelector('[data-demo]').addEventListener('click', () => {
    ui.toast(`Demo: ${ctx.DEMO.business.name} and all its numbers are sample data, not a real business.`, { icon: 'info', duration: 5200 });
  }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- business radio group (arrow keys move + select) */
  const opts = [...root.querySelectorAll('.wl-biz__opt')];
  const sayFor = b => b.fit ? `${b.label.replace(' & ', ' and ')}. Got it. I’ll shape my tips around ${b.fit}.` : 'Got it. Tell me more about it any time in chat.';
  const pick = (o, focus) => {
    opts.forEach(x => { const on = x === o; x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; });
    if (focus) o.focus();
    const b = BIZ.find(x => x.id === o.dataset.biz);
    ui.store.set('welcome-business', b.id);
    reply.innerHTML = `<conroy-mark size="28" static></conroy-mark><span>${esc(sayFor(b))}</span>`;
    reply.classList.add('is-on');
    if (!ctx.reduceMotion) { mark.state = 'speaking'; clearTimeout(pick.t); pick.t = setTimeout(() => { if (step === 2) mark.state = 'listening'; }, 1400); }
  };
  ctx.onCleanup(() => clearTimeout(pick.t));
  (opts.find(o => o.getAttribute('aria-checked') === 'true') || opts[0]).tabIndex = 0;
  if (saved) { const o = opts.find(x => x.dataset.biz === saved); if (o) { const b = BIZ.find(x => x.id === saved); reply.innerHTML = `<conroy-mark size="28" static></conroy-mark><span>${esc(sayFor(b))}</span>`; reply.classList.add('is-on'); } }
  opts.forEach((o, i) => {
    o.addEventListener('click', () => pick(o), { signal: ctx.signal });
    o.addEventListener('keydown', e => {
      const cols = matchMedia('(min-width:340px)').matches ? 2 : 1;
      const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
      if (d == null) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); pick(o); } return; }
      e.preventDefault(); pick(opts[(i + d + opts.length) % opts.length], true);
    }, { signal: ctx.signal });
  });

  /* ---------------------------------------------------------------- swipe between steps (touch) */
  const area = root.querySelector('.wl__main');
  let sx = null, sy = 0;
  area.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || e.target.closest('.marquee')) return; sx = e.clientX; sy = e.clientY; }, { signal: ctx.signal, passive: true });
  area.addEventListener('pointerup', e => {
    if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) goTo(step + (dx < 0 ? 1 : -1));
  }, { signal: ctx.signal, passive: true });
  area.addEventListener('pointercancel', () => { sx = null; }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- the first entrance (after the launch, if one plays) */
  const first = () => { if (!root.isConnected) return; wl.classList.add('is-in'); enterPanel(panels[0]); };
  const html = document.documentElement;
  if (ctx.reduceMotion) first();
  else if (html.classList.contains('launch-on')) {
    const mo = new MutationObserver(() => { if (!html.classList.contains('launch-on')) { mo.disconnect(); setTimeout(first, 200); } });
    mo.observe(html, { attributes: true, attributeFilter: ['class'] });
    ctx.onCleanup(() => mo.disconnect());
    ctx.launch.then(() => { mo.disconnect(); if (!wl.classList.contains('is-in')) first(); });
  } else requestAnimationFrame(() => requestAnimationFrame(first));
}
