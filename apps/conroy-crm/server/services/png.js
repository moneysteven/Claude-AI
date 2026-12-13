// The PNG reader, resizer and writer for logos (PHASE-1-BRIEF.md §7.8; ARCHITECTURE.md §4.2; THREAT-MODEL T28).
// The browser sends one PNG it drew from the owner's file; this module trusts nothing in it:
//   readPng(buf)        the 8-byte signature; IHDR first (13 bytes); width and height 1–1024; bit depth 8; colour
//                       type 2 (RGB) or 6 (RGBA); no interlace; every chunk's CRC; only IHDR, PLTE, tRNS, IDAT and IEND
//                       are read (anything else is dropped, and so is anything after IEND); the image data inflated
//                       with an output cap of exactly height × (1 + width × 4) bytes, so a decompression bomb stops at
//                       the cap; the inflated size must be exactly what the header promises; then unfiltered.
//                       → { width, height, rgba } (straight alpha, 4 bytes a pixel)
//   fitSquare(...)      a size × size square: kept in proportion, centred, transparent edges (box filter in
//                       premultiplied alpha, so edges get no dark fringe; the same size copies pixels exactly)
//   encodePng(...)      a fresh PNG with IHDR, IDAT and IEND only (8-bit RGBA)
//   logoSet(buf)        readPng, then the five squares the brand routes serve: 512, 192, 180, 64 and 32 px
import { inflate, deflate, crc32 } from 'node:zlib';
import { promisify } from 'node:util';

const inflateAsync = promisify(inflate);
const deflateAsync = promisify(deflate);

export const MAX_SIDE = 1024;
export const LOGO_SIZES = Object.freeze([512, 192, 180, 64, 32]);
export const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const READ = new Set(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND']);

// Why a picture was refused, in plain words for the page (the code stays out of the message).
export const PNG_PROBLEMS = Object.freeze({
  not_png: "This isn't a picture we can use. Please choose a PNG, JPG or SVG picture.",
  broken: 'This picture seems to be damaged. Please choose another one.',
  too_big: 'This picture is too large. Please choose one up to 1024 × 1024 pixels.',
  format: 'This kind of PNG is not supported. Please save it as an ordinary PNG or JPG and try again.',
});

export class PngError extends Error {
  constructor(reason, detail = '') {
    super(`${reason}${detail ? `: ${detail}` : ''}`);
    this.name = 'PngError';
    this.reason = reason;
    this.publicMessage = PNG_PROBLEMS[reason] || PNG_PROBLEMS.broken;
  }
}

function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])) >>> 0, 0);
  return Buffer.concat([head, data, crc]);
}

// → [{ type, data }] for every chunk up to and including IEND, after the CRC check. Exported for the tests.
export function chunks(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < SIGNATURE.length + 12 || !buf.subarray(0, 8).equals(SIGNATURE)) {
    throw new PngError('not_png', 'signature');
  }
  const out = [];
  let off = 8;
  while (off < buf.length) {
    if (off + 12 > buf.length) throw new PngError('broken', 'truncated chunk');
    const len = buf.readUInt32BE(off);
    if (len > 0x7fffffff || off + 12 + len > buf.length) throw new PngError('broken', 'chunk length');
    const type = buf.toString('latin1', off + 4, off + 8);
    if (!/^[A-Za-z]{4}$/.test(type)) throw new PngError('broken', 'chunk type');
    const want = buf.readUInt32BE(off + 8 + len);
    if ((crc32(buf.subarray(off + 4, off + 8 + len)) >>> 0) !== want) throw new PngError('broken', `CRC of ${type}`);
    out.push({ type, data: buf.subarray(off + 8, off + 8 + len) });
    off += 12 + len;
    if (type === 'IEND') return out;   // anything after IEND (a polyglot's HTML, say) is never looked at
  }
  throw new PngError('broken', 'no IEND');
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

function unfilter(raw, width, height, bpp) {
  const stride = width * bpp;
  const out = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const type = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    const prev = dst - stride;
    for (let x = 0; x < stride; x++) {
      const v = raw[src + x];
      const left = x >= bpp ? out[dst + x - bpp] : 0;
      const up = y > 0 ? out[prev + x] : 0;
      const upLeft = y > 0 && x >= bpp ? out[prev + x - bpp] : 0;
      let r;
      switch (type) {
        case 0: r = v; break;
        case 1: r = v + left; break;
        case 2: r = v + up; break;
        case 3: r = v + ((left + up) >> 1); break;
        case 4: r = v + paeth(left, up, upLeft); break;
        default: throw new PngError('broken', `filter type ${type}`);
      }
      out[dst + x] = r & 0xff;
    }
  }
  return out;
}

export async function readPng(buf, { maxSide = MAX_SIDE } = {}) {
  const list = chunks(buf);
  if (list[0]?.type !== 'IHDR') throw new PngError('broken', 'IHDR is not first');
  let ihdr = null;
  let trns = null;
  const idat = [];
  for (const c of list) {
    if (!READ.has(c.type)) continue;   // ancillary and unknown chunks are dropped, never read
    if (c.type === 'IHDR') {
      if (ihdr) throw new PngError('broken', 'two IHDR chunks');
      if (c.data.length !== 13) throw new PngError('broken', 'IHDR length');
      ihdr = {
        width: c.data.readUInt32BE(0), height: c.data.readUInt32BE(4), depth: c.data[8], colour: c.data[9],
        compression: c.data[10], filter: c.data[11], interlace: c.data[12],
      };
      if (ihdr.width < 1 || ihdr.height < 1 || ihdr.width > maxSide || ihdr.height > maxSide) {
        throw new PngError('too_big', `${ihdr.width}x${ihdr.height}`);
      }
      if (ihdr.depth !== 8 || (ihdr.colour !== 2 && ihdr.colour !== 6)) throw new PngError('format', `depth ${ihdr.depth}, colour type ${ihdr.colour}`);
      if (ihdr.compression !== 0 || ihdr.filter !== 0) throw new PngError('broken', 'compression or filter method');
      if (ihdr.interlace !== 0) throw new PngError('format', 'interlaced');
    } else if (c.type === 'tRNS') {
      // For RGB: one colour that is transparent (three 16-bit samples). RGBA images carry their own alpha.
      if (ihdr.colour === 2 && c.data.length === 6) trns = [c.data.readUInt16BE(0), c.data.readUInt16BE(2), c.data.readUInt16BE(4)];
    } else if (c.type === 'IDAT') {
      idat.push(c.data);
    }
  }
  if (!idat.length) throw new PngError('broken', 'no image data');
  const { width, height, colour } = ihdr;
  const bpp = colour === 6 ? 4 : 3;
  const expected = height * (1 + width * bpp);
  const cap = height * (1 + width * 4);
  let raw;
  try {
    raw = await inflateAsync(Buffer.concat(idat), { maxOutputLength: cap });
  } catch (e) {
    if (e?.code === 'ERR_BUFFER_TOO_LARGE') throw new PngError('broken', 'image data larger than its size');
    throw new PngError('broken', 'image data');
  }
  if (raw.length !== expected) throw new PngError('broken', `image data is ${raw.length} bytes, expected ${expected}`);
  const pixels = unfilter(raw, width, height, bpp);
  if (bpp === 4) return { width, height, rgba: pixels };
  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0, j = 0; i < pixels.length; i += 3, j += 4) {
    rgba[j] = pixels[i]; rgba[j + 1] = pixels[i + 1]; rgba[j + 2] = pixels[i + 2];
    rgba[j + 3] = trns && pixels[i] === trns[0] && pixels[i + 1] === trns[1] && pixels[i + 2] === trns[2] ? 0 : 255;
  }
  return { width, height, rgba };
}

// For each destination index: the source indexes it covers and how much of each (they sum to 1).
function weights(src, dst) {
  const out = [];
  const scale = src / dst;
  for (let i = 0; i < dst; i++) {
    const start = i * scale, end = (i + 1) * scale;
    const list = [];
    for (let s = Math.floor(start); s < Math.min(Math.ceil(end), src); s++) {
      const w = Math.min(end, s + 1) - Math.max(start, s);
      if (w > 0) list.push([s, w / scale]);
    }
    out.push(list);
  }
  return out;
}

// rgba (w × h) → (dw × dh), box filter in premultiplied alpha.
export function resize(rgba, w, h, dw, dh) {
  if (dw === w && dh === h) return Buffer.from(rgba);
  const pre = new Float32Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const a = rgba[i * 4 + 3] / 255;
    pre[i * 4] = rgba[i * 4] * a; pre[i * 4 + 1] = rgba[i * 4 + 1] * a; pre[i * 4 + 2] = rgba[i * 4 + 2] * a; pre[i * 4 + 3] = rgba[i * 4 + 3];
  }
  const wx = weights(w, dw);
  const wy = weights(h, dh);
  const mid = new Float32Array(dw * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < dw; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (const [s, f] of wx[x]) { const k = (y * w + s) * 4; r += pre[k] * f; g += pre[k + 1] * f; b += pre[k + 2] * f; a += pre[k + 3] * f; }
      const o = (y * dw + x) * 4;
      mid[o] = r; mid[o + 1] = g; mid[o + 2] = b; mid[o + 3] = a;
    }
  }
  const out = Buffer.alloc(dw * dh * 4);
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (const [s, f] of wy[y]) { const k = (s * dw + x) * 4; r += mid[k] * f; g += mid[k + 1] * f; b += mid[k + 2] * f; a += mid[k + 3] * f; }
      const o = (y * dw + x) * 4;
      if (a > 0) {
        const m = 255 / a;
        out[o] = Math.min(255, Math.round(r * m)); out[o + 1] = Math.min(255, Math.round(g * m)); out[o + 2] = Math.min(255, Math.round(b * m));
      }
      out[o + 3] = Math.min(255, Math.round(a));
    }
  }
  return out;
}

export function fitSquare(rgba, w, h, size) {
  const scale = size / Math.max(w, h);
  const dw = Math.max(1, Math.min(size, Math.round(w * scale)));
  const dh = Math.max(1, Math.min(size, Math.round(h * scale)));
  const inner = resize(rgba, w, h, dw, dh);
  if (dw === size && dh === size) return inner;
  const out = Buffer.alloc(size * size * 4);   // transparent
  const ox = Math.floor((size - dw) / 2), oy = Math.floor((size - dh) / 2);
  for (let y = 0; y < dh; y++) inner.copy(out, ((oy + y) * size + ox) * 4, y * dw * 4, (y + 1) * dw * 4);
  return out;
}

// Each row gets the filter that leaves the smallest sum of bytes (the usual heuristic): smaller files.
function filterRows(rgba, w, h) {
  const stride = w * 4;
  const out = Buffer.alloc(h * (stride + 1));
  const cand = Array.from({ length: 5 }, () => Buffer.alloc(stride));
  for (let y = 0; y < h; y++) {
    const row = y * stride;
    let best = 0, bestSum = Infinity;
    for (let f = 0; f < 5; f++) {
      const c = cand[f];
      let sum = 0;
      for (let x = 0; x < stride; x++) {
        const v = rgba[row + x];
        const left = x >= 4 ? rgba[row + x - 4] : 0;
        const up = y > 0 ? rgba[row - stride + x] : 0;
        const upLeft = y > 0 && x >= 4 ? rgba[row - stride + x - 4] : 0;
        const p = f === 0 ? v : f === 1 ? v - left : f === 2 ? v - up : f === 3 ? v - ((left + up) >> 1) : v - paeth(left, up, upLeft);
        c[x] = p & 0xff;
        sum += c[x] < 128 ? c[x] : 256 - c[x];
        if (sum >= bestSum) break;
      }
      if (sum < bestSum) { bestSum = sum; best = f; }
    }
    // Recompute the winner in full (the loop above may have stopped it early).
    const c = cand[best];
    for (let x = 0; x < stride; x++) {
      const v = rgba[row + x];
      const left = x >= 4 ? rgba[row + x - 4] : 0;
      const up = y > 0 ? rgba[row - stride + x] : 0;
      const upLeft = y > 0 && x >= 4 ? rgba[row - stride + x - 4] : 0;
      const p = best === 0 ? v : best === 1 ? v - left : best === 2 ? v - up : best === 3 ? v - ((left + up) >> 1) : v - paeth(left, up, upLeft);
      c[x] = p & 0xff;
    }
    out[y * (stride + 1)] = best;
    c.copy(out, y * (stride + 1) + 1);
  }
  return out;
}

export async function encodePng(rgba, w, h, { level = 9, filter = true } = {}) {
  if (rgba.length !== w * h * 4) throw new Error('encodePng: wrong pixel count');
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  let raw;
  if (filter) raw = filterRows(rgba, w, h);
  else {
    raw = Buffer.alloc(h * (w * 4 + 1));
    for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const idat = await deflateAsync(raw, { level });
  return Buffer.concat([SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// → { width, height, sizes: Map(size → { png, rgba }) }. The 512 px square is made from the picture; the smaller ones
// from that square (the same geometry, a quarter of the work).
export async function logoSet(buf) {
  const img = await readPng(buf);
  const sizes = new Map();
  const top = LOGO_SIZES[0];
  const big = fitSquare(img.rgba, img.width, img.height, top);
  for (const size of LOGO_SIZES) {
    const rgba = size === top ? big : resize(big, top, top, size, size);
    sizes.set(size, { png: await encodePng(rgba, size, size), rgba });
  }
  return { width: img.width, height: img.height, sizes };
}
