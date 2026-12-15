// ScholarHelm JA - checks on an uploaded file (step 3). Used by the
// `upload` Edge Function; tested in tests/upload.test.ts.
//
// * The kind of file comes from its first bytes, never from its name or
//   the type the browser stated.
// * SVG (and any other markup) is refused everywhere.
// * Images (PNG or JPEG) are decoded and encoded again with pinned WASM
//   codecs (jSquash: the Squoosh app's mozjpeg, PNG and resize codecs,
//   Apache-2.0), at most 2 megapixels and 2 MB. The size in the header
//   is checked before decoding, so a small file that claims to be huge is
//   refused without spending memory on it.
// * PDFs are parsed with a pinned PDF library, which also opens compressed
//   object streams, and refused if any object holds /JavaScript, /JS,
//   /Launch, /OpenAction, /AA, /EmbeddedFile(s), /RichMedia or /XFA. A PDF
//   the library cannot read (or an encrypted one) is refused too.
import jpegDecode, { init as initJpegDecode } from 'npm:@jsquash/jpeg@1.6.0/decode.js';
import jpegEncode, { init as initJpegEncode } from 'npm:@jsquash/jpeg@1.6.0/encode.js';
import pngDecode, { init as initPngDecode } from 'npm:@jsquash/png@3.1.1/decode.js';
import pngEncode, { init as initPngEncode } from 'npm:@jsquash/png@3.1.1/encode.js';
import resize, { initResize } from 'npm:@jsquash/resize@2.1.1';
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, PDFRef, PDFStream } from 'npm:pdf-lib@1.17.1';

export type Kind = 'png' | 'jpeg' | 'pdf' | 'svg' | 'unknown';

export const MAX_PIXELS = 2_000_000;
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const MAX_PDF_BYTES = 5 * 1024 * 1024;

export function sniff(b: Uint8Array): Kind {
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'png';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length >= 5 && new TextDecoder().decode(b.subarray(0, 5)) === '%PDF-') return 'pdf';
  // Markup: skip a byte-order mark and white space; anything starting with
  // "<" (SVG, XML, HTML) is refused, and so is "<svg" anywhere near the start.
  const head = new TextDecoder('utf-8', { fatal: false }).decode(b.subarray(0, 4096)).replace(/^﻿/, '').trimStart();
  if (head.startsWith('<') || /<svg[\s>]/i.test(head)) return 'svg';
  return 'unknown';
}

/** Width and height from the PNG or JPEG header, without decoding. */
export function imageSize(b: Uint8Array, kind: Kind): { width: number; height: number } | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (kind === 'png') {
    if (b.length < 24 || new TextDecoder().decode(b.subarray(12, 16)) !== 'IHDR') return null;
    return { width: v.getUint32(16), height: v.getUint32(20) };
  }
  if (kind === 'jpeg') {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1];
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      const len = v.getUint16(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: v.getUint16(i + 7), height: v.getUint16(i + 5) };
      }
      i += 2 + len;
    }
  }
  return null;
}

export class Refused extends Error {
  constructor(public code: string, public detail?: string) { super(code); }
}

// The codecs load their WASM files from inside their own package. Where
// the package is a local file (the Edge Runtime), read and compile it here;
// otherwise each codec fetches its own file on first use.
async function wasmOf(spec: string, file: string): Promise<WebAssembly.Module | undefined> {
  try {
    const base = import.meta.resolve(spec);
    if (!base.startsWith('file:')) return undefined;
    return await WebAssembly.compile(await Deno.readFile(new URL(file, base)));
  } catch {
    return undefined;
  }
}
let codecsReady: Promise<unknown> | null = null;
function codecs(): Promise<unknown> {
  if (!codecsReady) {
    const jpeg = 'npm:@jsquash/jpeg@1.6.0', png = 'npm:@jsquash/png@3.1.1', rs = 'npm:@jsquash/resize@2.1.1';
    codecsReady = Promise.all([
      wasmOf(jpeg, './codec/dec/mozjpeg_dec.wasm').then((m) => m ? initJpegDecode(m) : undefined),
      wasmOf(jpeg, './codec/enc/mozjpeg_enc.wasm').then((m) => m ? initJpegEncode(m) : undefined),
      wasmOf(png, './codec/pkg/squoosh_png_bg.wasm').then((m) => m ? Promise.all([initPngDecode(m), initPngEncode(m)]) : undefined),
      wasmOf(rs, './lib/resize/pkg/squoosh_resize_bg.wasm').then((m) => m ? initResize(m) : undefined),
    ]);
  }
  return codecsReady;
}

/**
 * Decodes and encodes an image again. `out` is the format to write;
 * `maxSide` shrinks the longer side (a crest needs no more than 512 px;
 * other pictures are already at most 2 megapixels, so they are rarely resized).
 * Only the pixels survive: anything hidden in the file (extra data after
 * the picture, metadata, location) is left behind.
 */
export async function reencodeImage(b: Uint8Array, kind: Kind, out: 'png' | 'jpeg', maxSide = 2048):
  Promise<{ bytes: Uint8Array; width: number; height: number }> {
  if (kind !== 'png' && kind !== 'jpeg') throw new Refused('wrong_type');
  if (b.length > MAX_IMAGE_BYTES) throw new Refused('too_large', 'Images can be at most 2 MB.');
  const size = imageSize(b, kind);
  if (!size || size.width < 1 || size.height < 1) throw new Refused('unreadable');
  if (size.width * size.height > MAX_PIXELS) throw new Refused('too_large', 'Images can be at most 2 megapixels.');
  await codecs();
  let img: ImageData;
  try {
    const copy = b.slice().buffer;
    img = kind === 'png' ? await pngDecode(copy) : await jpegDecode(copy);
  } catch {
    throw new Refused('unreadable');
  }
  if (!img || img.width * img.height > MAX_PIXELS || img.width !== size.width || img.height !== size.height) {
    throw new Refused('unreadable');
  }
  const longest = Math.max(img.width, img.height);
  if (longest > maxSide) {
    const scale = maxSide / longest;
    img = await resize(img, {
      width: Math.max(1, Math.round(img.width * scale)), height: Math.max(1, Math.round(img.height * scale)),
      method: 'triangle', fitMethod: 'stretch', premultiply: true, linearRGB: false,
    });
  }
  const bytes = new Uint8Array(out === 'png' ? await pngEncode(img) : await jpegEncode(img, {
    // Baseline JPEG without the slower mozjpeg passes: about 40% less CPU
    // for a few percent more bytes (measured 2026-12-15, docs/API.md).
    quality: 85, progressive: false, trellis_multipass: false, trellis_opt_zero: false, trellis_opt_table: false, trellis_loops: 1,
  }));
  if (bytes.length > MAX_IMAGE_BYTES) throw new Refused('too_large', 'Images can be at most 2 MB.');
  return { bytes, width: img.width, height: img.height };
}

const ACTIVE = new Set(['JavaScript', 'JS', 'Launch', 'OpenAction', 'AA', 'EmbeddedFile', 'EmbeddedFiles', 'RichMedia', 'XFA']);

function nameText(n: PDFName): string {
  // pdf-lib keeps names as written; undo #xx escapes (/J#53 is /JS).
  return n.asString().replace(/^\//, '').replace(/#([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

/** The active-content names found anywhere in a PDF (empty = safe). Throws Refused when unreadable. */
export async function scanPdf(b: Uint8Array): Promise<string[]> {
  if (b.length > MAX_PDF_BYTES) throw new Refused('too_large', 'PDFs can be at most 5 MB.');
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(b, { ignoreEncryption: false, updateMetadata: false, throwOnInvalidObject: true });
  } catch {
    throw new Refused('pdf_unreadable', 'This PDF cannot be checked (damaged or locked with a password).');
  }
  // pdf-lib is forgiving: a damaged file can load as an empty document, and a
  // locked one loads with its contents unreadable. Neither can be checked.
  let pages = 0;
  try { pages = doc.getPageCount(); } catch { pages = 0; }
  if (doc.isEncrypted || pages === 0 || /\/Encrypt\b/.test(new TextDecoder('latin1').decode(b))) {
    throw new Refused('pdf_unreadable', 'This PDF cannot be checked (damaged or locked with a password).');
  }
  const found = new Set<string>();
  const seen = new Set<unknown>();
  const visit = (o: unknown, depth: number) => {
    if (depth > 64 || o === null || o === undefined || seen.has(o)) return;
    if (o instanceof PDFName) {
      const t = nameText(o);
      if (ACTIVE.has(t)) found.add(t);
      return;
    }
    if (o instanceof PDFRef) return; // every indirect object is visited on its own below
    seen.add(o);
    if (o instanceof PDFDict) {
      for (const [k, v] of o.entries()) { visit(k, depth + 1); visit(v, depth + 1); }
    } else if (o instanceof PDFArray) {
      for (let i = 0; i < o.size(); i++) visit(o.get(i), depth + 1);
    } else if (o instanceof PDFStream || o instanceof PDFRawStream) {
      visit((o as PDFStream).dict, depth + 1);
    }
  };
  for (const [, obj] of doc.context.enumerateIndirectObjects()) visit(obj, 0);
  visit(doc.context.trailerInfo.Root, 0);
  // Belt and braces: names written in the file outside any object the
  // parser kept (for example after a broken cross-reference table).
  const raw = new TextDecoder('latin1').decode(b);
  for (const m of raw.matchAll(/\/([A-Za-z0-9#]{2,20})/g)) {
    const t = m[1].replace(/#([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
    if (ACTIVE.has(t)) found.add(t);
  }
  return [...found].sort();
}
