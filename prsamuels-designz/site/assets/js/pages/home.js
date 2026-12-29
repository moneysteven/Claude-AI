/* The hero journey: scroll drives the 3D charts and the caption bands.
   Three modes:  live (WebGL), still (reduced motion, no WebGL or a very slow
   device: a composed picture with every caption readable), and the moment
   before the 3D arrives, when the opening picture and copy already work. */
import { getProduct, priceOf } from '../core/catalog.js';
import { getSettings } from '../core/settings.js';
import { money } from '../core/format.js';
import { T } from '../ui/motion.js';

const html = document.documentElement;
const $ = (s) => document.querySelector(s);
const tall = matchMedia('(max-width: 767px), (max-aspect-ratio: 1/1)'); // upright screens get their own staging
const forced = new URLSearchParams(location.search).get('scene'); // ?scene=0|1|2|still, for testing

function hasWebGL() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}
export default async function home() {
  $('.price-line').textContent = `${money(getSettings().pricing.chart)} each.`;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let live = null, starting = null, broken = !hasWebGL();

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
    // Uploaded previews are used as they are; ids missing from the catalogue fall back to the sample file.
    const previews = (id) => { const p = getProduct(id); return p && !p.sample ? p.previews.front : phone ? `assets/previews/${id}.webp` : `assets/hero/charts/${id}.webp`; };
    const cores = navigator.hardwareConcurrency || 4;
    world = await createGallery({
      canvas, phone, previews, space, onSlow, loop: gsap.ticker, fixedTier: forced !== null,
      tier: forced !== null ? Number(forced) : cores >= 6 ? 2 : 1,
      onProgress: (n) => progress(.3 + n * .7),
    });
  } catch (err) { stop(); throw err; }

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
  const H = $('.stage').clientHeight, part = (s) => { const el = $(s); return [el.offsetTop / H, el.offsetHeight / H]; };
  const [a, ah] = part('.b1'), [b, bh] = part('.b2'), [d] = part('.b4');
  return { arc: a + ah, ring: b + bh, rest: d, foot: (innerWidth < 768 ? 82 : 0) / H };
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
