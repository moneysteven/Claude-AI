// The Live Map's look (Checkpoint 4, 27 December 2026; addendum of the same
// day). Two map styles with the same Apple Maps daylight look (warm cream
// land, white roads with soft casings, faint green) and a dark one for Night:
//
// 1. Online: free OpenStreetMap vector tiles from OpenFreeMap (no key, no
//    sign-up). Our own style, with NO text, POI or school layers: school
//    names and places from the tiles are never drawn (privacy by design:
//    only the family's own school pin is on the map), and no web font is
//    downloaded. Buildings rise in 3D where the tiles have their heights.
// 2. Offline (the fallback, also used when the tile host cannot be reached):
//    the map data bundled with the app in public/map (coastline and parish
//    borders from geoBoundaries, roads from OpenStreetMap), drawn the same way.
//
// Street names are drawn by LiveMap.tsx in the phone's own font, from the
// bundled street list, in both styles.
// Colours come from the tokens in styles.css (--lm-*), read at run time.
import type { StyleSpecification, LayerSpecification } from 'maplibre-gl';

export const TILE_HOST = 'https://tiles.openfreemap.org';
export const TILE_CREDIT = '© OpenStreetMap contributors · Map tiles: OpenFreeMap';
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
}

export function palette(): Palette {
  return {
    sea: token('--lm-sea'), land: token('--lm-land'), green: token('--lm-green'), water: token('--lm-water'),
    border: token('--lm-border'), building: token('--lm-building'), road: token('--lm-road'), roadMajor: token('--lm-road-major'),
    casing: token('--lm-casing'), casingMajor: token('--lm-casing-major'),
  };
}

const MAJOR = ['motorway', 'trunk', 'primary'];
const MID = ['secondary', 'tertiary'];

/** Road widths by zoom: thin lanes, wider main roads (like Apple Maps). */
const width = (lo: number, hi: number) => ['interpolate', ['exponential', 1.6], ['zoom'], 10, lo, 18, hi] as unknown as number;

function roadLayers(source: string, sourceLayer: string | undefined, classKey: string, p: Palette): LayerSpecification[] {
  const sl = sourceLayer ? { 'source-layer': sourceLayer } : {};
  const isMajor = ['in', ['get', classKey], ['literal', MAJOR]];
  const isMid = ['in', ['get', classKey], ['literal', MID]];
  const minor = ['!', ['any', isMajor, isMid]];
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

/** OpenFreeMap vector tiles (OpenMapTiles layers), our own text-free style. */
export function onlineStyle(p: Palette): StyleSpecification {
  return {
    version: 8,
    sources: { omt: { type: 'vector', url: `${TILE_HOST}/planet` } },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': p.land } },
      { id: 'green', type: 'fill', source: 'omt', 'source-layer': 'landcover',
        filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass', 'farmland', 'wetland']]], paint: { 'fill-color': p.green, 'fill-opacity': 0.55 } },
      { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': p.green, 'fill-opacity': 0.6 } },
      { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': p.sea } },
      { id: 'river', type: 'line', source: 'omt', 'source-layer': 'waterway', paint: { 'line-color': p.water, 'line-width': 1.2 } },
      { id: 'parish-border', type: 'line', source: 'omt', 'source-layer': 'boundary', filter: ['==', ['get', 'admin_level'], 6],
        paint: { 'line-color': p.border, 'line-width': 1, 'line-dasharray': [3, 2] } },
      ...roadLayers('omt', 'transportation', 'class', p),
      // 3D buildings, only where the tiles carry their height.
      { id: 'buildings', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 15,
        paint: { 'fill-extrusion-color': p.building, 'fill-extrusion-opacity': 0.7,
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 0], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0] } },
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
