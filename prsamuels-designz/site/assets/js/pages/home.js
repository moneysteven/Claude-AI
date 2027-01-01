/* The hero journey: scroll drives the 3D charts and the caption bands.
   Three modes:  live (WebGL), still (reduced motion, no WebGL or a very slow
   device: a composed picture with every caption readable), and the moment
   before the 3D arrives, when the opening picture and copy already work. */
import { getProducts, pic } from '../core/catalog.js';
import { esc } from '../core/format.js';
import { sections } from './home-sections.js';
import { getSettings } from '../core/settings.js';
import { money } from '../core/format.js';
import { T } from '../ui/motion.js';
import { isDark } from '../ui/theme.js';

const html = document.documentElement;
const $ = (s) => document.querySelector(s);
const tall = matchMedia('(max-width: 767px), (max-aspect-ratio: 1/1)'); // upright screens get their own staging
const forced = new URLSearchParams(location.search).get('scene'); // ?scene=0|1|2|still, for testing

function hasWebGL() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}
export default async function home() {
  words();
  stills();
  sections();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let live = null, starting = null, broken = !hasWebGL() || !arcOf(tall.matches).length;

  const mode = async () => {
    const still = calm.matches || broken || forced === 'still';
    html.classList.toggle('journey-still', still);
    if (still) { live?.stop(); live = null; return; }
    if (live || starting) return;
    starting = start(() => { broken = true; mode(); }).catch((err) => { console.info('3D hero unavailable, showing the picture instead.', err.message); broken = true; return null; });
    live = await starting; starting = null;
    if (!live || calm.matches || broken) { live?.stop(); live = null; mode(); }
  };
  calm.addEventListener('change', mode);
  // Turning a tablet or resizing past the breakpoint stages the room again.
  tall.addEventListener('change', async () => { await starting; live?.stop(); live = null; mode(); });
  mode();
}

/* The shop's words, set the way the design needs them. */
function words() {
  const { hero } = getSettings().content, list = hero.title.trim().split(/\s+/);
  let cut = 1;
  for (let i = 1; i < list.length; i++) if (Math.abs(list.slice(0, i).join(' ').length - hero.title.length / 2) < Math.abs(list.slice(0, cut).join(' ').length - hero.title.length / 2)) cut = i;
  const [a, b] = document.querySelectorAll('.b1 .line');
  const put = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  put(a, list.slice(0, cut).join(' ')); put(b, list.slice(cut).join(' '));
  put($('.b1 .sub'), hero.line); put($('.b2 h2'), hero.second);
  $('.b3 h2').innerHTML = hero.third.split(/(?<=,)\s+|\s+(?=and much more)/).map((t) => `<span class="keep">${esc(t)}</span>`).join(' ');
  $('.price-line').textContent = `Just ${money(getSettings().pricing.chart)} each.`;
}

/* The shop's featured charts take the arc, the first one in the middle. Sample
   artwork fills the places left only while the shop still has sample charts, and
   the small note says so. An odd number keeps one chart in the middle. */
const SAMPLES = ['k-shapes', 'k-numbers-10', 'g3-fractions', 'g2-plant', 'g5-solar', 'g3-compass', 'g4-water'];
function arcOf(phone) {
  const n = innerWidth < 768 ? 3 : phone ? 5 : 7, ready = getProducts().filter((p) => !p.wide && p.previews.front && p.status !== 'soldout');
  const real = ready.filter((p) => !p.sample).sort((a, b) => b.featured - a.featured).map((p) => pic(p.previews.front));
  const fill = SAMPLES.map((id) => (phone ? `assets/previews/${id}.webp` : `assets/hero/charts/${id}.webp`));
  const samples = getProducts().some((p) => p.sample), pool = samples ? [...real, ...fill] : real, size = Math.min(n, pool.length - (pool.length % 2 ? 0 : 1));
  const all = pool.slice(0, Math.max(0, size)), out = new Array(all.length), mid = (all.length - 1) / 2;
  all.forEach((src, i) => { out[mid + (i % 2 ? -1 : 1) * Math.ceil(i / 2)] = src; });
  $('.sample-note').hidden = !samples || real.length >= n;
  return out;
}
/* The picture shown before the 3D arrives, and instead of it where it can't run.
   Sample artwork only while there are samples, otherwise the shop's own charts. */
function stills() {
  const stage = $('.stage'), sample = $('[data-sample-stills]');
  if (getProducts().some((p) => p.sample)) stage.prepend(sample.content);
  else stage.insertAdjacentHTML('afterbegin', `<div class="own-stills" aria-hidden="true">${arcOf(true).slice(0, 5).map((src) => `<img src="${esc(src)}" alt="" draggable="false">`).join('')}</div>`);
  html.classList.toggle('no-charts', !arcOf(true).length);
  sample.remove();
}

async function start(onSlow) {
  const section = $('.journey'), stage = $('.stage'), ring = $('.ring'), phone = tall.matches;
  const canvas = stage.querySelector('canvas').cloneNode();
  stage.querySelector('canvas').replaceWith(canvas); // a fresh one each time: a canvas keeps its old WebGL context

  // Headline and buttons paint first; the libraries follow.
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 60)));
  ring.hidden = false;
  const fill = ring.querySelector('.ring-fill');
  const progress = (n) => { fill.style.strokeDashoffset = 1 - n; ring.setAttribute('aria-valuenow', Math.round(n * 100)); };
  progress(.06);

  const { gsap, ScrollTrigger, Lenis } = await import('../../vendor/motion.js');
  const undo = [];
  const bands = captions(gsap);
  let world = null, wanted = 0, shown = 0;

  // The address bar sliding away is not a real resize: leave the scroll positions alone.
  ScrollTrigger.config({ ignoreMobileResize: true });
  const lenis = new Lenis({ lerp: .085, anchors: true, wheelMultiplier: .95 });
  const raf = (t) => lenis.raf(t * 1000);
  gsap.ticker.add(raf); gsap.ticker.lagSmoothing(0);
  lenis.on('scroll', ScrollTrigger.update);
  const trigger = ScrollTrigger.create({
    trigger: section, start: 'top top', end: 'bottom bottom',
    onUpdate: (s) => { wanted = s.progress; if (world) world.setProgress(wanted); else bands(wanted); },
  });
  wanted = trigger.progress; bands(wanted);
  undo.push(() => gsap.ticker.remove(raf), () => lenis.destroy(), () => trigger.kill());

  const stop = () => { undo.forEach((f) => f()); undo.length = 0; bands.reset(); world?.dispose(); world = null; html.classList.remove('journey-live'); ring.hidden = true; };

  try {
    progress(.12);
    const { createGallery } = await import('../scene/gallery.js');
    progress(.3);
    const pictures = arcOf(phone);
    const cores = navigator.hardwareConcurrency || 4;
    world = await createGallery({
      canvas, phone, pictures, space, onSlow, dark: isDark(), loop: gsap.ticker, fixedTier: forced !== null,
      tier: forced !== null ? Number(forced) : html.classList.contains('lite') ? 0 : cores >= 6 ? 2 : 1,
      onProgress: (n) => progress(.3 + n * .7),
    });
  } catch (err) { stop(); throw err; }

  const dusk = (e) => world?.dusk(e.detail.dark);
  addEventListener('themechange', dusk); undo.push(() => removeEventListener('themechange', dusk));
  world.dusk(isDark()); // it may have changed while the pictures loaded

  const turn = $('.turn-band button'), spin = () => world?.turn();
  turn.addEventListener('click', spin); undo.push(() => turn.removeEventListener('click', spin));
  document.fonts.ready.then(() => world?.refit());
  if (wanted < .08) world.enter();
  world.onFrame = (p) => { if (Math.abs(p - shown) > 1e-4) { shown = p; bands(p); } };
  world.setProgress(wanted, true); bands(wanted);
  world.start();
  html.classList.add('journey-live');
  ScrollTrigger.refresh();
  ring.hidden = true;

  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const lean = (e) => world?.setPointer(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
    addEventListener('pointermove', lean, { passive: true });
    undo.push(() => removeEventListener('pointermove', lean));
  }
  return { stop, world };
}

/* Room left for the charts, as shares of the frame, so they never sit on words. */
function space() {
  const H = $('.stage canvas').clientHeight || $('.stage').clientHeight, part = (s) => { const el = $(s); return [el.offsetTop / H, el.offsetHeight / H]; };
  const [a, ah] = part('.b1'), [b, bh] = part('.b2'), [d] = part('.b4');
  return { arc: a + ah, ring: b + bh, rest: d, foot: ((innerWidth < 768 ? 82 : 0) + H - $('.stage').clientHeight) / H };
}

/* Captions fade, with a small rise in and a small drift out. Each one is a
   single piece, so its words, buttons and place on the wall always come and go
   together. Moves run on time, not scroll, so a fast flick still lands on
   readable text. */
function captions(gsap) {
  const items = [...document.querySelectorAll('.band')].map((el) => ({ el, cap: el.querySelector('.cap'), from: +el.dataset.from, to: +el.dataset.to, on: null }));
  const place = (b, on) => { b.el.classList.toggle('on', on); b.el.classList.toggle('off', !on); };
  let before = 0, first = true;
  const update = (p) => {
    const way = p >= before ? 1 : -1;
    before = p;
    for (const b of items) {
      const on = p >= b.from && p < b.to;
      if (on === b.on) continue;
      b.on = on;
      b.el.inert = !on;
      if (first) { place(b, on); gsap.set(b.cap, { opacity: on ? 1 : 0 }); continue; }
      if (on) {
        if (!b.el.classList.contains('on')) gsap.set(b.cap, { opacity: 0, y: 14 * way });
        place(b, true);
        gsap.to(b.cap, { opacity: 1, y: 0, duration: T.reveal, delay: .22, ease: 'sine.out', overwrite: true });
      } else {
        gsap.to(b.cap, { opacity: 0, y: -10 * way, duration: T.move, ease: 'sine.inOut', overwrite: true, onComplete: () => place(b, false) });
      }
    }
    first = false; // a page opened part-way down starts with its caption already in place
  };
  update.reset = () => items.forEach((b) => { gsap.killTweensOf(b.cap); gsap.set(b.cap, { clearProps: 'all' }); b.el.classList.remove('on', 'off'); b.el.inert = false; });
  return update;
}
