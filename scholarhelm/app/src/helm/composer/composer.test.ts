// Helm AI chat, Part 1 (Friday 1 January 2027): the message box's rules, without a browser.
import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { classify, hasExif, isRefusal, joinDocs, MAX_BYTES, MAX_FILES, needsService, tidy, type Attachment } from './attach';
import { dayPart, suggestionChips } from './chips';
import { docxXmlToText, readDocx, unzipOne } from './docx';
import { enhance, findPage, homography, otsu, pageSize, quadArea, scanPixels, toGrey, warp, type Pixels, type Quad } from './scan';

const file = (name: string, type: string, size = 1000) => ({ name, type, size });

describe('attachments: what may be added', () => {
  it('takes photos, PDFs, Word documents and text files', () => {
    expect(classify(file('a.jpg', 'image/jpeg'), 'parent', 0)).toBe('image');
    expect(classify(file('a.pdf', 'application/pdf'), 'teacher', 0)).toBe('pdf');
    expect(classify(file('A.PDF', ''), 'teacher', 0)).toBe('pdf');
    expect(classify(file('list.docx', ''), 'parent', 0)).toBe('word');
    expect(classify(file('n.txt', 'text/plain'), 'student', 0)).toBe('text');
  });
  it('refuses a sixth file, a file over 20 MB, other kinds, and old .doc files', () => {
    expect(MAX_FILES).toBe(5);
    expect(MAX_BYTES).toBe(20 * 1024 * 1024);
    expect(classify(file('a.jpg', 'image/jpeg'), 'parent', 5)).toBe('too_many');
    expect(classify(file('a.pdf', 'application/pdf', MAX_BYTES + 1), 'parent', 0)).toBe('too_big');
    expect(classify(file('a.pdf', 'application/pdf', MAX_BYTES), 'parent', 0)).toBe('pdf');
    expect(classify(file('a.exe', 'application/x-msdownload'), 'parent', 0)).toBe('wrong_type');
    expect(classify(file('a.zip', 'application/zip'), 'teacher', 0)).toBe('wrong_type');
    expect(classify(file('old.doc', 'application/msword'), 'teacher', 0)).toBe('old_word');
    expect(isRefusal('too_big')).toBe(true);
    expect(isRefusal('image')).toBe(false);
  });
  it('students cannot add photos yet (face blurring comes in Part 5); files are fine', () => {
    expect(classify(file('me.jpg', 'image/jpeg'), 'student', 0)).toBe('photo_student');
    expect(classify(file('w.docx', ''), 'student', 0)).toBe('word');
  });
});

describe('attachments: what is sent', () => {
  const a = (p: Partial<Attachment>): Attachment => ({ id: 1, name: 'x', kind: 'text', size: 1, state: 'ready', progress: 1, ...p });
  it('joins the words of ready files into one document, each under its name', () => {
    expect(joinDocs([a({ name: 'one.txt', text: 'Bring glue.' })])).toEqual({ name: 'one.txt', text: 'Bring glue.' });
    const two = joinDocs([a({ id: 1, name: 'one.txt', text: 'Bring glue.' }), a({ id: 2, name: 'two.docx', kind: 'word', text: 'Trip on Friday.' })]);
    expect(two?.name).toBe('one.txt, two.docx');
    expect(two?.text).toBe('one.txt\nBring glue.\n\ntwo.docx\nTrip on Friday.');
  });
  it('leaves out files still preparing or that failed, and photos and PDFs (no words read)', () => {
    expect(joinDocs([a({ state: 'preparing', text: 'x'.repeat(20) }), a({ state: 'failed', text: 'y'.repeat(20) }), a({ kind: 'image' })])).toBeNull();
    expect(needsService([a({ kind: 'image' }), a({ kind: 'pdf' }), a({ kind: 'text', text: 'hello there' })]).map((f) => f.kind)).toEqual(['image', 'pdf']);
  });
  it('never sends more than the server reads (6,000 characters)', () => {
    expect(tidy('a  b\r\n\tc').length).toBe(5);
    expect(tidy('x'.repeat(9000)).length).toBe(6000);
    const big = joinDocs([a({ id: 1, name: 'a', text: 'x'.repeat(5000) }), a({ id: 2, name: 'b', text: 'y'.repeat(5000) })]);
    expect(big!.text.length).toBe(6000);
  });
});

describe('EXIF check', () => {
  const exifJpeg = () => {
    const app1 = [0xff, 0xe1, 0x00, 0x10, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8];
    return new Uint8Array([0xff, 0xd8, ...app1, 0xff, 0xda, 0, 2, 0xff, 0xd9]);
  };
  it('finds the EXIF block a camera writes, and none in a clean JPEG', () => {
    expect(hasExif(exifJpeg())).toBe(true);
    expect(hasExif(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0x4a, 0x46, 0xff, 0xda, 0, 2, 0xff, 0xd9]))).toBe(false);
    expect(hasExif(new Uint8Array([0x89, 0x50]))).toBe(false);
  });
});

// A .docx made here: a zip holding word/document.xml, compressed or stored.
function zip(entries: Array<{ name: string; data: string; store?: boolean }>): Uint8Array {
  const parts: number[] = [];
  const central: number[] = [];
  const le = (n: number, b: number) => Array.from({ length: b }, (_, i) => (n >>> (8 * i)) & 0xff);
  for (const e of entries) {
    const name = Buffer.from(e.name);
    const raw = Buffer.from(e.data);
    const body = e.store ? raw : deflateRawSync(raw);
    const off = parts.length;
    parts.push(...le(0x04034b50, 4), ...le(20, 2), 0, 0, ...le(e.store ? 0 : 8, 2), 0, 0, 0, 0, 0, 0, 0, 0, ...le(body.length, 4), ...le(raw.length, 4), ...le(name.length, 2), 0, 0, ...name, ...body);
    central.push(...le(0x02014b50, 4), 20, 0, 20, 0, 0, 0, ...le(e.store ? 0 : 8, 2), 0, 0, 0, 0, 0, 0, 0, 0, ...le(body.length, 4), ...le(raw.length, 4),
      ...le(name.length, 2), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...le(off, 4), ...name);
  }
  const cdOff = parts.length;
  parts.push(...central, ...le(0x06054b50, 4), 0, 0, 0, 0, ...le(entries.length, 2), ...le(entries.length, 2), ...le(central.length, 4), ...le(cdOff, 4), 0, 0);
  return new Uint8Array(parts);
}

const DOC_XML = '<w:document><w:body><w:p><w:r><w:t>Grade 7 Booklist</w:t></w:r></w:p><w:p><w:r><w:t>Maths</w:t></w:r><w:r><w:tab/><w:t>Exercise book &amp; ruler</w:t></w:r></w:p></w:body></w:document>';

describe('Word documents (.docx), read on the phone', () => {
  it('turns the document XML into one line per paragraph', () => {
    expect(docxXmlToText(DOC_XML)).toBe('Grade 7 Booklist\nMaths Exercise book & ruler');
  });
  it('reads a compressed .docx and a stored one', async () => {
    expect(await readDocx(zip([{ name: '[Content_Types].xml', data: '<x/>' }, { name: 'word/document.xml', data: DOC_XML }]))).toBe('Grade 7 Booklist\nMaths Exercise book & ruler');
    expect(await readDocx(zip([{ name: 'word/document.xml', data: DOC_XML, store: true }]))).toBe('Grade 7 Booklist\nMaths Exercise book & ruler');
  });
  it('gives null for a zip with no document, and for something that is not a zip', async () => {
    expect(await unzipOne(zip([{ name: 'other.xml', data: '<x/>' }]), 'word/document.xml')).toBeNull();
    expect(await readDocx(new Uint8Array([1, 2, 3, 4, 5]))).toBeNull();
  });
});

// A photo made here: a dark desk with a bright page on it, tilted (a four-sided shape).
function deskWithPage(w: number, h: number, q: Quad | null): Pixels {
  const d = new Uint8ClampedArray(w * h * 4);
  const inside = (x: number, y: number) => {
    if (!q) return false;
    let s = 0;
    for (let i = 0; i < 4; i++) { const a = q[i]!, b = q[(i + 1) % 4]!; const c = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x); s += c > 0 ? 1 : c < 0 ? -1 : 0; }
    return Math.abs(s) === 4;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4;
    const v = inside(x + 0.5, y + 0.5) ? 230 : 60;
    d[o] = v; d[o + 1] = v; d[o + 2] = v - 10; d[o + 3] = 255;
  }
  return { data: d, width: w, height: h };
}

describe('Scan document: find the page, crop and straighten', () => {
  const tilted: Quad = [{ x: 60, y: 40 }, { x: 330, y: 70 }, { x: 310, y: 280 }, { x: 40, y: 250 }];
  it('splits dark desk from bright page', () => {
    const t = otsu(toGrey(deskWithPage(100, 80, [{ x: 20, y: 20 }, { x: 80, y: 20 }, { x: 80, y: 60 }, { x: 20, y: 60 }])));
    expect(t).toBeGreaterThanOrEqual(58); // the desk's own grey: everything brighter is page
    expect(t).toBeLessThan(230);
  });
  it('finds the four corners of a tilted page within a few pixels', () => {
    const q = findPage(deskWithPage(400, 320, tilted))!;
    expect(q).not.toBeNull();
    q.forEach((c, i) => {
      expect(Math.abs(c.x - tilted[i]!.x)).toBeLessThanOrEqual(3);
      expect(Math.abs(c.y - tilted[i]!.y)).toBeLessThanOrEqual(3);
    });
    expect(quadArea(q)).toBeGreaterThan(400 * 320 * 0.4);
  });
  it('finds no page on an empty desk or in a photo that is all page', () => {
    expect(findPage(deskWithPage(200, 160, null))).toBeNull();
    const all = deskWithPage(200, 160, [{ x: -5, y: -5 }, { x: 205, y: -5 }, { x: 205, y: 165 }, { x: -5, y: 165 }]);
    expect(findPage(all)).toBeNull();
  });
  it('the perspective transform takes the flat page corners onto the photo corners', () => {
    const m = homography(300, 200, tilted);
    const map = (x: number, y: number) => { const z = m[6]! * x + m[7]! * y + m[8]!; return [(m[0]! * x + m[1]! * y + m[2]!) / z, (m[3]! * x + m[4]! * y + m[5]!) / z]; };
    const got = [map(0, 0), map(300, 0), map(300, 200), map(0, 200)];
    got.forEach(([x, y], i) => { expect(x).toBeCloseTo(tilted[i]!.x, 6); expect(y).toBeCloseTo(tilted[i]!.y, 6); });
  });
  it('straightens the page: the flat result is all page, no desk', () => {
    const src = deskWithPage(400, 320, tilted);
    const q = findPage(src)!;
    const { w, h } = pageSize(q);
    const flat = warp(src, q, w, h);
    const g = toGrey(flat);
    const dark = g.filter((v) => v < 140).length;
    expect(dark / g.length).toBeLessThan(0.03);
    expect(w).toBeGreaterThan(h);
  });
  it('keeps a scan under 1,600 pixels on its long side', () => {
    expect(pageSize([{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }])).toEqual({ w: 1600, h: 1200 });
  });
  it('stretches the levels: grey paper becomes white, grey ink becomes dark', () => {
    const p = deskWithPage(50, 50, [{ x: 10, y: 10 }, { x: 40, y: 10 }, { x: 40, y: 40 }, { x: 10, y: 40 }]);
    const e = enhance(p);
    const g = toGrey(e);
    expect(Math.max(...g)).toBeGreaterThanOrEqual(250);
    expect(Math.min(...g)).toBeLessThanOrEqual(5);
  });
  it('a colour cast is taken out: warm paper comes out neutral white', () => {
    const d = new Uint8ClampedArray(40 * 40 * 4);
    for (let i = 0; i < d.length; i += 4) { const ink = (i / 4) % 40 < 8; d[i] = ink ? 40 : 244; d[i + 1] = ink ? 36 : 236; d[i + 2] = ink ? 20 : 190; d[i + 3] = 255; }
    const e = enhance({ data: d, width: 40, height: 40 });
    const paper = [e.data[4 * 20]!, e.data[4 * 20 + 1]!, e.data[4 * 20 + 2]!];
    expect(Math.max(...paper) - Math.min(...paper)).toBeLessThanOrEqual(2);
    expect(Math.min(...paper)).toBeGreaterThanOrEqual(250);
  });
  it('the whole scan says whether it found a page', () => {
    expect(scanPixels(deskWithPage(400, 320, tilted)).found).toBe(true);
    expect(scanPixels(deskWithPage(120, 90, null)).found).toBe(false);
  });
});

describe('suggestion chips by role and time of day', () => {
  it('morning until noon, afternoon until 5 pm, then evening (Jamaica time)', () => {
    expect(dayPart(7 * 60)).toBe('morning');
    expect(dayPart(12 * 60)).toBe('afternoon');
    expect(dayPart(16 * 60 + 59)).toBe('afternoon');
    expect(dayPart(17 * 60)).toBe('evening');
  });
  it('the morning starts with the brief; the evening starts with tomorrow\'s work', () => {
    expect(suggestionChips('parent', 7 * 60, [])[0]).toBe('s3.q.brief');
    expect(suggestionChips('student', 19 * 60, [])[0]).toBe('helm.q.student.due');
    expect(suggestionChips('teacher', 19 * 60, [])[0]).toBe('helm.q.teacher.comment');
    expect(suggestionChips('school_admin', 14 * 60, [])[0]).toBe('helm.q.admin.today');
  });
  it('the screen\'s own questions come first, with no repeats and at most 6', () => {
    const c = suggestionChips('parent', 7 * 60, ['s3.q.whyWatch', 's3.q.studyPlan']);
    expect(c.slice(0, 2)).toEqual(['s3.q.whyWatch', 's3.q.studyPlan']);
    expect(new Set(c).size).toBe(c.length);
    expect(c.length).toBeLessThanOrEqual(6);
  });
});
