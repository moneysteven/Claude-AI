import { describe, expect, it } from 'vitest';
import {
  along, circleRing, clock12, distanceM, enteredZone, etaMinutes, freshness, freshnessText, leftSchool, lerpHeading,
  minutesBetween, ownSchoolOnly, pathLength, pointAlong, radiusLabel, type LL,
} from './busMath';

// A straight line of about 2.2 km running north from a school (made-up test points).
const school: LL = [18.0, -76.8];
const path: LL[] = [school, [18.01, -76.8], [18.02, -76.8]];

describe('distances along a route', () => {
  it('measures distances on the ground', () => {
    expect(Math.round(distanceM([18, -76.8], [18.01, -76.8]))).toBe(1112);
    expect(Math.round(pathLength(path))).toBe(2224);
  });
  it('finds where a bus is along its route, and how far off it is', () => {
    const a = along(path, [18.015, -76.8]);
    expect(Math.round(a.metres)).toBe(1668);
    expect(a.off).toBeLessThan(1);
    expect(along(path, [18.015, -76.79]).off).toBeGreaterThan(1000);
  });
  it('finds the point a distance along the route', () => {
    const p = pointAlong(path, 1112);
    expect(p.at[0]).toBeCloseTo(18.01, 4);
    expect(Math.round(p.heading)).toBe(0);
  });
});

describe('ETA', () => {
  it('works out minutes left from the live speed', () => {
    // 1.1 km left at 30 km/h is about 2 minutes.
    expect(etaMinutes(path, [18.01, -76.8], 30, [18.02, -76.8])).toBe(2);
  });
  it('says nothing (null) when it would be a guess', () => {
    expect(etaMinutes(path, [18.01, -76.8], null, [18.02, -76.8])).toBeNull();
    expect(etaMinutes(path, [18.01, -76.8], 1, [18.02, -76.8])).toBeNull();      // standing still
    expect(etaMinutes(path, [18.01, -76.75], 30, [18.02, -76.8])).toBeNull();    // off the route
    expect(etaMinutes(path, [18.019, -76.8], 30, [18.01, -76.8])).toBeNull();    // already passed
  });
  it('reads ride times from the planned stop times', () => {
    expect(minutesBetween('15:15:00', '15:27:00')).toBe(12);
    expect(minutesBetween('15:15', null)).toBeNull();
    expect(minutesBetween('15:27', '15:15')).toBeNull();
  });
  it('writes times as 3:15 PM', () => {
    expect(clock12('15:15:00')).toBe('3:15 PM');
    expect(clock12('07:05')).toBe('7:05 AM');
    expect(clock12('12:00')).toBe('12:00 PM');
    expect(clock12('00:30')).toBe('12:30 AM');
    expect(clock12(null)).toBeNull();
  });
});

describe('stale positions', () => {
  const now = Date.parse('2026-12-27T20:30:00Z');
  it('is live for under 3 minutes, then last seen', () => {
    expect(freshness('2026-12-27T20:29:30Z', now)).toEqual({ live: true, minutes: 0 });
    expect(freshnessText('2026-12-27T20:29:30Z', now)).toBe('Live');
    expect(freshnessText('2026-12-27T20:26:00Z', now)).toBe('Last seen 4 min ago');
    expect(freshnessText('2026-12-27T18:00:00Z', now)).toBe('Last seen 2 hr ago');
    expect(freshnessText('2026-12-25T18:00:00Z', now)).toBe('Last seen yesterday or before');
  });
  it('never calls a missing position live', () => {
    expect(freshness(null, now)).toBeNull();
    expect(freshnessText(undefined, now)).toBe('No position yet');
  });
});

describe('My Bus Zone and leaving school', () => {
  const home: LL = [18.02, -76.8];
  it('alerts once, when the bus comes into the zone', () => {
    expect(enteredZone([18.005, -76.8], [18.016, -76.8], home, 500)).toBe(true);
    expect(enteredZone([18.017, -76.8], [18.018, -76.8], home, 500)).toBe(false); // already inside
    expect(enteredZone([18.005, -76.8], [18.006, -76.8], home, 500)).toBe(false); // still outside
    expect(enteredZone(null, [18.019, -76.8], home, 500)).toBe(true);
  });
  it('sees the bus leave the school', () => {
    expect(leftSchool([18.0005, -76.8], [18.003, -76.8], school)).toBe(true);
    expect(leftSchool([18.003, -76.8], [18.004, -76.8], school)).toBe(false);
    expect(leftSchool(null, [18.004, -76.8], school)).toBe(false);
  });
  it('labels the radius choices and draws a closed circle', () => {
    expect([500, 1000, 2000, 3000].map(radiusLabel)).toEqual(['500 m', '1 km', '2 km', '3 km']);
    const ring = circleRing(home, 1000, 32);
    expect(ring[0]).toEqual(ring[32]);
    expect(Math.round(distanceM(home, [ring[8]![1], ring[8]![0]]))).toBeGreaterThan(990);
  });
});

describe('own school only', () => {
  it('keeps only the buses of the school on screen', () => {
    const rows = [{ id: 'a', school_id: 's1' }, { id: 'b', school_id: 's2' }, { id: 'c', school_id: 's1' }];
    expect(ownSchoolOnly(rows, 's1').map((r) => r.id)).toEqual(['a', 'c']);
  });
  it('turns the short way round', () => {
    expect(lerpHeading(350, 10, 0.5)).toBeCloseTo(0, 5);
    expect(lerpHeading(10, 350, 0.5)).toBeCloseTo(0, 5);
  });
});
