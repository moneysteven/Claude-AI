// Stage 3 of the owner's master prompt (25 December 2026): "MOTION AND
// MICRO-INTERACTIONS. Make motion feel smooth and expensive, never busy."
//
// The two curves, the "first time this screen shows" memory, the ring sweep,
// rows that push what is below them smoothly, and the two app-wide watchers:
// Reduce Motion (the phone's setting or Settings > Reduce Motion, reacting
// live) and the app going into the background (nothing moves there).
// Transform and opacity only, everywhere.

import { prefersReducedMotion } from './prefs';

/** Movement and fades (immersive Checkpoint 1, owner prompt 30 December 2026: the owner's ease). */
export const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
/** Small pops: the selected tab's pill, checkmarks, badges, the press returning. */
export const SPRING = 'cubic-bezier(0.34, 1.36, 0.64, 1)';

/** A cubic-bezier curve as a function of progress (0 to 1), for things drawn frame by frame. */
export function bezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const X = (s: number) => ((ax * s + bx) * s + cx) * s;
  const Y = (s: number) => ((ay * s + by) * s + cy) * s;
  const dX = (s: number) => (3 * ax * s + 2 * bx) * s + cx;
  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let s = t;
    for (let i = 0; i < 8; i++) {
      const e = X(s) - t;
      const d = dX(s);
      if (Math.abs(e) < 1e-6) return Y(s);
      if (Math.abs(d) < 1e-6) break;
      s -= e / d;
    }
    let lo = 0;
    let hi = 1;
    s = t;
    for (let i = 0; i < 40; i++) {
      const x = X(s);
      if (Math.abs(x - t) < 1e-6) break;
      if (x < t) lo = s;
      else hi = s;
      s = (lo + hi) / 2;
    }
    return Y(s);
  };
}

/** The --ease curve, for numbers counting up. */
export const easeAt = bezier(0.22, 1, 0.36, 1);

/** How long a number takes to count up (rule 5: about 0.6 s). */
export const COUNT_MS = 600;

// ---------------------------------------------------------------------------
// "Once": numbers count up, rings and bars draw, the first time a screen shows
// in this visit. The shell marks a screen as seen after it has shown.

const seenScreens = new Set<string>();
const here = () => (typeof window === 'undefined' ? '' : window.location.pathname);

export function markScreenSeen(path: string = here()): void {
  seenScreens.add(path);
}

/** Has this screen (by address) already shown in this visit? */
export function screenSeen(path: string = here()): boolean {
  return seenScreens.has(path);
}

/** Should something on this screen draw or count now? Not with Reduce Motion, not a second time. */
export function shouldDraw(path: string = here()): boolean {
  return !prefersReducedMotion() && !seenScreens.has(path) && typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function';
}

/** For tests only. */
export function _resetSeen(): void {
  seenScreens.clear();
}

// ---------------------------------------------------------------------------
// Something that opens in place (a subject's marks, a class, a calendar day)
// pushes what follows it smoothly: the rows below slide to their new place
// (transform), instead of the old height animation.

function following(target: Element, root: Element): HTMLElement[] {
  const out: HTMLElement[] = [];
  let n: Element | null = target.closest('li, section, [data-flip-item]') ?? target;
  for (let depth = 0; n && n !== root && depth < 6; depth++, n = n.parentElement) {
    for (let s = n.nextElementSibling, k = 0; s && k < 14; s = s.nextElementSibling, k++) if (s instanceof HTMLElement) out.push(s);
  }
  return out;
}

export function flipAfter(target: Element, root: Element): void {
  if (prefersReducedMotion()) return;
  const moved = following(target, root);
  if (!moved.length) return;
  const top0 = moved.map((m) => m.getBoundingClientRect().top);
  const y0 = window.scrollY;
  requestAnimationFrame(() => {
    moved.forEach((m, i) => {
      if (!m.isConnected) return;
      const dy = top0[i]! - m.getBoundingClientRect().top - (y0 - window.scrollY);
      if (Math.abs(dy) > 1 && Math.abs(dy) < 1200) m.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 380, easing: EASE });
    });
  });
}

// ---------------------------------------------------------------------------
// The app-wide watchers.

/** Whatever is moving jumps to its end; loops stop. */
export function settleAll(): void {
  if (typeof document === 'undefined' || !document.getAnimations) return;
  for (const a of document.getAnimations()) {
    try {
      const it = a.effect?.getComputedTiming().iterations;
      if (it === Infinity && !(typeof CSSAnimation !== 'undefined' && a instanceof CSSAnimation)) a.cancel();
      else a.finish();
    } catch {
      try { a.cancel(); } catch { /* already gone */ }
    }
  }
}

const paused = new WeakSet<Animation>();

/** In the background: a class pauses CSS animations and stops transitions; Web Animations pause too. */
export function applyVisibility(hidden: boolean): void {
  document.documentElement.classList.toggle('sh-hidden', hidden);
  if (!document.getAnimations) return;
  for (const a of document.getAnimations()) {
    const css = (typeof CSSAnimation !== 'undefined' && a instanceof CSSAnimation) || (typeof CSSTransition !== 'undefined' && a instanceof CSSTransition);
    if (css) continue;
    try {
      if (hidden && a.playState === 'running') { a.pause(); paused.add(a); } else if (!hidden && paused.has(a)) { paused.delete(a); a.play(); }
    } catch { /* already gone */ }
  }
}

/** Installs the watchers once, at start-up. Returns a function that removes them (tests). */
export function installMotion(): () => void {
  if (typeof window === 'undefined') return () => {};
  const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const onReduce = () => { if (prefersReducedMotion()) settleAll(); };
  mq?.addEventListener?.('change', onReduce);
  const watch = new MutationObserver(onReduce);
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
  const onVis = () => applyVisibility(document.visibilityState === 'hidden');
  document.addEventListener('visibilitychange', onVis);
  onVis();
  const onClick = (e: Event) => {
    const t = e.target instanceof Element ? e.target.closest('[aria-expanded], [data-flip]') : null;
    const root = t?.closest('.sh-page');
    if (t && root && !t.closest('.sh-tabbar, .sh-topbar')) flipAfter(t, root);
  };
  document.addEventListener('click', onClick, true);
  return () => {
    mq?.removeEventListener?.('change', onReduce);
    watch.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    document.removeEventListener('click', onClick, true);
  };
}
