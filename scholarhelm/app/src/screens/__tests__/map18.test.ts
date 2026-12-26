// V18 map (owner, 16 December 2026): the scale bar and zooming around a point.
import { describe, expect, it } from 'vitest';
import { metresPerPoint, scaleFor, zoomAround } from '../bus/SchoolMap';
import { project } from '../../lib/tiles';

// Invented point near Kingston, for the maths only.
const KGN = { lat: 18.0, lng: -76.79 };

describe('V18 map', () => {
  it('measures metres per point like every web map', () => {
    const p = project(KGN, 14);
    // About 9.1 m per point at zoom 14 in Jamaica (156543 x cos 18 / 2^14).
    expect(metresPerPoint({ z: 14, cx: p.x, cy: p.y })).toBeCloseTo(9.09, 1);
  });
  it('picks a round scale bar no wider than 90 points', () => {
    const p = project(KGN, 14);
    const s = scaleFor({ z: 14, cx: p.x, cy: p.y });
    expect(s.label).toBe('500 m');
    expect(s.px).toBeGreaterThan(40);
    expect(s.px).toBeLessThanOrEqual(90);
    const far = project(KGN, 9);
    expect(scaleFor({ z: 9, cx: far.x, cy: far.y }).label).toBe('20 km');
  });
  it('keeps the point under the finger in place when zooming', () => {
    const p = project(KGN, 13);
    const v = { z: 13, cx: p.x, cy: p.y };
    const w = 390, h = 844, px = 300, py = 200;
    const under = { x: v.cx - w / 2 + px, y: v.cy - h / 2 + py };
    const z = zoomAround(v, 1, px, py, w, h);
    expect(z.z).toBe(14);
    expect(z.cx - w / 2 + px).toBeCloseTo(under.x * 2);
    expect(z.cy - h / 2 + py).toBeCloseTo(under.y * 2);
    expect(zoomAround({ z: 16, cx: 0, cy: 0 }, 1, 0, 0, w, h).z).toBe(16);
    // Stage 4 (26 December 2026): pinching out goes on to the whole island, zoom 7, and no further.
    expect(zoomAround({ z: 9, cx: 0, cy: 0 }, -1, 0, 0, w, h).z).toBe(8);
    expect(zoomAround({ z: 7, cx: 0, cy: 0 }, -1, 0, 0, w, h).z).toBe(7);
  });
});
