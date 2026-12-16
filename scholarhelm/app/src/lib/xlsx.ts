// Reading an Excel (.xlsx) file for the people import (step 4c). An .xlsx
// file is a zip of XML files. Only what the import needs is read: the
// first sheet's cells and the shared text list. Everything is read on this
// computer to show a preview; the server checks every column again.
//
// Safety, because the file comes from outside:
// - the file itself is at most 2 MB, and the zip may list at most 2,000 entries;
// - only stored or deflated entries are opened, one at a time, and the
//   unpacking stops at 8 MB per entry and 20 MB in all (a "zip bomb" is
//   stopped as soon as it passes the limit, whatever the zip claims);
// - XML with a DOCTYPE or ENTITY (which could expand without end) is refused,
//   and the XML is read by a small reader here (no HTML is ever made);
// - at most 50 sheets in the workbook, 1,000 rows and 50 columns in the sheet read;
// - a cell holding a formula refuses the whole file: the admin pastes values or saves as CSV.
// Cells that start with = + - @, a tab or a carriage return are kept as text
// and refused by the server in the free-text columns, as for CSV.
// The zip library is fflate (MIT, pinned to an exact version); the zip
// directory and the XML are read here.
import { Inflate } from 'fflate';

export const XLSX_LIMITS = { fileBytes: 2 * 1024 * 1024, entries: 2000, entryBytes: 8 * 1024 * 1024, totalBytes: 20 * 1024 * 1024, sheets: 50, rows: 1000, cols: 50, cellChars: 2000 };

export class XlsxError extends Error {
  constructor(public code: 'not_xlsx' | 'too_big' | 'formula' | 'too_many_rows' | 'unsafe', public detail = '') { super(code); }
}

interface Entry { name: string; method: number; compSize: number; size: number; offset: number }

function u16(b: Uint8Array, o: number) { return b[o]! | (b[o + 1]! << 8); }
function u32(b: Uint8Array, o: number) { return (b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16)) + b[o + 3]! * 0x1000000; }

/** The zip's central directory: the list of entries and where each starts. */
export function zipEntries(b: Uint8Array): Map<string, Entry> {
  // The end-of-directory record is in the last 22 + 65,535 bytes.
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65_535); i--) {
    if (u32(b, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new XlsxError('not_xlsx');
  const count = u16(b, eocd + 10);
  const dirOffset = u32(b, eocd + 16);
  if (count > XLSX_LIMITS.entries) throw new XlsxError('too_big');
  const out = new Map<string, Entry>();
  let p = dirOffset;
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (p + 46 > b.length || u32(b, p) !== 0x02014b50) throw new XlsxError('not_xlsx');
    const method = u16(b, p + 10);
    const compSize = u32(b, p + 20);
    const size = u32(b, p + 24);
    const nameLen = u16(b, p + 28);
    const extraLen = u16(b, p + 30);
    const commentLen = u16(b, p + 32);
    const offset = u32(b, p + 42);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nameLen));
    out.set(name, { name, method, compSize, size, offset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

/** Unpacks one entry, stopping as soon as it passes the size limits. */
function unpack(b: Uint8Array, e: Entry, budget: { left: number }): string {
  const o = e.offset;
  if (o + 30 > b.length || u32(b, o) !== 0x04034b50) throw new XlsxError('not_xlsx');
  const start = o + 30 + u16(b, o + 26) + u16(b, o + 28);
  const data = b.subarray(start, start + e.compSize);
  if (data.length !== e.compSize) throw new XlsxError('not_xlsx');
  const cap = Math.min(XLSX_LIMITS.entryBytes, budget.left);
  let bytes: Uint8Array;
  if (e.method === 0) {
    if (data.length > cap) throw new XlsxError('too_big');
    bytes = data;
  } else if (e.method === 8) {
    const parts: Uint8Array[] = [];
    let total = 0;
    const inf = new Inflate((chunk) => {
      total += chunk.length;
      if (total > cap) throw new XlsxError('too_big');
      parts.push(chunk);
    });
    try {
      // Fed in small pieces so a bomb is stopped early, not after it is all unpacked.
      for (let i = 0; i < data.length; i += 16_384) inf.push(data.subarray(i, i + 16_384), i + 16_384 >= data.length);
      if (data.length === 0) inf.push(new Uint8Array(0), true);
    } catch (err) {
      if (err instanceof XlsxError) throw err;
      throw new XlsxError('not_xlsx');
    }
    bytes = new Uint8Array(total);
    let at = 0;
    for (const part of parts) { bytes.set(part, at); at += part.length; }
  } else {
    throw new XlsxError('not_xlsx');
  }
  budget.left -= bytes.length;
  return new TextDecoder().decode(bytes);
}

/** A small XML element: local name (prefix dropped), attributes, children and text. */
export interface XNode { name: string; attrs: Record<string, string>; children: XNode[]; text: string; parent: XNode | null }

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
function decode(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-z]+);/g, (all, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    }
    return ENTITIES[e] ?? all;
  });
}
const local = (n: string) => n.slice(n.indexOf(':') + 1);

/**
 * Reads XML into small nodes. The app's Trusted Types rule refuses the
 * browser's own XML reader (it counts as turning text into HTML), and only
 * the simple XML of a spreadsheet is needed: elements, attributes, text,
 * CDATA, comments and the <?xml?> line. A DOCTYPE or ENTITY is refused.
 */
export function parseXml(text: string): XNode {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new XlsxError('unsafe');
  const root: XNode = { name: '#root', attrs: {}, children: [], text: '', parent: null };
  let cur = root;
  let i = 0;
  let count = 0;
  const tagRe = /<\/?([A-Za-z_][\w.:-]*)((?:\s+[A-Za-z_][\w.:-]*\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/y;
  const attrRe = /([A-Za-z_][\w.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  while (i < text.length) {
    const lt = text.indexOf('<', i);
    if (lt < 0) { cur.text += decode(text.slice(i)); break; }
    if (lt > i) cur.text += decode(text.slice(i, lt));
    if (text.startsWith('<?', lt)) { const e = text.indexOf('?>', lt); if (e < 0) throw new XlsxError('not_xlsx'); i = e + 2; continue; }
    if (text.startsWith('<!--', lt)) { const e = text.indexOf('-->', lt); if (e < 0) throw new XlsxError('not_xlsx'); i = e + 3; continue; }
    if (text.startsWith('<![CDATA[', lt)) { const e = text.indexOf(']]>', lt); if (e < 0) throw new XlsxError('not_xlsx'); cur.text += text.slice(lt + 9, e); i = e + 3; continue; }
    tagRe.lastIndex = lt;
    const m = tagRe.exec(text);
    if (!m) throw new XlsxError('not_xlsx');
    i = tagRe.lastIndex;
    const name = local(m[1]!);
    if (text[lt + 1] === '/') {
      if (cur.name !== name || !cur.parent) throw new XlsxError('not_xlsx');
      cur = cur.parent;
      continue;
    }
    if (++count > 500_000) throw new XlsxError('too_big');
    const attrs: Record<string, string> = {};
    for (const a of (m[2] ?? '').matchAll(attrRe)) attrs[a[1]!] = decode(a[2] ?? a[3] ?? '');
    const node: XNode = { name, attrs, children: [], text: '', parent: cur };
    cur.children.push(node);
    if (m[3] !== '/') cur = node;
  }
  if (cur !== root) throw new XlsxError('not_xlsx');
  return root;
}

/** Elements by local name, anywhere below. */
function all(el: XNode, name: string, out: XNode[] = []): XNode[] {
  for (const c of el.children) { if (c.name === name) out.push(c); all(c, name, out); }
  return out;
}
function kids(el: XNode, name: string): XNode[] {
  return el.children.filter((c) => c.name === name);
}
/** An attribute by local name, whatever its prefix (r:id is "id"). */
function attr(el: XNode, name: string): string | null {
  for (const [k, v] of Object.entries(el.attrs)) if (k === name || local(k) === name) return v;
  return null;
}

/** The text of a shared string or inline string: every <t>, leaving out phonetic hints. */
function stringText(si: XNode): string {
  return all(si, 't').filter((t) => t.parent?.name !== 'rPh').map((t) => t.text).join('');
}

/** "B12" → column 1 (A is 0). */
export function columnIndex(ref: string): number {
  const letters = /^([A-Z]+)/.exec(ref.toUpperCase())?.[1] ?? '';
  let n = 0;
  for (const c of letters) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}

/** Reads the first sheet of an .xlsx file into rows of text cells (the same shape as parseCsv). */
export function readXlsx(input: ArrayBuffer | Uint8Array): string[][] {
  const b = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (b.length > XLSX_LIMITS.fileBytes) throw new XlsxError('too_big');
  if (b.length < 22 || u32(b, 0) !== 0x04034b50) throw new XlsxError('not_xlsx');
  const entries = zipEntries(b);
  const budget = { left: XLSX_LIMITS.totalBytes };
  const get = (name: string) => { const e = entries.get(name); return e ? unpack(b, e, budget) : null; };

  const workbook = get('xl/workbook.xml');
  if (!workbook) throw new XlsxError('not_xlsx');
  const sheets = all(parseXml(workbook), 'sheet');
  if (sheets.length === 0) throw new XlsxError('not_xlsx');
  if (sheets.length > XLSX_LIMITS.sheets) throw new XlsxError('too_big');
  // The first sheet's file, from the workbook's links.
  let path = 'xl/worksheets/sheet1.xml';
  const rid = attr(sheets[0]!, 'id');
  const rels = get('xl/_rels/workbook.xml.rels');
  if (rid && rels) {
    const target = all(parseXml(rels), 'Relationship').find((r) => r.attrs.Id === rid)?.attrs.Target;
    if (target) path = target.startsWith('/') ? target.slice(1) : `xl/${target}`.replace(/\/\.\//g, '/');
  }
  if (path.includes('..')) throw new XlsxError('unsafe');

  const sharedText = get('xl/sharedStrings.xml');
  const shared = sharedText ? all(parseXml(sharedText), 'si').map(stringText) : [];

  const sheetText = get(path);
  if (!sheetText) throw new XlsxError('not_xlsx');
  const sheet = parseXml(sheetText);
  const rowEls = all(sheet, 'row');
  if (rowEls.length > XLSX_LIMITS.rows) throw new XlsxError('too_many_rows');

  const rows: string[][] = [];
  for (const rowEl of rowEls) {
    const row: string[] = [];
    let next = 0;
    for (const c of kids(rowEl, 'c')) {
      const ref = c.attrs.r ?? null;
      const col = ref ? columnIndex(ref) : next;
      next = col + 1;
      if (col < 0 || col >= XLSX_LIMITS.cols) throw new XlsxError('too_big');
      if (kids(c, 'f').length > 0) throw new XlsxError('formula', ref ?? '');
      const type = c.attrs.t ?? 'n';
      const v = kids(c, 'v')[0]?.text ?? '';
      let text: string;
      if (type === 's') text = shared[Number(v)] ?? '';
      else if (type === 'inlineStr') text = kids(c, 'is')[0] ? stringText(kids(c, 'is')[0]!) : '';
      else if (type === 'b') text = v === '1' ? 'TRUE' : v === '0' ? 'FALSE' : '';
      else if (type === 'e') text = '';
      else text = v;
      if (text.length > XLSX_LIMITS.cellChars) throw new XlsxError('too_big');
      while (row.length < col) row.push('');
      row[col] = text;
    }
    if (row.some((x) => x.trim() !== '')) rows.push(row);
  }
  return rows;
}

/** True when the file looks like a zip (an .xlsx), from its first bytes. */
export function looksLikeXlsx(b: Uint8Array): boolean {
  return b.length >= 4 && u32(b, 0) === 0x04034b50;
}
