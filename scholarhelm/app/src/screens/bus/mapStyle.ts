// The Live Map's look (Checkpoint 4, 27 December 2026; addendum of the same
// day; the real map of Jamaica, 28 December 2026). Two map styles with the
// same Apple Maps daylight look (warm cream land, white roads with soft
// casings, faint green) and a dark one for Night:
//
// 1. Online: free OpenStreetMap vector tiles from OpenFreeMap (no key, no
//    sign-up). Our own style. Since 28 December 2026 (owner: "clear road
//    names, towns, parishes") it draws road names, town and village names,
//    water names and the parish names, with OpenFreeMap's free fonts. It has
//    NO point-of-interest layer and no school grounds: schools and places
//    from the tiles are never drawn (privacy by design: only the person's
//    own school pin is on the map). Buildings rise in 3D where the tiles
//    have their heights.
// 2. Offline (the fallback, also used when the tile host cannot be reached):
//    the map data bundled with the app in public/map (coastline and parish
//    borders from geoBoundaries, roads from OpenStreetMap), drawn the same
//    way. Street and parish names are drawn by mapLabels.ts in the phone's
//    own font (no font can be downloaded offline).
// Colours come from the tokens in styles.css (--lm-*), read at run time.
import type { StyleSpecification, LayerSpecification, LngLatBoundsLike } from 'maplibre-gl';

export const TILE_HOST = 'https://tiles.openfreemap.org';
/**
 * Hills (owner, 31 December 2026, Part 2: "gentle hillshade so Jamaica's hills show depth"): the free
 * Terrain Tiles on the AWS Open Data registry (Mapzen terrarium elevation, no key, no sign-up). Only
 * the online style asks for them; the offline map has no hills.
 */
export const DEM_HOST = 'https://s3.amazonaws.com/elevation-tiles-prod';
export const DEM_TILES = `${DEM_HOST}/terrarium/{z}/{x}/{y}.png`;
/** OpenFreeMap's free fonts (Noto Sans), for the names drawn by the online style. */
export const GLYPHS = `${TILE_HOST}/fonts/{fontstack}/{range}.pbf`;

/**
 * The map stays around Jamaica: the middle of the view can never leave this box (the island and
 * the sea just around it), so a pan or a fling never loses the island, while a phone can still
 * zoom out far enough to see the whole island with sea around it.
 */
export const JAMAICA_BOUNDS: LngLatBoundsLike = [[-78.75, 17.4], [-75.85, 18.85]];
export const MIN_ZOOM = 7;
export const MAX_ZOOM = 19;
/** True when a point is inside JAMAICA_BOUNDS. */
export function inJamaica(lat: number, lng: number): boolean {
  const [[w, s], [e, n]] = JAMAICA_BOUNDS as [[number, number], [number, number]];
  return lat >= s && lat <= n && lng >= w && lng <= e;
}
export const TILE_CREDIT = '© OpenStreetMap contributors · Map tiles: OpenFreeMap';
export const DEM_CREDIT = 'Hills: Terrain Tiles (Mapzen, AWS Open Data)';
export const OFFLINE_CREDITS = [
  'Roads © OpenStreetMap',
  'Borders: geoBoundaries (CC BY 4.0)',
  'School list and locations © OpenStreetMap contributors and the Ministry of Education school list',
];

/** The parish codes used by the bundled map files. */
export const PARISH_CODE: Record<string, string> = {
  kingston: 'JM-01', st_andrew: 'JM-02', st_thomas: 'JM-03', portland: 'JM-04', st_mary: 'JM-05', st_ann: 'JM-06',
  trelawny: 'JM-07', st_james: 'JM-08', hanover: 'JM-09', westmoreland: 'JM-10', st_elizabeth: 'JM-11',
  manchester: 'JM-12', clarendon: 'JM-13', st_catherine: 'JM-14',
};

export const PARISH_NAME: Record<string, string> = {
  kingston: 'Kingston', st_andrew: 'St Andrew', st_thomas: 'St Thomas', portland: 'Portland', st_mary: 'St Mary',
  st_ann: 'St Ann', trelawny: 'Trelawny', st_james: 'St James', hanover: 'Hanover', westmoreland: 'Westmoreland',
  st_elizabeth: 'St Elizabeth', manchester: 'Manchester', clarendon: 'Clarendon', st_catherine: 'St Catherine',
};

/** A colour token from styles.css. */
export function token(name: string): string {
  if (typeof document === 'undefined') return 'black';
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || 'black';
}

export interface Palette {
  sea: string; land: string; green: string; water: string; border: string; building: string;
  road: string; roadMajor: string; casing: string; casingMajor: string;
  /** Names: road names and parishes (label), towns (ink), with a halo. */
  label: string; ink: string; halo: string;
  /** Hills: the shade on the side away from the light, the lit side and the accent in the folds. */
  shade?: string; highlight?: string; accent?: string;
}

export function palette(): Palette {
  return {
    sea: token('--lm-sea'), land: token('--lm-land'), green: token('--lm-green'), water: token('--lm-water'),
    border: token('--lm-border'), building: token('--lm-building'), road: token('--lm-road'), roadMajor: token('--lm-road-major'),
    casing: token('--lm-casing'), casingMajor: token('--lm-casing-major'),
    label: token('--lm-label'), ink: token('--lm-pill-ink'), halo: token('--lm-label-halo'),
    shade: token('--lm-hill-shade'), highlight: token('--lm-hill-light'), accent: token('--lm-hill-accent'),
  };
}

const MAJOR = ['motorway', 'trunk', 'primary'];
const MID = ['secondary', 'tertiary'];
const NOT_ROADS = ['rail', 'transit', 'ferry', 'path', 'aerialway', 'pier', 'bridge', 'busway', 'track'];

/** Road widths by zoom: thin lanes, wider main roads (like Apple Maps). */
const width = (lo: number, hi: number) => ['interpolate', ['exponential', 1.6], ['zoom'], 10, lo, 18, hi] as unknown as number;

function roadLayers(source: string, sourceLayer: string | undefined, classKey: string, p: Palette): LayerSpecification[] {
  const sl = sourceLayer ? { 'source-layer': sourceLayer } : {};
  const isMajor = ['in', ['get', classKey], ['literal', MAJOR]];
  const isMid = ['in', ['get', classKey], ['literal', MID]];
  // Lanes and streets only: railways, ferries, footpaths and piers are not drawn as roads.
  const minor = ['all', ['!', ['any', isMajor, isMid]], ['!', ['in', ['get', classKey], ['literal', NOT_ROADS]]]];
  const L = (id: string, filter: unknown, color: string, w: number, minzoom = 0): LayerSpecification => ({
    id, type: 'line', source, ...sl, minzoom, filter: filter as never,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': color, 'line-width': w },
  } as LayerSpecification);
  return [
    L('road-minor-casing', minor, p.casing, width(0.8, 15), 12),
    L('road-mid-casing', isMid, p.casing, width(1.4, 22), 9),
    L('road-major-casing', isMajor, p.casingMajor, width(2, 28)),
    L('road-minor', minor, p.road, width(0.5, 12), 12),
    L('road-mid', isMid, p.road, width(1, 18), 9),
    L('road-major', isMajor, p.roadMajor, width(1.4, 23)),
  ];
}

/** A place's name as signed locally (Jamaica's names are English); some OpenStreetMap "name:en" tags are wrong. */
const NAME = ['coalesce', ['get', 'name'], ['get', 'name:en'], ['get', 'name_en']] as unknown as string;
const REGULAR = ['Noto Sans Regular'];
const BOLD = ['Noto Sans Bold'];
const ITALIC = ['Noto Sans Italic'];
const size = (stops: number[]) => ['interpolate', ['linear'], ['zoom'], ...stops] as unknown as number;

/** The names on the online map: parishes, towns and villages, roads and water. No POIs, no schools. */
function nameLayers(p: Palette, parishes: boolean): LayerSpecification[] {
  const text = (id: string, layer: string, filter: unknown, minzoom: number, layout: Record<string, unknown>, paint: Record<string, unknown> = {}, maxzoom = 24): LayerSpecification => ({
    id, type: 'symbol', source: 'omt', 'source-layer': layer, minzoom, maxzoom, filter: filter as never,
    layout: { 'text-field': NAME, 'text-font': REGULAR, 'text-max-width': 8, ...layout },
    paint: { 'text-color': p.label, 'text-halo-color': p.halo, 'text-halo-width': 1.4, 'text-halo-blur': 0.4, ...paint },
  } as LayerSpecification);
  const isClass = (...c: string[]) => ['in', ['get', 'class'], ['literal', c]];
  return [
    text('water-name', 'water_name', ['==', ['geometry-type'], 'Point'], 8,
      { 'text-font': ITALIC, 'text-size': size([8, 11, 14, 13]), 'text-letter-spacing': 0.06 }, { 'text-opacity': 0.8 }),
    text('road-name-minor', 'transportation_name', isClass('minor', 'service'), 15,
      { 'symbol-placement': 'line', 'text-size': size([15, 10.5, 18, 13]), 'text-max-angle': 30, 'text-padding': 4 }),
    text('road-name-mid', 'transportation_name', isClass('secondary', 'tertiary'), 13,
      { 'symbol-placement': 'line', 'text-size': size([13, 10.5, 18, 13.5]), 'text-max-angle': 30, 'text-padding': 4 }),
    text('road-name-major', 'transportation_name', isClass('motorway', 'trunk', 'primary'), 11,
      { 'symbol-placement': 'line', 'text-size': size([11, 10.5, 18, 14]), 'text-max-angle': 30, 'text-padding': 4, 'text-font': BOLD }),
    ...(parishes ? [{
      id: 'parish-name', type: 'symbol', source: 'parishes', minzoom: 7, maxzoom: 12.5,
      layout: { 'text-field': ['get', 'name'], 'text-font': BOLD, 'text-size': size([7, 9, 12, 13]), 'text-transform': 'uppercase', 'text-letter-spacing': 0.18, 'text-max-width': 12, 'symbol-sort-key': 10 },
      paint: { 'text-color': p.label, 'text-halo-color': p.halo, 'text-halo-width': 1.2, 'text-opacity': 0.72 },
    } as LayerSpecification] : []),
    text('place-small', 'place', isClass('hamlet', 'suburb', 'neighbourhood', 'locality'), 13,
      { 'text-size': size([13, 11, 17, 13]), 'symbol-sort-key': ['get', 'rank'] }, { 'text-color': p.label }),
    text('place-village', 'place', isClass('village'), 10.5,
      { 'text-size': size([10.5, 11, 15, 14]), 'symbol-sort-key': ['get', 'rank'] }, { 'text-color': p.ink }),
    text('place-town', 'place', isClass('town'), 7.5,
      { 'text-size': size([7.5, 11, 14, 16]), 'symbol-sort-key': ['get', 'rank'], 'text-font': BOLD }, { 'text-color': p.ink }),
    text('place-city', 'place', isClass('city'), 6,
      { 'text-size': size([6, 12, 14, 19]), 'symbol-sort-key': ['get', 'rank'], 'text-font': BOLD }, { 'text-color': p.ink, 'text-halo-width': 1.8 }),
  ];
}

/** Where each parish's name goes: a spot well inside the parish (from the bundled geoBoundaries borders). */
export interface ParishPoints {
  type: 'FeatureCollection';
  features: { type: 'Feature'; properties: { name: string }; geometry: { type: 'Point'; coordinates: [number, number] } }[];
}
export function parishLabelPoints(parishes: Record<string, [number, number][]>): ParishPoints {
  const byCode = Object.fromEntries(Object.entries(PARISH_CODE).map(([k, c]) => [c, PARISH_NAME[k]!]));
  const features = Object.entries(parishes).flatMap(([code, ring]) => {
    const name = byCode[code];
    const at = name ? insidePoint(ring) : null;
    return name && at ? [{ type: 'Feature' as const, properties: { name }, geometry: { type: 'Point' as const, coordinates: at } }] : [];
  });
  return { type: 'FeatureCollection', features };
}

/** True when [lng, lat] is inside the ring (ray casting). */
export function insideRing(pt: [number, number], ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!, [xj, yj] = ring[j]!;
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** A point inside the ring, as far from its edge as a coarse grid can find (so a name never sits in the sea). */
export function insidePoint(ring: [number, number][]): [number, number] | null {
  if (ring.length < 3) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  // 1 January 2027: the distance to the edge is measured on an outline of at most 64 points. The full outline
  // (about 450 points a parish) made this take over half a second on a slow phone each time the map opened.
  // Whether a point is inside still uses the full outline, so a name never lands in the sea.
  const step = Math.max(1, Math.ceil(ring.length / 64));
  const rough = step === 1 ? ring : ring.filter((_, i) => i % step === 0);
  const edge = (x: number, y: number) => {
    let d = Infinity;
    for (let i = 0, j = rough.length - 1; i < rough.length; j = i++) {
      const [ax, ay] = rough[j]!, [bx, by] = rough[i]!;
      const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy || 1;
      const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len));
      d = Math.min(d, Math.hypot(x - (ax + k * dx), y - (ay + k * dy)));
    }
    return d;
  };
  // Rank the grid on the rough outline, then take the best point that is inside the full one.
  const found: { p: [number, number]; d: number }[] = [];
  const N = 24;
  for (let i = 1; i < N; i++) {
    for (let j = 1; j < N; j++) {
      const p: [number, number] = [x0 + ((x1 - x0) * i) / N, y0 + ((y1 - y0) * j) / N];
      if (!insideRing(p, rough)) continue;
      found.push({ p, d: edge(p[0], p[1]) });
    }
  }
  found.sort((a, b) => b.d - a.d);
  let best = found.find((c) => insideRing(c.p, ring))?.p ?? null;
  if (!best) {
    // A very thin parish: fall back to every grid point on the full outline.
    for (let i = 1; i < N && !best; i++) for (let j = 1; j < N && !best; j++) {
      const p: [number, number] = [x0 + ((x1 - x0) * i) / N, y0 + ((y1 - y0) * j) / N];
      if (insideRing(p, ring)) best = p;
    }
  }
  return best ? [Number(best[0].toFixed(4)), Number(best[1].toFixed(4))] : null;
}

/** OpenFreeMap vector tiles (OpenMapTiles layers) in our own style, with names but no POIs or schools. */
export function onlineStyle(p: Palette, parishPoints?: ParishPoints | null): StyleSpecification {
  return {
    version: 8,
    glyphs: GLYPHS,
    sources: {
      omt: { type: 'vector', url: `${TILE_HOST}/planet`, attribution: TILE_CREDIT },
      dem: { type: 'raster-dem', tiles: [DEM_TILES], encoding: 'terrarium', tileSize: 256, maxzoom: 12, attribution: DEM_CREDIT },
      ...(parishPoints ? { parishes: { type: 'geojson' as const, data: parishPoints } } : {}),
    },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': p.land } },
      { id: 'built-up', type: 'fill', source: 'omt', 'source-layer': 'landuse', minzoom: 10,
        filter: ['in', ['get', 'class'], ['literal', ['residential', 'commercial', 'retail', 'industrial']]], paint: { 'fill-color': p.building, 'fill-opacity': 0.45 } },
      { id: 'green', type: 'fill', source: 'omt', 'source-layer': 'landcover',
        filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass', 'farmland', 'wetland']]], paint: { 'fill-color': p.green, 'fill-opacity': 0.55 } },
      { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': p.green, 'fill-opacity': 0.6 } },
      // Gentle hills under the water and the roads (Day: warm shade; Night: a deeper charcoal).
      { id: 'hills', type: 'hillshade', source: 'dem', maxzoom: 16,
        paint: { 'hillshade-exaggeration': 0.32, 'hillshade-shadow-color': p.shade ?? p.border, 'hillshade-highlight-color': p.highlight ?? p.land,
          'hillshade-accent-color': p.accent ?? p.border, 'hillshade-illumination-anchor': 'viewport' } },
      { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': p.sea } },
      { id: 'river', type: 'line', source: 'omt', 'source-layer': 'waterway', minzoom: 10, paint: { 'line-color': p.water, 'line-width': 1.2 } },
      { id: 'parish-border', type: 'line', source: 'omt', 'source-layer': 'boundary',
        filter: ['all', ['==', ['get', 'admin_level'], 6], ['!=', ['get', 'maritime'], 1]],
        paint: { 'line-color': p.border, 'line-width': size([8, 0.8, 14, 1.6]), 'line-dasharray': [3, 2] } },
      ...roadLayers('omt', 'transportation', 'class', p),
      // 3D buildings, only where the tiles carry their height.
      { id: 'buildings', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 15,
        paint: { 'fill-extrusion-color': p.building, 'fill-extrusion-opacity': 0.55,
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 0], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0] } },
      ...nameLayers(p, !!parishPoints),
    ],
  };
}

export interface OfflineData {
  coast: [number, number][];
  parishes: Record<string, [number, number][]>;
  roads: [string, string, number[]][];
}

/** Turn the bundled files into map shapes. */
export function offlineSources(d: OfflineData) {
  return {
    land: { type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [d.coast] } },
    borders: {
      type: 'FeatureCollection' as const,
      features: Object.values(d.parishes).map((ring) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: ring } })),
    },
    roads: {
      type: 'FeatureCollection' as const,
      features: d.roads.map(([cls, , flat]) => {
        const coordinates: [number, number][] = [];
        for (let i = 0; i + 1 < flat.length; i += 2) coordinates.push([flat[i]!, flat[i + 1]!]);
        return { type: 'Feature' as const, properties: { class: cls }, geometry: { type: 'LineString' as const, coordinates } };
      }),
    },
  };
}

/** The bundled map, drawn with the same look (no tiles, works with no signal). */
export function offlineStyle(p: Palette, d: OfflineData): StyleSpecification {
  const s = offlineSources(d);
  return {
    version: 8,
    sources: {
      land: { type: 'geojson', data: s.land },
      borders: { type: 'geojson', data: s.borders },
      roads: { type: 'geojson', data: s.roads },
    },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': p.sea } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': p.land } },
      { id: 'parish-border', type: 'line', source: 'borders', paint: { 'line-color': p.border, 'line-width': 1, 'line-dasharray': [3, 2] } },
      ...roadLayers('roads', undefined, 'class', p),
    ],
  };
}

/** Can this phone reach the tile host? A short check, so the map never waits long. */
export async function tilesReachable(ms = 2500): Promise<boolean> {
  if (import.meta.env.VITE_MAP_TILES === 'off' || (typeof navigator !== 'undefined' && !navigator.onLine)) return false;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(`${TILE_HOST}/planet`, { signal: ctl.signal, cache: 'no-store' });
    return r.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
