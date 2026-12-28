// The Live Map (Checkpoint 4 of the owner's final locked design prompt,
// "SCREEN 2 - LIVE MAP", and the "physical craft, depth and motion"
// addendum, both Sunday 27 December 2026).
//
// - Owner decision (27 December 2026): "Own school's buses". Every active
//   bus of the child's own school is shown: the child's bus selected in
//   emerald, the school's other buses as small grey markers with only the
//   bus number. No other school's buses. Staff see their own school's buses.
//   A parent with children at two schools sees the school picked in the
//   switcher. The database enforces this (school_buses and the read rule on
//   bus_positions); the screen checks it a second time.
// - No child's name, and nothing saying which child rides which bus, is on
//   the map. A bus shows only its number and route.
// - Hardware GPS trackers replace drivers. Positions arrive through Supabase
//   Realtime, or every 10 seconds when Realtime cannot be reached
//   (lib/busFeed.ts). A position older than 3 minutes says "Last seen".
// - MapLibre GL JS (free, BSD) draws the map: free OpenStreetMap vector tiles
//   from OpenFreeMap with our own text-free style, or the map bundled with
//   the app when the tile host cannot be reached (mapStyle.ts).
// - Motion: the camera glides (easeTo/flyTo, never a snap) and tilts to 40
//   degrees when following a bus; buses glide between updates at 60 frames a
//   second. Reduce Motion: no pulse or breathing, positions jump.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Bell, BellRing, Bus, LocateFixed, Target, X } from 'lucide-react';
import type { GeoJSONSource, Map as MlMap, Marker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Loadable } from '../../design';
import { EmptyIllustrated } from '../../design/bold';
import { useAuth } from '../../auth/AuthProvider';
import { t } from '../../lib/i18n';
import { useRpc } from '../../lib/useRpc';
import { friendlyError, supabase } from '../../lib/supabase';
import { prefersReducedMotion, setBusOnHome } from '../../lib/prefs';
import { tap } from '../../lib/haptics';
import {
  along, circleRing, clock12, distanceM, enteredZone, etaMinutes, freshness, freshnessText, leftSchool, lerpHeading, liveMs,
  minutesBetween, radiusLabel, ZONE_RADII, type LL,
} from '../../lib/busMath';
import { startBusFeed, type FeedMode, type PositionRow } from '../../lib/busFeed';
import {
  OFFLINE_CREDITS, PARISH_CODE, PARISH_NAME, TILE_CREDIT, offlineStyle, onlineStyle, palette, tilesReachable, token, type OfflineData,
} from './mapStyle';
import './livemap.css';

// ---------------------------------------------------------------- data shapes
/** A school the signed-in person belongs to, with its pin (my_school_places: only their own schools). */
export interface SchoolPlace {
  school_id: string;
  school_name: string;
  parish: string;
  lat: number | string | null;
  lng: number | string | null;
  label: string | null;
  is_demo_pin: boolean;
  is_approx: boolean;
}

/** Stage 4: a school has a pin only when both coordinates are there; nothing is guessed. */
export function hasPin(p: Pick<SchoolPlace, 'lat' | 'lng'>): boolean {
  return p.lat !== null && p.lng !== null && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng));
}

export interface Stop { id: string; name: string; lat: number; lng: number; seq?: number; planned_time: string | null }
export interface BusRoute {
  id: string; name: string; direction: 'to_school' | 'from_school'; path: LL[] | null;
  run_starts: string | null; run_ends: string | null; stops: Stop[] | null; my_stop: Stop | null;
}
export interface BusPosition { lat: number; lng: number; heading: number | null; speed: number | null; updated_at: string; route_id: string | null; source: 'tracker' | 'demo' }
export interface SchoolBus { id: string; number: string; mine: boolean; routes: BusRoute[]; position: BusPosition | null; leave_alert: boolean }
export interface SchoolBuses {
  school: { id: string; name: string; parish: string; is_demo: boolean; lat: number | null; lng: number | null; is_demo_pin: boolean };
  tracking_on: boolean;
  /** The school's Bus tracking switch (Bus settings); off hides every bus. */
  school_tracking_on?: boolean;
  /** The school's "Live for up to" minutes (Bus settings). */
  live_minutes?: number;
  buses: SchoolBus[];
}
interface Zone { lat: number; lng: number; radius_m: number; bus_id: string | null }
interface Settings { tracking_on: boolean; zone: Zone | null }

const STREET_ZOOM = 16;
const FOLLOW_PITCH = 40;
const GLIDE_MS = 1200;

/** The bus to select first: the child's own bus, else the first with a position, else the first. */
export function defaultBus(buses: SchoolBus[]): SchoolBus | null {
  return buses.find((b) => b.mine) ?? buses.find((b) => b.position) ?? buses[0] ?? null;
}

/** The route the bus is on now: the one its tracker says, else the one running now, else the afternoon run. */
export function currentRoute(bus: SchoolBus, now = new Date()): BusRoute | null {
  const byId = bus.routes.find((r) => r.id === bus.position?.route_id);
  if (byId) return byId;
  const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return bus.routes.find((r) => r.run_starts && r.run_ends && r.run_starts.slice(0, 5) <= hm && hm <= r.run_ends.slice(0, 5))
    ?? bus.routes.find((r) => r.direction === 'from_school') ?? bus.routes[0] ?? null;
}

/** The stop this family cares about on a route: their own stop, else the end of the route away from school. */
export function destination(route: BusRoute | null): Stop | null {
  if (!route) return null;
  if (route.my_stop) return route.my_stop;
  const s = route.stops ?? [];
  if (s.length === 0) return null;
  return route.direction === 'from_school' ? s[s.length - 1]! : s[0]!;
}

// ------------------------------------------------------------ small DOM helpers
// Marker contents are built with DOM calls (the app never turns text into HTML: Trusted Types).
const SVG = 'http://www.w3.org/2000/svg';
function icon(paths: string[], circles: [number, number, number][] = []): SVGSVGElement {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('fill', 'none');
  s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '2');
  s.setAttribute('stroke-linecap', 'round');
  s.setAttribute('stroke-linejoin', 'round');
  s.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const p = document.createElementNS(SVG, 'path');
    p.setAttribute('d', d);
    s.appendChild(p);
  }
  for (const [cx, cy, r] of circles) {
    const c = document.createElementNS(SVG, 'circle');
    c.setAttribute('cx', String(cx));
    c.setAttribute('cy', String(cy));
    c.setAttribute('r', String(r));
    s.appendChild(c);
  }
  return s;
}
const busIcon = () => icon(['M8 6v6', 'M15 6v6', 'M2 12h19.6',
  'M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3', 'M9 18h5'], [[7, 18, 2], [16, 18, 2]]);
const crestIcon = () => icon(['M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z', 'M9 12l2 2 4-4']);
function el(tag: string, cls: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) e.textContent = text;
  return e;
}

// --------------------------------------------------------------- street names
type Label = [string, number, number, number, number]; // name, lat, lng, angle, rank

/** Street names in the phone's own font, drawn over the map at street zoom (no web font is downloaded). */
function drawLabels(map: MlMap, canvas: HTMLCanvasElement, labels: Label[]) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (map.getZoom() < 15.2) return;
  const b = map.getBounds();
  const taken: [number, number, number, number][] = [];
  ctx.font = '500 11px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = token('--lm-label-halo');
  ctx.fillStyle = token('--lm-label');
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.8;
  let n = 0;
  for (const [name, lat, lng, angle] of labels) {
    if (n > 14) break;
    if (lat < b.getSouth() || lat > b.getNorth() || lng < b.getWest() || lng > b.getEast()) continue;
    const p = map.project([lng, lat]);
    if (p.y < 90 || p.y > h - 40) continue;
    const half = ctx.measureText(name).width / 2 + 6;
    const box: [number, number, number, number] = [p.x - half, p.y - 10, p.x + half, p.y + 10];
    if (taken.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) continue;
    taken.push(box);
    n++;
    ctx.save();
    ctx.translate(p.x, p.y);
    const a = ((angle - map.getBearing()) * Math.PI) / 180;
    ctx.rotate(Math.abs(a) > Math.PI / 2 ? a + Math.PI : a);
    ctx.strokeText(name, 0, 0);
    ctx.fillText(name, 0, 0);
    ctx.restore();
  }
}

// ----------------------------------------------------------------- the sheet
type Detent = 'collapsed' | 'half' | 'expanded';

function useSheet(reduce: boolean) {
  const [detent, setDetent] = useState<Detent>('half');
  const [drag, setDrag] = useState<number | null>(null);
  const [vh, setVh] = useState(() => (typeof window === 'undefined' ? 800 : window.innerHeight));
  useEffect(() => {
    const f = () => setVh(window.innerHeight);
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  // Heights above the dock. Expanded leaves the top pill visible.
  const room = Math.max(320, vh - 100 - 76);
  const heights: Record<Detent, number> = { collapsed: 148, half: Math.min(room, 368), expanded: room };
  const start = useRef<{ y: number; h: number; t: number; lastY: number; lastT: number } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    start.current = { y: e.clientY, h: heights[detent], t: performance.now(), lastY: e.clientY, lastT: performance.now() };
    setDrag(heights[detent]);
  };
  const onMove = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s) return;
    let h = s.h + (s.y - e.clientY);
    // Rubber band beyond the smallest and largest heights.
    if (h > heights.expanded) h = heights.expanded + (h - heights.expanded) * 0.3;
    if (h < heights.collapsed) h = heights.collapsed - (heights.collapsed - h) * 0.3;
    s.lastT = performance.now();
    s.lastY = e.clientY;
    setDrag(h);
  };
  const onUp = (e: React.PointerEvent) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const dt = Math.max(1, performance.now() - s.t);
    const v = (s.y - e.clientY) / dt; // points per ms, up is positive
    const h = s.h + (s.y - e.clientY);
    // Momentum: aim where the flick would carry the sheet, then pick the nearest detent.
    const aim = h + v * 220;
    const order: Detent[] = ['collapsed', 'half', 'expanded'];
    const moved = Math.abs(s.y - e.clientY) > 6;
    let next = detent;
    if (moved) next = order.reduce((best, d) => (Math.abs(heights[d] - aim) < Math.abs(heights[best] - aim) ? d : best), order[0]!);
    else next = detent === 'collapsed' ? 'half' : detent === 'half' ? 'expanded' : 'collapsed';
    setDrag(null);
    setDetent(next);
  };
  const height = drag ?? heights[detent];
  const style = { height: `${Math.round(height)}px` };
  return { detent, setDetent, style, animate: drag === null && !reduce, handlers: { onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onUp } };
}

// ----------------------------------------------------------------- the screen
export default function LiveMap() {
  const places = useRpc<SchoolPlace[]>('my_school_places');
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <>
      <h1 id="page-title" tabIndex={-1} className="sr-only">{t('lm.title')}</h1>
      <Loadable state={places}>
        {(rows) => {
          if (rows.length === 0) return <EmptyIllustrated kind="caught-up" title={t('bus.noSchool')}>{t('bus.noSchoolBody')}</EmptyIllustrated>;
          const sel = rows.find((r) => r.school_id === picked) ?? rows[0]!;
          if (!hasPin(sel)) {
            return (
              <section aria-label={t('bus.sheet')} className="space-y-3">
                <Switcher rows={rows} current={sel.school_id} onPick={setPicked} />
                <EmptyIllustrated kind="caught-up" title={t('bus.noPin')}>{t('bus.noPinBody', { school: sel.school_name })}</EmptyIllustrated>
              </section>
            );
          }
          return <SchoolLiveMap key={sel.school_id} place={sel} rows={rows} onPick={setPicked} />;
        }}
      </Loadable>
    </>
  );
}

function Switcher({ rows, current, onPick }: { rows: SchoolPlace[]; current: string; onPick: (id: string) => void }) {
  if (rows.length < 2) return null;
  return (
    <div role="tablist" aria-label={t('bus.switchSchools')} className="sh-seg mt-4">
      {rows.map((r) => (
        <button key={r.school_id} role="tab" type="button" aria-selected={r.school_id === current} onClick={() => onPick(r.school_id)}>{r.school_name}</button>
      ))}
    </div>
  );
}

function SchoolLiveMap({ place, rows, onPick }: { place: SchoolPlace; rows: SchoolPlace[]; onPick: (id: string) => void }) {
  const { active } = useAuth();
  const navigate = useNavigate();
  const role = active?.role;
  const family = role === 'parent' || role === 'student';
  const school = useMemo<LL>(() => [Number(place.lat), Number(place.lng)], [place.lat, place.lng]);
  const data = useRpc<SchoolBuses>('school_buses', { p_school: place.school_id });
  const settings = useRpc<Settings>(family ? 'my_bus_settings' : null);
  const [buses, setBuses] = useState<SchoolBus[]>([]);
  const [trackingOn, setTrackingOn] = useState(true);
  const [schoolOn, setSchoolOn] = useState(true);
  const [staleMs, setStaleMs] = useState(() => liveMs(null));
  const [selected, setSelected] = useState<string | null>(null);
  const [zone, setZone] = useState<Zone | null>(null);
  const [zoneOpen, setZoneOpen] = useState(false);
  const [draft, setDraft] = useState<{ lat: number; lng: number; radius_m: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<FeedMode>('connecting');
  const [online, setOnline] = useState<boolean | null>(null);
  const [noMap, setNoMap] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const reduce = prefersReducedMotion();
  const sheet = useSheet(reduce);
  const parishName = PARISH_NAME[place.parish] ?? place.parish;

  // Server answers into local state (positions then update live).
  useEffect(() => {
    if (!data.data) return;
    // Own school only: anything else is dropped (a second check after the server's).
    const own = data.data.school.id === place.school_id ? data.data.buses : [];
    setBuses(own);
    setTrackingOn(data.data.tracking_on);
    setSchoolOn(data.data.school_tracking_on !== false);
    setStaleMs(liveMs(data.data.live_minutes));
    setSelected((s) => (s && own.some((b) => b.id === s) ? s : defaultBus(own)?.id ?? null));
  }, [data.data, place.school_id]);
  useEffect(() => {
    if (!settings.data) return;
    setZone(settings.data.zone ? { ...settings.data.zone, lat: Number(settings.data.zone.lat), lng: Number(settings.data.zone.lng) } : null);
    setTrackingOn(settings.data.tracking_on);
    setBusOnHome(settings.data.tracking_on); // keep the Home bus row in step with the account setting
  }, [settings.data]);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  // ------------------------------------------------ alerts on this phone
  const last = useRef(new Map<string, LL>());
  const notify = useCallback((title: string, body?: string) => {
    setToast(body ? `${title}. ${body}` : title);
    void tap('notify-me');
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification(title, { body, tag: title });
    } catch { /* not allowed here: the alert in the app is enough */ }
  }, []);
  const zoneRef = useRef(zone);
  zoneRef.current = zone;
  const busesRef = useRef(buses);
  busesRef.current = buses;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const trackingRef = useRef(trackingOn);
  trackingRef.current = trackingOn;
  const [zonePulse, setZonePulse] = useState(0);

  const nameRef = useRef(place.school_name);
  nameRef.current = place.school_name;
  const onRow = useCallback((row: PositionRow) => {
    if (row.school_id !== place.school_id) return;
    const prev = last.current.get(row.bus_id) ?? null;
    const at: LL = [row.lat, row.lng];
    last.current.set(row.bus_id, at);
    setBuses((list) => list.map((b) => (b.id === row.bus_id ? { ...b, position: { lat: row.lat, lng: row.lng, heading: row.heading, speed: row.speed, updated_at: row.updated_at, route_id: row.route_id, source: row.source } } : b)));
    if (!trackingRef.current) return;
    const bus = busesRef.current.find((b) => b.id === row.bus_id);
    if (!bus) return;
    if (bus.leave_alert && leftSchool(prev, at, school)) {
      notify(t('lm.leftTitle', { bus: bus.number, school: nameRef.current }), t('lm.leftBody', { time: clock12(new Date().toTimeString()) ?? '' }));
      setBuses((list) => list.map((b) => (b.id === bus.id ? { ...b, leave_alert: false } : b)));
    }
    const z = zoneRef.current;
    if (z && (z.bus_id ?? selectedRef.current) === bus.id && prev && enteredZone(prev, at, [z.lat, z.lng], z.radius_m)) {
      notify(t('lm.zoneEntered', { bus: bus.number }));
      setZonePulse((n) => n + 1);
    }
  }, [notify, place.school_id, school]);

  // Remember the first positions, so the first live update can be compared.
  useEffect(() => {
    for (const b of buses) if (b.position && !last.current.has(b.id)) last.current.set(b.id, [b.position.lat, b.position.lng]);
  }, [buses]);

  // ------------------------------------------------ live feed
  const reload = data.reload;
  useEffect(() => {
    const pollOnce = async () => {
      const { data: d } = await supabase.rpc('school_buses', { p_school: place.school_id });
      const fresh = d as SchoolBuses | null;
      if (!fresh || fresh.school.id !== place.school_id) return;
      for (const b of fresh.buses) {
        if (b.position) onRow({ bus_id: b.id, school_id: place.school_id, ...b.position, lat: Number(b.position.lat), lng: Number(b.position.lng) });
      }
    };
    const realtime = !(window as { __shNoRealtime?: boolean }).__shNoRealtime;
    return startBusFeed(place.school_id, onRow, () => void pollOnce(), setMode, { realtime });
  }, [place.school_id, onRow, reload]);

  // ------------------------------------------------ the map itself
  const host = useRef<HTMLDivElement>(null);
  const labelCanvas = useRef<HTMLCanvasElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const markers = useRef(new Map<string, { m: Marker; el: HTMLElement; from: LL; to: LL; h0: number; h1: number; t0: number }>());
  const extra = useRef<{ school?: Marker; stop?: Marker; zonePin?: Marker }>({});
  const follow = useRef(true);
  const [ready, setReady] = useState(false);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const zoneOpenRef = useRef(zoneOpen);
  zoneOpenRef.current = zoneOpen;

  useEffect(() => {
    let cancelled = false;
    let map: MlMap | null = null;
    let raf = 0;
    let cleanupScheme = () => {};
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    (async () => {
     try {
      const [ml, workerUrl] = await Promise.all([
        import('maplibre-gl'),
        import('maplibre-gl/dist/maplibre-gl-worker.mjs?url').then((m) => m.default as string),
      ]);
      if (cancelled || !host.current) return;
      ml.setWorkerUrl(workerUrl);
      const code = PARISH_CODE[place.parish];
      const useTiles = await tilesReachable();
      setOnline(useTiles);
      let offline: OfflineData | null = null;
      let labels: Label[] = [];
      try {
        const [geo, roads, lab] = await Promise.all([
          fetch('/map/jm-geo.json').then((r) => r.json()),
          code ? fetch(`/map/roads-${code}.json`).then((r) => r.json()) : Promise.resolve([]),
          code ? fetch(`/map/labels-${code}.json`).then((r) => r.json()) : Promise.resolve([]),
        ]);
        offline = { coast: geo.coast, parishes: geo.parishes, roads };
        labels = lab as Label[];
      } catch { /* the online map still works */ }
      if (cancelled || !host.current) return;
      const style = () => (useTiles || !offline ? onlineStyle(palette()) : offlineStyle(palette(), offline));
      try {
        map = new ml.Map({
          container: host.current, style: style(), center: [school[1], school[0]], zoom: STREET_ZOOM, pitch: 0,
          canvasContextAttributes: { preserveDrawingBuffer: !!(window as { __shKeepDrawing?: boolean }).__shKeepDrawing },
          attributionControl: false, maxPitch: 60, minZoom: 7, maxZoom: 19, dragRotate: false, pitchWithRotate: false,
          fadeDuration: reduce ? 0 : 300,
        });
      } catch {
        setNoMap(true);
        return;
      }
      mapRef.current = map;
      map.touchZoomRotate.disableRotation();
      map.on('error', () => { /* a tile that fails is skipped; the bundled map stays */ });
      map.on('dragstart', () => { follow.current = false; });
      map.on('pitch', () => { host.current?.parentElement?.toggleAttribute('data-pitched', (map?.getPitch() ?? 0) > 5); });
      map.on('render', () => { if (map && labelCanvas.current) drawLabels(map, labelCanvas.current, labels); });
      map.on('click', (e) => {
        if (zoneOpenRef.current) {
          setDraft((d) => ({ lat: e.lngLat.lat, lng: e.lngLat.lng, radius_m: d?.radius_m ?? zoneRef.current?.radius_m ?? 1000 }));
          return;
        }
        sheet.setDetent('collapsed');
      });
      const addOverlays = () => {
        if (!map || map.getSource('route')) return;
        const emerald = token('--lm-emerald');
        map.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addSource('zone', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addLayer({ id: 'zone-fill', type: 'fill', source: 'zone', paint: { 'fill-color': emerald, 'fill-opacity': 0.12 } });
        map.addLayer({ id: 'zone-edge', type: 'line', source: 'zone', paint: { 'line-color': emerald, 'line-width': 2, 'line-opacity': 0.6 } });
        map.addLayer({ id: 'route-shadow', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': token('--lm-ribbon-shadow'), 'line-width': 14, 'line-blur': 6, 'line-translate': [0, 3] } });
        map.addLayer({ id: 'route-glow', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': token('--lm-emerald-glow'), 'line-width': 18, 'line-blur': 8 } });
        map.addLayer({ id: 'route-edge', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': token('--lm-ribbon-edge'), 'line-width': 10 } });
        map.addLayer({ id: 'route-core', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': emerald, 'line-width': 6 } });
      };
      map.on('load', () => {
        addOverlays();
        if (!cancelled) setReady(true);
      });
      // Day and Night follow the phone; the style is rebuilt with the other colours.
      const onScheme = () => {
        if (!map) return;
        map.setStyle(style());
        map.once('styledata', () => { addOverlays(); setReady(false); setTimeout(() => setReady(true), 0); });
      };
      media?.addEventListener?.('change', onScheme);
      // Buses glide between updates (Reduce Motion: they jump).
      const loop = () => {
        const tNow = performance.now();
        for (const v of markers.current.values()) {
          const k = reduce ? 1 : Math.min(1, (tNow - v.t0) / GLIDE_MS);
          const e = 1 - (1 - k) ** 3;
          v.m.setLngLat([v.from[1] + (v.to[1] - v.from[1]) * e, v.from[0] + (v.to[0] - v.from[0]) * e]);
          const arrow = v.el.querySelector<HTMLElement>('.sh-lm-heading');
          if (arrow) arrow.parentElement!.style.transform = `rotate(${lerpHeading(v.h0, v.h1, e)}deg)`;
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      (window as { __shMap?: MlMap }).__shMap = map; // for the browser tests
      cleanupScheme = () => media?.removeEventListener?.('change', onScheme);
     } catch {
      if (!cancelled) setNoMap(true); // no WebGL here: the sheet still works
     }
    })();
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      cleanupScheme();
      for (const v of markers.current.values()) v.m.remove();
      markers.current.clear();
      extra.current.school?.remove();
      extra.current.stop?.remove();
      extra.current.zonePin?.remove();
      extra.current = {};
      map?.remove();
      mapRef.current = null;
    };
    // The map is made once per school.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place.school_id]);

  const selBus = buses.find((b) => b.id === selected) ?? null;
  const route = selBus ? currentRoute(selBus) : null;
  const stop = destination(route);
  const showBuses = trackingOn && schoolOn;

  // School pin (always), bus markers, stop, route ribbon and zone: kept in step with the state.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    void (async () => {
      const ml = await import('maplibre-gl');
      if (!extra.current.school) {
        const s = el('div', 'sh-lm-school');
        s.setAttribute('role', 'img');
        s.setAttribute('aria-label', t('lm.schoolPin', { school: place.school_name }));
        const crest = el('span', 'sh-lm-crest');
        crest.appendChild(crestIcon());
        s.append(crest, el('span', 'sh-lm-label', place.school_name));
        extra.current.school = new ml.Marker({ element: s, anchor: 'bottom', offset: [0, -2] }).setLngLat([school[1], school[0]]).addTo(map);
      }
      // Buses (own school only; hidden when the family turned tracking off).
      const want = new Set(showBuses ? buses.filter((b) => b.position).map((b) => b.id) : []);
      for (const [id, v] of markers.current) if (!want.has(id)) { v.m.remove(); markers.current.delete(id); }
      for (const b of buses) {
        if (!want.has(b.id) || !b.position) continue;
        const to: LL = [Number(b.position.lat), Number(b.position.lng)];
        const fresh = freshness(b.position.updated_at, now, staleMs);
        let v = markers.current.get(b.id);
        if (!v) {
          const btn = el('button', 'sh-lm-bus sh-lm-press') as HTMLButtonElement;
          btn.type = 'button';
          btn.dataset.busId = b.id;
          const core = el('span', 'sh-lm-bus-core');
          const arrowWrap = el('span', '');
          arrowWrap.style.position = 'absolute';
          arrowWrap.style.inset = '0';
          arrowWrap.appendChild(el('span', 'sh-lm-heading'));
          core.append(arrowWrap, busIcon());
          btn.append(el('span', 'sh-lm-ripple'), el('span', 'sh-lm-ripple'), core, el('span', 'sh-lm-label', b.number));
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            setSelected(b.id);
            follow.current = true;
            void tap('select-bus');
            sheet.setDetent('half');
          });
          const m = new ml.Marker({ element: btn, anchor: 'center' }).setLngLat([to[1], to[0]]).addTo(map);
          v = { m, el: btn, from: to, to, h0: b.position.heading ?? 0, h1: b.position.heading ?? 0, t0: 0 };
          markers.current.set(b.id, v);
        } else if (v.to[0] !== to[0] || v.to[1] !== to[1]) {
          const cur = v.m.getLngLat();
          v.from = [cur.lat, cur.lng];
          v.to = to;
          v.h0 = v.h1;
          v.h1 = b.position.heading ?? v.h1;
          v.t0 = performance.now();
        }
        const isSel = b.id === selected;
        if (isSel) v.el.dataset.selected = ''; else delete v.el.dataset.selected;
        if (fresh?.live) delete v.el.dataset.stale; else v.el.dataset.stale = '';
        v.el.setAttribute('aria-label', isSel ? t('lm.busMarkerSelected', { bus: b.number }) : t('lm.busMarker', { bus: b.number }));
        v.el.setAttribute('aria-pressed', String(isSel));
        v.el.style.zIndex = isSel ? '3' : '1';
      }
      // The route ribbon and the destination stop of the selected bus.
      const src = map.getSource('route') as GeoJSONSource | undefined;
      const path = showBuses && route?.path ? route.path : null;
      src?.setData({ type: 'FeatureCollection', features: path ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: path.map(([la, ln]) => [ln, la]) } }] : [] });
      extra.current.stop?.remove();
      extra.current.stop = undefined;
      if (showBuses && stop) {
        const s = el('div', 'sh-lm-stop');
        s.append(el('i', ''), el('span', 'sh-lm-label', stop.name));
        extra.current.stop = new ml.Marker({ element: s, anchor: 'top', offset: [0, -8] }).setLngLat([Number(stop.lng), Number(stop.lat)]).addTo(map);
      }
      // My Bus Zone (the saved one, or the one being placed).
      const z = draft ?? zone;
      const zsrc = map.getSource('zone') as GeoJSONSource | undefined;
      zsrc?.setData({ type: 'FeatureCollection', features: z ? [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [circleRing([z.lat, z.lng], z.radius_m)] } }] : [] });
      extra.current.zonePin?.remove();
      extra.current.zonePin = undefined;
      if (z) {
        const pin = el('div', 'sh-lm-zonepin');
        pin.setAttribute('role', 'img');
        pin.setAttribute('aria-label', t('lm.zonePin'));
        extra.current.zonePin = new ml.Marker({ element: pin }).setLngLat([z.lng, z.lat]).addTo(map);
      }
    })();
  }, [ready, buses, selected, showBuses, route, stop, zone, draft, now, staleMs, place.school_name, school]);

  // The camera frames the selected bus's route, tilted, with a glide (Reduce Motion: no glide);
  // then it follows the bus only when the bus nears the edge of the view.
  const selPos = selBus?.position ? `${selBus.position.lat},${selBus.position.lng}` : '';
  const framed = useRef<string | null>(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || zoneOpen) return;
    const p = selBus?.position;
    const at: LL | null = showBuses && p ? [Number(p.lat), Number(p.lng)] : null;
    const key = `${selected}|${showBuses}`;
    // The space between the top pill and the sheet: the camera keeps the school and the bus inside it.
    const h = map.getContainer().clientHeight, w = map.getContainer().clientWidth;
    const box = map.getContainer().getBoundingClientRect();
    const sheetTop = map.getContainer().closest('[data-live-map]')?.querySelector('.sh-lm-sheet')?.getBoundingClientRect().top;
    const below = sheetTop ? Math.round(box.bottom - sheetTop) + 48 : Math.round(h * 0.58);
    const pad = { top: 150, bottom: Math.min(Math.round(h - 260), below), left: 56, right: 80 };
    const glide = reduce ? { duration: 0 } : { duration: 1100, essential: false };
    if (framed.current !== key) {
      framed.current = key;
      // School and bus only (a whole route can run across the parish; the ribbon still draws in full).
      const pts: LL[] = [school, ...(at ? [at] : [])];
      if (pts.length === 1) { map.easeTo({ center: [school[1], school[0]], zoom: STREET_ZOOM - 1, pitch: 0, bearing: 0, offset: [0, -(pad.bottom - pad.top) / 2], ...glide }); return; }
      const lngs = pts.map((q) => q[1]), lats = pts.map((q) => q[0]);
      const bounds: [[number, number], [number, number]] = [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]];
      const cam = map.cameraForBounds(bounds, { padding: pad, pitch: FOLLOW_PITCH, bearing: 0, maxZoom: STREET_ZOOM + 0.5 });
      // Far from school (more than a street view can hold): follow the bus itself at street zoom.
      if (!cam || (cam.zoom ?? 0) < STREET_ZOOM - 2.5) map.easeTo({ center: [at![1], at![0]], zoom: STREET_ZOOM - 1, pitch: FOLLOW_PITCH, bearing: 0, offset: [0, -(pad.bottom - pad.top) / 2], ...glide });
      else map.fitBounds(bounds, { padding: pad, pitch: FOLLOW_PITCH, bearing: 0, maxZoom: STREET_ZOOM + 0.5, ...glide });
      return;
    }
    if (!follow.current || !at) return;
    const pt = map.project([at[1], at[0]]);
    if (pt.y < pad.top - 30 || pt.y > h - pad.bottom + 20 || pt.x < 24 || pt.x > w - 24) {
      map.easeTo({ center: [at[1], at[0]], offset: [0, -(pad.bottom - pad.top) / 2], ...glide });
    }
  }, [ready, selected, selPos, showBuses, zoneOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Opening My Bus Zone glides the camera down flat over the zone (or the school).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !zoneOpen) return;
    const z = draft ?? zone;
    const c: LL = z ? [z.lat, z.lng] : school;
    const opts = { center: [c[1], c[0]] as [number, number], zoom: z && z.radius_m >= 2000 ? 13 : 14, pitch: 0, offset: [0, -120] as [number, number] };
    if (reduce) map.jumpTo(opts); else map.flyTo({ ...opts, duration: 1200, essential: false });
  }, [ready, zoneOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // The zone edge breathes as the bus gets near, and pulses when it comes in (not with Reduce Motion).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || reduce || !zone || !selBus?.position) return;
    const d = distanceM([Number(selBus.position.lat), Number(selBus.position.lng)], [zone.lat, zone.lng]);
    if (d > zone.radius_m * 2.5) return;
    let raf = 0;
    const t0 = performance.now();
    const step = () => {
      const k = (performance.now() - t0) / 1000;
      if (map.getLayer('zone-edge')) {
        map.setPaintProperty('zone-edge', 'line-width', 2 + 1.5 * (0.5 + 0.5 * Math.sin(k * 3)));
        map.setPaintProperty('zone-edge', 'line-opacity', 0.45 + 0.35 * (0.5 + 0.5 * Math.sin(k * 3)));
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ready, reduce, zone, selPos, zonePulse]); // eslint-disable-line react-hooks/exhaustive-deps

  // ------------------------------------------------ actions
  async function askPermission() {
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') await Notification.requestPermission();
    } catch { /* not allowed: in-app alerts still show */ }
  }
  async function notifyMe(bus: SchoolBus) {
    void tap('notify-me');
    setError(null);
    await askPermission(); // asked only now, on the tap
    const { error: e } = bus.leave_alert
      ? await supabase.rpc('cancel_bus_leave_alert', { p_bus_id: bus.id })
      : await supabase.rpc('request_bus_leave_alert', { p_bus_id: bus.id });
    if (e) return setError(friendlyError(e));
    setBuses((list) => list.map((b) => (b.id === bus.id ? { ...b, leave_alert: !bus.leave_alert } : b)));
  }
  async function saveZone() {
    if (!draft) return setError(t('lm.zoneNeedPin'));
    setError(null);
    await askPermission();
    const busId = selected ?? null;
    const { error: e } = await supabase.rpc('set_my_bus_zone', { p_lat: Number(draft.lat.toFixed(6)), p_lng: Number(draft.lng.toFixed(6)), p_radius_m: draft.radius_m, p_bus_id: busId });
    if (e) return setError(friendlyError(e));
    void tap('notify-me');
    setZone({ ...draft, bus_id: busId });
    setDraft(null);
    setZoneOpen(false);
    setToast(t('lm.zoneSaved', { bus: selBus?.number ?? '', r: radiusLabel(draft.radius_m) }));
  }
  async function removeZone() {
    const { error: e } = await supabase.rpc('clear_my_bus_zone');
    if (e) return setError(friendlyError(e));
    setZone(null);
    setDraft(null);
    setZoneOpen(false);
  }
  function recentre() {
    follow.current = true;
    const map = mapRef.current;
    if (!map) return;
    framed.current = null;
    const h = map.getContainer().clientHeight;
    const opts = { center: [school[1], school[0]] as [number, number], zoom: STREET_ZOOM, pitch: 0, bearing: 0, offset: [0, -(Math.min(420, Math.round(h * 0.48)) - 150) / 2] as [number, number] };
    if (reduce) map.jumpTo(opts); else map.flyTo({ ...opts, duration: 1100, essential: false });
  }

  // ------------------------------------------------ words for the sheet
  const fresh = selBus?.position ? freshness(selBus.position.updated_at, now, staleMs) : null;
  const pill = !showBuses || !selBus ? t('lm.pillSchool', { school: place.school_name })
    : !selBus.position ? t('lm.pillNoPos', { bus: selBus.number })
      : fresh?.live ? t('lm.pillLive', { bus: selBus.number }) : t('lm.pillSeen', { bus: selBus.number, seen: freshnessText(selBus.position.updated_at, now, staleMs) });
  const big = clock12(route?.run_starts);
  const toSchool = route?.direction === 'to_school';
  const rideMins = route ? minutesBetween(route.run_starts, toSchool ? route.stops?.[route.stops.length - 1]?.planned_time : stop?.planned_time) : null;
  const eta = selBus?.position && route?.path && stop && fresh?.live
    ? etaMinutes(route.path, [Number(selBus.position.lat), Number(selBus.position.lng)], selBus.position.speed, [Number(stop.lat), Number(stop.lng)]) : null;
  const kmFromSchool = selBus?.position ? distanceM([Number(selBus.position.lat), Number(selBus.position.lng)], school) : null;
  const onRoute = selBus?.position && route?.path ? along(route.path, [Number(selBus.position.lat), Number(selBus.position.lng)]).off < 300 : false;
  const zoneDraft = draft ?? (zone ? { lat: zone.lat, lng: zone.lng, radius_m: zone.radius_m } : null);
  const radiusIndex = Math.max(0, ZONE_RADII.indexOf((zoneDraft?.radius_m ?? 1000) as (typeof ZONE_RADII)[number]));

  return (
    <div className="sh-fullmap sh-lm" data-live-map="">
      <div ref={host} className="sh-lm-canvas" role="region" aria-label={t('lm.mapLabel', { school: place.school_name })} />
      <canvas ref={labelCanvas} className="sh-lm-labels" aria-hidden="true" />
      <div className="sh-lm-haze" aria-hidden="true" />

      <div className="sh-lm-top">
        <span className="sh-lm-pill sh-glass sh-lm-glass">
          <span className="sh-lm-dot" data-live={showBuses && fresh?.live ? '' : undefined} aria-hidden="true" />
          <span data-testid="lm-pill">{pill}</span>
          <span className="sh-lm-tag" data-testid="lm-parish">{t('lm.parishTag', { parish: parishName })}</span>
        </span>
      </div>

      <div className="sh-lm-ctrls">
        <button type="button" className="sh-lm-btn sh-glass sh-lm-glass sh-lm-press" aria-label={t('lm.recentre')} onClick={() => { void tap('tab'); recentre(); }}>
          <LocateFixed aria-hidden="true" className="size-5" />
        </button>
        {family && showBuses && (
          <button type="button" className="sh-lm-btn sh-glass sh-lm-glass sh-lm-press" aria-label={t('lm.zoneButton')} aria-pressed={zoneOpen}
            onClick={() => { void tap('tab'); setZoneOpen((o) => !o); setDraft(null); sheet.setDetent('half'); }}>
            <Target aria-hidden="true" className="size-5" />
          </button>
        )}
      </div>

      {toast && (
        <div className="sh-lm-toast sh-glass sh-lm-glass" role="status" data-testid="lm-toast">
          <BellRing aria-hidden="true" className="size-5 shrink-0" />
          <span>{toast}</span>
          <button type="button" aria-label={t('lm.dismiss')} onClick={() => setToast(null)}><X aria-hidden="true" className="mx-auto size-5" /></button>
        </div>
      )}

      <section aria-label={t('lm.sheet')} className="sh-lm-sheet sh-glass sh-lm-glass" style={sheet.style} data-anim={sheet.animate ? '' : undefined} data-detent={sheet.detent}>
        <div className="sh-lm-grab" {...sheet.handlers} role="button" tabIndex={0} aria-label={t('lm.sheetGrab')}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') sheet.setDetent(sheet.detent === 'expanded' ? 'collapsed' : sheet.detent === 'half' ? 'expanded' : 'half'); }}>
          <i />
        </div>
        <div className="sh-lm-body">
          {noMap && <p className="sh-lm-note"><b>{t('lm.mapUnavailable')}.</b> {t('lm.mapUnavailableBody')}</p>}
          {zoneOpen ? (
            <div data-testid="lm-zone">
              <h2 className="sh-lm-title">{t('lm.zoneTitle')}</h2>
              <p className="sh-lm-sub">{t('lm.zoneHelp')}</p>
              <label htmlFor="lm-radius" className="mt-4 block text-[15px] font-semibold">{t('lm.zoneRadius')}</label>
              <input id="lm-radius" type="range" className="sh-lm-slider" min={0} max={3} step={1} value={radiusIndex}
                aria-valuetext={radiusLabel(ZONE_RADII[radiusIndex]!)}
                onChange={(e) => {
                  const r = ZONE_RADII[Number(e.currentTarget.value)]!;
                  void tap('tab');
                  setDraft((d) => (d ? { ...d, radius_m: r } : zone ? { lat: zone.lat, lng: zone.lng, radius_m: r } : null));
                  if (!draft && !zone) setError(t('lm.zoneNeedPin'));
                }} />
              <div className="sh-lm-ticks" aria-hidden="true">{ZONE_RADII.map((r) => <span key={r}>{radiusLabel(r)}</span>)}</div>
              <p className="sh-lm-cap mt-2">{t('lm.zoneRadiusValue', { r: radiusLabel(ZONE_RADII[radiusIndex]!) })}</p>
              {error && <p className="sh-lm-note" role="alert">{error}</p>}
              <button type="button" className="sh-lm-cta sh-lm-press" disabled={!draft} onClick={() => void saveZone()}>{t('lm.zoneSave')}</button>
              {zone && <button type="button" className="sh-lm-ghost" onClick={() => void removeZone()}>{t('lm.zoneRemove')}</button>}
              <button type="button" className="sh-lm-ghost" onClick={() => { setZoneOpen(false); setDraft(null); setError(null); }}>{t('lm.zoneClose')}</button>
            </div>
          ) : !schoolOn ? (
            <div data-testid="lm-school-off">
              <h2 className="sh-lm-title">{t('lm.schoolOff')}</h2>
              <p className="sh-lm-sub">{t('lm.schoolOffBody', { school: place.school_name })}</p>
              {role === 'school_admin' && <button type="button" className="sh-lm-cta sh-lm-press" onClick={() => navigate('/bus-settings')}>{t('ba.openSettings')}</button>}
            </div>
          ) : !showBuses ? (
            <div>
              <h2 className="sh-lm-title">{t('lm.trackingOff')}</h2>
              <p className="sh-lm-sub">{t('lm.trackingOffBody')}</p>
              <button type="button" className="sh-lm-cta sh-lm-press" onClick={() => navigate('/settings')}>{t('lm.openSettings')}</button>
            </div>
          ) : data.data && buses.length === 0 ? (
            <div>
              <h2 className="sh-lm-title">{t('lm.noBuses')}</h2>
              <p className="sh-lm-sub">{t('lm.noBusesBody', { school: place.school_name })}</p>
            </div>
          ) : selBus ? (
            <div data-testid="lm-bus-sheet" data-bus={selBus.number}>
              <p className="sh-lm-hero">{big ?? t('lm.timeUnknown')}</p>
              <p className="sh-lm-sub">
                {big ? `${toSchool ? t('lm.pickup') : t('lm.dismissal')} · ${rideMins != null ? t(toSchool ? 'lm.rideToSchool' : 'lm.rideHome', { n: rideMins }) : t('lm.rideUnknown')}` : t('lm.timeUnknownBody')}
              </p>
              {route ? (
                route.stops ? (
                  <ol className="sh-lm-tl" aria-label={route.name}>
                    <li><i aria-hidden="true" /><b>{place.school_name}</b><span>{clock12(route.run_starts) ?? ''}</span></li>
                    {stop && (
                      <li><i aria-hidden="true" /><b>{stop.name}</b>
                        <span>{eta != null && onRoute ? t('lm.etaLive', { n: eta }) : stop.planned_time ? t('lm.etaPlanned', { time: clock12(stop.planned_time) ?? '' }) : t('lm.timeUnknown')}</span>
                      </li>
                    )}
                  </ol>
                ) : <p className="sh-lm-cap mt-4">{t('lm.stopsHidden')}</p>
              ) : <p className="sh-lm-cap mt-4">{t('lm.noRoute')}</p>}
              {family && (
                <>
                  <button type="button" className="sh-lm-cta sh-lm-press" data-testid="lm-notify" onClick={() => void notifyMe(selBus)}>
                    <Bell aria-hidden="true" className="size-5" />
                    {selBus.leave_alert ? t('lm.notifySet', { bus: selBus.number }) : t('lm.notify', { bus: selBus.number })}
                  </button>
                  {selBus.leave_alert && <p className="sh-lm-cap mt-2">{t('lm.notifySetBody')} <button type="button" className="font-semibold underline" onClick={() => void notifyMe(selBus)}>{t('lm.notifyCancel')}</button></p>}
                </>
              )}
              <p className="sh-lm-line">
                <span className="sh-lm-dot" data-live={fresh?.live ? '' : undefined} aria-hidden="true" />
                <span>
                  {!selBus.position ? t('lm.noPosition')
                    : fresh?.live ? (kmFromSchool != null ? t('lm.liveFrom', { km: kmFromSchool >= 1000 ? `${(kmFromSchool / 1000).toFixed(1)} km` : `${Math.round(kmFromSchool)} m` }) : t('lm.live'))
                      : freshnessText(selBus.position.updated_at, now, staleMs)}
                </span>
              </p>
              {selBus.position?.source === 'demo' && <span className="sh-lm-demo">{t('lm.demoBus')}</span>}
              {error && <p className="sh-lm-note" role="alert">{error}</p>}
              {buses.length > 1 && (
                <ul className="sh-lm-others" aria-label={t('lm.allBuses', { school: place.school_name })}>
                  {buses.map((b) => (
                    <li key={b.id}>
                      <button type="button" className="sh-lm-press" aria-pressed={b.id === selected}
                        onClick={() => { setSelected(b.id); follow.current = true; void tap('select-bus'); }}>
                        <Bus aria-hidden="true" className="mr-1 inline size-4" />{b.number}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
          <Switcher rows={rows} current={place.school_id} onPick={onPick} />
          {place.is_approx && <p className="sh-lm-cap mt-4"><b>{t('bus.approx')}.</b> {t('bus.approxBody', { school: place.school_name })}</p>}
          {place.is_demo_pin && <p className="sh-lm-cap mt-2">{t('bus.demoPin')}</p>}
          <p className="sh-lm-credits" data-testid="lm-credits">
            {online ? `${TILE_CREDIT} · ` : `${t('lm.offline')} · `}{OFFLINE_CREDITS.join(' · ')}
            {mode === 'polling' && ` · ${t('lm.feedPolling')}`}
          </p>
        </div>
      </section>
    </div>
  );
}
