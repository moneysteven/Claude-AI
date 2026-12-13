// png.validate_and_reencode (PHASE-1-BRIEF.md §7.8, §9.1): a valid PNG comes out as IHDR, IDAT and IEND only at each
// of the five sizes, with its pixels kept. The reader is checked against every filter type and both colour types.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPng, encodePng, logoSet, chunks, fitSquare, resize, LOGO_SIZES, SIGNATURE } from '../../server/services/png.js';
import { writePng, pattern, pngChunk as chunk } from '../helpers/png.js';

test('png.validate_and_reencode', async () => {
  // 1. The reader: every filter type, RGBA and RGB, pixels exactly as written.
  for (const colour of [6, 2]) {
    const w = 37, h = 23;
    const px = pattern(w, h, { alpha: colour === 6 });
    const img = await readPng(writePng(px, w, h, { colour }));
    assert.equal(img.width, w);
    assert.equal(img.height, h);
    assert.deepEqual(Buffer.from(img.rgba), px, `colour type ${colour}: every pixel kept`);
  }
  // RGB with a transparent colour (tRNS): that colour becomes transparent.
  {
    const px = Buffer.alloc(4 * 4 * 4, 255);
    for (let i = 0; i < 16; i += 2) { px[i * 4] = 10; px[i * 4 + 1] = 20; px[i * 4 + 2] = 30; }
    const trns = Buffer.alloc(6); trns.writeUInt16BE(10, 0); trns.writeUInt16BE(20, 2); trns.writeUInt16BE(30, 4);
    const img = await readPng(writePng(px, 4, 4, { colour: 2, extra: [chunk('tRNS', trns)] }));
    for (let i = 0; i < 16; i++) assert.equal(img.rgba[i * 4 + 3], i % 2 === 0 ? 0 : 255);
  }

  // 2. The writer: IHDR, IDAT, IEND only, and what it writes reads back exactly.
  {
    const px = pattern(64, 40);
    const out = await encodePng(px, 64, 40);
    assert.deepEqual(chunks(out).map((c) => c.type), ['IHDR', 'IDAT', 'IEND']);
    const back = await readPng(out);
    assert.deepEqual(Buffer.from(back.rgba), px);
  }

  // 3. The five sizes. A 512 × 512 logo comes out pixel for pixel at 512; each size is a square of its own size,
  // 8-bit RGBA, IHDR/IDAT/IEND only, and can be read again.
  {
    const px = pattern(512, 512);
    const set = await logoSet(writePng(px, 512, 512));
    assert.deepEqual([...set.sizes.keys()], [512, 192, 180, 64, 32]);
    assert.deepEqual(LOGO_SIZES, [512, 192, 180, 64, 32]);
    for (const [size, { png, rgba }] of set.sizes) {
      const list = chunks(png);
      assert.deepEqual(list.map((c) => c.type), ['IHDR', 'IDAT', 'IEND'], `${size}: chunks`);
      const ih = list[0].data;
      assert.equal(ih.readUInt32BE(0), size);
      assert.equal(ih.readUInt32BE(4), size);
      assert.equal(ih[8], 8, 'bit depth 8');
      assert.equal(ih[9], 6, 'RGBA');
      assert.equal(ih[12], 0, 'not interlaced');
      assert.ok(png.subarray(0, 8).equals(SIGNATURE));
      assert.equal(png.length, 8 + list.reduce((n, c) => n + 12 + c.data.length, 0), `${size}: nothing after IEND`);
      const back = await readPng(png);
      assert.deepEqual(Buffer.from(back.rgba), Buffer.from(rgba), `${size}: the file holds the pixels`);
    }
    assert.deepEqual(Buffer.from(set.sizes.get(512).rgba), px, 'the same size keeps every pixel');
  }

  // 4. A wide logo is kept in proportion and centred, with transparent edges.
  {
    const w = 300, h = 100;
    const px = Buffer.alloc(w * h * 4);
    for (let i = 0; i < w * h; i++) { px[i * 4] = 200; px[i * 4 + 1] = 40; px[i * 4 + 2] = 40; px[i * 4 + 3] = 255; }
    const set = await logoSet(writePng(px, w, h));
    const big = set.sizes.get(512).rgba;
    const a = (x, y) => big[(y * 512 + x) * 4 + 3];
    assert.equal(a(256, 0), 0, 'transparent above');
    assert.equal(a(256, 511), 0, 'transparent below');
    assert.equal(a(256, 256), 255, 'solid in the middle');
    assert.equal(a(0, 256), 255, 'the full width is used');
    // The colour stays the colour (no dark fringe at the edges: premultiplied alpha).
    const small = set.sizes.get(32).rgba;
    for (let i = 0; i < 32 * 32; i++) {
      if (small[i * 4 + 3] > 0) assert.ok(Math.abs(small[i * 4] - 200) <= 2 && Math.abs(small[i * 4 + 1] - 40) <= 2, 'no fringe');
    }
  }

  // 5. Resizing keeps the average colour (a box filter).
  {
    const px = pattern(90, 90, { alpha: false });
    const out = resize(px, 90, 90, 30, 30);
    const avg = (b, n, c) => { let s = 0; for (let i = 0; i < n; i++) s += b[i * 4 + c]; return s / n; };
    for (const c of [0, 1, 2]) assert.ok(Math.abs(avg(px, 8100, c) - avg(out, 900, c)) < 1.5);
    assert.equal(fitSquare(px, 90, 90, 90).length, 90 * 90 * 4);
  }
});
