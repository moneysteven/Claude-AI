// The one count-up for every number and percentage (owner, Thursday 31 December 2026, Part 3:
// "Make one shared animateNumber utility and use it everywhere a number or % shows").
//
// - From 0 (or from the old value when the data changes) to the real value, frame by frame
//   (requestAnimationFrame), on the owner's ease cubic-bezier(0.22, 1, 0.36, 1).
// - About 900 ms for a percentage, 600 ms for a small count under 20, never more than 1200 ms.
// - Whole numbers while counting; it lands exactly on the true value, decimals included.
// - The same progress value (0 to 1) drives the number, the bar fill and the ring in the same
//   frame, so the line arrives at its spot the moment the number lands.
// - Reduce Motion (the phone, or Settings): the final number at once, nothing moves.
// Nothing here touches layout: the caller writes text and a transform (or a ring's dash offset).
import { easeAt } from './motion';
import { prefersReducedMotion } from './prefs';

export type CountFormat = 'int' | 'percent' | 'jmd' | 'number';

/** How many decimals a value really has (0, 1 or 2): 92 → 0, 92.5 → 1, 1500.25 → 2. */
export function decimalsOf(v: number): number {
  if (!Number.isFinite(v) || Number.isInteger(v)) return 0;
  return Math.abs(v * 10 - Math.round(v * 10)) < 1e-9 ? 1 : 2;
}

/**
 * The text for a value. While counting (`final` false) it is a whole number; the final value keeps
 * its own decimals. Money is J$ with commas and, at the end, two decimals ("J$1,250,000.00").
 */
export function formatCount(v: number, format: CountFormat = 'int', final = true): string {
  const n = Number.isFinite(v) ? v : 0;
  if (format === 'jmd') {
    const d = final ? 2 : 0;
    const shown = final ? n : Math.round(n);
    return `J$${shown.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
  }
  const d = final ? decimalsOf(n) : 0;
  const shown = final ? n : Math.round(n);
  const body = format === 'number' ? shown.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : shown.toFixed(d);
  return format === 'percent' ? `${body}%` : body;
}

/** How long a count takes: 600 ms for a small count under 20, about 900 ms for a percentage, at most 1200 ms. */
export function countDuration(to: number, from = 0, format: CountFormat = 'int'): number {
  const delta = Math.abs(to - from);
  if (format === 'percent') return 900;
  if (Math.abs(to) < 20 && delta < 20) return 600;
  return Math.min(1200, Math.round(900 + 60 * Math.log10(Math.max(1, delta / 20))));
}

export interface AnimateNumberOptions {
  from?: number;
  to: number;
  format?: CountFormat;
  /** Defaults to countDuration(to, from, format). */
  duration?: number;
  /** A wait before it starts (the 80 ms stagger between cards). */
  delay?: number;
  /** Show the final value at once (Reduce Motion). Defaults to the app's Reduce Motion setting. */
  reduce?: boolean;
  /** Called every frame with the value to show (whole numbers while counting) and the eased progress, 0 to 1. */
  onFrame: (value: number, progress: number) => void;
  onDone?: () => void;
  /** For tests: the frame clock. */
  raf?: (cb: (t: number) => void) => number;
  caf?: (id: number) => void;
  now?: () => number;
}

/**
 * Counts a number from `from` to `to`. Returns a function that stops it cleanly (leaving the
 * screen, or the value changing again). The last frame is always exactly `to`, with progress 1.
 */
// Stage 4 (Helm AI living character, Part 2): how many count-ups are running right now, so Helm waits
// for a calm moment before an idle trick ("never while watching a count-up animation").
let running = 0;
export function countUpsRunning(): number { return running; }

export function animateNumber(o: AnimateNumberOptions): () => void {
  const to = Number(o.to);
  const from = Number(o.from ?? 0);
  const raf = o.raf ?? (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : null);
  const caf = o.caf ?? (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : () => {});
  const now = o.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const reduce = o.reduce ?? prefersReducedMotion();
  const duration = Math.max(0, o.duration ?? countDuration(to, from, o.format));
  if (reduce || !raf || duration === 0 || from === to || !Number.isFinite(to)) {
    o.onFrame(to, 1);
    o.onDone?.();
    return () => {};
  }
  let id = 0;
  let stopped = false;
  let start = -1;
  let counted = true;
  running++;
  const finish = () => { if (counted) { counted = false; running = Math.max(0, running - 1); } };
  const delay = Math.max(0, o.delay ?? 0);
  o.onFrame(from, 0);
  const step = (t: number) => {
    if (stopped) return;
    const time = Number.isFinite(t) && t > 0 ? t : now();
    if (start < 0) start = time + delay;
    // Reduce Motion turned on while it counts (the app's own setting): jump to the end.
    const k = o.reduce === undefined && prefersReducedMotion() ? 1 : (time - start) / duration;
    if (k >= 1) {
      finish();
      o.onFrame(to, 1);
      o.onDone?.();
      return;
    }
    if (k > 0) {
      const p = easeAt(k);
      o.onFrame(Math.round(from + (to - from) * p), p);
    }
    id = raf(step);
  };
  id = raf(step);
  return () => { stopped = true; finish(); caf(id); };
}

// ---------------------------------------------------------------------------
// The 80 ms stagger: counts that start together (cards coming into view in the same moment)
// start one after another, 80 ms apart, at most 8 steps.
let batchAt = -1e9;
let batchN = 0;
export function nextStagger(at: number = typeof performance !== 'undefined' ? performance.now() : Date.now()): number {
  if (at - batchAt > 48) { batchAt = at; batchN = 0; } else batchN += 1;
  return Math.min(batchN, 8) * 80;
}
/** For tests only. */
export function _resetStagger(): void { batchAt = -1e9; batchN = 0; }

/** Can this page count at all? Not without a frame clock or a way to see what is on screen (tests, old phones). */
export function canCount(): boolean {
  return typeof window !== 'undefined' && typeof requestAnimationFrame === 'function' && typeof IntersectionObserver === 'function' && !prefersReducedMotion();
}
