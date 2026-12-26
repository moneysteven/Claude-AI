// The Bus tab's map (V18, owner, 16 December 2026): "I want it to look more
// like how you have Apple Maps and Google Maps ... with everything still in
// place." The map pictures are still the free OpenStreetMap tiles (no new
// provider, no keys, no new network hosts; see lib/tiles.ts). Only the look
// and the feel change:
// - the tiles are softened in Day and turned dark navy at Night (map.css);
// - each school is a round pin with the school glyph and its name beside it;
// - round glass buttons float on the map: north (the map is always north up),
//   show my school(s), zoom in and out; a scale bar sits top left;
// - drag with a glide when you let go, pinch or double-tap to zoom, the
//   wheel zooms where the pointer is. Reduced motion: no glide, no easing.
// Stage 4 (owner, 26 December 2026): the map opens centred on the person's
// own school at street zoom (16), with the school's name; pinching out goes
// to the parish and then the whole island (zoom 7). Only the school passed
// in is drawn. An approximate pin says "Approximate location".
import { useEffect, useRef, useState } from 'react';
import { LocateFixed, Minus, Plus, School } from 'lucide-react';
import { t } from '../../lib/i18n';
import { prefersReducedMotion } from '../../lib/prefs';
import { fitView, project, TILE, type LatLng, type View } from '../../lib/tiles';
import './map.css';

export type MapPin = LatLng & { id: string; name: string; approx?: boolean };

const MIN_Z = 7; // the whole island fits on a phone at zoom 7
const MAX_Z = 16;
export const STREET_Z = 16; // street names show at this zoom
const NICE = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000];

const reducedMotion = prefersReducedMotion;

/** Metres per screen point at the middle of the view (Web Mercator). */
export function metresPerPoint(v: View): number {
  const n = Math.PI * (1 - (2 * v.cy) / (TILE * 2 ** v.z));
  const lat = Math.atan(Math.sinh(n));
  return (156543.03392 * Math.cos(lat)) / 2 ** v.z;
}

/** The scale bar: the longest round distance that fits in about 90 points. */
export function scaleFor(v: View): { px: number; label: string } {
  const mpp = metresPerPoint(v);
  const m = NICE.filter((x) => x / mpp <= 90).pop() ?? 20;
  return { px: Math.round(m / mpp), label: m >= 1000 ? `${m / 1000} km` : `${m} m` };
}

/** Zoom by dz keeping the point at (px, py) on screen where it is. */
export function zoomAround(v: View, dz: number, px: number, py: number, w: number, h: number): View {
  const z = Math.min(MAX_Z, Math.max(MIN_Z, v.z + dz));
  const f = 2 ** (z - v.z);
  const ax = px - w / 2;
  const ay = py - h / 2;
  return { z, cx: (v.cx + ax) * f - ax, cy: (v.cy + ay) * f - ay };
}

/** The map: drag to move, pinch, wheel, double-tap or the buttons to zoom. Shows the school pins only. */
export default function SchoolMap({ pins }: { pins: MapPin[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 640 });
  const [view, setView] = useState<View | null>(null);
  const [smooth, setSmooth] = useState(false);
  const live = useRef<View | null>(null);
  live.current = view;
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const pinch = useRef<{ d: number } | null>(null);
  const vel = useRef({ x: 0, y: 0, t: 0 });
  const glide = useRef(0);
  const lastWheel = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => { ro.disconnect(); cancelAnimationFrame(glide.current); };
  }, []);

  // The school (or schools) on screen: one school opens at street zoom.
  // The sheet covers the bottom of the screen, so the pins sit a little
  // above the middle.
  function fit(): View {
    const v = fitView(pins, size.w, size.h * 0.6, pins.length === 1 ? STREET_Z : 14, MIN_Z, 64);
    return { ...v, cy: v.cy + size.h * 0.12 };
  }
  useEffect(() => {
    if (view || size.w < 50) return;
    setView(fit());
  }, [size.w, size.h]); // eslint-disable-line react-hooks/exhaustive-deps

  function zoomAt(dz: number, px = size.w / 2, py = size.h / 2) {
    cancelAnimationFrame(glide.current);
    setSmooth(!reducedMotion());
    setView((v) => (v ? zoomAround(v, dz, px, py, size.w, size.h) : v));
  }
  function recentre() {
    cancelAnimationFrame(glide.current);
    setSmooth(!reducedMotion());
    setView(fit());
  }
  const local = (e: { clientX: number; clientY: number }) => {
    const r = ref.current?.getBoundingClientRect();
    return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) };
  };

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
  const scale = view ? scaleFor(view) : null;

  return (
    <div ref={ref} role="group" aria-label={t('bus.mapLabel', { schools: pins.map((p) => p.name).join(t('common.and')) })} data-testid="bus-map"
      className="sh-map sh-map18 absolute inset-0 cursor-grab overflow-hidden"
      onPointerDown={(e) => {
        cancelAnimationFrame(glide.current);
        pointers.current.set(e.pointerId, local(e));
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        if (pointers.current.size === 1) {
          drag.current = { x: e.clientX, y: e.clientY, cx: v.cx, cy: v.cy };
          vel.current = { x: 0, y: 0, t: performance.now() };
        } else if (pointers.current.size === 2) {
          const [a, b] = [...pointers.current.values()];
          if (a && b) pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) };
          drag.current = null;
        }
      }}
      onPointerMove={(e) => {
        if (!pointers.current.has(e.pointerId)) return;
        const prev = pointers.current.get(e.pointerId)!;
        const now = local(e);
        pointers.current.set(e.pointerId, now);
        const cur = live.current;
        if (!cur) return;
        if (pointers.current.size === 2 && pinch.current) {
          // Pinch: one zoom step each time the fingers open or close far enough.
          const [a, b] = [...pointers.current.values()];
          if (!a || !b) return;
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          const r = d / Math.max(1, pinch.current.d);
          if (r > 1.6 || r < 0.62) { zoomAt(r > 1 ? 1 : -1, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch.current = { d }; }
          return;
        }
        const dg = drag.current;
        if (!dg) return;
        const t0 = performance.now();
        const dt = Math.max(1, t0 - vel.current.t);
        vel.current = { x: 0.8 * ((now.x - prev.x) / dt) + 0.2 * vel.current.x, y: 0.8 * ((now.y - prev.y) / dt) + 0.2 * vel.current.y, t: t0 };
        setSmooth(false);
        setView({ ...cur, cx: dg.cx - (e.clientX - dg.x), cy: dg.cy - (e.clientY - dg.y) });
      }}
      onPointerUp={(e) => {
        pointers.current.delete(e.pointerId);
        if (pointers.current.size) { pinch.current = null; drag.current = null; return; }
        const was = drag.current;
        drag.current = null;
        pinch.current = null;
        // Glide after a flick, slowing down like a phone map.
        if (!was || reducedMotion() || performance.now() - vel.current.t > 80) return;
        let vx = vel.current.x;
        let vy = vel.current.y;
        let last = performance.now();
        const step = (now: number) => {
          const dt = now - last;
          last = now;
          setView((c) => (c ? { ...c, cx: c.cx - vx * dt, cy: c.cy - vy * dt } : c));
          const k = Math.pow(0.94, dt / 16);
          vx *= k; vy *= k;
          if (Math.hypot(vx, vy) > 0.02) glide.current = requestAnimationFrame(step);
        };
        if (Math.hypot(vx, vy) > 0.05) glide.current = requestAnimationFrame(step);
      }}
      onPointerCancel={(e) => { pointers.current.delete(e.pointerId); drag.current = null; pinch.current = null; }}
      onDoubleClick={(e) => { const p = local(e); zoomAt(1, p.x, p.y); }}
      onWheel={(e) => {
        const now = performance.now();
        if (now - lastWheel.current < 220) return;
        lastWheel.current = now;
        const p = local(e);
        zoomAt(e.deltaY < 0 ? 1 : -1, p.x, p.y);
      }}
    >
      <div className={`absolute left-0 top-0 ${smooth ? 'sh-map-glide' : ''}`} style={{ transform: `translate3d(${-ox}px, ${-oy}px, 0)` }}>
        {tiles.map((tl) => (
          <img key={tl.key} src={tl.url} alt="" width={TILE} height={TILE} decoding="async" referrerPolicy="origin" draggable={false}
            className="sh-tile absolute max-w-none select-none" style={{ left: tl.x, top: tl.y }}
            onLoad={(e) => e.currentTarget.setAttribute('data-in', '')}
            onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
        ))}
        {view && <span className="sh-m18-wash" style={{ left: ox, top: oy, width: size.w, height: size.h }} aria-hidden="true" />}
        {view && pins.map((p) => {
          const q = project(p, v.z);
          const toLeft = q.x - ox > size.w * 0.62;
          return (
            <span key={p.id} className={`sh-m18-pin ${toLeft ? 'sh-m18-left' : ''}`} style={{ left: q.x, top: q.y }} aria-hidden="true">
              <span className="sh-m18-dot"><School className="size-4" strokeWidth={2.25} /></span>
              <span className="sh-m18-name">{p.name}{p.approx && <small className="sh-m18-approx">{t('bus.approx')}</small>}</span>
            </span>
          );
        })}
      </div>
      {scale && (
        <div className="sh-m18-scale" aria-hidden="true"><i style={{ width: scale.px }} /><span>{scale.label}</span></div>
      )}
      <div className="sh-m18-ctrl absolute right-3 top-[calc(5.5rem+env(safe-area-inset-top))] flex flex-col items-center gap-2.5">
        <span className="sh-m18-north" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path className="sh-m18-needle" d="M12 3 7.5 13h9z" /><path className="sh-m18-tail" d="M12 21l4.5-8h-9z" /></svg>
          <b>N</b>
        </span>
        <button type="button" className="sh-map-btn sh-m18-btn sh-m18-tint" aria-label={pins.length > 1 ? t('bus.showSchools') : t('bus.showSchool')}
          onPointerDown={(e) => e.stopPropagation()} onClick={recentre}><LocateFixed className="size-5" aria-hidden="true" /></button>
        <button type="button" className="sh-map-btn sh-m18-btn" aria-label={t('bus.zoomIn')} onPointerDown={(e) => e.stopPropagation()} onClick={() => zoomAt(1)}><Plus className="size-5" aria-hidden="true" /></button>
        <button type="button" className="sh-map-btn sh-m18-btn" aria-label={t('bus.zoomOut')} onPointerDown={(e) => e.stopPropagation()} onClick={() => zoomAt(-1)}><Minus className="size-5" aria-hidden="true" /></button>
      </div>
    </div>
  );
}
