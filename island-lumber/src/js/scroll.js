// Scroll (2.1): Lenis driven by gsap.ticker on pointer devices (full and lite); native scroll on
// touch and in reduced motion. One loop. Exposes scroll position, velocity and page progress.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { MODE, root, clamp } from './util.js';

export let lenis = null;
const state = { y: 0, velocity: 0, progress: 0, lastY: 0, lastT: 0 };
export const scrollState = state;

export function initScroll() {
  const useLenis = !MODE.reduced && !MODE.coarse && matchMedia('(pointer: fine)').matches;
  ScrollTrigger.config({ ignoreMobileResize: true });
  if (useLenis) {
    lenis = new Lenis({ autoRaf: false, lerp: 0.1, smoothWheel: true, wheelMultiplier: 1, anchors: false });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
  }
  gsap.ticker.lagSmoothing(0);
  // Position and page progress from ScrollTrigger's own reading of the scroll (no extra layout
  // reads); the velocity is smoothed once per frame for everything that needs it.
  const read = (self) => {
    state.y = self.scroll();
    state.progress = clamp(self.progress, 0, 1);
  };
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: read, onRefresh: read });
  state.y = state.lastY = window.scrollY;
  gsap.ticker.add((time) => {
    const y = state.y;
    const dt = Math.max(1 / 240, time - state.lastT);
    const v = Math.max(-80, Math.min(80, (y - state.lastY) / (dt * 60)));
    state.velocity += (v - state.velocity) * 0.25;
    state.lastY = y;
    state.lastT = time;
  });
  // In-page links glide with Lenis and land under the header (scroll-padding-top).
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const link = event.target.closest('a[href*="#"]');
    if (!link) return;
    const url = new URL(link.href, location.href);
    if (url.pathname !== location.pathname || !url.hash || url.hash === '#') return;
    const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!target) return;
    event.preventDefault();
    scrollToEl(target);
    history.pushState(null, '', url.hash);
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  });
  return lenis;
}

export function scrollToEl(target, { immediate = false } = {}) {
  if (lenis) lenis.scrollTo(target, { duration: immediate ? 0 : 1.4, immediate });
  else target.scrollIntoView({ behavior: immediate || MODE.reduced ? 'auto' : 'smooth' });
}
export function scrollToY(y, { immediate = true } = {}) {
  if (lenis) lenis.scrollTo(y, { immediate, force: true });
  else window.scrollTo({ top: y, behavior: 'auto' });
}
export function lockScroll() { root.classList.add('is-locked'); lenis?.stop(); }
export function releaseScroll() { root.classList.toggle('is-locked', false); lenis?.start(); }
