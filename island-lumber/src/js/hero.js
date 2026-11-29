// Hero (3.2): sixty-one rings behind the headline. The H1 is real text from the first paint (it is
// the LCP); once fonts are ready SplitText masks its lines, and they rise after the preloader:
// yPercent 110 -> 0, rotate 2 -> 0, 1.25 s expo.out, stagger 0.09; the sub line follows at +0.35 s.
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { MODE, root, $, clamp, lerp } from './util.js';
import { scrollState } from './scroll.js';
import { ringAt } from './gl/ring-math.js';

export const heroIntro = { scale: 1.12 };
let split = null;
let fontsReady = null;

export function prepareHero() {
  const title = $('[data-hero-title]');
  const sub = $('[data-hero-sub]');
  if (!title) return Promise.resolve();
  fontsReady = document.fonts.ready.then(() => {
    if (MODE.reduced) return;
    split = SplitText.create(title, { type: 'lines,words', mask: 'lines', linesClass: 'hero-line', aria: 'none' });
    gsap.set(split.lines, { yPercent: 110, rotate: 2, transformOrigin: '0% 100%' });
    gsap.set(sub, { opacity: 0, y: 16 });
  });
  return fontsReady;
}

export function playHeroIntro() {
  const sub = $('[data-hero-sub]');
  if (MODE.reduced || !split) { heroIntro.scale = 1; return; }
  gsap.timeline()
    .to(split.lines, { yPercent: 0, rotate: 0, duration: 1.25, ease: 'expo.out', stagger: 0.09 }, 0)
    .to(sub, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out' }, 0.35);
}

/** The hero opens toward you during the split: 1.12 -> 1.00, power3.out. */
export function openHero(duration) {
  const rings = $('.hero__rings');
  if (!duration) { heroIntro.scale = 1; if (rings) gsap.set(rings, { scale: 1 }); return; }
  gsap.to(heroIntro, { scale: 1, duration, ease: 'power3.out' });
  if (rings) gsap.fromTo(rings, { scale: 1.12 }, { scale: 1, duration, ease: 'power3.out' });
}

/** Rings on the shared canvas, the year reader, ripples, the touch hint and idle breathing. */
export function attachRings(api) {
  const hero = $('[data-hero]');
  if (!hero || !api) return;
  const s = api.rings;
  const yearEl = $('[data-year-reader]');
  const hint = $('[data-touch-hint]');
  const label = { x: innerWidth / 2, y: innerHeight / 2, tx: innerWidth / 2, ty: innerHeight / 2, show: 0 };
  let lastInput = performance.now();
  let lastRipple = { x: -999, y: -999, t: 0 };
  let breathe = 0;
  let pointerIn = false;
  let touchTimer = 0;
  const portrait = () => innerHeight > innerWidth;

  let heroH = hero.offsetHeight || innerHeight;
  addEventListener('resize', () => { heroH = hero.offsetHeight || innerHeight; });
  let last = '';
  gsap.ticker.add((time, delta) => {
    const h = heroH;
    const sc = clamp(scrollState.y / h, 0, 1);
    s.on = scrollState.y < h * 0.96;
    if (!s.on) { s.hoverRing = -1; return; }
    // Idle: after 8 s without input in the hero, the rings breathe (time x2 for 3 s).
    const idleFor = (performance.now() - lastInput) / 1000;
    if (idleFor > 8 && idleFor < 11) breathe = Math.min(1, breathe + delta / 400);
    else breathe = Math.max(0, breathe - delta / 600);
    s.time += (delta / 1000) * (1 + breathe);
    // The pith drifts by up to 0.01 on slow noise.
    const base = portrait() ? [0.5, 0.7] : [0.68, 0.58];
    const t = s.time * 0.05;
    s.pith = [base[0] + Math.sin(t * 1.3) * 0.006 + Math.sin(t * 2.9) * 0.004, base[1] + Math.cos(t * 1.1) * 0.006 + Math.sin(t * 2.3) * 0.004];
    // Scroll: zoom into the pith (1 -> 2.4) over the first 100vh, then hand over to the walk in.
    s.scroll = sc;
    s.zoom = heroIntro.scale * lerp(1, 2.4, sc);
    s.alpha = 1 - clamp((sc - 0.55) / 0.35, 0, 1);
    const key = `${sc.toFixed(4)}|${s.zoom.toFixed(4)}|${s.hoverRing}|${breathe > 0 ? s.time.toFixed(2) : ''}`;
    if (key !== last || performance.now() - (s.ripples.reduce((m, r) => Math.max(m, r[2]), -10) * 1000) < 1300) { last = key; api.invalidate(); }
    // Year reader follows the pointer (lerp 0.15).
    if (yearEl && label.show > 0.001) {
      label.x += (label.tx - label.x) * 0.15;
      label.y += (label.ty - label.y) * 0.15;
      yearEl.style.transform = `translate3d(${(label.x + 16).toFixed(1)}px, ${(label.y + 18).toFixed(1)}px, 0)`;
    }
  });

  const readYear = (x, y) => {
    const { W, H } = api.size();
    const idx = clamp(ringAt(x, y, W, H, s.pith, s.zoom), 0, 61);
    s.hoverRing = idx;
    if (yearEl) yearEl.textContent = String(Math.min(2026, 1965 + idx));
  };
  const ripple = (x, y) => {
    const now = performance.now() / 1000;
    if (Math.hypot(x - lastRipple.x, y - lastRipple.y) < 36 && now - lastRipple.t < 0.12) return;
    lastRipple = { x, y, t: now };
    api.addRipple(x, y, gsap.ticker.time);
  };

  if (MODE.full) {
    hero.addEventListener('pointerenter', () => { pointerIn = true; gsap.to(label, { show: 1, duration: 0.3, onUpdate: () => { yearEl.style.opacity = label.show; } }); });
    hero.addEventListener('pointerleave', () => { pointerIn = false; s.hoverRing = -1; gsap.to(label, { show: 0, duration: 0.3, onUpdate: () => { yearEl.style.opacity = label.show; } }); });
    hero.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      lastInput = performance.now();
      label.tx = e.clientX;
      label.ty = e.clientY - hero.getBoundingClientRect().top;
      if (pointerIn) readYear(e.clientX, e.clientY);
      ripple(e.clientX, e.clientY);
    }, { passive: true });
  }
  if (MODE.coarse) {
    const onTouch = (e) => {
      const p = e.touches?.[0] || e;
      lastInput = performance.now();
      label.tx = label.x = p.clientX;
      label.ty = label.y = p.clientY - hero.getBoundingClientRect().top - 56;
      readYear(p.clientX, p.clientY);
      ripple(p.clientX, p.clientY);
      gsap.to(label, { show: 1, duration: 0.2, overwrite: true, onUpdate: () => { yearEl.style.opacity = label.show; } });
      clearTimeout(touchTimer);
      touchTimer = setTimeout(() => {
        s.hoverRing = -1;
        gsap.to(label, { show: 0, duration: 0.4, onUpdate: () => { yearEl.style.opacity = label.show; } });
      }, 1200);
    };
    hero.addEventListener('touchstart', onTouch, { passive: true });
    hero.addEventListener('touchmove', onTouch, { passive: true });
    // One-time hint: "Touch the grain." for 3 s.
    let hinted = false;
    try { hinted = Boolean(sessionStorage.getItem('ilco-hint')); } catch { /* ignore */ }
    if (hint && !hinted) {
      try { sessionStorage.setItem('ilco-hint', '1'); } catch { /* ignore */ }
      gsap.timeline({ delay: 1.6 }).to(hint, { opacity: 1, duration: 0.5 }).to(hint, { opacity: 0, duration: 0.6 }, '+=3');
    }
  }
  addEventListener('keydown', () => { lastInput = performance.now(); });
  addEventListener('wheel', () => { lastInput = performance.now(); }, { passive: true });
  root.classList.add('rings-live');
}
