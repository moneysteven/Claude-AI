// Parent: the Bus tab is one full-screen map of their child's own bus.
// Owner (9 December 2026): "it only tracks the bus to see how far it is so
// children won't be late. They check the app, see where the bus is, and
// when it reaches the zone they made, the app tells them."
// - The map shows only the child's own bus: no other children, no stops.
// - It asks for the position every 15 seconds while the screen is open.
// - "My zone" is kept only on this phone (never sent to the school).
//   The zone alert works while the app is open; alerts with the app closed
//   need web push. [Owner to fill in: web push provider, if wanted]
// - Map pictures come from OpenStreetMap's free tile server, which sees the
//   area being looked at (not who is looking, nor the child). See
//   SECURITY-REVIEW. [Owner to fill in: map tile provider for scale]
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Bus, Crosshair, LocateFixed, Minus, Plus, X } from 'lucide-react';
import { Button, EmptyState, Loadable } from '../../design';
import { distanceM, distanceText, project, TILE, type LatLng, type View } from '../../lib/tiles';
import { formatTime } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import type { Child } from '../home/FamilyHome';

export interface BusLocation {
  trip_id: string;
  route: string;
  bus: { lat: number; lng: number; accuracy_m: number | null; recorded_at: string } | null;
  stop: { name: string; lat: number | null; lng: number | null };
}

interface Zone { lat: number; lng: number; r: number }

const POLL_MS = 15_000;
const MIN_Z = 11;
const MAX_Z = 16;
// Where the map starts before there is a bus or a stop to show (Kingston).
const START: LatLng = { lat: 18.0179, lng: -76.8099 };

const zoneKey = (id: string) => `sh-bus-zone:${id}`;
export function loadZone(id: string): Zone | null {
  try {
    const z = JSON.parse(localStorage.getItem(zoneKey(id)) ?? 'null') as Zone | null;
    return z && typeof z.lat === 'number' && typeof z.lng === 'number' && typeof z.r === 'number' ? z : null;
  } catch {
    return null;
  }
}
function saveZone(id: string, z: Zone | null) {
  try {
    if (z) localStorage.setItem(zoneKey(id), JSON.stringify(z));
    else localStorage.removeItem(zoneKey(id));
  } catch {
    /* private mode: the zone lasts until the app closes */
  }
}

/** Back from a world pixel to latitude and longitude. */
function unproject(x: number, y: number, z: number): LatLng {
  const scale = TILE * 2 ** z;
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  return { lat: (180 / Math.PI) * Math.atan(Math.sinh(n)), lng };
}

/** Metres per screen pixel at a latitude and zoom. */
function mPerPx(lat: number, z: number): number {
  return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** z;
}

/** The full-screen map: drag to move, buttons or wheel to zoom, tap to place the zone. */
function FullMap({ bus, zone, placing, onPlace, follow, setFollow, label }: {
  bus: LatLng | null; zone: Zone | null; placing: boolean;
  onPlace: (p: LatLng) => void; follow: boolean; setFollow: (f: boolean) => void; label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 640 });
  const [view, setView] = useState<View>(() => {
    const c = project(bus ?? zone ?? START, 14);
    return { z: 14, cx: c.x, cy: c.y };
  });
  const [smooth, setSmooth] = useState(true);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Follow the bus: glide the map to it whenever it moves.
  useEffect(() => {
    if (!follow) return;
    const target = bus ?? zone;
    if (!target) return;
    setSmooth(true);
    setView((v) => {
      const c = project(target, v.z);
      return { ...v, cx: c.x, cy: c.y + size.h * 0.12 }; // a little above centre, clear of the sheet
    });
  }, [follow, bus?.lat, bus?.lng, zone?.lat, zone?.lng, size.h]); // eslint-disable-line react-hooks/exhaustive-deps

  function zoom(dz: number) {
    setSmooth(true);
    setView((v) => {
      const z = Math.min(MAX_Z, Math.max(MIN_Z, v.z + dz));
      const f = 2 ** (z - v.z);
      return { z, cx: v.cx * f, cy: v.cy * f };
    });
  }

  const at = (p: LatLng) => {
    const q = project(p, view.z);
    return { x: q.x - (view.cx - size.w / 2), y: q.y - (view.cy - size.h / 2) };
  };

  // Tiles covering the screen.
  const n = 2 ** view.z;
  const tiles = [];
  const x0 = Math.floor((view.cx - size.w / 2) / TILE);
  const x1 = Math.floor((view.cx + size.w / 2) / TILE);
  const y0 = Math.max(0, Math.floor((view.cy - size.h / 2) / TILE));
  const y1 = Math.min(n - 1, Math.floor((view.cy + size.h / 2) / TILE));
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const wx = ((tx % n) + n) % n;
      tiles.push({ key: `${view.z}/${tx}/${ty}`, url: `https://tile.openstreetmap.org/${view.z}/${wx}/${ty}.png`, x: tx * TILE, y: ty * TILE });
    }
  }
  const ox = view.cx - size.w / 2;
  const oy = view.cy - size.h / 2;
  const busAt = bus ? at(bus) : null;
  const zoneAt = zone ? at(zone) : null;
  const zoneR = zone ? zone.r / mPerPx(zone.lat, view.z) : 0;

  return (
    <div ref={ref} role="group" aria-label={label} data-testid="bus-map"
      className={`sh-map absolute inset-0 overflow-hidden ${placing ? 'cursor-crosshair' : 'cursor-grab'}`}
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, y: e.clientY, cx: view.cx, cy: view.cy, moved: false };
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        if (!d.moved && Math.hypot(dx, dy) < 5) return;
        if (!d.moved) {
          d.moved = true;
          setSmooth(false);
          setFollow(false);
        }
        setView((v) => ({ ...v, cx: d.cx - dx, cy: d.cy - dy }));
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        if (d && !d.moved && placing) {
          const r = ref.current!.getBoundingClientRect();
          onPlace(unproject(ox + (e.clientX - r.left), oy + (e.clientY - r.top), view.z));
        }
      }}
      onPointerCancel={() => { drag.current = null; }}
      onWheel={(e) => zoom(e.deltaY < 0 ? 1 : -1)}
    >
      <div className={`absolute left-0 top-0 ${smooth ? 'sh-map-glide' : ''}`} style={{ transform: `translate3d(${-ox}px, ${-oy}px, 0)` }}>
        {tiles.map((t) => (
          <img key={t.key} src={t.url} alt="" width={TILE} height={TILE} decoding="async" referrerPolicy="origin" draggable={false}
            className="sh-tile absolute max-w-none select-none" style={{ left: t.x, top: t.y }}
            onLoad={(e) => e.currentTarget.setAttribute('data-in', '')}
            onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
        ))}
      </div>
      {zoneAt && (
        <span aria-hidden="true" className="sh-zone absolute rounded-full"
          style={{ left: zoneAt.x - zoneR, top: zoneAt.y - zoneR, width: zoneR * 2, height: zoneR * 2 }} />
      )}
      {busAt && (
        <span className="sh-bus-dot absolute" style={{ transform: `translate3d(${busAt.x}px, ${busAt.y}px, 0)` }} aria-hidden="true">
          <span className="sh-bus-pulse" />
          <span className="relative flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-white bg-helm text-white shadow-dialog">
            <Bus className="size-5" />
          </span>
        </span>
      )}
      <div className="absolute right-3 top-[calc(4.5rem+env(safe-area-inset-top))] flex flex-col gap-2">
        <button type="button" className="sh-map-btn" aria-label="Zoom in" onPointerDown={(e) => e.stopPropagation()} onClick={() => zoom(1)}><Plus className="size-5" aria-hidden="true" /></button>
        <button type="button" className="sh-map-btn" aria-label="Zoom out" onPointerDown={(e) => e.stopPropagation()} onClick={() => zoom(-1)}><Minus className="size-5" aria-hidden="true" /></button>
        <button type="button" className={`sh-map-btn ${follow ? 'text-helm' : ''}`} aria-label="Follow the bus" aria-pressed={follow}
          onPointerDown={(e) => e.stopPropagation()} onClick={() => setFollow(true)}><LocateFixed className="size-5" aria-hidden="true" /></button>
      </div>
    </div>
  );
}

/** One child's bus: map behind, glass sheet in front. */
function ChildBusMap({ child, kids, pick }: { child: Child; kids: Child[]; pick: (id: string) => void }) {
  const [loc, setLoc] = useState<BusLocation | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [zone, setZone] = useState<Zone | null>(() => loadZone(child.id));
  const [placing, setPlacing] = useState(false);
  const [follow, setFollow] = useState(true);
  const [tall, setTall] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const wasInside = useRef<boolean | null>(null);

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.rpc('family_bus_location', { p_student_id: child.id });
    if (e) return setError(friendlyError(e));
    setError(null);
    setNow(Date.now());
    setLoc((data as BusLocation | null) ?? null);
  }, [child.id]);
  useEffect(() => {
    setZone(loadZone(child.id));
    wasInside.current = null;
    void load();
    const t = window.setInterval(() => document.visibilityState === 'visible' && void load(), POLL_MS);
    return () => window.clearInterval(t);
  }, [load, child.id]);

  const bus = loc?.bus ? { lat: Number(loc.bus.lat), lng: Number(loc.bus.lng) } : null;

  // The bus entering the zone: tell the parent once, each time it comes in.
  useEffect(() => {
    if (!bus || !zone) return;
    const inside = distanceM(bus, zone) <= zone.r;
    if (inside && wasInside.current === false) {
      const text = `${child.first_name}'s bus has entered your zone.`;
      setBanner(text);
      try { navigator.vibrate?.([12, 60, 12]); } catch { /* not every phone */ }
      try {
        if ('Notification' in window && Notification.permission === 'granted') new Notification('ScholarHelm JA', { body: text, tag: `zone-${child.id}` });
      } catch { /* some phones only allow it from the installed app */ }
      window.setTimeout(() => setBanner(null), 6000);
    }
    wasInside.current = inside;
  }, [bus?.lat, bus?.lng, zone]); // eslint-disable-line react-hooks/exhaustive-deps

  function place(p: LatLng) {
    const z = { lat: p.lat, lng: p.lng, r: zone?.r ?? 500 };
    setZone(z);
    saveZone(child.id, z);
    wasInside.current = bus ? distanceM(bus, z) <= z.r : null;
  }
  async function startPlacing() {
    setPlacing(true);
    setFollow(false);
    setTall(false);
    try {
      if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
    } catch { /* fine: the in-app banner still shows */ }
  }
  function clearZone() {
    setZone(null);
    saveZone(child.id, null);
    setPlacing(false);
  }

  const ageS = loc?.bus ? Math.max(0, Math.round((now - new Date(loc.bus.recorded_at).getTime()) / 1000)) : 0;
  const away = bus && zone ? distanceM(bus, zone) : null;
  const mins = away != null ? Math.max(1, Math.round(away / 1000 / 25 * 60)) : null; // GUESS: 25 km/h average in town
  const headline = error ? 'Live map not available'
    : loc === undefined ? 'Finding the bus…'
    : loc === null ? 'The bus is not on route'
    : !bus ? 'Waiting for the bus position'
    : away != null ? (away <= zone!.r ? 'In your zone now' : `About ${mins} min from your zone`) : 'The bus is on route';
  const detail = error ? error
    : loc === null ? `The map shows ${child.first_name}'s bus here while it is on route.`
    : loc && !bus ? 'The bus is on route. Its position shows once the driver shares it.'
    : bus && away != null ? `The bus is ${distanceText(away)} from your zone (in a straight line).`
    : 'Set your zone to see how far away it is.';
  const fresh = loc?.bus ? (ageS < 90 ? `Updated ${ageS < 60 ? `${ageS} seconds` : 'about a minute'} ago` : `Last position at ${formatTime(loc.bus.recorded_at)}; the driver may have lost signal`) : '';
  const summary = `${headline}. ${detail}`;

  return (
    <div className="sh-fullmap">
      <FullMap bus={bus} zone={zone} placing={placing} onPlace={place} follow={follow} setFollow={setFollow} label={`Map: ${summary}`} />

      {banner && (
        <div role="alert" className="sh-zone-banner fixed inset-x-3 top-[calc(4rem+env(safe-area-inset-top))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-[20px] p-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-helm text-white"><Bell className="size-5" aria-hidden="true" /></span>
          <span className="flex-1 font-semibold">{banner}</span>
          <button type="button" aria-label="Close" className="p-2" onClick={() => setBanner(null)}><X className="size-5" aria-hidden="true" /></button>
        </div>
      )}

      {placing && (
        <p className="sh-glass-pill fixed inset-x-0 top-[calc(4.25rem+env(safe-area-inset-top))] z-20 mx-auto w-fit rounded-full px-4 py-2 text-subhead font-semibold">
          <Crosshair className="mr-1.5 inline size-4" aria-hidden="true" />Tap the map where your zone should be
        </p>
      )}

      <section aria-label={`${child.first_name}'s bus`} data-tall={tall ? '' : undefined}
        className="sh-bus-sheet fixed inset-x-2 bottom-[calc(92px+env(safe-area-inset-bottom))] z-20 mx-auto max-w-lg rounded-[28px] px-5 pb-4 pt-2 lg:bottom-4">
        <button type="button" className="mx-auto mb-2 block h-5 w-16" aria-label={tall ? 'Show less' : 'Show more'} aria-expanded={tall} onClick={() => setTall((t) => !t)}>
          <span className="mx-auto block h-[5px] w-9 rounded-full bg-ink/25" />
        </button>
        {kids.length > 1 && (
          <div role="tablist" aria-label="Child" className="sh-seg mb-3">
            {kids.map((k) => (
              <button key={k.id} role="tab" type="button" aria-selected={k.id === child.id} onClick={() => pick(k.id)}>{k.first_name}</button>
            ))}
          </div>
        )}
        <p className="text-caption font-semibold uppercase tracking-wide text-ink-600">{child.first_name} · {child.bus!.route}</p>
        <p className="text-[28px] font-bold leading-tight" aria-live="polite">{headline}</p>
        {fresh && !tall && <p className="text-subhead text-ink-600">{fresh}</p>}
        {child.bus!.delay_minutes ? <p className="mt-1 font-semibold text-warn">About {child.bus!.delay_minutes} minutes late</p> : null}
        <div className="sh-expand" data-open={tall ? '' : undefined}>
          <div className="overflow-hidden">
            <div className="space-y-1 pt-2 text-ink-600" hidden={!tall}>
              {detail && <p>{detail}</p>}
              {fresh && <p>{fresh}.</p>}
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {placing ? (
            <>
              <label className="flex flex-1 basis-full items-center gap-3 text-subhead">
                <span className="w-24 shrink-0">Size: {zone ? distanceText(zone.r).replace('about ', '') : '500 m'}</span>
                <input type="range" min={100} max={2000} step={50} value={zone?.r ?? 500} className="flex-1 accent-helm"
                  aria-label="Zone size in metres" disabled={!zone}
                  onChange={(e) => { const z = { ...(zone as Zone), r: Number(e.target.value) }; setZone(z); saveZone(child.id, z); }} />
              </label>
              <Button onClick={() => { setPlacing(false); setFollow(true); }} disabled={!zone}>Done</Button>
              <Button variant="secondary" onClick={() => setPlacing(false)}>Cancel</Button>
            </>
          ) : zone ? (
            <>
              <Button variant="secondary" icon={Crosshair} onClick={() => void startPlacing()}>Change my zone</Button>
              <Button variant="secondary" onClick={clearZone}>Remove zone</Button>
            </>
          ) : (
            <Button icon={Crosshair} onClick={() => void startPlacing()}>Set my zone</Button>
          )}
        </div>
        {zone && !placing && <p className="mt-2 text-caption text-ink-600">You are told when the bus enters your zone, while the app is open. The zone is kept only on this phone.</p>}
        <p className="mt-2 text-[11px] text-ink-600">Map © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></p>
      </section>
    </div>
  );
}

export default function FamilyBus() {
  const family = useRpc<{ children: Child[] }>('home_family');
  const [pickId, setPickId] = useState<string | null>(null);
  return (
    <>
      <h1 id="page-title" tabIndex={-1} className="sr-only">Bus</h1>
      <Loadable state={family}>
        {(d) => {
          const riders = d.children.filter((c) => c.bus);
          if (riders.length === 0) {
            return <EmptyState icon={Bus} title={d.children.length ? 'No bus today' : 'No children linked yet'}>{d.children.length ? 'Your children do not ride the school bus.' : undefined}</EmptyState>;
          }
          const child = riders.find((c) => c.id === pickId) ?? riders[0]!;
          return <ChildBusMap key={child.id} child={child} kids={riders} pick={setPickId} />;
        }}
      </Loadable>
    </>
  );
}
