// The Map tab (owner, Monday 28 December 2026): "a clean, real, live
// interactive map of Jamaica with accurate roads, towns, parishes, and school
// pins, with NO fake moving buses and NO fake bus routes for now."
//
// - Full-bleed MapLibre GL JS map (free, BSD) with free OpenStreetMap vector
//   tiles from OpenFreeMap (no key) in our own Apple Maps style: road names,
//   towns, villages, parishes and water in Day, a dark map in Night
//   (mapStyle.ts). When the tile host cannot be reached, the map bundled with
//   the app is drawn instead (offline). When the phone cannot draw WebGL, a
//   plain 2D map of the bundled data is drawn (flatMap.ts).
// - Pinch to zoom, drag to pan, turn and tilt with two fingers (right-drag or
//   Ctrl-drag on a computer). The middle of the view stays around Jamaica.
// - Only the person's own school is pinned (my_school_places: a parent's
//   children's schools, a student's or staff member's own school). The tile
//   style has no point-of-interest layer, so no other school is ever drawn.
// - No buses on the map. The bus_positions table, the tracker function and
//   the bus map itself (BusLiveMap.tsx) are kept, hidden behind
//   LIVE_BUS_MARKERS, until a school's real GPS trackers are connected.
//   "Bus tracking" opens a quiet note saying so.
// - The redesign (owner, Thursday 31 December 2026, Part 2): a warm Apple Maps-like style with gentle
//   hills and 3D buildings, a rounded emerald glass teardrop pin with the graduation cap, a slow
//   breathing halo and its name in a glass capsule; one glass column of buttons drawn like SF Symbols
//   (Recentre, My Bus Zone for families, Map style, and a compass only when the map is turned); the
//   school card as a glass capsule; a draggable glass sheet with three heights (the school, its
//   details and Directions, My Bus Zone); the credits behind a small "i"; a slim scale pill that hides
//   after 3 s; a smooth fly to the other school. Still: real pins only, no buses, no routes.
import { whenScreenReady } from '../../lib/ready';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { MapPin, X } from 'lucide-react';
import type { GeoJSONSource, Map as MlMap, Marker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Loadable } from '../../design';
import { EmptyIllustrated } from '../../design/bold';
import { SchoolGlyph } from '../../design/SchoolBadge';
import { CAP_BOARD, CAP_BODY, CAP_TASSEL } from '../../design/CapGlyph';
import { friendlyError, supabase } from '../../lib/supabase';
import { circleRing, radiusLabel, ZONE_RADII } from '../../lib/busMath';
import { useAuth } from '../../auth/AuthProvider';
import { t } from '../../lib/i18n';
import { useRpc } from '../../lib/useRpc';
import { prefersReducedMotion, setBusOnHome } from '../../lib/prefs';
import { tap } from '../../lib/haptics';
import {
  DEM_CREDIT, JAMAICA_BOUNDS, MAX_ZOOM, MIN_ZOOM, OFFLINE_CREDITS, PARISH_CODE, PARISH_NAME, TILE_CREDIT, offlineStyle, onlineStyle, palette,
  parishLabelPoints, tilesReachable, type OfflineData,
} from './mapStyle';
import { drawLabels, type Label, type ParishLabel } from './mapLabels';
import { FlatMap } from './flatMap';
import { hasPin, MapInfo, Switcher, type SchoolPlace } from './mapShared';
import './livemap.css';

export { hasPin, type SchoolPlace };

import { LIVE_BUS_MARKERS } from '../../lib/busLive';
import { nightMedia } from '../../lib/theme';
export { LIVE_BUS_MARKERS };
const BusLiveMap = lazy(() => import('./BusLiveMap'));

/** The zoom the map opens at and comes back to: the school and the streets around it, with their names. */
export const OPEN_ZOOM = 15.5;

/** What draws the map: live tiles, the bundled offline map, the plain 2D map, or nothing yet. */
export type MapMode = 'loading' | 'tiles' | 'offline' | 'flat';

/** Can this phone draw WebGL? (MapLibre needs it; otherwise the plain 2D map is used.) */
function webglOk(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

async function json<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url);
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

/**
 * 30 December 2026: the school admin of this school (only) is asked to set the exact gate pin when
 * the pin is approximate or missing. Families, students and teachers never see the prompt.
 */
function GatePinPrompt({ place, className = '' }: { place: SchoolPlace; className?: string }) {
  const { active } = useAuth();
  const navigate = useNavigate();
  const mine = active?.role === 'school_admin' && active.school?.id === place.school_id;
  if (!mine || (hasPin(place) && !place.is_approx)) return null;
  return (
    <div className={className} data-testid="lm-gate-pin-prompt">
      <button type="button" className="sh-lm-cta sh-lm-press sh-lm-gp" onClick={() => { void tap('tab'); navigate('/school-settings/gate-pin'); }}>
        <MapPin aria-hidden="true" className="size-5" />{t('gp.prompt')}
      </button>
      <p className="sh-lm-cap mt-1">{t('gp.promptBody')}</p>
    </div>
  );
}

// ----------------------------------------------------------------- the screen
export default function LiveMap() {
  const places = useRpc<SchoolPlace[]>('my_school_places');
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <>
      <h1 id="page-title" tabIndex={-1} className="sr-only">{t('map.title')}</h1>
      <Loadable state={places}>
        {(rows) => {
          if (rows.length === 0) return <EmptyIllustrated kind="caught-up" title={t('bus.noSchool')}>{t('bus.noSchoolBody')}</EmptyIllustrated>;
          const sel = rows.find((r) => r.school_id === picked) ?? rows[0]!;
          if (!hasPin(sel)) {
            return (
              <section aria-label={t('bus.sheet')} className="space-y-4">
                <Switcher rows={rows} current={sel.school_id} onPick={setPicked} />
                <EmptyIllustrated kind="caught-up" title={t('bus.noPin')}>{t('bus.noPinBody', { school: sel.school_name })}</EmptyIllustrated>
                <GatePinPrompt place={sel} />
              </section>
            );
          }
          if (LIVE_BUS_MARKERS) {
            return <Suspense fallback={null}><BusLiveMap key={sel.school_id} place={sel} rows={rows} onPick={setPicked} /></Suspense>;
          }
          // One map for the person's schools: switching school flies there (Part 2, 31 December 2026).
          return <SchoolMap place={sel} rows={rows} onPick={setPicked} />;
        }}
      </Loadable>
    </>
  );
}

// ----------------------------------------------------------------- the pin
/**
 * The school's pin (Part 2, 31 December 2026): a rounded emerald glass teardrop with the white
 * graduation cap, a soft drop shadow, a slow breathing halo, and the school's name in a glass capsule
 * under the tip. The tip is the marker's bottom, so it sits exactly on the school. It pops in with a
 * small spring when the map loads (not with Reduce Motion). DOM calls only (Trusted Types).
 */
function schoolPin(name: string, approx = false): HTMLElement {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElement('div');
  s.className = 'sh-lm-school';
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', approx ? `${t('lm.schoolPin', { school: name })}, ${t('bus.approx')}` : t('lm.schoolPin', { school: name }));
  const pin = document.createElement('span');
  pin.className = 'sh-lm-pin';
  const halo = document.createElement('span');
  halo.className = 'sh-lm-halo';
  const crest = document.createElement('span');
  crest.className = 'sh-lm-crest';
  const svg = document.createElementNS(ns, 'svg');
  for (const [k, v] of [['width', '20'], ['height', '20'], ['viewBox', '0 0 24 24'], ['aria-hidden', 'true'], ['focusable', 'false'], ['class', 'sh-lm-capglyph'], ['fill', 'currentColor']]) svg.setAttribute(k!, v!);
  for (const d of [CAP_BOARD, CAP_BODY, CAP_TASSEL]) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
  }
  crest.appendChild(svg);
  pin.append(halo, crest);
  const under = document.createElement('span');
  under.className = 'sh-lm-under';
  const label = document.createElement('span');
  label.className = 'sh-lm-label sh-glass';
  label.textContent = name;
  under.appendChild(label);
  // 29 December 2026: a pin that is near the school, not on its gate, says so on the pin itself.
  if (approx) {
    const note = document.createElement('small');
    note.className = 'sh-lm-approx';
    note.dataset.testid = 'lm-approx-pin';
    note.textContent = t('bus.approx');
    under.appendChild(note);
  }
  s.append(pin, under);
  return s;
}

// ----------------------------------------------------------------- the icons
/** The map's buttons, drawn like SF Symbols: 22 pt, 1.75 px lines, centred in 44 pt glass circles. */
function Sym({ children, filled = false }: { children: ReactNode; filled?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill={filled ? 'currentColor' : 'none'} stroke={filled ? 'none' : 'currentColor'}
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" data-sym="">{children}</svg>
  );
}
/** location.fill: the arrow that means "where I am", here "back to my school". */
const IconLocate = () => <Sym filled><path d="M20.2 3.4c.5-.2 1 .3.8.8l-6.7 16.2c-.3.7-1.3.6-1.5-.1l-1.6-6.1a1 1 0 0 0-.7-.7l-6.1-1.6c-.7-.2-.8-1.2-.1-1.5z" /></Sym>;
/** A radius circle (My Bus Zone): a dot, a radius line and a dashed ring. Not a bus: there are no live buses yet. */
const IconRadius = () => <Sym><circle cx="12" cy="12" r="8.25" strokeDasharray="2.6 2.4" /><path d="M12 12h8.25" /><circle cx="12" cy="12" r="1.9" fill="currentColor" stroke="none" /></Sym>;
/** Map style: two layers. */
const IconLayers = () => <Sym><path d="M12 3.6 20.6 8 12 12.4 3.4 8z" /><path d="m3.4 12 8.6 4.4 8.6-4.4" /><path d="m3.4 16 8.6 4.4 8.6-4.4" /></Sym>;
/** The compass: the north half of the needle filled. */
const IconCompass = () => <Sym><circle cx="12" cy="12" r="9" /><path d="M12 5.2 14.6 12H9.4z" fill="currentColor" /><path d="M12 18.8 9.4 12h5.2z" /></Sym>;
const IconChevron = () => <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7" /></svg>;

// ----------------------------------------------------------------- the sheet
/** The sheet's three heights: the school chips, the school's details, My Bus Zone. */
export type Detent = 'collapsed' | 'half' | 'full';
const ORDER: Detent[] = ['collapsed', 'half', 'full'];

/**
 * A draggable glass sheet with three heights. It moves with transform only: the sheet is as tall as
 * its full height and slides down inside a rounded frame, so only the chosen height shows. A flick
 * carries it to the nearest height. Reduce Motion: it jumps.
 */
function useSheet(shell: React.RefObject<HTMLDivElement | null>, start0: Detent) {
  const [detent, setDetent] = useState<Detent>(start0);
  const [drag, setDrag] = useState<number | null>(null);
  const [room, setRoom] = useState(520);
  useEffect(() => {
    const measure = () => {
      const h = shell.current?.clientHeight ?? window.innerHeight;
      const wide = window.innerWidth >= 1024;
      setRoom(Math.max(300, Math.min(640, h - (wide ? 120 : 236))));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [shell]);
  const heights: Record<Detent, number> = { collapsed: 92, half: Math.min(room, 420), full: Math.min(room, 500) };
  const start = useRef<{ y: number; h: number; t: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    start.current = { y: e.clientY, h: heights[detent], t: performance.now() };
    setDrag(heights[detent]);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s) return;
    let h = s.h + (s.y - e.clientY);
    if (h > heights.full) h = heights.full + (h - heights.full) * 0.2;
    if (h < heights.collapsed) h = heights.collapsed - (heights.collapsed - h) * 0.3;
    setDrag(Math.min(heights.full, h));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const moved = Math.abs(s.y - e.clientY) > 6;
    const v = (s.y - e.clientY) / Math.max(1, performance.now() - s.t);
    const aim = s.h + (s.y - e.clientY) + v * 220;
    const next = moved ? ORDER.reduce((b, d) => (Math.abs(heights[d] - aim) < Math.abs(heights[b] - aim) ? d : b), ORDER[0]!)
      : ORDER[(ORDER.indexOf(detent) + 1) % ORDER.length]!;
    setDrag(null);
    setDetent(next);
  };
  const shown = drag ?? heights[detent];
  return {
    detent, setDetent, heights, dragging: drag !== null,
    frame: { height: `${heights.full}px` },
    /** The part of the sheet you can see, less the handle and the chips: the body scrolls inside it. */
    body: drag === null ? { maxHeight: `${Math.max(0, heights[detent] - 92)}px` } : undefined,
    style: { height: `${heights.full}px`, transform: `translateY(${Math.round(heights.full - shown)}px)` },
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  };
}

interface Zone { lat: number; lng: number; radius_m: number }

function SchoolMap({ place, rows, onPick }: { place: SchoolPlace; rows: SchoolPlace[]; onPick: (id: string) => void }) {
  const { active } = useAuth();
  const navigate = useNavigate();
  const family = active?.role === 'parent' || active?.role === 'student';
  const school = useMemo<[number, number]>(() => [Number(place.lng), Number(place.lat)], [place.lat, place.lng]);
  // The account's bus setting: kept in step with the Home bus row (as before), and shown in Bus tracking.
  const settings = useRpc<{ tracking_on: boolean; zone: Zone | null }>(family ? 'my_bus_settings' : null);
  useEffect(() => { if (settings.data) setBusOnHome(settings.data.tracking_on); }, [settings.data]);
  const trackingOff = family && settings.data?.tracking_on === false;
  const [mode, setMode] = useState<MapMode>('loading');
  const [busOpen, setBusOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const [view3d, setView3d] = useState(false);
  const [bearing, setBearing] = useState(0);
  // The school's own Bus tracking switch (Bus settings). Read only when the Bus tracking note is open;
  // the map itself shows no bus data until real GPS trackers are connected.
  const schoolBus = useRpc<{ school_tracking_on?: boolean }>(busOpen ? 'school_buses' : null, { p_school: place.school_id });
  const schoolOff = busOpen && schoolBus.data?.school_tracking_on === false;
  const reduce = prefersReducedMotion();
  const parishName = PARISH_NAME[place.parish] ?? place.parish;

  const shell = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const labelCanvas = useRef<HTMLCanvasElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const flatRef = useRef<FlatMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const mlRef = useRef<typeof import('maplibre-gl') | null>(null);
  const modeRef = useRef<MapMode>('loading');
  modeRef.current = mode;
  // An approximate pin opens the sheet half way, so its honest note (and, for the admin, the gate pin prompt) shows.
  const sheet = useSheet(shell, place.is_approx ? 'half' : 'collapsed');

  // My Bus Zone (families only): open at the sheet's full height. A tap on the map drops the pin.
  const zoneOpen = family && sheet.detent === 'full' && !busOpen;
  const [zone, setZone] = useState<Zone | null>(null);
  const [draft, setDraft] = useState<Zone | null>(null);
  const [zoneMsg, setZoneMsg] = useState<string | null>(null);
  useEffect(() => {
    const z = settings.data?.zone;
    setZone(z ? { lat: Number(z.lat), lng: Number(z.lng), radius_m: Number(z.radius_m) } : null);
  }, [settings.data]);
  const zoneOpenRef = useRef(zoneOpen);
  zoneOpenRef.current = zoneOpen;

  /** How far up to shift the school so it sits in the clear space between the top capsule and the sheet. */
  const lift = useCallback((): number => {
    const box = shell.current?.getBoundingClientRect();
    const card = shell.current?.querySelector('.sh-lm-sheet2')?.getBoundingClientRect();
    if (!box || !card) return 0;
    return Math.max(0, Math.round((box.bottom - card.top - 72) / 2));
  }, []);

  // The map is made once per parish (the bundled offline roads are per parish); another school in the
  // same parish, or any school on the live tiles, is reached by flying there.
  const [buildFor, setBuildFor] = useState(place.parish);
  const placeRef = useRef(place);
  placeRef.current = place;
  useEffect(() => {
    let cancelled = false;
    let map: MlMap | null = null;
    let flat: FlatMap | null = null;
    let cleanupScheme = () => {};
    let scaleTimer = 0;
    const media = nightMedia(); // the phone's dark mode or Settings > Appearance
    const p0 = placeRef.current;
    const at0: [number, number] = [Number(p0.lng), Number(p0.lat)];
    (async () => {
      // 1 January 2027: the screen shows first (its title and sheet), then the map engine starts. On a repeat
      // visit the engine comes from the cache at once, and setting it up on a slow phone held the screen back.
      await whenScreenReady(800);
      if (cancelled) return;
      const code = PARISH_CODE[p0.parish];
      const [useTiles, geo] = await Promise.all([
        tilesReachable(),
        json<{ coast: [number, number][]; parishes: Record<string, [number, number][]> }>('/map/jm-geo.json'),
      ]);
      if (cancelled || !host.current) return;
      const parishPts = geo ? parishLabelPoints(geo.parishes) : null;
      const parishNames: ParishLabel[] = (parishPts?.features ?? []).map((f) => [f.properties.name, f.geometry.coordinates[1]!, f.geometry.coordinates[0]!]);
      let offline: { data: OfflineData; labels: Label[] } | null = null;
      const loadOffline = async () => {
        if (offline || !geo) return offline;
        const [roads, labels] = await Promise.all([
          code ? json<OfflineData['roads']>(`/map/roads-${code}.json`) : Promise.resolve([]),
          code ? json<Label[]>(`/map/labels-${code}.json`) : Promise.resolve([]),
        ]);
        offline = { data: { coast: geo.coast, parishes: geo.parishes, roads: roads ?? [] }, labels: labels ?? [] };
        return offline;
      };

      // No WebGL: the plain 2D map of the bundled data, with the school pin.
      const flatFallback = async () => {
        const o = await loadOffline();
        if (cancelled || !host.current || !o) return;
        flat = new FlatMap(host.current, { ...o.data, names: parishNames }, at0, OPEN_ZOOM);
        flatRef.current = flat;
        const pin = schoolPin(p0.school_name, p0.is_approx);
        pin.classList.add('sh-lm-flatpin');
        host.current.appendChild(pin);
        flat.onRender = () => {
          const cur = placeRef.current;
          const pt = flat!.project([Number(cur.lng), Number(cur.lat)]);
          pin.style.transform = `translate(${Math.round(pt.x)}px, ${Math.round(pt.y)}px) translate(-50%, -100%)`;
        };
        flat.jumpTo({});
        (window as { __shMap?: unknown }).__shMap = flat; // for the browser tests
        const onScheme = () => flat?.jumpTo({});
        media?.addEventListener?.('change', onScheme);
        cleanupScheme = () => media?.removeEventListener?.('change', onScheme);
        setMode('flat');
      };
      if (!webglOk() || (window as { __shNoWebGL?: boolean }).__shNoWebGL) return void flatFallback();

      const [ml, workerUrl] = await Promise.all([
        import('maplibre-gl'),
        import('maplibre-gl/dist/maplibre-gl-worker.mjs?url').then((m) => m.default as string),
      ]);
      if (cancelled || !host.current) return;
      mlRef.current = ml;
      ml.setWorkerUrl(workerUrl);
      let online = useTiles || !geo;
      if (!online) await loadOffline();
      if (cancelled || !host.current) return;
      const style = () => (online || !offline ? onlineStyle(palette(), parishPts) : offlineStyle(palette(), offline.data));
      const [[w, s], [e, n]] = JAMAICA_BOUNDS as [[number, number], [number, number]];
      try {
        map = new ml.Map({
          container: host.current, style: style(), center: at0, zoom: OPEN_ZOOM, pitch: 0, bearing: 0,
          canvasContextAttributes: { preserveDrawingBuffer: !!(window as { __shKeepDrawing?: boolean }).__shKeepDrawing },
          attributionControl: false, minZoom: MIN_ZOOM, maxZoom: MAX_ZOOM, maxPitch: 60, renderWorldCopies: false,
          dragRotate: true, pitchWithRotate: true, touchPitch: true, fadeDuration: reduce ? 0 : 300,
          // The middle of the view stays around Jamaica (a pan or fling never loses the island).
          transformConstrain: (ll, z) => ({
            center: new ml.LngLat(Math.min(e, Math.max(w, ll.lng)), Math.min(n, Math.max(s, ll.lat))),
            zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z)),
          }),
        });
      } catch {
        return void flatFallback();
      }
      mapRef.current = map;
      setMode(online ? 'tiles' : 'offline');
      // Tiles that cannot be reached after all: switch to the bundled map (once), quietly. Only the
      // map tiles count: the hills are a nicety, and a hill tile that fails changes nothing.
      let gotTile = false;
      map.on('data', (ev) => { if ((ev as { tile?: unknown; sourceId?: string }).tile && (ev as { sourceId?: string }).sourceId === 'omt') gotTile = true; });
      map.on('error', (ev) => {
        const src = (ev as { sourceId?: string }).sourceId;
        if (src && src !== 'omt') return;
        if (!online || gotTile || cancelled) return;
        void loadOffline().then((o) => {
          if (!o || cancelled || !map || !online) return;
          online = false;
          map.setStyle(style());
          setMode('offline');
        });
      });
      map.on('render', () => {
        if (!map || !labelCanvas.current) return;
        if (online) { const c = labelCanvas.current; if (c.width) { c.width = 0; c.height = 0; } return; }
        drawLabels(map, labelCanvas.current, offline?.labels ?? [], parishNames);
      });
      map.on('pitch', () => { shell.current?.toggleAttribute('data-pitched', (map?.getPitch() ?? 0) > 5); });
      let queued = false;
      map.on('rotate', () => {
        shell.current?.toggleAttribute('data-turned', Math.abs(map?.getBearing() ?? 0) > 1);
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; if (map) setBearing(map.getBearing()); });
      });
      // The slim scale pill shows while the map moves and hides 3 s after it stops.
      map.addControl(new ml.ScaleControl({ maxWidth: 88, unit: 'metric' }), 'top-left');
      map.getContainer().querySelector('.maplibregl-ctrl-scale')?.classList.add('sh-glass');
      map.on('movestart', () => { window.clearTimeout(scaleTimer); shell.current?.setAttribute('data-scale', 'on'); });
      map.on('moveend', () => { window.clearTimeout(scaleTimer); scaleTimer = window.setTimeout(() => shell.current?.removeAttribute('data-scale'), 3000); });
      // My Bus Zone: a tap on the map drops the pin while My Bus Zone is open.
      map.on('click', (ev) => {
        if (!zoneOpenRef.current) return;
        setDraft((d) => ({ lat: ev.lngLat.lat, lng: ev.lngLat.lng, radius_m: d?.radius_m ?? 1000 }));
      });
      markerRef.current = new ml.Marker({ element: schoolPin(p0.school_name, p0.is_approx), anchor: 'bottom' }).setLngLat(at0).addTo(map);
      map.once('load', () => {
        if (cancelled || !map) return;
        map.easeTo({ center: [Number(placeRef.current.lng), Number(placeRef.current.lat)], offset: [0, -lift()], duration: 0 });
        shell.current?.setAttribute('data-loaded', '');
      });
      // Day and Night follow the phone: the style is rebuilt with the other colours.
      const onScheme = () => map?.setStyle(style());
      media?.addEventListener?.('change', onScheme);
      cleanupScheme = () => media?.removeEventListener?.('change', onScheme);
      (window as { __shMap?: MlMap }).__shMap = map; // for the browser tests
    })();
    return () => {
      cancelled = true;
      window.clearTimeout(scaleTimer);
      cleanupScheme();
      markerRef.current?.remove();
      markerRef.current = null;
      map?.remove();
      flat?.remove();
      mapRef.current = null;
      flatRef.current = null;
    };
    // The map is made once per parish (see buildFor).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildFor]);

  // Another of the person's schools: fly there (Reduce Motion: jump), with its own pin.
  const shownSchool = useRef(place.school_id);
  useEffect(() => {
    if (shownSchool.current === place.school_id) return;
    shownSchool.current = place.school_id;
    const map = mapRef.current;
    const ml = mlRef.current;
    if (place.parish !== buildFor && modeRef.current !== 'tiles') { setBuildFor(place.parish); return; }
    if (map && ml) {
      markerRef.current?.remove();
      markerRef.current = new ml.Marker({ element: schoolPin(place.school_name, place.is_approx), anchor: 'bottom' }).setLngLat(school).addTo(map);
      const opts = { center: school, zoom: OPEN_ZOOM, offset: [0, -lift()] as [number, number] };
      if (reduce) map.jumpTo(opts); else map.flyTo({ ...opts, duration: 1400, curve: 1.42, essential: false });
      return;
    }
    if (flatRef.current) { flatRef.current.jumpTo({ center: school, zoom: OPEN_ZOOM }); host.current?.querySelector('.sh-lm-flatpin .sh-lm-label')?.replaceChildren(place.school_name); }
  }, [place.school_id]); // eslint-disable-line react-hooks/exhaustive-deps

  // My Bus Zone on the map: only while it is open (the saved zone, or the one being placed).
  useEffect(() => {
    const map = mapRef.current;
    const ml = mlRef.current;
    if (!map || !ml) return;
    const z = zoneOpen ? draft ?? zone : null;
    let pin: Marker | null = null;
    const draw = () => {
      if (!map.isStyleLoaded()) return;
      const data = { type: 'FeatureCollection' as const, features: z ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [circleRing([z.lat, z.lng], z.radius_m)] } }] : [] };
      const src = map.getSource('my-zone') as GeoJSONSource | undefined;
      if (!z) {
        if (map.getLayer('my-zone-edge')) map.removeLayer('my-zone-edge');
        if (map.getLayer('my-zone-fill')) map.removeLayer('my-zone-fill');
        if (src) map.removeSource('my-zone');
        return;
      }
      if (src) src.setData(data);
      else {
        const emerald = getComputedStyle(document.documentElement).getPropertyValue('--lm-emerald').trim();
        map.addSource('my-zone', { type: 'geojson', data });
        map.addLayer({ id: 'my-zone-fill', type: 'fill', source: 'my-zone', paint: { 'fill-color': emerald, 'fill-opacity': 0.12 } });
        map.addLayer({ id: 'my-zone-edge', type: 'line', source: 'my-zone', paint: { 'line-color': emerald, 'line-width': 2, 'line-opacity': 0.7 } });
      }
    };
    draw();
    if (z) {
      const el = document.createElement('div');
      el.className = 'sh-lm-zonepin';
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', t('lm.zonePin'));
      pin = new ml.Marker({ element: el }).setLngLat([z.lng, z.lat]).addTo(map);
    }
    map.on('styledata', draw);
    return () => { map.off('styledata', draw); pin?.remove(); };
  }, [zoneOpen, draft, zone, mode]);

  function recentre() {
    void tap('tab');
    const map = mapRef.current;
    if (map) {
      const opts = { center: school, zoom: OPEN_ZOOM, pitch: view3d ? 55 : 0, bearing: 0, offset: [0, -lift()] as [number, number] };
      if (reduce) map.jumpTo({ center: school, zoom: OPEN_ZOOM, pitch: view3d ? 55 : 0, bearing: 0 }); else map.flyTo({ ...opts, duration: 900, essential: false });
      return;
    }
    flatRef.current?.jumpTo({ center: school, zoom: OPEN_ZOOM });
  }
  function faceNorth() {
    void tap('tab');
    const map = mapRef.current;
    if (!map) return;
    if (reduce) map.jumpTo({ bearing: 0 }); else map.easeTo({ bearing: 0, duration: 500 });
  }
  function pickStyle(three: boolean) {
    void tap('tab');
    setView3d(three);
    setStyleOpen(false);
    const map = mapRef.current;
    if (!map) return;
    const o = { pitch: three ? 55 : 0, zoom: three ? Math.max(map.getZoom(), 16) : map.getZoom() };
    if (reduce) map.jumpTo(o); else map.easeTo({ ...o, duration: 700 });
  }
  async function saveZone() {
    if (!draft) return setZoneMsg(t('lm.zoneNeedPin'));
    const { error } = await supabase.rpc('set_my_bus_zone', { p_lat: Number(draft.lat.toFixed(6)), p_lng: Number(draft.lng.toFixed(6)), p_radius_m: draft.radius_m, p_bus_id: null });
    if (error) return setZoneMsg(friendlyError(error));
    void tap('notify-me');
    setZone(draft);
    setDraft(null);
    setZoneMsg(t('lm2.zoneSaved'));
  }
  async function removeZone() {
    const { error } = await supabase.rpc('clear_my_bus_zone');
    if (error) return setZoneMsg(friendlyError(error));
    setZone(null);
    setDraft(null);
    setZoneMsg(t('lm2.zoneRemoved'));
  }

  const credits = mode === 'tiles' ? [TILE_CREDIT, DEM_CREDIT, ...OFFLINE_CREDITS.slice(1)] : [t('lm.offline'), ...OFFLINE_CREDITS];
  const zoneShown = draft ?? zone;
  const radius = zoneShown?.radius_m ?? draft?.radius_m ?? 1000;
  const turned = Math.abs(bearing) > 1;
  const at = `${Number(place.lat).toFixed(6)},${Number(place.lng).toFixed(6)}`;
  const open = (d: Detent) => { void tap('tab'); setBusOpen(false); sheet.setDetent(d); };

  return (
    <div ref={shell} className="sh-fullmap sh-lm sh-map28 sh-map48" data-live-map="" data-map-mode={mode} data-detent={sheet.detent}>
      <div ref={host} className="sh-lm-canvas" role="region" aria-label={t('map.region', { school: place.school_name })} />
      <canvas ref={labelCanvas} className="sh-lm-labels" aria-hidden="true" />
      <div className="sh-lm-haze" aria-hidden="true" />

      <div className="sh-lm-top">
        <button type="button" className="sh-lm-pill sh-lm-capsule sh-glass sh-lm-glass sh-lm-press" data-testid="lm-capsule"
          aria-expanded={sheet.detent !== 'collapsed'}
          onClick={() => open(sheet.detent === 'collapsed' ? 'half' : 'collapsed')}>
          <span className="sh-lm-capsule-crest" aria-hidden="true"><SchoolGlyph size={15} /></span>
          <span data-testid="lm-pill" className="sh-lm-capsule-name">{t('lm.pillSchool', { school: place.school_name })}</span>
          <span className="sh-lm-tag" data-testid="lm-parish">{t('lm.parishTag', { parish: parishName })}</span>
          <span className="sr-only">{t('lm2.openInfoShort')}</span>
          <span className="sh-lm-capsule-chev" aria-hidden="true"><IconChevron /></span>
        </button>
      </div>

      <div className="sh-lm-ctrls">
        <div className="sh-lm-col sh-glass sh-lm-glass" role="toolbar" aria-orientation="vertical" aria-label={t('lm2.controls')}>
          <button type="button" className="sh-lm-btn sh-lm-press" data-testid="map-recentre" aria-label={t('map.recentre')} onClick={recentre}><IconLocate /></button>
          {family && (
            <button type="button" className="sh-lm-btn sh-lm-press" data-testid="map-zone" aria-label={t('lm.zoneButton')} aria-pressed={zoneOpen}
              onClick={() => { setZoneMsg(null); open(zoneOpen ? 'collapsed' : 'full'); }}><IconRadius /></button>
          )}
          <button type="button" className="sh-lm-btn sh-lm-press" data-testid="map-style" aria-label={t('lm2.style')} aria-expanded={styleOpen}
            onClick={() => { void tap('tab'); setStyleOpen((o) => !o); }}><IconLayers /></button>
          {turned && (
            <button type="button" className="sh-lm-btn sh-lm-press sh-lm-compass" data-testid="map-compass" aria-label={t('lm2.compass')} onClick={faceNorth}>
              <span style={{ transform: `rotate(${-bearing}deg)` }}><IconCompass /></span>
            </button>
          )}
        </div>
        {styleOpen && (
          <div className="sh-lm-stylemenu sh-glass sh-lm-glass" role="group" aria-label={t('lm2.style')} data-testid="map-style-menu">
            <button type="button" aria-pressed={!view3d} onClick={() => pickStyle(false)}>{t('lm2.styleFlat')}</button>
            <button type="button" aria-pressed={view3d} onClick={() => pickStyle(true)}>{t('lm2.style3d')}</button>
          </div>
        )}
        {/* The credits the licences ask for, behind a small "i" (a popover). */}
        <MapInfo glass>{credits.join(' · ')}</MapInfo>
        {/* The full-screen map has no top bar on phones: Helm AI docks here, with the map's own buttons. */}
        <div data-helm-slot="map" className="empty:hidden" />
      </div>

      <div className="sh-lm-sheetframe" style={sheet.frame}>
        <section className="sh-lm-sheet2 sh-glass sh-lm-glass" aria-label={t('lm2.sheet')} style={sheet.style}
          data-anim={sheet.dragging || reduce ? undefined : ''} data-detent={sheet.detent} data-testid="lm-sheet">
          <div className="sh-lm-grab" {...sheet.handlers} role="button" tabIndex={0} aria-label={t('lm2.grab')}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sheet.setDetent(ORDER[(ORDER.indexOf(sheet.detent) + 1) % 3]!); } }}>
            <i />
          </div>
          <div className="sh-lm-chiprow">
            {/* The person's schools (a tab list when there are two or more), then Bus tracking. */}
            <div className="sh-lm-chips" role={rows.length > 1 ? 'tablist' : undefined} aria-label={rows.length > 1 ? t('bus.switchSchools') : undefined}>
              {rows.map((r) => (
                <button key={r.school_id} type="button" className="sh-lm-chip sh-lm-press" role={rows.length > 1 ? 'tab' : undefined}
                  aria-selected={rows.length > 1 ? r.school_id === place.school_id : undefined}
                  aria-label={rows.length > 1 ? undefined : t('lm2.details', { school: r.school_name })}
                  onClick={() => { if (r.school_id === place.school_id) open(sheet.detent === 'collapsed' ? 'half' : 'collapsed'); else { void tap('tab'); onPick(r.school_id); } }}>
                  <span className="sh-lm-chip-crest" aria-hidden="true"><SchoolGlyph size={13} /></span>{r.school_name}
                </button>
              ))}
            </div>
            <button type="button" className="sh-lm-chip sh-lm-chip-quiet sh-lm-press" aria-expanded={busOpen} data-testid="map-bus"
              onClick={() => { void tap('tab'); setBusOpen((o) => !o); if (!busOpen && sheet.detent === 'collapsed') sheet.setDetent('half'); }}>{t('map.busButton')}</button>
          </div>
          {/* Collapsed, the body is faded out and slid below the frame: inert, so Tab and screen readers skip it. */}
          <div className="sh-lm-body2" style={sheet.body} tabIndex={0} inert={sheet.detent === 'collapsed' && !sheet.dragging}>
            {mode === 'flat' && <p className="sh-lm-cap">{t('map.flat')}</p>}
            {busOpen ? (
              <section className="sh-lm-panel" aria-label={t('map.busTitle')} data-testid="lm-bus-empty">
                <div className="sh-map-card-head">
                  <h2 className="sh-lm-title">{t('map.busTitle')}</h2>
                  <button type="button" className="sh-map-close" data-centre="icon" aria-label={t('lm.dismiss')} onClick={() => setBusOpen(false)}><X aria-hidden="true" className="size-5" /></button>
                </div>
                {schoolOff ? (
                  <div data-testid="lm-school-off">
                    <p className="sh-lm-sub"><b>{t('lm.schoolOff')}.</b> {t('lm.schoolOffBody', { school: place.school_name })}</p>
                    {active?.role === 'school_admin' && (
                      <button type="button" className="mt-2 font-semibold underline" onClick={() => navigate('/bus-settings')}>{t('ba.openSettings')}</button>
                    )}
                  </div>
                ) : <p className="sh-lm-sub">{t('map.busEmpty')}</p>}
                {trackingOff && (
                  <p className="sh-lm-cap mt-2"><b>{t('lm.trackingOff')}.</b>{' '}
                    <button type="button" className="font-semibold underline" onClick={() => navigate('/settings')}>{t('lm.openSettings')}</button>
                  </p>
                )}
              </section>
            ) : (
              <>
                {!zoneOpen && (
                <section className="sh-lm-panel" aria-label={t('map.info')} data-testid="lm-details" inert={sheet.detent === 'collapsed' ? true : undefined}>
                  <h2 className="sh-lm-title">{place.school_name}</h2>
                  <p className="sh-lm-sub">{parishName}</p>
                  {place.is_approx && <p className="sh-lm-cap mt-2" data-testid="lm-approx"><b>{t('bus.approx')}.</b> {t('bus.approxBody', { school: place.school_name })}</p>}
                  <GatePinPrompt place={place} className="mt-2" />
                  {place.is_demo_pin && <p className="sh-lm-cap mt-1">{t('bus.demoPin')}</p>}
                  <p className="sh-lm-subhead">{t('lm2.directions')}</p>
                  <div className="sh-lm-dirs">
                    <a className="sh-lm-dir sh-lm-press" href={`https://maps.apple.com/?daddr=${at}&dirflg=d`} target="_blank" rel="noopener noreferrer"
                      aria-label={t('lm2.directionsTo', { school: place.school_name, app: t('lm2.apple') })}>{t('lm2.apple')}</a>
                    <a className="sh-lm-dir sh-lm-press" href={`https://www.google.com/maps/dir/?api=1&destination=${at}`} target="_blank" rel="noopener noreferrer"
                      aria-label={t('lm2.directionsTo', { school: place.school_name, app: t('lm2.google') })}>{t('lm2.google')}</a>
                  </div>
                  <dl className="sh-lm-facts">
                    {place.label && <div><dt>{t('lm2.pinLabel')}</dt><dd>{place.label}</dd></div>}
                    <div><dt>{t('lm2.address')}</dt><dd className="sh-lm-none">{t('lm2.notAdded')}</dd></div>
                    <div><dt>{t('lm2.phone')}</dt><dd className="sh-lm-none">{t('lm2.notAdded')}</dd></div>
                    <div><dt>{t('lm2.hours')}</dt><dd className="sh-lm-none">{t('lm2.notAdded')}</dd></div>
                  </dl>
                </section>
                )}
                {zoneOpen && (
                  <section className="sh-lm-panel" aria-labelledby="lm-zone-h" data-testid="lm-zone">
                    <h2 id="lm-zone-h" className="sh-lm-title">{t('lm.zoneTitle')}</h2>
                    <p className="sh-lm-sub">{t('lm2.zoneHelp')}</p>
                    <p className="sh-lm-cap mt-2">{zone ? t('lm2.zoneSet', { r: radiusLabel(zone.radius_m) }) : t('lm2.zoneNone')} {t('lm2.zoneTap')}</p>
                    <p className="sh-lm-subhead">{t('lm.zoneRadius')}</p>
                    <div role="radiogroup" aria-label={t('lm.zoneRadius')} className="sh-lm-radii">
                      {ZONE_RADII.map((r) => (
                        <button key={r} type="button" role="radio" aria-checked={radius === r}
                          onClick={() => { void tap('tab'); setDraft((d) => (d ? { ...d, radius_m: r } : zone ? { ...zone, radius_m: r } : null)); if (!draft && !zone) setZoneMsg(t('lm.zoneNeedPin')); }}>
                          {radiusLabel(r)}
                        </button>
                      ))}
                    </div>
                    {zoneMsg && <p className="sh-lm-note" role="status">{zoneMsg}</p>}
                    <button type="button" className="sh-lm-cta sh-lm-press" disabled={!draft} onClick={() => void saveZone()}>{t('lm.zoneSave')}</button>
                    {zone && <button type="button" className="sh-lm-ghost" onClick={() => void removeZone()}>{t('lm.zoneRemove')}</button>}
                  </section>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
