// Helm AI chat, Part 1 (Friday 1 January 2027): "Scan document (edge detection + auto-crop + straighten,
// great for worksheets and notices)". All of it runs on this phone: no service, no key, nothing sent.
//
// How it works, in plain words: the picture is shrunk to about 400 pixels to look for the page. The
// page is the largest bright patch (Otsu's threshold picks "bright" for this picture). Its four corners
// are the patch's extreme points (top-left has the smallest x + y, and so on). If that shape is big
// enough and really four-sided, the full-size picture is straightened onto a flat rectangle with a
// perspective transform, and the levels are stretched so the paper reads white and the ink dark.
// If no page is found, the photo is kept as it was and the person is told.
//
// The maths works on plain pixel arrays, so it is tested without a browser (scan.test.ts).

export interface Pixels { data: Uint8ClampedArray; width: number; height: number }
export interface Pt { x: number; y: number }
export type Quad = [Pt, Pt, Pt, Pt]; // top-left, top-right, bottom-right, bottom-left

/** Luminance 0 to 255 for each pixel. */
export function toGrey(p: Pixels): Uint8Array {
  const g = new Uint8Array(p.width * p.height);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (p.data[j]! * 77 + p.data[j + 1]! * 150 + p.data[j + 2]! * 29) >> 8;
  return g;
}

/** Otsu's threshold: the grey level that best splits the picture into dark and bright. */
export function otsu(grey: Uint8Array): number {
  const hist = new Array<number>(256).fill(0);
  for (const v of grey) hist[v]!++;
  const total = grey.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i]!;
  let sumB = 0, wB = 0, best = 0, at = 127;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]!;
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t]!;
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) { best = between; at = t; }
  }
  return at;
}

/** The largest 4-connected patch of bright pixels, as a mask (1 = in the patch). */
export function largestBright(grey: Uint8Array, w: number, h: number, threshold: number): { mask: Uint8Array; size: number } {
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let bestStart = -1, bestSize = 0;
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || grey[s]! <= threshold) continue;
    let top = 0, size = 0;
    stack[top++] = s; seen[s] = 1;
    while (top) {
      const i = stack[--top]!;
      size++;
      const x = i % w;
      const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w];
      for (const n of nb) if (n >= 0 && n < w * h && !seen[n] && grey[n]! > threshold) { seen[n] = 1; stack[top++] = n; }
    }
    if (size > bestSize) { bestSize = size; bestStart = s; }
  }
  const mask = new Uint8Array(w * h);
  if (bestStart < 0) return { mask, size: 0 };
  let top = 0;
  stack[top++] = bestStart; mask[bestStart] = 1;
  while (top) {
    const i = stack[--top]!;
    const x = i % w;
    const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w];
    for (const n of nb) if (n >= 0 && n < w * h && !mask[n] && grey[n]! > threshold) { mask[n] = 1; stack[top++] = n; }
  }
  return { mask, size: bestSize };
}

/** Area of a four-sided shape (shoelace). */
export function quadArea(q: Quad): number {
  let a = 0;
  for (let i = 0; i < 4; i++) { const p = q[i]!, n = q[(i + 1) % 4]!; a += p.x * n.y - n.x * p.y; }
  return Math.abs(a) / 2;
}

/**
 * Finds the page: its four corners in the picture's own pixels, or null when there is no clear page
 * (too small, the whole picture, or not four-sided enough).
 */
export function findPage(p: Pixels): Quad | null {
  const { width: w, height: h } = p;
  const grey = toGrey(p);
  const { mask, size } = largestBright(grey, w, h, otsu(grey));
  if (size < w * h * 0.15) return null;
  let tl = { x: 0, y: 0, v: Infinity }, br = { x: 0, y: 0, v: -Infinity }, tr = { x: 0, y: 0, v: -Infinity }, bl = { x: 0, y: 0, v: Infinity };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue;
    const s = x + y, d = x - y;
    if (s < tl.v) tl = { x, y, v: s };
    if (s > br.v) br = { x, y, v: s };
    if (d > tr.v) tr = { x, y, v: d };
    if (d < bl.v) bl = { x, y, v: d };
  }
  const q: Quad = [{ x: tl.x, y: tl.y }, { x: tr.x + 1, y: tr.y }, { x: br.x + 1, y: br.y + 1 }, { x: bl.x, y: bl.y + 1 }];
  const area = quadArea(q);
  // The patch must fill most of its own four corners (a real page does), and the corners must not
  // simply be the picture's own corners with nothing to crop.
  if (area < w * h * 0.15 || size < area * 0.8) return null;
  if (area > w * h * 0.97) return null;
  return q;
}

/** The 3 x 3 perspective transform that takes the rectangle 0..W x 0..H onto the four corners. */
export function homography(W: number, H: number, q: Quad): number[] {
  const src = [[0, 0], [W, 0], [W, H], [0, H]] as const;
  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i]!; const { x: u, y: v } = q[i]!;
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  // Gaussian elimination with partial pivoting on the 8 x 9 system.
  for (let c = 0; c < 8; c++) {
    let piv = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[piv]![c]!)) piv = r;
    [A[c], A[piv]] = [A[piv]!, A[c]!];
    const d = A[c]![c]!;
    if (Math.abs(d) < 1e-12) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
    for (let k = c; k < 9; k++) A[c]![k]! /= d;
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r]![c]!;
      if (f) for (let k = c; k < 9; k++) A[r]![k]! -= f * A[c]![k]!;
    }
  }
  return [...A.map((row) => row[8]!), 1];
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** The size of the flat page: the longer of each pair of opposite edges, kept under `max` pixels. */
export function pageSize(q: Quad, max = 1600): { w: number; h: number } {
  let w = Math.max(dist(q[0], q[1]), dist(q[3], q[2]));
  let h = Math.max(dist(q[0], q[3]), dist(q[1], q[2]));
  const k = Math.min(1, max / Math.max(w, h));
  w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
  return { w, h };
}

/** Straightens the page onto a flat W x H picture (bilinear sampling). */
export function warp(src: Pixels, q: Quad, W: number, H: number): Pixels {
  const m = homography(W, H, q);
  const out = new Uint8ClampedArray(W * H * 4);
  const sw = src.width, sh = src.height, s = src.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x + 0.5, Y = y + 0.5;
    const z = m[6]! * X + m[7]! * Y + m[8]!;
    const u = (m[0]! * X + m[1]! * Y + m[2]!) / z - 0.5, v = (m[3]! * X + m[4]! * Y + m[5]!) / z - 0.5;
    const x0 = Math.max(0, Math.min(sw - 1, Math.floor(u))), y0 = Math.max(0, Math.min(sh - 1, Math.floor(v)));
    const x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1);
    const fx = Math.max(0, Math.min(1, u - x0)), fy = Math.max(0, Math.min(1, v - y0));
    const o = (y * W + x) * 4;
    for (let c = 0; c < 3; c++) {
      const a = s[(y0 * sw + x0) * 4 + c]!, b = s[(y0 * sw + x1) * 4 + c]!, cc = s[(y1 * sw + x0) * 4 + c]!, d = s[(y1 * sw + x1) * 4 + c]!;
      out[o + c] = (a * (1 - fx) + b * fx) * (1 - fy) + (cc * (1 - fx) + d * fx) * fy;
    }
    out[o + 3] = 255;
  }
  return { data: out, width: W, height: H };
}

/**
 * Stretches the levels of each colour on its own (2nd to 98th percentile), so paper reads white with no
 * colour cast (a warm lamp or yellowed paper) and ink reads dark.
 */
export function enhance(p: Pixels): Pixels {
  const n = p.width * p.height;
  const lo = [0, 0, 0], hi = [255, 255, 255];
  for (let c = 0; c < 3; c++) {
    const hist = new Array<number>(256).fill(0);
    for (let i = c; i < p.data.length; i += 4) hist[p.data[i]!]!++;
    let acc = 0;
    for (let v = 0; v < 256; v++) { acc += hist[v]!; if (acc >= n * 0.02) { lo[c] = v; break; } }
    acc = 0;
    for (let v = 255; v >= 0; v--) { acc += hist[v]!; if (acc >= n * 0.02) { hi[c] = v; break; } }
  }
  if ([0, 1, 2].every((c) => hi[c]! - lo[c]! < 16)) return p;
  const k = [0, 1, 2].map((c) => (hi[c]! - lo[c]! < 16 ? 1 : 255 / (hi[c]! - lo[c]!)));
  const out = new Uint8ClampedArray(p.data.length);
  for (let i = 0; i < p.data.length; i += 4) {
    for (let c = 0; c < 3; c++) out[i + c] = (p.data[i + c]! - lo[c]!) * k[c]!;
    out[i + 3] = 255;
  }
  return { data: out, width: p.width, height: p.height };
}

/** Moves each corner a little towards the middle, so no sliver of desk is left along the edges. */
export function inset(q: Quad, by = 0.012): Quad {
  const cx = (q[0].x + q[1].x + q[2].x + q[3].x) / 4, cy = (q[0].y + q[1].y + q[2].y + q[3].y) / 4;
  return q.map((c) => ({ x: c.x + (cx - c.x) * by * 2, y: c.y + (cy - c.y) * by * 2 })) as Quad;
}

/** Shrinks a picture (nearest pixel) for finding the page quickly. */
export function shrink(p: Pixels, max: number): { px: Pixels; k: number } {
  const k = Math.min(1, max / Math.max(p.width, p.height));
  if (k === 1) return { px: p, k };
  const w = Math.max(1, Math.round(p.width * k)), h = Math.max(1, Math.round(p.height * k));
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = Math.min(p.width - 1, Math.floor(x / k)), sy = Math.min(p.height - 1, Math.floor(y / k));
    out.set(p.data.subarray((sy * p.width + sx) * 4, (sy * p.width + sx) * 4 + 4), (y * w + x) * 4);
  }
  return { px: { data: out, width: w, height: h }, k };
}

/** The whole scan on pixels: find the page, straighten it, stretch the levels. `found` says if a page was found. */
export function scanPixels(p: Pixels, max = 1600): { px: Pixels; found: boolean } {
  const { px: small, k } = shrink(p, 400);
  const q = findPage(small);
  if (!q) return { px: enhance(p), found: false };
  const full = inset(q.map((c) => ({ x: c.x / k, y: c.y / k })) as Quad);
  const { w, h } = pageSize(full, max);
  return { px: enhance(warp(p, full, w, h)), found: true };
}
