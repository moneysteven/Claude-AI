/* The hero journey: scroll drives the 3D classroom and the caption bands.
   Three modes:  live (WebGL), still (reduced motion, no WebGL or a very slow
   device: a composed picture with every caption readable), and the moment
   before the 3D arrives, when the opening picture and copy already work. */
import { getProduct, priceOf } from '../core/catalog.js';
import { getSettings } from '../core/settings.js';
import { money } from '../core/format.js';

const html = document.documentElement;
const $ = (s) => document.querySelector(s);
const tall = matchMedia('(max-width: 767px), (max-aspect-ratio: 1/1)'); // upright screens get their own staging
const forced = new URLSearchParams(location.search).get('scene'); // ?scene=0|1|2|still, for testing

function hasWebGL() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}
/* Words become spans so they can move one at a time; the text stays whole
   for screen readers and copy and paste. */
function splitWords(el) {
  for (const node of [...el.childNodes]) {
    if (node.nodeType === 1) { splitWords(node); continue; }
    node.replaceWith(...node.textContent.split(/(\s+)/).map((t) => {
      if (!t.trim()) return document.createTextNode(t);
      return Object.assign(document.createElement('span'), { className: 'w', textContent: t });
    }));
  }
  return [...el.querySelectorAll('.w')];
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
    starting = start(() => { broken = true; mode(); }).catch((err) => { console.info('3D classroom unavailable, showing the picture instead.', err.message); broken = true; return null; });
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

  const lenis = new Lenis({ lerp: .11, anchors: true });
  const raf = (t) => lenis.raf(t * 1000);
  gsap.ticker.add(raf); gsap.ticker.lagSmoothing(0);
  lenis.on('scroll', ScrollTrigger.update);
  const trigger = ScrollTrigger.create({
    trigger: section, start: 'top top', end: 'bottom bottom',
    onUpdate: (s) => { wanted = s.progress; if (world) world.setProgress(wanted); else bands(wanted); },
  });
  wanted = trigger.progress; bands(wanted, true);
  undo.push(() => gsap.ticker.remove(raf), () => lenis.destroy(), () => trigger.kill());

  const stop = () => { undo.forEach((f) => f()); undo.length = 0; bands.reset(); world?.dispose(); world = null; html.classList.remove('journey-live'); ring.hidden = true; };

  try {
    progress(.12);
    const { createClassroom } = await import('../scene/classroom.js');
    progress(.3);
    // Uploaded previews are used as they are; ids missing from the catalogue fall back to the sample file.
    const previews = (id) => getProduct(id)?.previews.front || `assets/previews/${id}.webp`;
    const cores = navigator.hardwareConcurrency || 4;
    world = await createClassroom({
      canvas, phone, previews, onSlow, fixedTier: forced !== null,
      tier: forced !== null ? Number(forced) : phone ? 1 : cores >= 6 ? 2 : 1,
      onProgress: (n) => progress(.3 + n * .7),
    });
  } catch (err) { stop(); throw err; }

  world.onFrame = (p) => { if (Math.abs(p - shown) > 1e-4) { shown = p; bands(p); } };
  world.setProgress(wanted, true); bands(wanted);
  world.start();
  html.classList.add('journey-live');
  ring.hidden = true;

  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const lean = (e) => world?.setPointer(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
    addEventListener('pointermove', lean, { passive: true });
    undo.push(() => removeEventListener('pointermove', lean));
  }
  return { stop, world };
}

/* Each band has its own entrance, echoing what the scene is doing. Entrances
   run on time, not scroll, so a fast flick always lands on readable text. */
function captions(gsap) {
  const out = 'power3.out', els = [...document.querySelectorAll('.band')];
  const entrances = {
    b1: null, // already written by CSS on load
    b2: (el, tl) => tl.from(el.words, { yPercent: 70, opacity: 0, rotate: 3, duration: .6, stagger: .035, ease: 'back.out(1.5)' }), // pinned up in order
    b3: (el, tl) => tl.from(el.querySelectorAll('.kinds > span'), { scale: .62, z: -260, opacity: 0, duration: .7, stagger: .085, ease: out }), // coming closer
    b4: (el, tl) => tl.from(el.words, { x: (i) => (i % 2 ? 26 : -26), y: (i) => (i % 3 - 1) * 20, opacity: 0, duration: .5, stagger: .022, ease: 'expo.out' }), // snapping to a grid
    b5: (el, tl) => tl.from(el.querySelector('.settle-card'), { y: 40, opacity: 0, duration: .6, ease: out }, 0)
      .from(el.words, { yPercent: 60, opacity: 0, duration: .55, stagger: .05, ease: 'back.out(1.4)' }, .1)
      .from(el.querySelectorAll('.btn'), { y: 18, scale: .96, opacity: 0, duration: .5, stagger: .08, ease: 'back.out(1.7)' }, .4),
  };
  const items = els.map((el) => {
    const name = el.classList[1], h = el.querySelector('.words, .snap');
    el.words = h ? (h.querySelector('.w') ? [...h.querySelectorAll('.w')] : splitWords(h)) : [];
    const tl = entrances[name] ? gsap.timeline({ paused: true }) : null;
    if (tl) entrances[name](el, tl);
    return { el, tl, from: +el.dataset.from, to: +el.dataset.to, on: null };
  });
  const cue = document.querySelector('.cue');
  let cueOn = null;
  const update = (p, first) => {
    for (const b of items) {
      const on = p >= b.from && p < b.to;
      if (on === b.on) continue;
      b.on = on;
      b.el.classList.toggle('on', on);
      b.el.inert = !on;
      if (on && b.tl) b.tl.restart();
      else if (first && b.tl) b.tl.progress(1).pause();
    }
    const c = p < .03;
    if (c !== cueOn) { cueOn = c; cue.classList.toggle('on', c); }
  };
  update.reset = () => items.forEach((b) => { b.tl?.progress(1).kill(); b.el.classList.remove('on'); b.el.inert = false; });
  return update;
}
