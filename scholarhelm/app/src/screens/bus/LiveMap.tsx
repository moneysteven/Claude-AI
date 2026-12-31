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
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Bus, LocateFixed, MapPin, X } from 'lucide-react';
import type { Map as MlMap, Marker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Loadable } from '../../design';
import { EmptyIllustrated } from '../../design/bold';
import { schoolGlyphElement } from '../../design/SchoolBadge';
import { useAuth } from '../../auth/AuthProvider';
import { t } from '../../lib/i18n';
import { useRpc } from '../../lib/useRpc';
import { prefersReducedMotion, setBusOnHome } from '../../lib/prefs';
import { tap } from '../../lib/haptics';
import {
  JAMAICA_BOUNDS, MAX_ZOOM, MIN_ZOOM, OFFLINE_CREDITS, PARISH_CODE, PARISH_NAME, TILE_CREDIT, offlineStyle, onlineStyle, palette,
  parishLabelPoints, tilesReachable, type OfflineData,
} from './mapStyle';
import { drawLabels, type Label, type ParishLabel } from './mapLabels';
import { FlatMap } from './flatMap';
import { hasPin, MapInfo, Switcher, type SchoolPlace } from './mapShared';
import './livemap.css';

export { hasPin, type SchoolPlace };

import { LIVE_BUS_MARKERS } from '../../lib/busLive';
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
          return <SchoolMap key={sel.school_id} place={sel} rows={rows} onPick={setPicked} />;
        }}
      </Loadable>
    </>
  );
}

/** The school's pin: the school building (as in the top bar) on a deep emerald tile with a soft halo, and the school's name (DOM calls only: Trusted Types). */
function schoolPin(name: string, approx = false): HTMLElement {
  const s = document.createElement('div');
  s.className = 'sh-lm-school';
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', approx ? `${t('lm.schoolPin', { school: name })}, ${t('bus.approx')}` : t('lm.schoolPin', { school: name }));
  const crest = document.createElement('span');
  crest.className = 'sh-lm-crest';
  crest.appendChild(schoolGlyphElement(22));
  const label = document.createElement('span');
  label.className = 'sh-lm-label';
  label.textContent = name;
  // 29 December 2026: a pin that is near the school, not on its gate, says so on the pin itself.
  s.append(crest, label);
  if (approx) {
    const note = document.createElement('small');
    note.className = 'sh-lm-approx';
    note.dataset.testid = 'lm-approx-pin';
    note.textContent = t('bus.approx');
    s.appendChild(note);
  }
  return s;
}

function SchoolMap({ place, rows, onPick }: { place: SchoolPlace; rows: SchoolPlace[]; onPick: (id: string) => void }) {
  const { active } = useAuth();
  const navigate = useNavigate();
  const family = active?.role === 'parent' || active?.role === 'student';
  const school = useMemo<[number, number]>(() => [Number(place.lng), Number(place.lat)], [place.lat, place.lng]);
  // The account's bus setting: kept in step with the Home bus row (as before), and shown in Bus tracking.
  const settings = useRpc<{ tracking_on: boolean }>(family ? 'my_bus_settings' : null);
  useEffect(() => { if (settings.data) setBusOnHome(settings.data.tracking_on); }, [settings.data]);
  const trackingOff = family && settings.data?.tracking_on === false;
  const [mode, setMode] = useState<MapMode>('loading');
  const [busOpen, setBusOpen] = useState(false);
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

  /** How far up to shift the school so it sits in the clear space between the top pill and the bottom card. */
  const lift = (): number => {
    const box = shell.current?.getBoundingClientRect();
    const card = shell.current?.querySelector('.sh-map-card')?.getBoundingClientRect();
    if (!box || !card) return 0;
    return Math.round((box.bottom - card.top - 72) / 2);
  };

  useEffect(() => {
    let cancelled = false;
    let map: MlMap | null = null;
    let flat: FlatMap | null = null;
    let marker: Marker | null = null;
    let cleanupScheme = () => {};
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    (async () => {
      const code = PARISH_CODE[place.parish];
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
        flat = new FlatMap(host.current, { ...o.data, names: parishNames }, school, OPEN_ZOOM);
        flatRef.current = flat;
        const pin = schoolPin(place.school_name, place.is_approx);
        pin.classList.add('sh-lm-flatpin');
        host.current.appendChild(pin);
        flat.onRender = () => {
          const p = flat!.project(school);
          pin.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`;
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
      ml.setWorkerUrl(workerUrl);
      let online = useTiles || !geo;
      if (!online) await loadOffline();
      if (cancelled || !host.current) return;
      const style = () => (online || !offline ? onlineStyle(palette(), parishPts) : offlineStyle(palette(), offline.data));
      const [[w, s], [e, n]] = JAMAICA_BOUNDS as [[number, number], [number, number]];
      try {
        map = new ml.Map({
          container: host.current, style: style(), center: school, zoom: OPEN_ZOOM, pitch: 0, bearing: 0,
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
      // Tiles that cannot be reached after all: switch to the bundled map (once), quietly.
      let gotTile = false;
      map.on('data', (ev) => { if ((ev as { tile?: unknown; sourceId?: string }).tile && (ev as { sourceId?: string }).sourceId === 'omt') gotTile = true; });
      map.on('error', () => {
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
      map.on('rotate', () => { shell.current?.toggleAttribute('data-turned', Math.abs(map?.getBearing() ?? 0) > 1); });
      marker = new ml.Marker({ element: schoolPin(place.school_name, place.is_approx), anchor: 'bottom', offset: [0, -2] }).setLngLat(school).addTo(map);
      map.once('load', () => { if (!cancelled && map) map.easeTo({ center: school, offset: [0, -lift()], duration: 0 }); });
      // Day and Night follow the phone: the style is rebuilt with the other colours.
      const onScheme = () => map?.setStyle(style());
      media?.addEventListener?.('change', onScheme);
      cleanupScheme = () => media?.removeEventListener?.('change', onScheme);
      (window as { __shMap?: MlMap }).__shMap = map; // for the browser tests
    })();
    return () => {
      cancelled = true;
      cleanupScheme();
      marker?.remove();
      map?.remove();
      flat?.remove();
      mapRef.current = null;
      flatRef.current = null;
    };
    // The map is made once per school.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place.school_id]);

  function recentre() {
    void tap('tab');
    const map = mapRef.current;
    if (map) {
      const opts = { center: school, zoom: OPEN_ZOOM, pitch: 0, bearing: 0, offset: [0, -lift()] as [number, number] };
      if (reduce) map.jumpTo({ center: school, zoom: OPEN_ZOOM, pitch: 0, bearing: 0 }); else map.flyTo({ ...opts, duration: 900, essential: false });
      return;
    }
    flatRef.current?.jumpTo({ center: school, zoom: OPEN_ZOOM });
  }

  const credits = mode === 'tiles' ? [TILE_CREDIT, ...OFFLINE_CREDITS.slice(1)] : [t('lm.offline'), ...OFFLINE_CREDITS];

  return (
    <div ref={shell} className="sh-fullmap sh-lm sh-map28" data-live-map="" data-map-mode={mode}>
      <div ref={host} className="sh-lm-canvas" role="region" aria-label={t('map.region', { school: place.school_name })} />
      <canvas ref={labelCanvas} className="sh-lm-labels" aria-hidden="true" />
      <div className="sh-lm-haze" aria-hidden="true" />

      <div className="sh-lm-top">
        <span className="sh-lm-pill sh-glass sh-lm-glass">
          <span data-testid="lm-pill">{t('lm.pillSchool', { school: place.school_name })}</span>
          <span className="sh-lm-tag" data-testid="lm-parish">{t('lm.parishTag', { parish: parishName })}</span>
        </span>
      </div>

      <div className="sh-lm-ctrls">
        <button type="button" className="sh-lm-btn sh-glass sh-lm-glass sh-lm-press" data-testid="map-recentre" aria-label={t('map.recentre')} onClick={recentre}>
          <LocateFixed aria-hidden="true" className="size-5" />
        </button>
        <button type="button" className="sh-lm-btn sh-glass sh-lm-glass sh-lm-press" data-testid="map-bus" aria-label={t('map.busButton')} aria-expanded={busOpen}
          aria-pressed={busOpen} onClick={() => { void tap('tab'); setBusOpen((o) => !o); }}>
          <Bus aria-hidden="true" className="size-5" />
        </button>
        {/* The full-screen map has no top bar on phones: @Helm docks here, with the map's own buttons. */}
        <div data-helm-slot="map" className="empty:hidden" />
      </div>

      {busOpen ? (
        <section className="sh-map-card sh-glass sh-lm-glass" aria-label={t('map.busTitle')} data-testid="lm-bus-empty">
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
        <section className="sh-map-card sh-glass sh-lm-glass" aria-label={t('map.info')}>
          {mode === 'flat' && <p className="sh-lm-cap">{t('map.flat')}</p>}
          <Switcher rows={rows} current={place.school_id} onPick={onPick} />
          {place.is_approx && <p className="sh-lm-cap mt-2" data-testid="lm-approx"><b>{t('bus.approx')}.</b> {t('bus.approxBody', { school: place.school_name })}</p>}
          <GatePinPrompt place={place} className="mt-2" />
          {place.is_demo_pin && <p className="sh-lm-cap mt-1">{t('bus.demoPin')}</p>}
          <MapInfo>{credits.join(' · ')}</MapInfo>
        </section>
      )}
    </div>
  );
}
