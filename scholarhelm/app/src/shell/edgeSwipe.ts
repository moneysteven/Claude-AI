// The swipe back from the left edge, as on an iPhone (owner, Thursday 31 December 2026: "allow mobille
// users to be able to swipe just like iphone to go back"; decision 366).
//
// On a touch screen, on every inner screen (one with the round back button), a finger that starts in the
// 20 px strip at the left edge and moves right drags the screen with it. The screen you came from peeks
// out underneath, a little to the left and dimmed (parallax). Let go past 35% of the width, or with a
// quick flick, and it goes back; otherwise it springs back into place.
//
//  - The strip lets the page scroll up and down from it (touch-action: pan-y) and its listeners are
//    passive: a swipe never holds up a scroll, and a vertical move hands straight back to the scroll.
//  - A tap on the strip reaches whatever is under it.
//  - Never while a sheet or pop-up is open, on the map, in a field, or on a row that scrolls sideways.
//  - Reduce Motion (the phone or Settings): nothing follows the finger; a completed swipe just goes back.
//  - Transform and opacity only.
//  - iPhone: in Safari the browser's own edge swipe may take the touch first; it then cancels ours
//    (touchcancel springs back, never goes back), so the two never both go back. The store app's web
//    view has the system back swipe turned off (WKWebView's default, which Capacitor keeps), so this is
//    the only one there. A browser back (popstate) during a drag also cancels it.
// The decisions (when to lock a direction, when to go back) are pure and unit tested (edgeSwipe.test.ts).

/** The strip at the left edge where a swipe back can start, in CSS pixels. */
export const EDGE_PX = 20;
/** Let go past this part of the width and it goes back. */
export const COMPLETE_FRACTION = 0.35;
/** A flick at least this fast (pixels per millisecond) goes back from a shorter distance. */
export const FLICK_SPEED = 0.5;
/** ...but never from less than this. */
export const FLICK_MIN_PX = 32;
/** How far the screen underneath starts to the left (a share of the width), for the parallax. */
export const PEEK_SHIFT = 0.3;
/** How dark the screen underneath starts. */
export const PEEK_DIM = 0.14;
export const SETTLE_MS = 280;

/** Which way a finger is going, once it is clear: sideways (a swipe back), up or down (a scroll), or not yet. */
export function lockDirection(dx: number, dy: number): 'swipe' | 'scroll' | null {
  if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) return 'scroll';
  if (dx > 8 && dx > Math.abs(dy)) return 'swipe';
  if (dx < -8) return 'scroll';
  return null;
}

/** On letting go: back, or spring back into place. */
export function swipeOutcome(dx: number, width: number, speed: number): 'back' | 'stay' {
  if (!(width > 0) || dx <= 0) return 'stay';
  if (dx >= width * COMPLETE_FRACTION) return 'back';
  if (speed >= FLICK_SPEED && dx >= FLICK_MIN_PX) return 'back';
  return 'stay';
}

/** Where the screen underneath sits and how dim it is, for a drag of dx across a screen width wide. */
export function peekFor(dx: number, width: number): { shift: number; dim: number } {
  const p = width > 0 ? Math.min(1, Math.max(0, dx / width)) : 0;
  return { shift: -(1 - p) * PEEK_SHIFT * width, dim: (1 - p) * PEEK_DIM };
}

export interface EdgeSwipeHost {
  /** The element that moves with the finger (the screen). */
  page(): HTMLElement | null;
  /** Where the layer underneath goes (behind the screen, in front of the light). */
  layerParent(): HTMLElement | null;
  /** A frozen copy of the screen you came from, if there is one (else the canvas peeks out). */
  peek(): HTMLElement | null;
  /** True when a swipe may not start here now (a sheet is open, the map, a field, a sideways row). */
  blocked(under: Element | null): boolean;
  /** Reduce Motion is on. */
  reduced(): boolean;
  /** Go back one screen. */
  back(): void;
}

/** Is this element in a row that scrolls sideways? */
export function inSidewaysScroller(el: Element | null, stop: Element | null = null): boolean {
  for (let n = el; n && n !== stop && n !== document.body; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 1) {
      const o = getComputedStyle(n).overflowX;
      if (o === 'auto' || o === 'scroll') return true;
    }
  }
  return false;
}

/** The element under the strip at a point (the strip itself steps aside for a moment). */
function underStrip(strip: HTMLElement, x: number, y: number): Element | null {
  strip.style.pointerEvents = 'none';
  const el = document.elementFromPoint(x, y);
  strip.style.pointerEvents = '';
  return el;
}

/** Wires the gesture to the strip. Returns a function that removes it. */
export function attachEdgeSwipe(strip: HTMLElement, host: EdgeSwipeHost): () => void {
  type Drag = { x0: number; y0: number; t: number; lastX: number; lastT: number; speed: number; dx: number;
    state: 'wait' | 'swipe'; page: HTMLElement | null; under: HTMLElement | null; copy: HTMLElement | null; dim: HTMLElement | null; width: number };
  let d: Drag | null = null;
  let settling = 0;

  const clear = (drag: Drag) => {
    const { page, under } = drag;
    if (page) {
      page.style.removeProperty('transform');
      page.style.removeProperty('transition');
      page.removeAttribute('data-edge-drag');
    }
    under?.remove();
    document.documentElement.removeAttribute('data-edge-swiping');
  };

  const paint = (drag: Drag) => {
    if (!drag.page) return;
    drag.page.style.transform = `translate3d(${Math.round(drag.dx * 10) / 10}px, 0, 0)`;
    const { shift, dim } = peekFor(drag.dx, drag.width);
    if (drag.copy) drag.copy.style.transform = `translate3d(${Math.round(shift)}px, 0, 0)`;
    if (drag.dim) drag.dim.style.opacity = String(Math.round(dim * 1000) / 1000);
  };

  const begin = (drag: Drag) => {
    drag.state = 'swipe';
    document.documentElement.setAttribute('data-edge-swiping', '');
    if (host.reduced()) return; // Reduce Motion: nothing follows the finger.
    const page = host.page();
    const parent = host.layerParent();
    if (!page || !parent) return;
    const under = document.createElement('div');
    under.className = 'sh-edge-under';
    under.setAttribute('aria-hidden', 'true');
    under.inert = true;
    const copy = host.peek();
    if (copy) { copy.classList.add('sh-edge-peek'); under.appendChild(copy); }
    const dim = document.createElement('div');
    dim.className = 'sh-edge-dim';
    under.appendChild(dim);
    parent.appendChild(under);
    page.setAttribute('data-edge-drag', '');
    drag.page = page; drag.under = under; drag.copy = copy; drag.dim = dim;
    paint(drag);
  };

  const finish = (drag: Drag, outcome: 'back' | 'stay') => {
    if (!drag.page) {
      // Reduce Motion (or nothing to move): straight back, or nothing.
      clear(drag);
      if (outcome === 'back') host.back();
      return;
    }
    const page = drag.page;
    const ms = outcome === 'back' ? Math.max(120, Math.min(SETTLE_MS, ((drag.width - drag.dx) / Math.max(0.6, drag.speed)) | 0)) : SETTLE_MS;
    const ease = 'cubic-bezier(0.22, 1, 0.36, 1)';
    page.style.transition = `transform ${ms}ms ${ease}`;
    if (drag.copy) drag.copy.style.transition = `transform ${ms}ms ${ease}`;
    if (drag.dim) drag.dim.style.transition = `opacity ${ms}ms ${ease}`;
    drag.dx = outcome === 'back' ? drag.width : 0;
    paint(drag);
    window.clearTimeout(settling);
    settling = window.setTimeout(() => {
      if (outcome === 'back') {
        // Go back while the old screen is still off to the right, then let it go.
        document.documentElement.setAttribute('data-edge-back', '');
        host.back();
        requestAnimationFrame(() => requestAnimationFrame(() => clear(drag)));
        window.setTimeout(() => document.documentElement.removeAttribute('data-edge-back'), 700);
      } else clear(drag);
    }, ms);
  };

  const onStart = (e: TouchEvent) => {
    if (d || e.touches.length !== 1) { d = null; return; }
    const t = e.touches[0]!;
    if (t.clientX > EDGE_PX + 4) return;
    if (host.blocked(underStrip(strip, t.clientX, t.clientY))) return;
    const now = performance.now();
    d = { x0: t.clientX, y0: t.clientY, t: now, lastX: t.clientX, lastT: now, speed: 0, dx: 0, state: 'wait',
      page: null, under: null, copy: null, dim: null, width: window.innerWidth };
  };

  const onMove = (e: TouchEvent) => {
    if (!d) return;
    const t = e.touches[0];
    if (!t) return;
    const dx = t.clientX - d.x0;
    const dy = t.clientY - d.y0;
    if (d.state === 'wait') {
      const lock = lockDirection(dx, dy);
      if (lock === 'scroll') { d = null; return; }
      if (lock !== 'swipe') return;
      begin(d);
    }
    const now = performance.now();
    const dt = now - d.lastT;
    if (dt > 0) d.speed = d.speed * 0.4 + ((t.clientX - d.lastX) / dt) * 0.6;
    d.lastX = t.clientX; d.lastT = now;
    d.dx = Math.max(0, dx);
    if (d.page) paint(d);
  };

  const onEnd = (e: TouchEvent) => {
    const drag = d;
    d = null;
    if (!drag || drag.state !== 'swipe') return;
    // A cancelled touch (the browser took it, a call came in) never goes back.
    const outcome = e.type === 'touchcancel' ? 'stay' : swipeOutcome(drag.dx, drag.width, drag.speed);
    finish(drag, outcome);
  };

  // A browser back during a drag wins: the drag springs back.
  const onPop = () => { if (d && d.state === 'swipe') { const drag = d; d = null; clear(drag); } else d = null; };

  // A tap on the strip goes to whatever is under it.
  const onClick = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const el = underStrip(strip, e.clientX, e.clientY);
    if (!(el instanceof HTMLElement)) return;
    if (el.matches('input, textarea, select')) { el.focus(); return; }
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: e.clientX, clientY: e.clientY }));
  };

  const passive = { passive: true } as const;
  strip.addEventListener('touchstart', onStart, passive);
  strip.addEventListener('touchmove', onMove, passive);
  strip.addEventListener('touchend', onEnd, passive);
  strip.addEventListener('touchcancel', onEnd, passive);
  strip.addEventListener('click', onClick);
  window.addEventListener('popstate', onPop);
  return () => {
    strip.removeEventListener('touchstart', onStart);
    strip.removeEventListener('touchmove', onMove);
    strip.removeEventListener('touchend', onEnd);
    strip.removeEventListener('touchcancel', onEnd);
    strip.removeEventListener('click', onClick);
    window.removeEventListener('popstate', onPop);
    window.clearTimeout(settling);
    if (d) clear(d);
    d = null;
  };
}
