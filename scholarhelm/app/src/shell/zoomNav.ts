// V20 (owner, December 2026): screens open out of what you tapped and close
// back into it. "When you click the parent and you click back, it doesn't
// just go back automatically. When it goes back, it shows where I was coming
// from ... it would just zoom back out ... if I click student, it will show
// the student expand and just cover the whole screen."
//
// Opening: tap a card, row or tile that leads to a new screen. A frozen copy
// of the screen you are leaving sinks back and fades, a card-shaped frosted
// surface grows from the card to the whole screen, and the new screen is
// revealed from the card's outline outwards.
// Closing: go back by any route (the round back button, the browser's back,
// an in-page back link) to a screen we opened out of, and the screen you are
// leaving shrinks back into the card it came from, on the screen you left,
// scrolled where you were. The card settles with a small spring.
//
// Transform, opacity and clip-path only. Nothing here takes taps: every layer
// is pointer-events: none and is removed when the movement ends. Reduce
// Motion (the phone's or the app's own setting) skips the movement; the back
// button stays. The pure parts (the path stack, keys, parent routes) are at
// the top and unit tested; the DOM part is below.

import { EASE as MOTION_EASE } from '../lib/motion';
import { prefersReducedMotion } from '../lib/prefs';

export interface Rect { top: number; left: number; width: number; height: number }

/** Where a screen was opened from: enough to find the card again and scroll back to it. */
export interface ZoomEntry {
  /** The screen the card was on (the one we go back to). */
  sig: string;
  key: string | null;
  rect: Rect;
  radius: number;
  scroll: number;
}

export type ZoomDecision =
  | { kind: 'open'; entry: ZoomEntry; stack: ZoomEntry[] }
  | { kind: 'close'; entry: ZoomEntry; stack: ZoomEntry[] }
  | { kind: 'none'; stack: ZoomEntry[] };

export const STACK_MAX = 12;
/** How many screens left behind are kept for the swipe back's peek. */
export const PEEK_MAX = 6;
export const OPEN_MS = 640;
export const CLOSE_MS = 560;
// Stage 3 (25 December 2026): the app's movement curve, --ease (src/lib/motion.ts).
export const EASE = MOTION_EASE;
/** A tap counts for a screen change that follows within this time. */
export const TAP_WINDOW_MS = 1000;
/** Smaller than this (in square points) is a control, not a card. */
export const MIN_AREA = 2400;

/**
 * What a screen change means. Back along the path (the new screen is one we
 * opened a card on) closes into that card; a fresh tap on the screen we were
 * on opens from the tapped card; anything else (a tab, a sign-out) is a plain
 * change, and landing on a tab starts a new path.
 */
export function decide(
  stack: readonly ZoomEntry[], prevSig: string, nextSig: string,
  tap: Omit<ZoomEntry, 'sig'> | null, nextIsRoot: boolean,
): ZoomDecision {
  if (prevSig === nextSig) return { kind: 'none', stack: [...stack] };
  let back = -1;
  for (let i = stack.length - 1; i >= 0; i--) if (stack[i]!.sig === nextSig) { back = i; break; }
  if (back >= 0) return { kind: 'close', entry: stack[back]!, stack: stack.slice(0, back) };
  if (tap) {
    const entry: ZoomEntry = { ...tap, sig: prevSig };
    const next = [...stack, entry];
    return { kind: 'open', entry, stack: next.length > STACK_MAX ? next.slice(next.length - STACK_MAX) : next };
  }
  return { kind: 'none', stack: nextIsRoot ? [] : [...stack] };
}

/** Is this path one of the role's tabs (no back button there)? */
export function isTabRoot(path: string, tabs: readonly string[]): boolean {
  return tabs.includes(path);
}

/**
 * Where "back" goes when there is no earlier screen in this visit (a page
 * opened from a link or after a reload): one step up the address if that is
 * a page the role may open, else the account page for the account pages,
 * else the tab the page belongs to, else Today.
 */
export function parentOf(path: string, tabs: readonly string[], allowed: readonly string[], account: string): string {
  const parts = path.split('?')[0]!.split('/').filter(Boolean);
  for (let n = parts.length - 1; n >= 1; n--) {
    const up = `/${parts.slice(0, n).join('/')}`;
    const known = (x: string) => tabs.includes(x) || allowed.includes(x);
    // A deeper page of an allowed area (for example /classes/:id under /classes) is a page too.
    if (known(up) || (n >= 2 && known(`/${parts[0]}`))) return up;
  }
  const top = `/${parts[0] ?? ''}`;
  // The bell's pages belong to Today; every other page is reached from the account page (More or Me).
  const FROM_TODAY = ['/notifications', '/broadcast', '/today'];
  if (!FROM_TODAY.includes(top) && top !== account && tabs.includes(account)) return account;
  return tabs[0] ?? '/today';
}

/** Escapes a value for an attribute selector (CSS.escape is missing in some test browsers). */
function esc(v: string): string {
  const css = (globalThis as { CSS?: { escape?: (s: string) => string } }).CSS;
  return css?.escape ? css.escape(v) : v.replace(/["\\\n]/g, (c) => `\\${c}`);
}

/** Escapes a value inside double quotes in an attribute selector. */
const quoted = (v: string) => v.replace(/["\\]/g, (c) => `\\${c}`).replace(/\n/g, ' ');

const SKIP_DATA = new Set(['data-in', 'data-scrolled', 'data-closing', 'data-zoomed', 'data-dir']);

/**
 * A stable way to find this card again on the screen once it is drawn anew:
 * its address for a link, else its id, else its data attributes, else its
 * place among the cards of the same kind on the screen.
 */
export function keyFor(el: Element, root: ParentNode): string | null {
  const href = el.getAttribute('href');
  if (el.tagName === 'A' && href) return `a[href="${quoted(href)}"]`;
  if (el.id) return `#${esc(el.id)}`;
  const data = [...el.attributes].filter((a) => a.name.startsWith('data-') && !SKIP_DATA.has(a.name) && a.value.length < 80);
  if (data.length) return data.map((a) => `[${a.name}="${quoted(a.value)}"]`).join('');
  const cls = [...el.classList].find((c) => /^sh-/.test(c)) ?? el.classList[0];
  if (!cls) return null;
  const same = [...root.querySelectorAll(`${el.tagName.toLowerCase()}.${esc(cls)}`)];
  const i = same.indexOf(el);
  return i < 0 ? null : `::nth:${el.tagName.toLowerCase()}:${cls}:${i}`;
}

/** The card a key points to on the screen now, if it is there. */
export function findByKey(root: ParentNode, key: string | null): Element | null {
  if (!key) return null;
  if (key.startsWith('::nth:')) {
    const [, , , tag, cls, i] = key.split(':');
    return root.querySelectorAll(`${tag}.${esc(cls!)}`)[Number(i)] ?? null;
  }
  try {
    return root.querySelector(key);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// The movement (DOM).

/** Is movement allowed now? Off with Reduce Motion (phone or Settings) or no Web Animations. */
export function motionAllowed(): boolean {
  if (typeof document === 'undefined' || prefersReducedMotion()) return false;
  return typeof Element.prototype.animate === 'function';
}

/** Taps on these never grow into a screen: bars, switches, segmented controls, fields, the map. */
const NOT_A_CARD = '.sh-topbar, .sh-tabbar, .sh-seg, [role="tablist"], [role="switch"], [role="slider"], input, select, textarea, '
  + 'label, .sh-map, [data-testid="bus-map"], [data-live-map], dialog, [data-page-back], [data-no-zoom], .sh-z-back';
const CARD = 'a[href], button, [role="button"]';

interface Snapshot { sig: string; at: number; copy: HTMLElement; pageRect: DOMRect; tap: Omit<ZoomEntry, 'sig'> | null }

export interface ZoomHost {
  /** The element that holds the current screen (it is moved and clipped). */
  page(): HTMLElement | null;
  /** Where the moving layers go: an element that does not move itself. */
  layerParent(): HTMLElement | null;
}

const px = (n: number) => `${Math.round(n * 10) / 10}px`;

function insetFor(box: { top: number; left: number; right: number; bottom: number }, r: Rect, radius: number): string {
  const top = Math.max(0, r.top - box.top);
  const right = Math.max(0, box.right - (r.left + r.width));
  const bottom = Math.max(0, box.bottom - (r.top + r.height));
  const left = Math.max(0, r.left - box.left);
  return `inset(${px(top)} ${px(right)} ${px(bottom)} ${px(left)} round ${px(radius)})`;
}

/** A frozen copy of the screen being left, in a fixed layer that ignores taps. */
function freeze(page: HTMLElement): { copy: HTMLElement; rect: DOMRect } {
  const rect = page.getBoundingClientRect();
  const copy = page.cloneNode(true) as HTMLElement;
  copy.removeAttribute('id');
  copy.removeAttribute('data-zoomed');
  copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  copy.querySelectorAll('dialog, script, iframe').forEach((n) => n.remove());
  copy.classList.add('sh-z-copy');
  copy.style.position = 'absolute';
  copy.style.left = px(rect.left);
  copy.style.top = px(rect.top);
  copy.style.width = px(rect.width);
  copy.style.margin = '0';
  return { copy, rect };
}

function layer(cls: string): HTMLElement {
  const box = document.createElement('div');
  box.className = `sh-z-layer ${cls}`;
  box.setAttribute('aria-hidden', 'true');
  box.inert = true;
  return box;
}

/** Screens that want to know about the browser's back and forward buttons. */
const popWatchers = new Set<{ leaving: () => void }>();
let popInstalled = false;
/**
 * Call once before the router starts: the router redraws the screen inside its
 * own "popstate" handler, so ours must come first to freeze the screen being left.
 */
export function watchBrowserBack(): void {
  if (popInstalled || typeof window === 'undefined') return;
  popInstalled = true;
  window.addEventListener('popstate', () => popWatchers.forEach((w) => w.leaving()));
}

export interface ZoomNav {
  /** Remember a tap on a card (call in the capture phase, before the app's own handler). */
  onTap(e: Event): void;
  /** Remember the screen being left when going back (the back button, the browser's back). */
  leaving(): void;
  /** The screen has changed: decide and move. Returns false when the caller should scroll to the top itself. */
  changed(nextSig: string, nextIsRoot: boolean): void;
  /** True while a movement is on screen. */
  busy(): boolean;
  /**
   * A frozen copy of a screen as it was when it was left (for the swipe back's peek, decision 366), or
   * null. A fresh copy each call; the caller owns it.
   */
  peekFor(sig: string): HTMLElement | null;
  dispose(): void;
}

export function createZoomNav(host: ZoomHost, firstSig: string, opts: { popstate?: boolean; scroll?: boolean } = {}): ZoomNav {
  let sig = firstSig;
  let stack: ZoomEntry[] = [];
  let snap: Snapshot | null = null;
  let running: { finish: () => void } | null = null;
  let gen = 0;
  const useScroll = opts.scroll !== false;
  /** The screens left going forward, as they looked (at most PEEK_MAX), for the swipe back's peek. */
  const peeks = new Map<string, HTMLElement>();

  function take(tap: Snapshot['tap']) {
    const page = host.page();
    if (!page) return;
    const f = freeze(page);
    snap = { sig, at: performance.now(), copy: f.copy, pageRect: f.rect, tap };
  }

  function onTap(e: Event) {
    const page = host.page();
    const t = e.target;
    if (!page || !(t instanceof Element) || !page.contains(t)) return;
    if (t.closest(NOT_A_CARD)) {
      // An in-page back link still freezes the screen, so going back can shrink it.
      if (t.closest('[data-page-back]')) take(null);
      return;
    }
    const el = t.closest(CARD);
    if (!el || !page.contains(el)) return;
    const r = el.getBoundingClientRect();
    if (r.width * r.height < MIN_AREA || r.width < 44 || r.height < 40) {
      // A small link still leaves a copy of the screen behind, for the swipe back's peek (no zoom).
      if (el.tagName === 'A') take(null);
      return;
    }
    const radius = Number.parseFloat(getComputedStyle(el).borderTopLeftRadius) || 16;
    take({ key: keyFor(el, page), rect: { top: r.top, left: r.left, width: r.width, height: r.height }, radius, scroll: window.scrollY });
  }

  /** A swipe back already moved the screen off (edgeSwipe.ts): no second movement. */
  const swiped = () => document.documentElement.hasAttribute('data-edge-back');

  function leaving() {
    if (swiped()) return;
    if (!snap || performance.now() - snap.at > 120) take(null);
  }

  const self = { leaving: () => leaving() };
  if (opts.popstate) popWatchers.add(self);

  function stop() {
    running?.finish();
    running = null;
  }

  function changed(nextSig: string, nextIsRoot: boolean) {
    const prev = sig;
    sig = nextSig;
    if (prev === nextSig) return;
    gen += 1;
    stop();
    const s = snap && snap.sig === prev && performance.now() - snap.at < TAP_WINDOW_MS ? snap : null;
    snap = null;
    const d = decide(stack, prev, nextSig, s?.tap ?? null, nextIsRoot);
    stack = d.stack;
    // Keep how the screen we left looked, so a swipe back can show it underneath (decision 366).
    if (d.kind === 'close' || nextIsRoot) peeks.delete(nextSig);
    if (nextIsRoot) peeks.clear();
    else if (d.kind !== 'close' && s) {
      peeks.delete(prev);
      peeks.set(prev, s.copy.cloneNode(true) as HTMLElement);
      while (peeks.size > PEEK_MAX) peeks.delete(peeks.keys().next().value as string);
    }
    const page = host.page();
    const parent = host.layerParent();
    const move = !!(s && page && parent && motionAllowed() && !swiped() && !page.querySelector('.sh-fullmap') && !s.copy.querySelector('.sh-fullmap'));
    if (d.kind === 'close') {
      if (page) page.setAttribute('data-zoomed', '');
      closeInto(d.entry, move ? s!.copy : null, parent);
      return;
    }
    if (useScroll) window.scrollTo(0, 0);
    if (d.kind === 'open' && move) {
      page!.setAttribute('data-zoomed', '');
      openFrom(d.entry, s!.copy, page!, parent!);
    }
  }

  function track(nodes: HTMLElement[], page: HTMLElement | null, anims: Animation[], ms: number) {
    let done = false;
    document.documentElement.dataset.zooming = '';
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      for (const a of anims) { try { a.cancel(); } catch { /* already gone */ } }
      nodes.forEach((n) => n.remove());
      if (page) { page.style.removeProperty('clip-path'); page.style.removeProperty('position'); page.style.removeProperty('z-index'); }
      delete document.documentElement.dataset.zooming;
      if (running === handle) running = null;
    };
    // However the animations end (or if the tab is hidden and they never do), the layers go.
    const timer = window.setTimeout(finish, ms + 400);
    const handle = { finish };
    running = handle;
    const main = anims[0];
    if (main) main.finished.then(finish, finish);
    return handle;
  }

  function openFrom(entry: ZoomEntry, copy: HTMLElement, page: HTMLElement, parent: HTMLElement) {
    const vr = page.getBoundingClientRect();
    const W = window.innerWidth;
    const H = window.innerHeight;
    const r = entry.rect;
    const box = layer('sh-z-under');
    box.appendChild(copy);
    const ghost = document.createElement('div');
    ghost.className = 'sh-z-ghost';
    Object.assign(ghost.style, { left: px(r.left), top: px(r.top), width: px(r.width), height: px(r.height), borderRadius: px(entry.radius) });
    box.appendChild(ghost);
    parent.appendChild(box);
    page.style.position = 'relative';
    page.style.zIndex = '1';
    const endTop = Math.max(vr.top, 0);
    const endH = H - endTop;
    const sx = W / Math.max(1, r.width);
    const sy = endH / Math.max(1, r.height);
    const grown = `translate(${px(-r.left)}, ${px(endTop - r.top)}) scale(${sx}, ${sy})`;
    const from = insetFor({ top: vr.top, left: vr.left, right: vr.right, bottom: vr.bottom }, r, entry.radius);
    const to = `inset(0px 0px ${px(Math.max(0, vr.bottom - H))} 0px round 0px)`;
    const opt = { duration: OPEN_MS, easing: EASE };
    const anims = [
      page.animate([{ clipPath: from, opacity: 0.25 }, { clipPath: to, opacity: 1, offset: 0.9 }, { clipPath: to, opacity: 1 }], opt),
      page.animate([
        { transform: `translate(${px((r.left + r.width / 2 - W / 2) * 0.35)}, ${px((r.top + r.height / 2 - (endTop + endH / 2)) * 0.35)}) scale(.94)` },
        { transform: 'none' },
      ], opt),
      ghost.animate([
        { transform: 'none', opacity: 1 },
        { transform: grown, opacity: 1, offset: 0.85 },
        { transform: grown, opacity: 0 },
      ], { ...opt, fill: 'forwards' }),
      copy.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(.92)', opacity: 0 }], { duration: OPEN_MS * 0.8, easing: EASE, fill: 'forwards' }),
    ];
    track([box], page, anims, OPEN_MS);
  }

  function closeInto(entry: ZoomEntry, copy: HTMLElement | null, parent: HTMLElement | null) {
    // The screen we go back to may still be drawing its rows: keep the old
    // screen on top until the card is back (at most half a second).
    let box: HTMLElement | null = null;
    if (copy && parent) {
      box = layer('sh-z-over');
      box.appendChild(copy);
      parent.appendChild(box);
    }
    const started = performance.now();
    const mine = gen;
    let hold: { finish: () => void } | null = null;
    if (box) {
      const b = box;
      hold = { finish: () => b.remove() };
      running = hold;
    }
    const step = () => {
      if (mine !== gen) { box?.remove(); return; } // another screen change took over
      const cur = host.page();
      const el = cur ? findByKey(cur, entry.key) : null;
      const waited = performance.now() - started;
      if (!el && waited < 500) { requestAnimationFrame(step); return; }
      if (useScroll) {
        if (el) {
          const top = el.getBoundingClientRect().top + window.scrollY;
          window.scrollTo(0, Math.max(0, top - entry.rect.top));
        } else window.scrollTo(0, entry.scroll);
      }
      if (!box || !cur) { running = null; return; }
      running = null;
      shrink(entry, box, cur, el);
    };
    if (!box && !useScroll) return;
    requestAnimationFrame(step);
  }

  function shrink(entry: ZoomEntry, box: HTMLElement, page: HTMLElement, el: Element | null) {
    const W = window.innerWidth;
    const H = window.innerHeight;
    let r: Rect = entry.rect;
    if (el) {
      const b = el.getBoundingClientRect();
      if (b.width && b.bottom > 0 && b.top < H) r = { top: b.top, left: b.left, width: b.width, height: b.height };
    }
    const top = Math.max(page.getBoundingClientRect().top, 0);
    const full = `inset(${px(top)} 0px 0px 0px round 0px)`;
    const small = insetFor({ top: 0, left: 0, right: W, bottom: H }, r, entry.radius);
    const copy = box.firstElementChild as HTMLElement | null;
    const opt = { duration: CLOSE_MS, easing: EASE };
    const anims: Animation[] = [
      box.animate([{ clipPath: full, opacity: 1 }, { clipPath: small, opacity: 1, offset: 0.8 }, { clipPath: small, opacity: 0 }], { ...opt, fill: 'forwards' }),
      page.animate([{ transform: 'scale(.94)', opacity: 0.35 }, { transform: 'none', opacity: 1 }], opt),
    ];
    if (copy) {
      anims.push(copy.animate([{ transform: 'none' },
        { transform: `translate(${px((r.left + r.width / 2 - W / 2) * 0.5)}, ${px((r.top + r.height / 2 - H / 2) * 0.5)}) scale(.9)` }],
      { ...opt, fill: 'forwards' }));
    }
    if (el instanceof HTMLElement) {
      el.classList.add('sh-z-glow');
      window.setTimeout(() => el.classList.remove('sh-z-glow'), CLOSE_MS + 500);
    }
    track([box], null, anims, CLOSE_MS);
  }

  return {
    onTap,
    leaving,
    changed,
    busy: () => running !== null,
    peekFor(want: string) {
      const c = peeks.get(want);
      return c ? (c.cloneNode(true) as HTMLElement) : null;
    },
    dispose() {
      stop();
      snap = null;
      peeks.clear();
      popWatchers.delete(self);
    },
  };
}
