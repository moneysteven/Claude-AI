// The map in the route editor (school admin, 28 December 2026): the same
// map engine and look as the Live Map (MapLibre with OpenFreeMap tiles, or
// the bundled offline map when the tiles can't be reached). The admin taps
// to add a stop or a point of the road line; stops can be dragged to move
// them. A crosshair and "Pin here" do the same without precise tapping.
import { useEffect, useRef, useState } from 'react';
import type { GeoJSONSource, Map as MlMap, Marker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { t } from '../../../lib/i18n';
import type { LL } from '../../../lib/busMath';
import { PARISH_CODE, offlineStyle, onlineStyle, palette, tilesReachable, token, type OfflineData } from '../mapStyle';
import '../livemap.css';
import './busadmin.css';

export type PickMode = 'stops' | 'path' | 'look';

export interface PickMapApi { centre: () => LL | null }

function el(tag: string, cls: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

/** A small school crest drawn with SVG (no picture to download). */
function crest(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', 'M12 3 3 8l9 5 9-5-9-5Zm-6 7.5V15c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5l-6 3.3-6-3.3Z');
  p.setAttribute('fill', 'currentColor');
  svg.appendChild(p);
  return svg;
}

export function PickMap({ school, schoolName, parish, stops, path, mode, onTap, onMoveStop, onApi }: {
  school: LL; schoolName: string; parish: string; stops: { lat: number; lng: number }[]; path: LL[]; mode: PickMode;
  onTap: (ll: LL) => void; onMoveStop: (index: number, ll: LL) => void; onApi?: (api: PickMapApi) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const [ready, setReady] = useState(false);
  const [noMap, setNoMap] = useState(false);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const tapRef = useRef(onTap);
  tapRef.current = onTap;
  const moveRef = useRef(onMoveStop);
  moveRef.current = onMoveStop;
  // A saved route opens showing all of its stops and road line, once (never after the first tap).
  const fitted = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let map: MlMap | null = null;
    (async () => {
      try {
        const [ml, workerUrl] = await Promise.all([
          import('maplibre-gl'),
          import('maplibre-gl/dist/maplibre-gl-worker.mjs?url').then((m) => m.default as string),
        ]);
        if (cancelled || !host.current) return;
        ml.setWorkerUrl(workerUrl);
        const code = PARISH_CODE[parish];
        const useTiles = await tilesReachable();
        let offline: OfflineData | null = null;
        try {
          const [geo, roads] = await Promise.all([
            fetch('/map/jm-geo.json').then((r) => r.json()),
            code ? fetch(`/map/roads-${code}.json`).then((r) => r.json()) : Promise.resolve([]),
          ]);
          offline = { coast: geo.coast, parishes: geo.parishes, roads };
        } catch { /* the online map still works */ }
        if (cancelled || !host.current) return;
        map = new ml.Map({
          container: host.current, style: useTiles || !offline ? onlineStyle(palette()) : offlineStyle(palette(), offline),
          center: [school[1], school[0]], zoom: 14, attributionControl: false, minZoom: 8, maxZoom: 19,
          dragRotate: false, pitchWithRotate: false, fadeDuration: 0,
          canvasContextAttributes: { preserveDrawingBuffer: !!(window as { __shKeepDrawing?: boolean }).__shKeepDrawing },
        });
        mapRef.current = map;
        map.touchZoomRotate.disableRotation();
        map.on('error', () => { /* a tile that fails is skipped */ });
        map.on('click', (e) => {
          fitted.current = true; // once the person starts placing, the map never jumps
          if (modeRef.current !== 'look') tapRef.current([e.lngLat.lat, e.lngLat.lng]);
        });
        map.on('load', () => {
          if (!map) return;
          const emerald = token('--lm-emerald');
          map.addSource('ba-path', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          map.addSource('ba-order', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          map.addLayer({ id: 'ba-order', type: 'line', source: 'ba-order', paint: { 'line-color': token('--lm-bus-grey'), 'line-width': 2, 'line-dasharray': [2, 2] } });
          map.addLayer({ id: 'ba-path-edge', type: 'line', source: 'ba-path', layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': token('--lm-ribbon-edge'), 'line-width': 9 } });
          map.addLayer({ id: 'ba-path', type: 'line', source: 'ba-path', layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': emerald, 'line-width': 5 } });
          map.addLayer({ id: 'ba-path-dots', type: 'circle', source: 'ba-path', filter: ['==', ['geometry-type'], 'Point'],
            paint: { 'circle-radius': 4, 'circle-color': token('--lm-pill'), 'circle-stroke-color': emerald, 'circle-stroke-width': 2 } });
          const s = el('div', 'sh-lm-school');
          s.setAttribute('role', 'img');
          s.setAttribute('aria-label', t('lm.schoolPin', { school: schoolName }));
          const c = el('span', 'sh-lm-crest');
          c.appendChild(crest());
          s.append(c, el('span', 'sh-lm-label sh-glass', schoolName));
          new ml.Marker({ element: s, anchor: 'bottom' }).setLngLat([school[1], school[0]]).addTo(map);
          if (!cancelled) setReady(true);
        });
        (window as { __shPickMap?: MlMap }).__shPickMap = map; // for the browser tests
        onApi?.({ centre: () => { const c = mapRef.current?.getCenter(); return c ? [c.lat, c.lng] : null; } });
      } catch {
        if (!cancelled) setNoMap(true);
      }
    })();
    return () => {
      cancelled = true;
      for (const m of markers.current) m.remove();
      markers.current = [];
      map?.remove();
      mapRef.current = null;
    };
    // The map is made once per school.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [school[0], school[1]]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || fitted.current) return;
    const pts: LL[] = [school, ...stops.map((x): LL => [x.lat, x.lng]), ...path];
    if (pts.length < 2) return;
    fitted.current = true;
    const lats = pts.map((x) => x[0]), lngs = pts.map((x) => x[1]);
    map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 40, maxZoom: 16, duration: 0 });
  }, [ready, stops, path, school]);

  // Stops (numbered, draggable), the order line and the road line.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    void (async () => {
      const ml = await import('maplibre-gl');
      for (const m of markers.current) m.remove();
      markers.current = stops.map((st, i) => {
        const e = el('div', 'sh-ba-stop', String(i + 1));
        e.setAttribute('role', 'img');
        e.setAttribute('aria-label', t('ba.stopPin', { n: i + 1 }));
        e.setAttribute('data-stop-pin', String(i + 1));
        const m = new ml.Marker({ element: e, draggable: true }).setLngLat([st.lng, st.lat]).addTo(map);
        m.on('dragend', () => { const p = m.getLngLat(); moveRef.current(i, [p.lat, p.lng]); });
        return m;
      });
      (map.getSource('ba-order') as GeoJSONSource | undefined)?.setData({
        type: 'FeatureCollection',
        features: stops.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: stops.map((st) => [st.lng, st.lat]) } }] : [],
      });
      (map.getSource('ba-path') as GeoJSONSource | undefined)?.setData({
        type: 'FeatureCollection',
        features: [
          ...(path.length > 1 ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: path.map((p) => [p[1], p[0]]) } }] : []),
          ...path.map((p) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: [p[1], p[0]] } })),
        ],
      });
    })();
  }, [ready, stops, path]);

  return (
    <div className="sh-ba-map" data-pick-map="" data-mode={mode} data-ready={ready ? '' : undefined}>
      <div ref={host} className="sh-ba-map-canvas" role="region" aria-label={t('ba.mapLabel')} />
      {mode !== 'look' && <span className="sh-ba-cross" aria-hidden="true" />}
      {noMap && <p className="sh-ba-map-note">{t('ba.mapUnavailable')}</p>}
    </div>
  );
}
