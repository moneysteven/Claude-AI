// Step 4c: the signature box keeps whole-number strokes inside a 320 by 120
// box, with the same limits the server checks.
import { describe, expect, it } from 'vitest';
import { addPoint, finished, MAX_POINTS, pointCount, type Strokes } from '../screens/life/Signature';

describe('signature strokes', () => {
  it('slips › signature points are whole numbers inside the box', () => {
    const s: Strokes = [[]];
    addPoint(s, -5.4, 10.6);
    addPoint(s, 400.2, 130);
    expect(s).toEqual([[0, 11, 320, 120]]);
  });
  it('skips points closer than 2 units', () => {
    const s: Strokes = [[]];
    addPoint(s, 10, 10);
    addPoint(s, 11, 10);
    addPoint(s, 14, 10);
    expect(s[0]).toEqual([10, 10, 14, 10]);
  });
  it('stops at the point limit', () => {
    const s: Strokes = [[]];
    let i = 0;
    while (addPoint(s, (i * 3) % 320, (i * 7) % 120) && i < 5000) i += 1;
    expect(pointCount(s)).toBeLessThanOrEqual(MAX_POINTS);
  });
  it('a tiny mark is not a signature; a dot becomes a short line', () => {
    expect(finished([[5, 5]])).toBeNull();
    expect(finished([[5, 5], [20, 20, 40, 40]])).toEqual([[5, 5, 6, 5], [20, 20, 40, 40]]);
  });
});
