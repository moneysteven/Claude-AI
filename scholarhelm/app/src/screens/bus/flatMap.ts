// The simple map for phones that cannot draw WebGL (owner, 28 December 2026:
// "MapLibre GL JS (or Leaflet fallback if WebGL is unavailable)"). Instead of
// adding Leaflet, this draws the map bundled with the app (coastline, parish
// borders, roads of the school's parish and the parish names) on a plain 2D
// canvas, with drag to pan, pinch or wheel to zoom, kept around Jamaica.
// No tiles and no network: it works on any phone. Colours are the --lm-*
// tokens, so Day and Night follow the phone.
import { JAMAICA_BOUNDS, MAX_ZOOM, MIN_ZOOM, token } from './mapStyle';

export interface FlatData {
  coast: [number, number][];
  parishes: Record<string, [number, number][]>;
  roads: [string, string, number[]][];
  names: [string, number, number][];
}

const TILE = 256;
const [[WEST, SOUTH], [EAST, NORTH]] = JAMAICA_BOUNDS as [[number, number], [number, number]];

/** Web Mercator: longitude and latitude to world pixels at zoom 0. */
export function toWorld(lng: number, lat: number): [number, number] {
  const s = Math.sin((lat * Math.PI) / 180);
  return [((lng + 180) / 360) * TILE, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE];
}
function fromWorld(x: number, y: number): [number, number] {
  const lng = (x / TILE) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / TILE;
  return [lng, (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))];
}

export class FlatMap {
  readonly canvas: HTMLCanvasElement;
  private center: [number, number];
  private zoom: number;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch: number | null = null;
  private frame = 0;
  onRender: (() => void) | null = null;

  constructor(private host: HTMLElement, private data: FlatData, center: [number, number], zoom: number) {
    this.center = center;
    this.zoom = zoom;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'sh-lm-flat';
    this.canvas.tabIndex = 0;
    host.appendChild(this.canvas);
    this.canvas.addEventListener('pointerdown', this.down);
    this.canvas.addEventListener('pointermove', this.move);
    this.canvas.addEventListener('pointerup', this.up);
    this.canvas.addEventListener('pointercancel', this.up);
    this.canvas.addEventListener('wheel', this.wheel, { passive: false });
    window.addEventListener('resize', this.redraw);
    this.redraw();
  }

  getZoom() { return this.zoom; }
  getCenter() { return { lng: this.center[0], lat: this.center[1] }; }
  jumpTo(o: { center?: [number, number]; zoom?: number }) {
    if (o.center) this.center = o.center;
    if (o.zoom != null) this.zoom = o.zoom;
    this.redraw();
  }
  /** Screen position of a longitude and latitude. */
  project([lng, lat]: [number, number]): { x: number; y: number } {
    const k = 2 ** this.zoom, [cx, cy] = toWorld(this.center[0], this.center[1]), [x, y] = toWorld(lng, lat);
    return { x: (x - cx) * k + this.host.clientWidth / 2, y: (y - cy) * k + this.host.clientHeight / 2 };
  }
  remove() {
    cancelAnimationFrame(this.frame);
    window.removeEventListener('resize', this.redraw);
    this.canvas.remove();
  }

  private clamp() {
    this.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.zoom));
    this.center = [Math.max(WEST, Math.min(EAST, this.center[0])), Math.max(SOUTH, Math.min(NORTH, this.center[1]))];
  }
  private panBy(dx: number, dy: number) {
    const k = 2 ** this.zoom, [cx, cy] = toWorld(this.center[0], this.center[1]);
    this.center = fromWorld(cx - dx / k, cy - dy / k);
    this.redraw();
  }
  private down = (e: PointerEvent) => {
    this.canvas.setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.pinch = null;
  };
  private move = (e: PointerEvent) => {
    const was = this.pointers.get(e.pointerId);
    if (!was) return;
    if (this.pointers.size === 1) this.panBy(e.clientX - was.x, e.clientY - was.y);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      if (this.pinch) { this.zoom += Math.log2(d / this.pinch); this.redraw(); }
      this.pinch = d;
    }
  };
  private up = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    this.pinch = null;
  };
  private wheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoom -= e.deltaY / 300;
    this.redraw();
  };
  private redraw = () => {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.draw());
  };

  private draw() {
    this.clamp();
    const dpr = window.devicePixelRatio || 1, w = this.host.clientWidth, h = this.host.clientHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = token('--lm-sea');
    ctx.fillRect(0, 0, w, h);
    const path = (pts: Iterable<[number, number]>) => {
      ctx.beginPath();
      let first = true;
      for (const q of pts) {
        const p = this.project(q);
        if (first) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        first = false;
      }
    };
    path(this.data.coast);
    ctx.fillStyle = token('--lm-land');
    ctx.fill();
    ctx.setLineDash([3, 2]);
    ctx.strokeStyle = token('--lm-border');
    ctx.lineWidth = 1;
    for (const ring of Object.values(this.data.parishes)) { path(ring); ctx.stroke(); }
    ctx.setLineDash([]);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const major = new Set(['motorway', 'trunk', 'primary']);
    const roads = this.data.roads.filter(([cls]) => this.zoom >= 12 || major.has(cls) || (this.zoom >= 10 && cls !== 'minor'));
    const line = (flat: number[]) => {
      const pts: [number, number][] = [];
      for (let i = 0; i + 1 < flat.length; i += 2) pts.push([flat[i]!, flat[i + 1]!]);
      path(pts);
    };
    const base = Math.max(1, (this.zoom - 9) * 1.4);
    for (const [pass, colour] of [[2.2, token('--lm-casing-major')], [1, token('--lm-road')]] as const) {
      ctx.strokeStyle = colour;
      for (const [cls, , flat] of roads) {
        ctx.lineWidth = (major.has(cls) ? base * 1.6 : cls === 'minor' ? base * 0.7 : base) + (pass > 1 ? 2 : 0);
        line(flat);
        ctx.stroke();
      }
    }
    if (this.zoom < 12.5) {
      ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = token('--lm-label-halo');
      ctx.fillStyle = token('--lm-label');
      for (const [name, lat, lng] of this.data.names) {
        const p = this.project([lng, lat]);
        ctx.strokeText(name.toUpperCase(), p.x, p.y);
        ctx.fillText(name.toUpperCase(), p.x, p.y);
      }
    }
    this.onRender?.();
  }
}
