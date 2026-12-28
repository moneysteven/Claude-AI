// The sums behind the Live Map (Checkpoint 4 of the owner's final locked
// design prompt, 27 December 2026). Plain functions, no screen code, so
// they are tested on their own (lib/busMath.test.ts).
//
// Nothing here guesses: when a time or a speed is not known the answer is
// null, and the screen says so calmly ("not known yet").

export type LL = [number, number]; // [latitude, longitude]

const R = 6371000;
const rad = Math.PI / 180;

/** Distance in metres between two points (haversine). */
export function distanceM(a: LL, b: LL): number {
  const dLat = (b[0] - a[0]) * rad;
  const dLng = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Compass heading in degrees (0 = north) from a to b. */
export function bearing(a: LL, b: LL): number {
  const y = Math.sin((b[1] - a[1]) * rad) * Math.cos(b[0] * rad);
  const x = Math.cos(a[0] * rad) * Math.sin(b[0] * rad) - Math.sin(a[0] * rad) * Math.cos(b[0] * rad) * Math.cos((b[1] - a[1]) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

/** The total length of a line in metres. */
export function pathLength(path: LL[]): number {
  let m = 0;
  for (let i = 1; i < path.length; i++) m += distanceM(path[i - 1]!, path[i]!);
  return m;
}

/**
 * Where a point sits along a line: the metres from the start of the line to
 * the nearest spot on it, and how far the point is from the line.
 * Uses a flat projection per segment, which is exact enough within a parish.
 */
export function along(path: LL[], p: LL): { metres: number; off: number } {
  if (path.length === 0) return { metres: 0, off: Infinity };
  if (path.length === 1) return { metres: 0, off: distanceM(path[0]!, p) };
  let best = { metres: 0, off: Infinity };
  let start = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const k = Math.cos(a[0] * rad);
    const bx = (b[1] - a[1]) * k, by = b[0] - a[0];
    const px = (p[1] - a[1]) * k, py = p[0] - a[0];
    const len2 = bx * bx + by * by;
    const t = len2 ? Math.max(0, Math.min(1, (px * bx + py * by) / len2)) : 0;
    const q: LL = [a[0] + by * t, a[1] + (bx * t) / (k || 1)];
    const seg = distanceM(a, b);
    const off = distanceM(q, p);
    if (off < best.off) best = { metres: start + seg * t, off };
    start += seg;
  }
  return best;
}

/** The point the given number of metres along a line, with its heading. */
export function pointAlong(path: LL[], metres: number): { at: LL; heading: number } {
  if (path.length === 0) return { at: [0, 0], heading: 0 };
  let left = Math.max(0, metres);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const d = distanceM(a, b);
    if (left <= d || i === path.length - 1) {
      const t = d ? Math.min(1, left / d) : 0;
      return { at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], heading: bearing(a, b) };
    }
    left -= d;
  }
  return { at: path[0]!, heading: 0 };
}

/** A bus slower than this is treated as standing still (no ETA from its speed). */
export const MOVING_KMH = 3;

/**
 * Minutes left for the bus to reach a stop along its route, from its live
 * position and speed. Null when the speed is not known, the bus is standing
 * still, it is off its route by more than 300 m, or it has passed the stop.
 */
export function etaMinutes(path: LL[], bus: LL, speedKmh: number | null, stop: LL): number | null {
  if (speedKmh == null || speedKmh < MOVING_KMH || path.length < 2) return null;
  const b = along(path, bus);
  const s = along(path, stop);
  if (b.off > 300 || s.metres < b.metres) return null;
  return Math.max(1, Math.round((s.metres - b.metres) / ((speedKmh * 1000) / 60)));
}

/** Minutes between two clock times "15:15" and "15:27"; null if either is missing. */
export function minutesBetween(from: string | null | undefined, to: string | null | undefined): number | null {
  const m = (s: string | null | undefined) => {
    const x = /^(\d{1,2}):(\d{2})/.exec(s ?? '');
    return x ? Number(x[1]) * 60 + Number(x[2]) : null;
  };
  const a = m(from), b = m(to);
  return a == null || b == null || b < a ? null : b - a;
}

/** "15:15:00" to "3:15 PM" (decision 169: times on redesigned screens look like this). */
export function clock12(s: string | null | undefined): string | null {
  const x = /^(\d{1,2}):(\d{2})/.exec(s ?? '');
  if (!x) return null;
  const h = Number(x[1]);
  return `${h % 12 === 0 ? 12 : h % 12}:${x[2]} ${h < 12 ? 'AM' : 'PM'}`;
}

/** A position older than this is "Last seen", never "Live". */
export const STALE_AFTER_MS = 3 * 60_000;

/** How fresh a position is: live, or last seen so many minutes ago. staleMs: the school's "Live for up to" (Bus settings). */
export function freshness(updatedAt: string | null | undefined, now = Date.now(), staleMs = STALE_AFTER_MS): { live: boolean; minutes: number } | null {
  if (!updatedAt) return null;
  const t = Date.parse(updatedAt);
  if (!Number.isFinite(t)) return null;
  const age = Math.max(0, now - t);
  return { live: age < staleMs, minutes: Math.floor(age / 60_000) };
}

/** "Live", "Last seen 4 min ago", "Last seen 2 hr ago", "Last seen yesterday or before". */
export function freshnessText(updatedAt: string | null | undefined, now = Date.now(), staleMs = STALE_AFTER_MS): string {
  const f = freshness(updatedAt, now, staleMs);
  if (!f) return 'No position yet';
  if (f.live) return 'Live';
  if (f.minutes < 60) return `Last seen ${f.minutes} min ago`;
  if (f.minutes < 24 * 60) return `Last seen ${Math.floor(f.minutes / 60)} hr ago`;
  return 'Last seen yesterday or before';
}

/** The school's "Live for up to" minutes (Bus settings: 2, 3, 5 or 10) as milliseconds; 3 minutes when unknown. */
export function liveMs(minutes: number | null | undefined): number {
  return minutes != null && [2, 3, 5, 10].includes(Number(minutes)) ? Number(minutes) * 60_000 : STALE_AFTER_MS;
}

/** Is the point inside the circle? */
export function inside(p: LL, centre: LL, radiusM: number): boolean {
  return distanceM(p, centre) <= radiusM;
}

/** The bus has just come into the zone: it was outside (or unknown) and is now inside. */
export function enteredZone(prev: LL | null, now: LL, centre: LL, radiusM: number): boolean {
  return inside(now, centre, radiusM) && (prev === null || !inside(prev, centre, radiusM));
}

/** How near the school counts as "at school" (the server uses the same 150 m). */
export const AT_SCHOOL_M = 150;

/** The bus has just driven away from the school: it was within 150 m and now is not. */
export function leftSchool(prev: LL | null, now: LL, school: LL): boolean {
  return prev !== null && distanceM(prev, school) <= AT_SCHOOL_M && distanceM(now, school) > AT_SCHOOL_M;
}

/** Only the buses of the school on screen (the server already sends only those; this is a second check). */
export function ownSchoolOnly<T extends { school_id?: string | null }>(rows: T[], school: string): T[] {
  return rows.filter((r) => r.school_id === school);
}

/** Turn between two headings the short way round (for smooth turning). */
export function lerpHeading(a: number, b: number, t: number): number {
  const d = ((((b - a) % 360) + 540) % 360) - 180;
  return (a + d * t + 360) % 360;
}

/** The radius choices for My Bus Zone (owner: 500 m, 1 km, 2 km, 3 km). */
export const ZONE_RADII = [500, 1000, 2000, 3000] as const;
export function radiusLabel(m: number): string {
  return m >= 1000 ? `${m / 1000} km` : `${m} m`;
}

/** A circle as a closed ring of [lng, lat] points, for drawing the zone. */
export function circleRing(centre: LL, radiusM: number, steps = 64): [number, number][] {
  const out: [number, number][] = [];
  const dLat = radiusM / 111_320;
  const dLng = radiusM / (111_320 * Math.cos(centre[0] * rad));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    out.push([centre[1] + dLng * Math.cos(a), centre[0] + dLat * Math.sin(a)]);
  }
  return out;
}
