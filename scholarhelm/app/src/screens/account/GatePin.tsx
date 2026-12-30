// "Set your school's exact gate pin" (owner, Wednesday 30 December 2026: "Build gate pin screen").
// The school admin moves the map until the fixed pin in the middle sits on the school gate, and
// saves. Saving asks for a fresh code first (useFreshCheck, as every school setting does), then
// calls set_school_pin, which checks again on the server: the admin of this school only, a fresh
// sign-in, a point inside Jamaica. It makes the pin exact (is_approx false), so the Map's
// "Approximate location" note goes away for everyone at the school.
// The map is the same engine and look as the Live Map and the route editor (MapLibre with the free
// OpenFreeMap tiles, or the map bundled with the app when the tiles can't be reached).
// "Use my location" (owner, Wednesday 30 December 2026: "Add location button"; decision 338, the one
// exception to decision 287): only when the admin taps it, the phone's position is read once
// (src/lib/myLocation.ts) and the map moves there; the admin can still drag it, and saves as before.
// It is never read on load or in the background, and only the pin the admin saves is kept. A position
// outside Jamaica leaves the map where it is.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { Map as MlMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { LocateFixed, Save } from 'lucide-react';
import { Alert, Button, Card, ErrorState, Loadable, PageHeader, SchoolGlyph, TextField } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { useFreshCheck } from '../../auth/FreshCheck';
import { t } from '../../lib/i18n';
import { useRpc } from '../../lib/useRpc';
import { friendlyError, supabase } from '../../lib/supabase';
import { PAN_BOX, pinInJamaica, pinWords } from '../../lib/gatePin';
import { readMyLocationOnce } from '../../lib/myLocation';
import { prefersReducedMotion } from '../../lib/prefs';
import { activeSchoolName } from '../../lib/schoolName';
import { hasPin, type SchoolPlace } from '../bus/mapShared';
import { PARISH_CODE, PARISH_NAME, insidePoint, offlineStyle, onlineStyle, palette, parishLabelPoints, tilesReachable, type OfflineData } from '../bus/mapStyle';
import { drawLabels, type Label, type ParishLabel } from '../bus/mapLabels';
import '../bus/livemap.css';
import './gatepin.css';

type LL = [number, number]; // [lat, lng]
type Result = { tone: 'success' | 'error'; text: string } | null;
/** What "Use my location" says: finding, found, or why the map did not move. */
type Locate = 'busy' | 'found' | 'refused' | 'unavailable' | 'timeout' | 'outside' | null;
/** Lets the screen move the map (to the admin's location). */
type MapApi = { moveTo(ll: LL): void };
const LOCATE_WORDS = {
  refused: 'gp.locateRefused', unavailable: 'gp.locateUnavailable', timeout: 'gp.locateTimeout', outside: 'gp.outside',
} as const satisfies Record<Exclude<Locate, 'busy' | 'found' | null>, string>;

/** The middle of Jamaica, only for framing the map when a school's parish outline can't be read. */
const JAMAICA_MIDDLE: LL = [18.11, -77.3];

export default function GatePin() {
  const { active } = useAuth();
  const places = useRpc<SchoolPlace[]>('my_school_places');
  const school = active?.school;
  if (!school) return null;
  return (
    <>
      <PageHeader title={t('gp.title')} subtitle={activeSchoolName(active, '')} />
      <Loadable state={places}>
        {(rows) => {
          const place = rows.find((r) => r.school_id === school.id);
          if (!place) return <ErrorState message={t('gp.noPlace')} onRetry={places.reload} />;
          return <GatePinForm key={place.school_id} place={place} />;
        }}
      </Loadable>
    </>
  );
}

function GatePinForm({ place }: { place: SchoolPlace }) {
  const navigate = useNavigate();
  const fresh = useFreshCheck();
  const pinned = hasPin(place);
  const [approx, setApprox] = useState(place.is_approx);
  const [unpinned, setUnpinned] = useState(!pinned);
  const [centre, setCentre] = useState<LL | null>(pinned ? [Number(place.lat), Number(place.lng)] : null);
  const [label, setLabel] = useState(place.label ?? '');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const [locate, setLocate] = useState<Locate>(null);
  const mapApi = useRef<MapApi | null>(null);
  const parish = PARISH_NAME[place.parish] ?? place.parish;
  const outside = centre !== null && !pinInJamaica(centre[0], centre[1]);

  async function save() {
    setResult(null);
    if (!centre) return;
    if (!pinInJamaica(centre[0], centre[1])) return setResult({ tone: 'error', text: t('gp.outside') });
    if (!(await fresh.ensure())) return;
    setBusy(true);
    const { error } = await supabase.rpc('set_school_pin', { p_school: place.school_id, p_lat: centre[0], p_lng: centre[1], p_label: label.trim() || null });
    setBusy(false);
    if (error) return setResult({ tone: 'error', text: friendlyError(error) });
    setApprox(false);
    setUnpinned(false);
    setResult({ tone: 'success', text: t('gp.saved') });
  }

  // Only ever called from the "Use my location" button's tap (src/lib/native.test.ts checks this).
  async function locateMe() {
    if (locate === 'busy') return;
    setResult(null);
    setLocate('busy');
    const at = await readMyLocationOnce();
    if (!at.ok) return setLocate(at.why);
    if (!pinInJamaica(at.lat, at.lng)) return setLocate('outside');
    const ll: LL = [Number(at.lat.toFixed(6)), Number(at.lng.toFixed(6))];
    if (mapApi.current) mapApi.current.moveTo(ll);
    else setCentre(ll);
    setLocate('found');
  }

  function cancel() {
    // Back where the admin came from (School settings or the Map); School settings when opened directly.
    if (((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0) navigate(-1);
    else navigate('/school-settings', { replace: true });
  }

  const words = centre ? pinWords(centre[0], centre[1]) : null;
  return (
    <div className="space-y-4" data-gate-pin="">
      {fresh.dialog}
      <p className="px-1 text-ink-600">{t('gp.intro')}</p>
      {approx && (
        <p className="sh-gp-status" data-testid="gp-approx"><b>{t('bus.approx')}.</b> {t('gp.approxNote', { school: place.school_name })}</p>
      )}
      {unpinned && (
        <p className="sh-gp-status" data-testid="gp-nopin"><b>{t('bus.noPin')}.</b> {t('gp.noPinNote', { school: place.school_name, parish })}</p>
      )}
      <GatePinMap start={pinned ? [Number(place.lat), Number(place.lng)] : null} parish={place.parish} schoolName={place.school_name}
        onMove={(ll) => { setCentre(ll); setResult(null); }} onDrag={() => setLocate((l) => (l === 'busy' ? l : null))} api={mapApi} />
      <div className="space-y-2" data-testid="gp-locate-block">
        <Button full variant="secondary" icon={LocateFixed} busy={locate === 'busy'} onClick={() => void locateMe()} data-testid="gp-locate">
          {locate === 'busy' ? t('gp.locating') : t('gp.locate')}
        </Button>
        <p className="px-1 text-caption text-ink-600">{t('gp.locateHelp')}</p>
        {locate === 'busy' && <p className="sr-only" role="status">{t('gp.locating')}</p>}
        {locate === 'found' && (
          <div data-testid="gp-located"><Alert tone="success" title={t('gp.locatedTitle')}>{t('gp.located')}</Alert></div>
        )}
        {locate && locate !== 'busy' && locate !== 'found' && (
          <div data-testid="gp-locate-error" data-why={locate}><Alert tone="warning" title={t('gp.locateNotUsed')}>{t(LOCATE_WORDS[locate])}</Alert></div>
        )}
      </div>
      <Card>
        <div className="space-y-4">
          <div>
            <h2 className="sh-group-title">{t('gp.coordsTitle')}</h2>
            <p className="sh-num text-body text-ink" data-testid="gp-coords">{words ? t('gp.coords', words) : '…'}</p>
          </div>
          <TextField label={t('gp.label')} help={t('gp.labelHelp')} value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} data-testid="gp-label" />
          {outside && !result && <Alert tone="warning" title={t('gp.notSaved')}>{t('gp.outside')}</Alert>}
          {result && (
            <div data-testid={result.tone === 'success' ? 'gp-saved' : 'gp-error'}>
              <Alert tone={result.tone} title={result.tone === 'success' ? t('gp.savedTitle') : t('gp.notSaved')}>{result.text}</Alert>
            </div>
          )}
          <Button full icon={Save} busy={busy} disabled={!centre} onClick={() => void save()} data-testid="gp-save">{t('gp.save')}</Button>
          <Button full variant="secondary" onClick={cancel} data-testid="gp-cancel">{t('gp.cancel')}</Button>
        </div>
      </Card>
    </div>
  );
}

/** A spot well inside the school's parish (from the bundled borders), for a school with no pin yet. */
function parishMiddle(parishes: Record<string, [number, number][]> | null, parish: string): LL {
  const ring = parishes?.[PARISH_CODE[parish] ?? ''];
  const at = ring ? insidePoint(ring) : null;
  return at ? [at[1], at[0]] : JAMAICA_MIDDLE;
}

function GatePinMap({ start, parish, schoolName, onMove, onDrag, api }:
  { start: LL | null; parish: string; schoolName: string; onMove: (ll: LL) => void; onDrag: () => void; api: { current: MapApi | null } }) {
  const host = useRef<HTMLDivElement>(null);
  const labelCanvas = useRef<HTMLCanvasElement>(null);
  const moveRef = useRef(onMove);
  moveRef.current = onMove;
  const dragRef = useRef(onDrag);
  dragRef.current = onDrag;
  const [ready, setReady] = useState(false);
  const [noMap, setNoMap] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let map: MlMap | null = null;
    (async () => {
      try {
        const code = PARISH_CODE[parish];
        const [useTiles, geo] = await Promise.all([
          tilesReachable(),
          fetch('/map/jm-geo.json').then((r) => (r.ok ? r.json() as Promise<{ coast: [number, number][]; parishes: Record<string, [number, number][]> }> : null)).catch(() => null),
        ]);
        const begin = start ?? parishMiddle(geo?.parishes ?? null, parish);
        // Tell the screen where the pin starts, even before the map can draw.
        if (!cancelled) moveRef.current(begin);
        let offline: OfflineData | null = null;
        // The bundled map draws street and parish names on its own layer (as on the Live Map).
        let labels: Label[] = [];
        let parishNames: ParishLabel[] = [];
        if (!useTiles && geo) {
          const [roads, named] = await Promise.all([
            code ? fetch(`/map/roads-${code}.json`).then((r) => r.json() as Promise<OfflineData['roads']>).catch(() => []) : Promise.resolve([]),
            code ? fetch(`/map/labels-${code}.json`).then((r) => r.json() as Promise<Label[]>).catch(() => []) : Promise.resolve([]),
          ]);
          offline = { coast: geo.coast, parishes: geo.parishes, roads };
          labels = named;
          parishNames = parishLabelPoints(geo.parishes).features.map((f) => [f.properties.name, f.geometry.coordinates[1]!, f.geometry.coordinates[0]!]);
        }
        const [ml, workerUrl] = await Promise.all([
          import('maplibre-gl'),
          import('maplibre-gl/dist/maplibre-gl-worker.mjs?url').then((m) => m.default as string),
        ]);
        if (cancelled || !host.current) return;
        ml.setWorkerUrl(workerUrl);
        const [[w, s], [e, n]] = PAN_BOX;
        map = new ml.Map({
          container: host.current, style: offline ? offlineStyle(palette(), offline) : onlineStyle(palette()),
          center: [begin[1], begin[0]], zoom: start ? 17 : 10, attributionControl: false, minZoom: 7, maxZoom: 19,
          dragRotate: false, pitchWithRotate: false, touchPitch: false, fadeDuration: 0,
          canvasContextAttributes: { preserveDrawingBuffer: !!(window as { __shKeepDrawing?: boolean }).__shKeepDrawing },
          transformConstrain: (ll, z) => ({
            center: new ml.LngLat(Math.min(e, Math.max(w, ll.lng)), Math.min(n, Math.max(s, ll.lat))),
            zoom: Math.min(19, Math.max(7, z)),
          }),
        });
        map.touchZoomRotate.disableRotation();
        map.on('error', () => { /* a tile that fails is skipped */ });
        if (offline) map.on('render', () => { if (map && labelCanvas.current) drawLabels(map, labelCanvas.current, labels, parishNames, 0); });
        map.on('move', () => {
          const c = map?.getCenter();
          if (c) moveRef.current([Number(c.lat.toFixed(6)), Number(c.lng.toFixed(6))]);
        });
        map.on('dragstart', () => dragRef.current());
        // "Use my location": close in on the admin's position (at once with Reduce Motion).
        const m = map;
        api.current = {
          moveTo: (ll) => {
            const to = { center: [ll[1], ll[0]] as [number, number], zoom: Math.max(m.getZoom(), 18) };
            if (prefersReducedMotion()) m.jumpTo(to);
            else m.easeTo({ ...to, duration: 600 });
          },
        };
        map.once('load', () => { if (!cancelled) setReady(true); });
        (window as { __shGatePinMap?: MlMap }).__shGatePinMap = map; // for the browser tests
      } catch {
        if (!cancelled) setNoMap(true);
      }
    })();
    return () => {
      cancelled = true;
      api.current = null;
      map?.remove();
      delete (window as { __shGatePinMap?: MlMap }).__shGatePinMap;
    };
    // The map is made once per school.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="sh-gp-map" data-gp-map="" data-ready={ready ? '' : undefined}>
      <div ref={host} className="sh-gp-canvas" role="region" aria-label={t('gp.mapLabel')} />
      <canvas ref={labelCanvas} className="sh-lm-labels" aria-hidden="true" />
      {/* The pin stays in the middle; its point is the exact spot that is saved. */}
      <div className="sh-gp-pin" role="img" aria-label={t('gp.pinLabel')} data-testid="gp-pin">
        <span className="sh-lm-label">{schoolName}</span>
        <span className="sh-lm-crest"><SchoolGlyph size={22} /></span>
        <span className="sh-gp-stem" aria-hidden="true" />
      </div>
      <span className="sh-gp-dot" aria-hidden="true" />
      {noMap && <p className="sh-gp-note" role="status">{t('gp.mapUnavailable')}</p>}
    </div>
  );
}
