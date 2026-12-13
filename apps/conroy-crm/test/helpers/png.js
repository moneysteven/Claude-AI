// PNG pictures made in the tests (no outside files): a writer that uses every filter type, and a test pattern.
import { deflateSync, crc32 } from 'node:zlib';
import { SIGNATURE } from '../../server/services/png.js';

export function pngChunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])) >>> 0, 0);
  return Buffer.concat([head, data, crc]);
}

// A test-only writer: row y uses filter type y % 5, so the reader meets all five; colour 2 (RGB) or 6 (RGBA).
export function writePng(px, w, h, { colour = 6, extra = [] } = {}) {
  const bpp = colour === 6 ? 4 : 3;
  const stride = w * bpp;
  const rows = Buffer.alloc(h * (stride + 1));
  const at = (x, y, c) => px[(y * w + x) * 4 + c];
  const sample = (y, i) => (i < 0 || y < 0 ? 0 : at(Math.floor(i / bpp), y, i % bpp));
  for (let y = 0; y < h; y++) {
    const f = y % 5;
    rows[y * (stride + 1)] = f;
    for (let i = 0; i < stride; i++) {
      const v = sample(y, i), a = sample(y, i - bpp), b = sample(y - 1, i), c = sample(y - 1, i - bpp);
      let p;
      if (f === 0) p = 0;
      else if (f === 1) p = a;
      else if (f === 2) p = b;
      else if (f === 3) p = (a + b) >> 1;
      else { const q = a + b - c; const pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      rows[y * (stride + 1) + 1 + i] = (v - p) & 0xff;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = colour;
  const idat = deflateSync(rows);
  // Split the image data over two IDAT chunks, as real encoders often do.
  const cut = Math.floor(idat.length / 2);
  return Buffer.concat([SIGNATURE, pngChunk('IHDR', ihdr), ...extra, pngChunk('IDAT', idat.subarray(0, cut)), pngChunk('IDAT', idat.subarray(cut)), pngChunk('IEND', Buffer.alloc(0))]);
}

export function pattern(w, h, { alpha = true, seed = 1 } = {}) {
  const px = Buffer.alloc(w * h * 4);
  let s = seed;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const i = (y * w + x) * 4;
      px[i] = (x * 7 + (s & 15)) & 255; px[i + 1] = (y * 5) & 255; px[i + 2] = ((x ^ y) + (s >>> 28)) & 255;
      px[i + 3] = alpha ? ((x + y) % 7 === 0 ? 0 : 255 - ((s >>> 24) & 63)) : 255;
    }
  }
  return px;
}

