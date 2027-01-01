// Stage 4 (Helm AI living character, Parts 2 and 6): what the person is doing, read once for every
// Helm on the screen. Passive listeners only; nothing here touches the page.
//   typing     a key or an input in the last 1.5 s
//   scrolling  a scroll, wheel or finger drag in the last 1 s
//   reading    a long screen (more than two screens tall) scrolled in the last 20 s
//   counting   a number is counting up (lib/countUp)
//   lastInput  the last touch, key or scroll (for the 2-minute doze)
//   lastTap    where the last tap was (phones: the eyes glance there)
//   pointer    where the mouse is (desktop: the eyes follow it within 300 px)
//   paused     the tab or app is in the background, the screen is off, or the battery saver is on
import { countUpsRunning } from '../../lib/countUp';
import type { Signals } from './engine';

interface State {
  keyAt: number; scrollAt: number; inputAt: number;
  tap: { x: number; y: number; at: number } | null;
  mouse: { x: number; y: number } | null;
  hidden: boolean; saver: boolean;
}
const s: State = { keyAt: -Infinity, scrollAt: -Infinity, inputAt: 0, tap: null, mouse: null, hidden: false, saver: false };
const subs = new Set<(kind: 'input' | 'visibility', at?: { x: number; y: number }) => void>();
let installed = false;
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function longScreen(): boolean {
  const el = document.scrollingElement ?? document.documentElement;
  const main = document.querySelector('main');
  const h = Math.max(el?.scrollHeight ?? 0, main?.scrollHeight ?? 0);
  return h > window.innerHeight * 2;
}

export function installActivity(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  s.inputAt = now();
  s.hidden = document.visibilityState === 'hidden';
  const opts = { passive: true, capture: true } as const;
  const touched = (at?: { x: number; y: number }) => { s.inputAt = now(); subs.forEach((f) => f('input', at)); };
  window.addEventListener('keydown', () => { s.keyAt = now(); touched(); }, opts);
  window.addEventListener('input', () => { s.keyAt = now(); }, opts);
  const scrolled = () => { s.scrollAt = now(); s.inputAt = s.scrollAt; };
  window.addEventListener('scroll', scrolled, opts);
  window.addEventListener('wheel', scrolled, opts);
  window.addEventListener('touchmove', scrolled, opts);
  window.addEventListener('pointerdown', (e) => {
    s.tap = { x: e.clientX, y: e.clientY, at: now() };
    touched({ x: e.clientX, y: e.clientY });
  }, opts);
  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') s.mouse = { x: e.clientX, y: e.clientY }; }, opts);
  document.addEventListener('mouseleave', () => { s.mouse = null; }, opts);
  document.addEventListener('visibilitychange', () => { s.hidden = document.visibilityState === 'hidden'; subs.forEach((f) => f('visibility')); });
  // Battery saver: the web cannot read the phone's saver switch, so a low battery that is not charging
  // (20% or less) counts as saving power, where the browser tells us the battery level.
  const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number; charging: boolean; addEventListener: (t: string, f: () => void) => void }> };
  void nav.getBattery?.().then((b) => {
    const read = () => { s.saver = !b.charging && b.level <= 0.2; subs.forEach((f) => f('visibility')); };
    read();
    b.addEventListener('levelchange', read);
    b.addEventListener('chargingchange', read);
  }).catch(() => undefined);
}

export function signalsNow(t = now()): Signals {
  return {
    typing: t - s.keyAt < 1_500,
    scrolling: t - s.scrollAt < 1_000,
    reading: t - s.scrollAt < 20_000 && longScreen(),
    counting: countUpsRunning() > 0,
  };
}
export const lastInputAt = () => s.inputAt;
export const lastTap = () => s.tap;
export const mouseAt = () => s.mouse;
/** Nothing should move: the app is hidden (background, screen off) or the battery saver is on. */
export function paused(): boolean {
  return s.hidden || s.saver;
}
export function onActivity(f: (kind: 'input' | 'visibility', at?: { x: number; y: number }) => void): () => void {
  subs.add(f);
  return () => subs.delete(f);
}

/** Tests only: put the state back. */
export function __resetActivity(): void {
  s.keyAt = -Infinity; s.scrollAt = -Infinity; s.inputAt = now(); s.tap = null; s.mouse = null; s.hidden = false; s.saver = false;
}
