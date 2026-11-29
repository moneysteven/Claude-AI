// Small shared helpers.
export const root = document.documentElement;
export const $ = (sel, ctx = document) => ctx.querySelector(sel);
export const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const MODE = window.MODE || { name: 'lite', lite: true };
export const DATA = (() => {
  try { return JSON.parse($('#ilco-data')?.textContent || '{}'); } catch { return {}; }
})();
/** The viewport size, read once per resize (reading it mid-frame can force a layout). */
export const viewport = { w: innerWidth, h: innerHeight };
addEventListener('resize', () => { viewport.w = innerWidth; viewport.h = innerHeight; }, { passive: true });
export const isNarrow = () => viewport.w < 900;
export const idle = (fn, timeout = 600) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout }) : setTimeout(fn, 60));
export const onLoad = (fn) => (document.readyState === 'complete' ? fn() : addEventListener('load', fn, { once: true }));

/** Seeded PRNG (mulberry32), so generated shapes are the same every visit. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Focus trap for dialogs. */
export function trapTab(event, container) {
  if (event.key !== 'Tab') return;
  const items = $$('a[href], button:not([disabled]), input:not([disabled]), textarea, select, [tabindex]:not([tabindex="-1"])', container)
    .filter((el) => el.getClientRects().length);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
}

/** Make everything outside `keep` inert (keyboard and screen readers). */
export function inertOutside(keep, on) {
  for (const el of document.body.children) {
    if (el === keep || el.contains(keep) || el.tagName === 'SCRIPT') continue;
    el.toggleAttribute('inert', on);
  }
}
