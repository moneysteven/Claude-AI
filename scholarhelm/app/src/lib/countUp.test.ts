// Part 3 (owner, Thursday 31 December 2026): the one shared count-up. The final number is the data
// value exactly, a bar or ring arrives with it (the same progress), Reduce Motion shows the end at
// once, and percentages and J$ amounts are written the app's way.
import { afterEach, describe, expect, it } from 'vitest';
import { _resetStagger, animateNumber, countDuration, decimalsOf, formatCount, nextStagger } from './countUp';

/** A frame clock the test drives by hand. */
function clock() {
  let t = 0;
  let queue: ((t: number) => void)[] = [];
  return {
    raf: (cb: (t: number) => void) => { queue.push(cb); return queue.length; },
    caf: () => { queue = []; },
    now: () => t,
    run(ms: number, step = 16) {
      for (let end = t + ms; t < end;) {
        t += step;
        const q = queue; queue = [];
        q.forEach((cb) => cb(t));
      }
    },
    pending: () => queue.length,
  };
}

afterEach(() => _resetStagger());

describe('animateNumber', () => {
  it('lands exactly on the data value, with whole numbers while counting', () => {
    const c = clock();
    const frames: [number, number][] = [];
    let done = false;
    animateNumber({ to: 87.5, format: 'percent', reduce: false, raf: c.raf, caf: c.caf, now: c.now, onFrame: (v, p) => frames.push([v, p]), onDone: () => { done = true; } });
    c.run(1200);
    expect(done).toBe(true);
    const last = frames[frames.length - 1]!;
    expect(last).toEqual([87.5, 1]);
    // Every frame before the last is a whole number, never past the value, and rising.
    const mid = frames.slice(0, -1);
    expect(mid.length).toBeGreaterThan(10);
    for (const [v] of mid) { expect(Number.isInteger(v)).toBe(true); expect(v).toBeLessThanOrEqual(87.5); }
    for (let i = 1; i < frames.length; i++) expect(frames[i]![0]).toBeGreaterThanOrEqual(frames[i - 1]![0]);
  });

  it('a bar or ring driven by the same progress ends exactly at the percentage, the moment the number lands', () => {
    const c = clock();
    const pct = 72;
    const seen: { num: number; bar: number }[] = [];
    animateNumber({ to: pct, format: 'percent', reduce: false, raf: c.raf, caf: c.caf, now: c.now, onFrame: (v, p) => seen.push({ num: v, bar: pct * p }) });
    c.run(1000);
    const end = seen[seen.length - 1]!;
    expect(end.num).toBe(72);
    expect(end.bar).toBe(72);
    // The bar is never at its end before the number is.
    for (const s of seen.slice(0, -1)) expect(s.bar).toBeLessThan(72);
  });

  it('takes about 900 ms for a percentage on the fast-then-gentle curve (more than half way at a quarter of the time)', () => {
    const c = clock();
    const at: Record<number, number> = {};
    let done = false;
    animateNumber({ to: 100, format: 'percent', reduce: false, raf: c.raf, caf: c.caf, now: c.now, onFrame: (v) => { at[c.now()] = v; }, onDone: () => { done = true; } });
    c.run(240, 16);
    const quarter = Math.max(...Object.values(at));
    expect(quarter).toBeGreaterThan(50);
    c.run(600, 16);
    expect(done).toBe(false);
    c.run(200, 16);
    expect(done).toBe(true);
    expect(Math.max(...Object.values(at))).toBe(100);
  });

  it('counts from the old value when the data changes', () => {
    const c = clock();
    const vals: number[] = [];
    animateNumber({ from: 40, to: 60, reduce: false, raf: c.raf, caf: c.caf, now: c.now, onFrame: (v) => vals.push(v) });
    c.run(1300);
    expect(vals[0]).toBe(40);
    expect(vals[vals.length - 1]).toBe(60);
    expect(Math.min(...vals)).toBe(40);
  });

  it('Reduce Motion: the final number at once, in one frame, with nothing left running', () => {
    const c = clock();
    const frames: [number, number][] = [];
    animateNumber({ to: 1250000, format: 'jmd', reduce: true, raf: c.raf, caf: c.caf, now: c.now, onFrame: (v, p) => frames.push([v, p]) });
    expect(frames).toEqual([[1250000, 1]]);
    expect(c.pending()).toBe(0);
  });

  it('stops cleanly when the screen is left', () => {
    const c = clock();
    const vals: number[] = [];
    const stop = animateNumber({ to: 90, reduce: false, raf: c.raf, caf: c.caf, now: c.now, onFrame: (v) => vals.push(v) });
    c.run(100);
    stop();
    const n = vals.length;
    c.run(1000);
    expect(vals.length).toBe(n);
    expect(vals[vals.length - 1]).not.toBe(90);
  });

  it('waits for its stagger before it moves', () => {
    const c = clock();
    const vals: number[] = [];
    animateNumber({ to: 50, delay: 160, reduce: false, raf: c.raf, caf: c.caf, now: c.now, onFrame: (v) => vals.push(v) });
    c.run(160);
    expect(vals.every((v) => v === 0)).toBe(true);
    c.run(1300);
    expect(vals[vals.length - 1]).toBe(50);
  });
});

describe('durations and the stagger', () => {
  it('600 ms for a small count, about 900 ms for a percentage, never over 1200 ms', () => {
    expect(countDuration(7)).toBe(600);
    expect(countDuration(19)).toBe(600);
    expect(countDuration(92.5, 0, 'percent')).toBe(900);
    expect(countDuration(35)).toBeGreaterThanOrEqual(900);
    expect(countDuration(1_250_000, 0, 'jmd')).toBeGreaterThan(1100);
    expect(countDuration(1_250_000, 0, 'jmd')).toBeLessThanOrEqual(1200);
    expect(countDuration(10_000_000_000)).toBe(1200);
  });
  it('counts that start together are 80 ms apart', () => {
    expect(nextStagger(1000)).toBe(0);
    expect(nextStagger(1005)).toBe(80);
    expect(nextStagger(1010)).toBe(160);
    expect(nextStagger(2000)).toBe(0);
  });
});

describe('formatCount', () => {
  it('writes percentages: whole while counting, the true decimals at the end', () => {
    expect(formatCount(87.4, 'percent', false)).toBe('87%');
    expect(formatCount(87.5, 'percent')).toBe('87.5%');
    expect(formatCount(92, 'percent')).toBe('92%');
  });
  it('writes J$ with commas, and two decimals at the end', () => {
    expect(formatCount(1250000, 'jmd')).toBe('J$1,250,000.00');
    expect(formatCount(1249999.6, 'jmd', false)).toBe('J$1,250,000');
    expect(formatCount(1500.25, 'jmd')).toBe('J$1,500.25');
  });
  it('writes counts as whole numbers, and big numbers with commas', () => {
    expect(formatCount(35, 'int')).toBe('35');
    expect(formatCount(1820, 'number')).toBe('1,820');
    expect(decimalsOf(92)).toBe(0);
    expect(decimalsOf(92.5)).toBe(1);
    expect(decimalsOf(1500.25)).toBe(2);
  });
});
