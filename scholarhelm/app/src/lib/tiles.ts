// Small map maths for a plain OpenStreetMap tile grid (no map library).
// Web Mercator: the same projection every web map uses.
//
// Owner decision: free OpenStreetMap tiles for the pilot, within the OSM
// tile usage policy (https://operations.osmfoundation.org/policies/tiles/):
// - attribution "Map (c) OpenStreetMap contributors" is shown under the map;
// - tiles are loaded only while a parent has the Bus screen open and the
//   bus is on route, and only when the bus nears the map's edge;
// - no bulk download, no pre-fetching, and the app's offline store never
//   saves tiles (the service worker caches only the app's own files);
// - zoom at most 16; the browser's own cache rules are left as served;
// - requests carry the app's address only (referrerPolicy "origin").
// [Owner to fill in: provider and budget before scale-up]. Changing
// provider is the one URL below, plus the img-src line in vite.config.ts.

export const TILE = 256;

export interface LatLng { lat: number; lng: number }
export interface View { z: number; cx: number; cy: number } // centre in world pixels at zoom z

/** World pixel position of a point at zoom z. */
export function project(p: LatLng, z: number): { x: number; y: number } {
  const scale = TILE * 2 ** z;
  const sin = Math.sin((p.lat * Math.PI) / 180);
  return {
    x: ((p.lng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}

/** The closest zoom (at most maxZ) at which every point fits in w x h with a margin. */
export function fitView(points: LatLng[], w: number, h: number, maxZ = 16, minZ = 10, margin = 48): View {
  for (let z = maxZ; z >= minZ; z--) {
    const px = points.map((p) => project(p, z));
    const xs = px.map((p) => p.x);
    const ys = px.map((p) => p.y);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    if (spanX <= w - 2 * margin && spanY <= h - 2 * margin || z === minZ) {
      return { z, cx: (Math.max(...xs) + Math.min(...xs)) / 2, cy: (Math.max(...ys) + Math.min(...ys)) / 2 };
    }
  }
  return { z: minZ, cx: 0, cy: 0 };
}

/** Is every point still comfortably inside the current view? Then the map does not move (fewer tiles to download). */
export function stillFits(points: LatLng[], v: View, w: number, h: number, margin = 32): boolean {
  return points.every((p) => {
    const { x, y } = project(p, v.z);
    return Math.abs(x - v.cx) <= w / 2 - margin && Math.abs(y - v.cy) <= h / 2 - margin;
  });
}

/** The tiles that cover the view, each with its position on screen. */
export function tilesFor(v: View, w: number, h: number): { key: string; url: string; left: number; top: number }[] {
  const n = 2 ** v.z;
  const x0 = Math.floor((v.cx - w / 2) / TILE);
  const x1 = Math.floor((v.cx + w / 2) / TILE);
  const y0 = Math.max(0, Math.floor((v.cy - h / 2) / TILE));
  const y1 = Math.min(n - 1, Math.floor((v.cy + h / 2) / TILE));
  const out = [];
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const wx = ((tx % n) + n) % n;
      out.push({
        key: `${v.z}/${tx}/${ty}`,
        url: `https://tile.openstreetmap.org/${v.z}/${wx}/${ty}.png`,
        left: Math.round(tx * TILE - (v.cx - w / 2)),
        top: Math.round(ty * TILE - (v.cy - h / 2)),
      });
    }
  }
  return out;
}

/** Where a point sits on screen. */
export function screenPos(p: LatLng, v: View, w: number, h: number): { left: number; top: number } {
  const { x, y } = project(p, v.z);
  return { left: Math.round(x - (v.cx - w / 2)), top: Math.round(y - (v.cy - h / 2)) };
}

/** Straight-line distance in metres. */
export function distanceM(a: LatLng, b: LatLng): number {
  const r = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

/** "about 350 m" or "about 2.4 km". */
export function distanceText(m: number): string {
  if (m < 1000) return `about ${Math.max(50, Math.round(m / 50) * 50)} m`;
  return `about ${(m / 1000).toFixed(1)} km`;
}
