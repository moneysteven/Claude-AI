import { describe, expect, it } from 'vitest';
import { distanceM, distanceText, fitView, project, screenPos, stillFits, tilesFor } from './tiles';

// Invented points near Kingston, for the maths only.
const BUS = { lat: 17.997, lng: -76.794 };
const STOP = { lat: 18.012, lng: -76.78 };

describe('map tiles', () => {
  it('projects like every web map (zoom 0 is one 256-pixel tile)', () => {
    const p = project({ lat: 0, lng: 0 }, 0);
    expect(p.x).toBeCloseTo(128);
    expect(p.y).toBeCloseTo(128);
  });
  it('fits the bus and the stop on screen', () => {
    const v = fitView([BUS, STOP], 320, 240);
    for (const p of [BUS, STOP]) {
      const s = screenPos(p, v, 320, 240);
      expect(s.left).toBeGreaterThan(0);
      expect(s.left).toBeLessThan(320);
      expect(s.top).toBeGreaterThan(0);
      expect(s.top).toBeLessThan(240);
    }
    expect(stillFits([BUS, STOP], v, 320, 240)).toBe(true);
  });
  it('needs only a handful of tiles, from OpenStreetMap', () => {
    const v = fitView([BUS, STOP], 320, 240);
    const t = tilesFor(v, 320, 240);
    expect(t.length).toBeGreaterThan(0);
    expect(t.length).toBeLessThanOrEqual(6);
    expect(t.every((x) => x.url.startsWith(`https://tile.openstreetmap.org/${v.z}/`))).toBe(true);
  });
  it('notices when the bus leaves the view', () => {
    const v = fitView([BUS, STOP], 320, 240);
    expect(stillFits([{ lat: 18.2, lng: -76.6 }, STOP], v, 320, 240)).toBe(false);
  });
  it('gives a rough distance in words', () => {
    const m = distanceM(BUS, STOP);
    expect(m).toBeGreaterThan(2000);
    expect(m).toBeLessThan(2400);
    expect(distanceText(m)).toBe('about 2.2 km');
    expect(distanceText(320)).toBe('about 300 m');
    expect(distanceText(5)).toBe('about 50 m');
  });
});
