// upload.* (PHASE-1-BRIEF.md §7.8, §9.1; THREAT-MODEL T28): each hostile file is refused or neutralised, in the browser
// check (public/js/logo-fit.js: first bytes and size) and in the server's reader (server/services/png.js), using the
// fixtures in test/fixtures/ (made by tools/make-logo-fixtures.mjs). upload.svg_never_served and
// upload.response_headers need the real server and live in test/api/upload.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { readPng, logoSet, chunks, PngError, PNG_PROBLEMS, SIGNATURE } from '../../server/services/png.js';
import { sniff, sizeWords, MAX_BYTES } from '../../public/js/logo-fit.js';
import { WORDS } from '../../shared/plain-words.js';
import { writePng, pattern, pngChunk } from '../helpers/png.js';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures');
const fx = (name) => readFileSync(join(dir, name));
const refused = (reason) => (e) => { assert.ok(e instanceof PngError, String(e)); assert.equal(e.reason, reason, e.message); return true; };
const types = (png) => chunks(png).map((c) => c.type);

function ihdr(w, h, { depth = 8, colour = 6, interlace = 0 } = {}) {
  const d = Buffer.alloc(13);
  d.writeUInt32BE(w, 0); d.writeUInt32BE(h, 4); d[8] = depth; d[9] = colour; d[12] = interlace;
  return pngChunk('IHDR', d);
}

test('upload.wrong_magic', async () => {
  // The browser: only PNG, JPEG and SVG by their first bytes, whatever the file is called.
  assert.equal(sniff(fx('logo.png')), 'image/png');
  assert.equal(sniff(fx('logo.jpg')), 'image/jpeg');
  assert.equal(sniff(fx('logo.svg')), 'image/svg+xml');
  assert.equal(sniff(fx('wrong-magic.png')), null, 'a GIF named .png');
  assert.equal(sniff(fx('logo.gif')), null);
  assert.equal(sniff(Buffer.from('<!doctype html><html><body>hello</body></html>')), null, 'an HTML page');
  assert.equal(sniff(Buffer.from('%PDF-1.7 ...')), null);
  assert.equal(sniff(Buffer.from([0x50, 0x4b, 0x03, 0x04])), null, 'a zip');
  assert.equal(sniff(Buffer.from([0x89, 0x50, 0x4e, 0x47])), null, 'half a PNG signature');
  assert.equal(sniff(Buffer.from('﻿  <?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"/>')), 'image/svg+xml');
  assert.equal(sniff(Buffer.from('<svg\u0000>')), null, 'binary is never SVG');
  assert.equal(sniff(new Uint8Array(0)), null);
  // The size: 2 MB on the file chosen; the message rounds up, so an oversize file never reads as "2.0 MB".
  assert.equal(MAX_BYTES, 2 * 1024 * 1024);
  assert.ok(fx('too-big.png').length > MAX_BYTES);
  assert.equal(sizeWords(fx('too-big.png').length), '2.1');
  assert.equal(WORDS.logo.tooBig(sizeWords(fx('too-big.png').length)), 'This file is 2.1 MB. Please choose one under 2 MB.');
  assert.equal(sizeWords(3.35 * 1024 * 1024), '3.4');
  assert.ok(fx('logo.jpg').length <= MAX_BYTES, 'the 1.9 MB photo is allowed');
  assert.equal(WORDS.logo.wrongType, 'Please choose a PNG, JPG or SVG picture.');

  // The server: anything without the PNG signature is refused, including a JPEG or an SVG sent as the PNG.
  for (const name of ['wrong-magic.png', 'logo.gif', 'logo.jpg', 'logo.svg']) {
    await assert.rejects(readPng(fx(name)), refused('not_png'), name);
  }
  await assert.rejects(readPng(Buffer.alloc(0)), refused('not_png'));
  await assert.rejects(readPng(SIGNATURE), refused('not_png'), 'a signature and nothing else');
  assert.equal(new PngError('not_png').publicMessage, PNG_PROBLEMS.not_png);
  assert.ok(!/png_|ihdr|crc|zlib/i.test(Object.values(PNG_PROBLEMS).join(' ')), 'the messages are plain words');
});

test('upload.polyglot_stripped', async () => {
  const poly = fx('polyglot.png');
  assert.ok(poly.includes('<script>'), 'the fixture carries HTML in a text chunk and after IEND');
  const set = await logoSet(poly);
  for (const [size, { png }] of set.sizes) {
    assert.deepEqual(types(png), ['IHDR', 'IDAT', 'IEND'], `${size}: only the image`);
    for (const bad of ['<script', '<html', 'onerror', 'tEXt', 'alert(']) assert.ok(!png.includes(bad), `${size}: no ${bad}`);
    // Nothing after IEND.
    assert.equal(png.subarray(png.length - 12, png.length - 8).readUInt32BE(0), 0);
    assert.equal(png.toString('latin1', png.length - 8, png.length - 4), 'IEND');
  }
  // The picture itself survives (the logo is still the logo).
  const clean = await logoSet(fx('logo.png'));
  assert.deepEqual(set.sizes.get(192).rgba, clean.sizes.get(192).rgba);
});

test('upload.too_large_dimensions', async () => {
  await assert.rejects(readPng(fx('huge-dimensions.png')), refused('too_big'));
  for (const [w, h] of [[1025, 1], [1, 1025], [0, 10], [10, 0], [0x7fffffff, 0x7fffffff]]) {
    const png = Buffer.concat([SIGNATURE, ihdr(w, h), pngChunk('IDAT', deflateSync(Buffer.alloc(8))), pngChunk('IEND', Buffer.alloc(0))]);
    await assert.rejects(readPng(png), refused('too_big'), `${w} × ${h}`);
  }
  // 1024 × 1024 is the largest allowed, and works.
  const big = await readPng(writePng(pattern(1024, 4), 1024, 4));
  assert.equal(big.width, 1024);
  assert.equal(new PngError('too_big').publicMessage, 'This picture is too large. Please choose one up to 1024 × 1024 pixels.');
});

test('upload.zlib_bomb', async () => {
  // 1024 × 1024 in the header; the image data inflates to 256 MB. The output cap (height × (1 + width × 4) bytes)
  // stops it at about 4 MB, quickly.
  const bomb = fx('bomb.png');
  assert.ok(bomb.length < 6 * 1024 * 1024, 'it fits in the upload limit');
  global.gc?.();
  const before = process.memoryUsage();
  const started = Date.now();
  await assert.rejects(readPng(bomb), refused('broken'));
  const ms = Date.now() - started;
  const after = process.memoryUsage();
  assert.ok(ms < 3000, `refused in ${ms} ms`);
  assert.ok(after.rss - before.rss < 128 * 1024 * 1024, `memory stayed bounded (${Math.round((after.rss - before.rss) / 1048576)} MB)`);
  // Exactly at the cap is still refused when it is more than the header promises (RGB data inflating to RGBA size).
  const w = 16, h = 16;
  const rgbaSized = deflateSync(Buffer.alloc(h * (1 + w * 4)));
  const png = Buffer.concat([SIGNATURE, ihdr(w, h, { colour: 2 }), pngChunk('IDAT', rgbaSized), pngChunk('IEND', Buffer.alloc(0))]);
  await assert.rejects(readPng(png), refused('broken'));
  // And too little data is refused too.
  const short = Buffer.concat([SIGNATURE, ihdr(w, h), pngChunk('IDAT', deflateSync(Buffer.alloc(10))), pngChunk('IEND', Buffer.alloc(0))]);
  await assert.rejects(readPng(short), refused('broken'));
});

test('upload.bad_crc', async () => {
  await assert.rejects(readPng(fx('bad-crc.png')), refused('broken'));
  // Any single changed byte inside any chunk (type, data or CRC) is caught.
  const good = writePng(pattern(8, 8), 8, 8);
  await readPng(good);
  for (let i = 12; i < good.length; i += 7) {
    const bad = Buffer.from(good);
    bad[i] ^= 0x01;
    await assert.rejects(readPng(bad), (e) => e instanceof PngError, `byte ${i}`);
  }
  // A chunk length that runs past the end, and a file cut short.
  const cut = good.subarray(0, good.length - 20);
  await assert.rejects(readPng(cut), refused('broken'));
  await assert.rejects(readPng(Buffer.concat([good.subarray(0, 8), Buffer.from([0xff, 0xff, 0xff, 0xf0]), good.subarray(12)])), refused('broken'));
});

test('upload.output_chunks_only', async () => {
  // A PNG full of extra chunks: text, colour profile, gamma, Exif (where a phone puts the location), a private one.
  const extra = [
    pngChunk('tEXt', Buffer.from('Comment\0<b>hello</b>', 'latin1')),
    pngChunk('zTXt', Buffer.concat([Buffer.from('Author\0\0', 'latin1'), deflateSync(Buffer.from('someone'))])),
    pngChunk('gAMA', Buffer.from([0, 0, 0xb1, 0x8f])),
    pngChunk('iCCP', Buffer.concat([Buffer.from('icc\0\0', 'latin1'), deflateSync(Buffer.alloc(64))])),
    pngChunk('eXIf', Buffer.from('MM\0*GPS 18.0N 76.8W', 'latin1')),
    pngChunk('evIl', Buffer.from('<script>alert(1)</script>', 'latin1')),
  ];
  const png = writePng(pattern(40, 30), 40, 30, { extra });
  assert.deepEqual(types(png).filter((t) => t !== 'IDAT'), ['IHDR', 'tEXt', 'zTXt', 'gAMA', 'iCCP', 'eXIf', 'evIl', 'IEND']);
  const set = await logoSet(png);
  for (const [size, out] of set.sizes) {
    assert.deepEqual(types(out.png), ['IHDR', 'IDAT', 'IEND'], `${size}`);
    assert.ok(!out.png.includes('GPS') && !out.png.includes('script') && !out.png.includes('Comment'));
  }
  // Kinds of PNG the reader does not take: refused with a plain message (not a crash and not a guess).
  const body = pngChunk('IDAT', deflateSync(Buffer.alloc(4 * (1 + 4 * 4))));
  const end = pngChunk('IEND', Buffer.alloc(0));
  for (const opts of [{ colour: 3 }, { colour: 0 }, { colour: 4 }, { depth: 16 }, { depth: 1, colour: 0 }, { interlace: 1 }]) {
    await assert.rejects(readPng(Buffer.concat([SIGNATURE, ihdr(4, 4, opts), body, end])), refused('format'), JSON.stringify(opts));
  }
  assert.equal(new PngError('format').publicMessage, PNG_PROBLEMS.format);
  // IHDR must come first, once, and be 13 bytes; there must be image data and an IEND.
  await assert.rejects(readPng(Buffer.concat([SIGNATURE, pngChunk('tEXt', Buffer.from('a\0b')), ihdr(4, 4), body, end])), refused('broken'));
  await assert.rejects(readPng(Buffer.concat([SIGNATURE, ihdr(4, 4), ihdr(4, 4), body, end])), refused('broken'));
  await assert.rejects(readPng(Buffer.concat([SIGNATURE, pngChunk('IHDR', Buffer.alloc(12)), body, end])), refused('broken'));
  await assert.rejects(readPng(Buffer.concat([SIGNATURE, ihdr(4, 4), end])), refused('broken'));
  await assert.rejects(readPng(Buffer.concat([SIGNATURE, ihdr(4, 4), body])), refused('broken'));
});
