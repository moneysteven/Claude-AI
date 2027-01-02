// Settings > Appearance: Auto (follow the phone), Light or Dark (master fix Checkpoint 3, Saturday 2 January 2027).
//
// The choice is kept on this phone only and set on <html> as data-theme ("light" or "dark"; none for Auto). The
// Night styles follow it through build/themeCss.ts. Changing it in Settings opens the new look as a circle from
// the control that was tapped (a View Transition, 480 ms); where the browser has no View Transitions the old
// look fades away over 220 ms, and with Reduce Motion over 150 ms (opacity only).
import { prefersReducedMotion } from './prefs';

export type Appearance = 'auto' | 'light' | 'dark';

const KEY = 'scholarhelm-appearance';
const EVENT = 'sh-appearance';
const DARK_QUERY = '(prefers-color-scheme: dark)';

export function loadAppearance(): Appearance {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

/** Sets the look on <html> with no animation (start-up, and inside a transition). */
export function applyAppearance(a: Appearance): void {
  const html = document.documentElement;
  if (a === 'auto') delete html.dataset.theme;
  else html.dataset.theme = a;
  window.dispatchEvent(new Event(EVENT));
}

/** Night is on: the Dark choice, or Auto with the phone in dark mode. */
export function isNight(): boolean {
  if (typeof window === 'undefined') return false;
  const t = document.documentElement.dataset.theme;
  if (t === 'dark') return true;
  if (t === 'light') return false;
  return !!window.matchMedia?.(DARK_QUERY).matches;
}

/**
 * A stand-in for matchMedia('(prefers-color-scheme: dark)') that also fires when Settings > Appearance changes.
 * Screens that redraw for Night (the maps, the signature pad) listen to this.
 */
export function nightMedia(): { readonly matches: boolean; addEventListener(type: 'change', fn: () => void): void; removeEventListener(type: 'change', fn: () => void): void } {
  const media = typeof window !== 'undefined' ? window.matchMedia?.(DARK_QUERY) : undefined;
  return {
    get matches() { return isNight(); },
    addEventListener(_type, fn) { media?.addEventListener?.('change', fn); window.addEventListener(EVENT, fn); },
    removeEventListener(_type, fn) { media?.removeEventListener?.('change', fn); window.removeEventListener(EVENT, fn); },
  };
}

type VT = { ready: Promise<void>; finished: Promise<void> };
type DocWithVT = Document & { startViewTransition?: (cb: () => void) => VT };

/** The old look fades away over the new one (opacity only). */
function fadeFrom(colour: string, ms: number): void {
  const veil = document.createElement('div');
  veil.setAttribute('aria-hidden', 'true');
  veil.dataset.themeVeil = '';
  veil.style.cssText = `position:fixed;inset:0;z-index:2147483646;pointer-events:none;background:${colour};opacity:1`;
  document.body.appendChild(veil);
  const done = () => veil.remove();
  const anim = veil.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' });
  if (anim) anim.onfinish = done;
  else done();
}

/**
 * Saves and applies a new Appearance. `from` is the centre of the control that was tapped, so the new look opens
 * as a circle from there.
 */
/** The colour the page shows now (for the fade): the body's, else the page's, else the page token. */
function oldColour(): string {
  const clear = (c: string) => !c || c === 'transparent' || /^rgba\(0, 0, 0, 0\)$/.test(c);
  const body = getComputedStyle(document.body).backgroundColor;
  if (!clear(body)) return body;
  const root = getComputedStyle(document.documentElement);
  if (!clear(root.backgroundColor)) return root.backgroundColor;
  return root.getPropertyValue('--color-page').trim() || 'transparent';
}

export function setAppearance(a: Appearance, from?: { x: number; y: number }): void {
  try {
    localStorage.setItem(KEY, a);
  } catch {
    /* storage blocked: the look still changes until the page is closed */
  }
  const wasNight = isNight();
  const html = document.documentElement;
  const willBeNight = a === 'dark' || (a === 'auto' && !!window.matchMedia?.(DARK_QUERY).matches);
  if (wasNight === willBeNight) { applyAppearance(a); return; }
  const doc = document as DocWithVT;
  if (prefersReducedMotion() || !doc.startViewTransition) {
    const colour = oldColour();
    applyAppearance(a);
    fadeFrom(colour, prefersReducedMotion() ? 150 : 220);
    return;
  }
  const x = from?.x ?? window.innerWidth / 2;
  const y = from?.y ?? 0;
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  html.dataset.themeSwitch = '';
  const vt = doc.startViewTransition(() => applyAppearance(a));
  vt.ready.then(() => {
    html.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 480, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
    );
  }).catch(() => undefined);
  vt.finished.finally(() => { delete html.dataset.themeSwitch; }).catch(() => undefined);
}
