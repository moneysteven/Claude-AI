// upload › checks on uploaded files (Deno). The same checks run in the
// `upload` Edge Function; scripts/api-step3-test.mjs also sends real files
// through the served function.
import { assert, assertEquals, assertRejects } from 'jsr:@std/assert@1.0.13';
import pngEncode from 'npm:@jsquash/png@3.1.1/encode.js';
import { PDFDocument, PDFName, PDFString } from 'npm:pdf-lib@1.17.1';
import { imageSize, reencodeImage, Refused, scanPdf, sniff } from '../_shared/filecheck.ts';

const enc = (s: string) => new TextEncoder().encode(s);
const concat = (a: Uint8Array, b: Uint8Array) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
const has = (b: Uint8Array, s: string) => new TextDecoder('latin1').decode(b).includes(s);

async function png(w: number, h: number): Promise<Uint8Array> {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < data.length; i += 4) data.set([0x2e, 0x7d, 0x32, 0xff], i);
  return new Uint8Array(await pngEncode({ data, width: w, height: h, colorSpace: 'srgb' } as ImageData));
}

async function pdfWith(extra?: (doc: PDFDocument) => void | Promise<void>): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.addPage().drawText('Homework: fractions');
  if (extra) await extra(doc);
  return await doc.save({ useObjectStreams: true });
}

Deno.test('upload › wrong magic bytes refused', async () => {
  // A program renamed to .png, and text claiming to be an image.
  assertEquals(sniff(enc('MZ\x90\x00 this is an exe')), 'unknown');
  assertEquals(sniff(enc('GIF89a....')), 'unknown');
  assertEquals(sniff(enc('hello, I am an image/png, trust me')), 'unknown');
  await assertRejects(() => reencodeImage(enc('MZ\x90\x00'), sniff(enc('MZ\x90\x00')), 'jpeg'), Refused, 'wrong_type');
  // A real PNG is recognised by its bytes whatever it is called.
  assertEquals(sniff(await png(4, 4)), 'png');
  assertEquals(sniff(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10])), 'jpeg');
  assertEquals(sniff(await pdfWith()), 'pdf');
});

Deno.test('upload › svg crest refused', () => {
  assertEquals(sniff(enc('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')), 'svg');
  assertEquals(sniff(enc('﻿  \n<?xml version="1.0"?><svg/>')), 'svg');
  assertEquals(sniff(enc('<!-- crest --><svg>')), 'svg');
  assertEquals(sniff(enc('<html><body>not a picture</body></html>')), 'svg');
});

Deno.test('upload › pdf with javascript refused', async () => {
  const bytes = await pdfWith((doc) => {
    const js = doc.context.obj({ Type: 'Action', S: 'JavaScript', JS: PDFString.of('app.alert("hi")') });
    doc.catalog.set(PDFName.of('OpenAction'), doc.context.register(js));
  });
  // The action sits inside a compressed object stream: a plain text search misses it.
  assert(!has(bytes, '/JavaScript'), 'not visible to a plain text search');
  const found = await scanPdf(bytes);
  assert(found.includes('JavaScript') && found.includes('JS') && found.includes('OpenAction'), found.join(','));
});

Deno.test('upload › pdf with embedded file refused', async () => {
  const bytes = await pdfWith(async (doc) => {
    await doc.attach(enc('MZ hidden program'), 'invoice.exe', { mimeType: 'application/octet-stream' });
  });
  const found = await scanPdf(bytes);
  assert(found.includes('EmbeddedFile') || found.includes('EmbeddedFiles'), found.join(','));
});

Deno.test('upload: the other kinds of active content are found too', async () => {
  for (const key of ['Launch', 'AA', 'RichMedia', 'XFA']) {
    const bytes = await pdfWith((doc) => { doc.catalog.set(PDFName.of(key), doc.context.obj({ S: 'Launch' })); });
    assert((await scanPdf(bytes)).includes(key), key);
  }
  // A name written with #xx escapes (/J#53 is /JS) in an uncompressed file.
  const raw = await pdfWith();
  const sneaky = concat(raw, enc('\n99 0 obj << /S /JavaScript /J#53 (app.alert(1)) >> endobj\n'));
  const found = await scanPdf(sneaky);
  assert(found.includes('JS'), found.join(','));
});

Deno.test('upload: a clean PDF passes; a damaged or locked one is refused', async () => {
  assertEquals(await scanPdf(await pdfWith()), []);
  await assertRejects(() => scanPdf(enc('%PDF-1.7\nthis is not really a pdf')), Refused);
  await assertRejects(() => scanPdf(concat(enc('%PDF-1.4\n1 0 obj << /Filter /Standard /V 2 >> endobj\ntrailer << /Encrypt 1 0 R /Root 2 0 R >>\n'), new Uint8Array(10))), Refused);
});

Deno.test('upload › image re-encoded', async () => {
  // Something hidden after the end of a real picture does not survive.
  const input = concat(await png(64, 48), enc('<script>alert("hidden")</script>'));
  const out = await reencodeImage(input, sniff(input), 'png');
  assertEquals(sniff(out.bytes), 'png');
  assertEquals([out.width, out.height], [64, 48]);
  assert(!has(out.bytes, '<script>'), 'the hidden part is gone');
  const jpeg = await reencodeImage(input, 'png', 'jpeg');
  assertEquals(sniff(jpeg.bytes), 'jpeg');
  assertEquals(imageSize(jpeg.bytes, 'jpeg'), { width: 64, height: 48 });
  // A crest is made no bigger than it needs to be.
  const big = await reencodeImage(await png(1200, 1000), 'png', 'png', 512);
  assertEquals([big.width, big.height], [512, 427]);
});

Deno.test('upload › oversized image refused', async () => {
  // Over 2 megapixels (2001 x 1000), refused from the header before decoding.
  const wide = await png(2001, 1000);
  await assertRejects(() => reencodeImage(wide, 'png', 'jpeg'), Refused, 'too_large');
  // A small file whose header claims a huge picture (a "decompression bomb").
  const bomb = await png(8, 8);
  new DataView(bomb.buffer).setUint32(16, 50000); new DataView(bomb.buffer).setUint32(20, 50000);
  await assertRejects(() => reencodeImage(bomb, 'png', 'jpeg'), Refused, 'too_large');
  // Over 2 MB of bytes.
  const heavy = concat(await png(10, 10), new Uint8Array(2 * 1024 * 1024));
  await assertRejects(() => reencodeImage(heavy, 'png', 'jpeg'), Refused, 'too_large');
  // Exactly at the limit is fine (2000 x 1000), and kept at its size.
  const ok = await reencodeImage(await png(2000, 1000), 'png', 'jpeg');
  assertEquals([ok.width, ok.height], [2000, 1000]);
  assertEquals(sniff(ok.bytes), 'jpeg');
});
