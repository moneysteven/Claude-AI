// Names drawn over the map in the phone's own font, for the offline map
// (no font can be downloaded without signal). The online map draws its own
// names from the tiles (mapStyle.ts), so these are used only offline.
// Moved here from LiveMap.tsx on 28 December 2026 (the real map of Jamaica),
// with the parish names added.
import type { Map as MlMap } from 'maplibre-gl';
import { token } from './mapStyle';

/** A street name from the bundled list: name, lat, lng, angle, rank. */
export type Label = [string, number, number, number, number];
/** A parish name and where it goes: name, lat, lng. */
export type ParishLabel = [string, number, number];

/** Street names at street zoom, parish names when zoomed out. */
export function drawLabels(map: MlMap, canvas: HTMLCanvasElement, labels: Label[], parishes: ParishLabel[] = [], top = 90) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const zoom = map.getZoom();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = token('--lm-label-halo');
  ctx.fillStyle = token('--lm-label');
  ctx.lineWidth = 3;
  if (zoom >= 7.5 && zoom < 12.5 && parishes.length) {
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    ctx.globalAlpha = 0.72;
    for (const [name, lat, lng] of parishes) {
      const p = map.project([lng, lat]);
      if (p.x < 0 || p.x > w || p.y < top || p.y > h - 40) continue;
      const text = name.toUpperCase().split('').join('\u2009');
      ctx.strokeText(text, p.x, p.y);
      ctx.fillText(text, p.x, p.y);
    }
  }
  if (zoom < 15.2) return;
  const b = map.getBounds();
  const taken: [number, number, number, number][] = [];
  ctx.font = '500 11px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
  ctx.globalAlpha = 0.8;
  let n = 0;
  for (const [name, lat, lng, angle] of labels) {
    if (n > 14) break;
    if (lat < b.getSouth() || lat > b.getNorth() || lng < b.getWest() || lng > b.getEast()) continue;
    const p = map.project([lng, lat]);
    if (p.y < top || p.y > h - 40) continue;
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
