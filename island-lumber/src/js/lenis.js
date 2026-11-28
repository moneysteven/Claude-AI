// Smooth scroll on desktop only: Lenis runs for fine pointers when motion is allowed.
// Touch devices and reduced-motion users keep native scrolling. Lenis is driven by motion's
// frame loop, so the page has a single requestAnimationFrame loop.
import Lenis from 'lenis';
import { frame, cancelFrame } from 'motion';

let lenis = null;
let ticker = null;

const headerOffset = () => {
  const header = document.querySelector('[data-header]');
  return (header ? header.offsetHeight : 64) + 16;
};

export function initLenis() {
  const fine = matchMedia('(pointer: fine)').matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine || reduced) return null;

  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true, autoRaf: false });
  ticker = ({ timestamp }) => lenis.raf(timestamp);
  frame.update(ticker, true);

  // Same-page anchor links scroll with Lenis and clear the sticky header.
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const link = event.target.closest('a[href*="#"]');
    if (!link) return;
    const url = new URL(link.href, location.href);
    if (url.pathname !== location.pathname || !url.hash) return;
    const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!target) return;
    event.preventDefault();
    lenis.scrollTo(target, { offset: -headerOffset(), duration: 1.1 });
    history.pushState(null, '', url.hash);
    focusSection(target);
  });
  return lenis;
}

/** Move keyboard focus to a section after an in-page jump, without scrolling again. */
export function focusSection(target) {
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
}

export function lockScroll() {
  document.documentElement.classList.add('is-locked');
  lenis?.stop();
}

export function releaseScroll() {
  document.documentElement.classList.remove('is-locked');
  lenis?.start();
}

export function destroyLenis() {
  if (ticker) cancelFrame(ticker);
  lenis?.destroy();
  lenis = null;
}
