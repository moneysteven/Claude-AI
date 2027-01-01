// Stage 4 (living Helm AI character, owner's VERIFY): the state machine. No trick while typing, scrolling,
// reading a long screen or while a count-up runs; never the same trick twice in a row; at least 20 s between
// tricks; energy and the hour change the gaps; a long idle yawns then dozes and a touch wakes it with a
// startle; Reduce Motion and Calm mode keep it still (blinks only, slower with Reduce Motion).
import { describe, expect, it } from 'vitest';
import { HelmEngine, LONG_IDLE, TRICK_MIN_GAP, TRICKS, trickGap, daypart } from './engine';

/** A seeded random number generator, so every run is the same. */
function seeded(seed = 7) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const day = () => 11;
function run(e: HelmEngine, from: number, to: number, step = 100, each?: (t: number) => void) {
  for (let t = from; t <= to; t += step) { each?.(t); e.step(t); }
}

describe('helm character › tricks', () => {
  it('does an idle trick every 20 to 40 s (normal energy), never twice in a row, never within 20 s', () => {
    const e = new HelmEngine(0, {}, { rand: seeded(), hour: day });
    run(e, 0, 30 * 60_000, 100, (t) => e.input(t)); // the person keeps touching, so it never dozes
    const h = e.history;
    expect(h.length).toBeGreaterThan(40);
    for (let i = 1; i < h.length; i++) {
      expect(h[i]!.trick).not.toBe(h[i - 1]!.trick);
      expect(h[i]!.at - h[i - 1]!.at).toBeGreaterThanOrEqual(TRICK_MIN_GAP);
      expect(h[i]!.at - h[i - 1]!.at).toBeLessThanOrEqual(40_200);
    }
    expect(new Set(h.map((x) => x.trick)).size).toBe(TRICKS.length);
  });

  it('never does a trick while the person is typing, scrolling, reading a long screen or a number is counting up', () => {
    for (const k of ['typing', 'scrolling', 'reading', 'counting'] as const) {
      const e = new HelmEngine(0, {}, { rand: seeded(3), hour: day });
      e.setSignals({ [k]: true }, 0);
      run(e, 0, 5 * 60_000, 100, (t) => e.input(t));
      expect(e.history, k).toEqual([]);
      // Once it stops, a trick comes after a calm moment (not at once).
      e.setSignals({ [k]: false }, 5 * 60_000);
      e.step(5 * 60_000 + 200);
      expect(e.currentTrick).toBeNull();
      run(e, 5 * 60_000 + 200, 5 * 60_000 + 45_000, 100, (t) => e.input(t));
      expect(e.history.length).toBeGreaterThan(0);
    }
  });

  it('a Customise preview trick still keeps the 20 s gap before the next idle trick', () => {
    const e = new HelmEngine(0, {}, { rand: seeded(5), hour: day });
    const first = e.showTrick(1_000);
    expect(first).not.toBeNull();
    run(e, 1_000, 20_900, 100, (t) => e.input(t));
    expect(e.history.filter((x) => x.at > 1_000 && x.at < 21_000)).toEqual([]);
  });

  it('energy and the time of day set the gaps: calm 60 to 80 s, playful 20 to 28 s, slower after 9 pm', () => {
    expect(trickGap('normal', 11)).toEqual([20_000, 40_000]);
    expect(trickGap('calm', 11)).toEqual([60_000, 80_000]);
    expect(trickGap('playful', 11)).toEqual([20_000, 28_000]);
    expect(trickGap('normal', 22)).toEqual([30_000, 60_000]);
    expect(trickGap('playful', 22)[0]).toBeGreaterThanOrEqual(TRICK_MIN_GAP);
    expect([daypart(7), daypart(13), daypart(22)]).toEqual(['morning', 'day', 'night']);
    // Perky in the morning: a slightly bigger, quicker float.
    const m = new HelmEngine(0, {}, { rand: seeded(), hour: () => 7 });
    const n = new HelmEngine(0, {}, { rand: seeded(), hour: () => 22 });
    const amp = (e: HelmEngine) => Math.max(...Array.from({ length: 60 }, (_, i) => Math.abs(e.pose(i * 80).y)));
    expect(amp(m)).toBeGreaterThan(amp(n));
  });

  it('a reaction ends a trick at once, and a mode (listening, thinking, speaking) stops tricks', () => {
    const e = new HelmEngine(0, {}, { rand: seeded(), hour: day });
    e.showTrick(100);
    e.react('boing', 200);
    expect([e.currentTrick, e.currentReaction]).toEqual([null, 'boing']);
    e.setMode('thinking', 300);
    run(e, 300, 5 * 60_000, 100, (t) => e.input(t));
    expect(e.history.length).toBe(1);
    expect(e.pose(1_000).orbit).not.toBeNull();
  });
});

describe('helm character › long idle', () => {
  it('yawns after 2 minutes with no touch, then dozes; a touch wakes it with a startle', () => {
    const e = new HelmEngine(0, {}, { rand: seeded(), hour: day });
    run(e, 0, LONG_IDLE - 100);
    expect(e.sleep).toBe('awake');
    run(e, LONG_IDLE, LONG_IDLE + 5_000);
    expect(e.sleep).toBe('sleepy');
    const tricks = e.history.length;
    run(e, LONG_IDLE + 5_000, LONG_IDLE + 120_000);
    expect(e.history.length).toBe(tricks);
    e.input(LONG_IDLE + 120_000);
    expect([e.sleep, e.currentReaction]).toEqual(['awake', 'startle']);
  });
});

describe('helm character › Reduce Motion and Calm mode', () => {
  it('Reduce Motion: still (no float, no tricks, no glances), slow 360 ms blinks, reactions only fade', () => {
    const e = new HelmEngine(0, { reduced: true }, { rand: seeded(), hour: day });
    run(e, 0, 10 * 60_000, 100, (t) => e.input(t));
    expect(e.history).toEqual([]);
    expect(e.showTrick(1)).toBeNull();
    const ys = Array.from({ length: 50 }, (_, i) => e.pose(i * 97).y);
    expect(new Set(ys)).toEqual(new Set([0]));
    // A blink happens within 8 s and lasts 360 ms.
    const e2 = new HelmEngine(0, { reduced: true }, { rand: () => 0.5, hour: day });
    run(e2, 0, 6_600);
    const closed = Array.from({ length: 80 }, (_, i) => e2.pose(6_500 + i * 10).eyeSY).filter((v) => v < 0.5).length;
    expect(closed).toBeGreaterThan(8);
    e.react('celebrate', 20_000, 'good');
    const p = e.pose(20_400);
    expect([p.x, p.y, p.rot, p.sx, p.sy]).toEqual([0, 0, -12, 1, 1]);
  });

  it('Calm mode: float and blink only, no tricks or glances', () => {
    const e = new HelmEngine(0, { calm: true }, { rand: seeded(), hour: day });
    run(e, 0, 10 * 60_000, 100, (t) => e.input(t));
    expect(e.history).toEqual([]);
    const ys = new Set(Array.from({ length: 30 }, (_, i) => Math.round(e.pose(i * 211).y)));
    expect(ys.size).toBeGreaterThan(1);
    e.glance(1, 0, 1_000);
    expect(e.pose(1_100).eyeX).toBe(0);
  });
});
