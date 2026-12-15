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
import { Bus, MapPin, Minus, Plus } from 'lucide-react';
import { Loadable } from '../../design';
import { EmptyIllustrated } from '../../design/bold';
import { t } from '../../lib/i18n';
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

export const NO_TRACKERS_LINE = t('bus.noTrackers');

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
    <div ref={ref} role="group" aria-label={t('bus.mapLabel', { schools: pins.map((p) => p.name).join(t('common.and')) })} data-testid="bus-map"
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
              <MapPin className="size-9 fill-accent text-white" strokeWidth={1.75} />
            </span>
          );
        })}
      </div>
      <div className="absolute right-3 top-[calc(5.5rem+env(safe-area-inset-top))] flex flex-col gap-2">
        <button type="button" className="sh-map-btn" aria-label={t('bus.zoomIn')} onPointerDown={(e) => e.stopPropagation()} onClick={() => zoom(1)}><Plus className="size-5" aria-hidden="true" /></button>
        <button type="button" className="sh-map-btn" aria-label={t('bus.zoomOut')} onPointerDown={(e) => e.stopPropagation()} onClick={() => zoom(-1)}><Minus className="size-5" aria-hidden="true" /></button>
      </div>
    </div>
  );
}

export default function FamilyBus() {
  const pins = useRpc<SchoolPin[]>('my_school_pins');
  return (
    <>
      <h1 id="page-title" tabIndex={-1} className="sr-only">{t('bus.title')}</h1>
      <Loadable state={pins}>
        {(rows) => {
          const list = rows.map((r) => ({ id: r.school_id, name: r.school_name, lat: Number(r.lat), lng: Number(r.lng) }));
          if (list.length === 0) {
            return (
              <EmptyIllustrated kind="caught-up" title={t('bus.noSchool')}>{`${t('bus.noSchoolBody')} ${NO_TRACKERS_LINE}`}</EmptyIllustrated>
            );
          }
          return (
            <div className="sh-fullmap">
              <SchoolMap pins={list} />
              <section aria-label={t('bus.sheet')}
                className="sh-bus-sheet fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-20 mx-auto max-w-lg rounded-[24px] px-5 py-4 lg:bottom-4">
                <div className="flex items-center gap-3.5">
                  <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-2xl bg-fill text-ink"><Bus className="size-6" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="sh-display block text-title-sm leading-tight">{t('bus.sheet')}</span>
                    <span className="block truncate text-meta text-ink-600">{list.map((p) => p.name).join(' · ')}</span>
                  </span>
                </div>
                <p className="mt-3 text-body">{NO_TRACKERS_LINE}</p>
                {rows.some((r) => r.is_demo_pin) && <p className="mt-2 text-caption text-ink-600">{t('bus.demoPin')}</p>}
                <p className="mt-2 text-footnote text-ink-600">{t('bus.mapCredit')}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">{t('bus.osm')}</a></p>
              </section>
            </div>
          );
        }}
      </Loadable>
    </>
  );
}
