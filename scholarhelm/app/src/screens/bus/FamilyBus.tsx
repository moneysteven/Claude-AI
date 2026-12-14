// Bus (parents and students). Owner, 14 December 2026 (V12 makeover):
// "Bus = map only for now." There is no live bus until the schools fit
// GPS trackers, so this screen no longer reads the driver's phone. It
// opens the map centred on the family's school (or schools), shows each
// school's pin, and one calm line about live tracking.
// - The pins come from my_school_pins(): the read rules only return the
//   schools the signed-in person belongs to. No other schools' pins are
//   visible to a family (privacy rule from V10), so none are shown.
// - The driver tables and functions are kept for when trackers arrive.
// - Map pictures come from OpenStreetMap's free tile server, which sees the
//   area being looked at (not who is looking). See SECURITY-REVIEW.
//   [Owner to fill in: map tile provider for scale]
import { useEffect, useRef, useState } from 'react';
import { MapPin, Minus, Plus, School } from 'lucide-react';
import { EmptyState, Loadable } from '../../design';
import { fitView, project, TILE, type LatLng, type View } from '../../lib/tiles';
import { useRpc } from '../../lib/useRpc';

export interface SchoolPin {
  school_id: string;
  school_name: string;
  lat: number;
  lng: number;
  label: string | null;
  is_demo_pin: boolean;
}

export const NO_TRACKERS_LINE = "Live bus tracking will appear here once your school's buses have GPS trackers.";

const MIN_Z = 9;
const MAX_Z = 16;

/** The map: drag to move, buttons or wheel to zoom. Shows the school pins only. */
function SchoolMap({ pins }: { pins: (LatLng & { id: string; name: string })[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 640 });
  const [view, setView] = useState<View | null>(null);
  const [smooth, setSmooth] = useState(false);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fit every school once the map knows its size. The sheet covers the
  // bottom of the screen, so the pins sit a little above the middle.
  useEffect(() => {
    if (view || size.w < 50) return;
    const v = fitView(pins, size.w, size.h * 0.6, 14, MIN_Z, 64);
    setView({ ...v, cy: v.cy + size.h * 0.12 });
  }, [size.w, size.h]); // eslint-disable-line react-hooks/exhaustive-deps

  function zoom(dz: number) {
    setSmooth(true);
    setView((v) => {
      if (!v) return v;
      const z = Math.min(MAX_Z, Math.max(MIN_Z, v.z + dz));
      const f = 2 ** (z - v.z);
      return { z, cx: v.cx * f, cy: v.cy * f };
    });
  }

  const v = view ?? { z: 13, cx: 0, cy: 0 };
  const ox = v.cx - size.w / 2;
  const oy = v.cy - size.h / 2;
  const n = 2 ** v.z;
  const tiles = [];
  if (view) {
    const x0 = Math.floor(ox / TILE);
    const x1 = Math.floor((v.cx + size.w / 2) / TILE);
    const y0 = Math.max(0, Math.floor(oy / TILE));
    const y1 = Math.min(n - 1, Math.floor((v.cy + size.h / 2) / TILE));
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const wx = ((tx % n) + n) % n;
        tiles.push({ key: `${v.z}/${tx}/${ty}`, url: `https://tile.openstreetmap.org/${v.z}/${wx}/${ty}.png`, x: tx * TILE, y: ty * TILE });
      }
    }
  }

  return (
    <div ref={ref} role="group" aria-label={`Map showing ${pins.map((p) => p.name).join(' and ')}`} data-testid="bus-map"
      className="sh-map absolute inset-0 cursor-grab overflow-hidden"
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, y: e.clientY, cx: v.cx, cy: v.cy };
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || !view) return;
        setSmooth(false);
        setView({ ...view, cx: d.cx - (e.clientX - d.x), cy: d.cy - (e.clientY - d.y) });
      }}
      onPointerUp={() => { drag.current = null; }}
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
        {view && pins.map((p) => {
          const q = project(p, v.z);
          return (
            <span key={p.id} className="absolute flex -translate-x-1/2 -translate-y-full flex-col items-center" style={{ left: q.x, top: q.y }} aria-hidden="true">
              <span className="sh-map-label mb-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-caption font-semibold">{p.name}</span>
              <MapPin className="size-8 fill-helm text-page" strokeWidth={1.75} />
            </span>
          );
        })}
      </div>
      <div className="absolute right-3 top-[calc(5.5rem+env(safe-area-inset-top))] flex flex-col gap-2">
        <button type="button" className="sh-map-btn" aria-label="Zoom in" onPointerDown={(e) => e.stopPropagation()} onClick={() => zoom(1)}><Plus className="size-5" aria-hidden="true" /></button>
        <button type="button" className="sh-map-btn" aria-label="Zoom out" onPointerDown={(e) => e.stopPropagation()} onClick={() => zoom(-1)}><Minus className="size-5" aria-hidden="true" /></button>
      </div>
    </div>
  );
}

export default function FamilyBus() {
  const pins = useRpc<SchoolPin[]>('my_school_pins');
  return (
    <>
      <h1 id="page-title" tabIndex={-1} className="sr-only">Bus</h1>
      <Loadable state={pins}>
        {(rows) => {
          const list = rows.map((r) => ({ id: r.school_id, name: r.school_name, lat: Number(r.lat), lng: Number(r.lng) }));
          if (list.length === 0) {
            return (
              <EmptyState icon={School} title="No school on the map yet">
                The school office adds the school's location. {NO_TRACKERS_LINE}
              </EmptyState>
            );
          }
          return (
            <div className="sh-fullmap">
              <SchoolMap pins={list} />
              <section aria-label="School bus"
                className="sh-bus-sheet fixed inset-x-3 bottom-[calc(96px+env(safe-area-inset-bottom))] z-20 mx-auto max-w-lg rounded-sheet px-5 py-4 lg:bottom-4">
                <p className="text-caption font-semibold text-ink-600">{list.map((p) => p.name).join(' · ')}</p>
                <p className="mt-1 text-body">{NO_TRACKERS_LINE}</p>
                {rows.some((r) => r.is_demo_pin) && <p className="mt-2 text-caption text-ink-600">The school pin is a demo location, not a real school.</p>}
                <p className="mt-2 text-footnote text-ink-600">Map © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></p>
              </section>
            </div>
          );
        }}
      </Loadable>
    </>
  );
}
