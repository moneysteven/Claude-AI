import { describe, expect, it } from 'vitest';
import { spring, springAt, springDuration, springPoints } from '../../src/lib/spring';
import { backdrop } from '../../src/design/tokens';

const peak = (spec: { response: number; damping: number }) => {
  let max = 0;
  for (let t = 0; t <= 3; t += 0.001) max = Math.max(max, springAt(spec, t));
  return max;
};

describe('spring motion (the Sign In intro)', () => {
  it('starts at 0 and settles at 1', () => {
    for (const spec of [backdrop.intro.appear, backdrop.intro.grow, backdrop.intro.content]) {
      expect(springAt(spec, 0)).toBeCloseTo(0, 6);
      expect(springAt(spec, springDuration(spec) / 1000)).toBeCloseTo(1, 2);
      const pts = springPoints(spec);
      expect(pts[0]).toBe(0);
      expect(pts[pts.length - 1]).toBe(1);
    }
  });

  it('never overshoots with damping 1 (the grow into the background)', () => {
    expect(backdrop.intro.grow.damping).toBe(1);
    expect(peak(backdrop.intro.grow)).toBeLessThanOrEqual(1);
  });

  it('overshoots only a little below damping 1 (the icon arriving)', () => {
    const p = peak(backdrop.intro.appear);
    expect(p).toBeGreaterThan(1);
    expect(p).toBeLessThan(1.05);
  });

  it('settles in a sensible time', () => {
    for (const spec of [backdrop.intro.appear, backdrop.intro.grow, backdrop.intro.content]) {
      const ms = springDuration(spec);
      expect(ms).toBeGreaterThan(spec.response * 1000);
      expect(ms).toBeLessThan(spec.response * 1000 * 2);
    }
  });

  it('falls back to a fixed curve where the browser has no linear() easing', () => {
    const t = spring(backdrop.intro.grow);
    expect(t.duration).toBe(springDuration(backdrop.intro.grow));
    expect(typeof t.easing).toBe('string');
    expect(t.easing.length).toBeGreaterThan(0);
  });

  it('keeps the whole intro to about 2 seconds', () => {
    const i = backdrop.intro;
    const growAt = i.appear.response * 1000 + i.hold;
    const contentAt = growAt + i.grow.response * 1000 * i.content.startAt;
    const lastPart = contentAt + 6 * i.content.stagger + springDuration(i.content);
    expect(Math.max(growAt + springDuration(i.grow), lastPart)).toBeLessThan(2500);
  });
});
