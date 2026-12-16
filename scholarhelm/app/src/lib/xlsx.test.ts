// Step 4c: reading Excel (.xlsx) files in the people import, with limits.
import { describe, expect, it } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { columnIndex, readXlsx, XlsxError } from './xlsx';
import { makeXlsx } from '../test/xlsxFixture';

const code = (f: () => unknown) => { try { f(); return 'read'; } catch (e) { return e instanceof XlsxError ? e.code : `other: ${String(e)}`; } };

describe('xlsx import', () => {
  it('admin › import reads an xlsx file (text, numbers, the shared list)', () => {
    const file = makeXlsx([['Kind', 'First name', 'Last name', 'Phone'], ['parent', 'Marcia', 'Brown', '+1 658 555 0101'], ['student', 'Kemar', 'Brown', 18765550102]]);
    expect(readXlsx(file)).toEqual([['Kind', 'First name', 'Last name', 'Phone'], ['parent', 'Marcia', 'Brown', '+1 658 555 0101'], ['student', 'Kemar', 'Brown', '18765550102']]);
  });
  it('keeps empty cells in their place and reads inline text', () => {
    const sheet = '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Kind</t></is></c><c r="C1" t="inlineStr"><is><r><t>Last </t></r><r><t>name</t></r></is></c></row></sheetData></worksheet>';
    expect(readXlsx(makeXlsx([], {}, sheet))).toEqual([['Kind', '', 'Last name']]);
  });
  it('admin › xlsx formula cells refused', () => {
    expect(code(() => readXlsx(makeXlsx([['Kind', 'First name'], ['parent', 'f:HYPERLINK("http://x")']])))).toBe('formula');
  });
  it('keeps cells that start with = + - @ as text, for the server to refuse', () => {
    expect(readXlsx(makeXlsx([['First name'], ['=1+1'], ['@SUM(A1)']]))).toEqual([['First name'], ['=1+1'], ['@SUM(A1)']]);
  });
  it('admin › xlsx zip bomb refused', () => {
    // 30 MB of spaces packs to a few kilobytes; it must stop at the 8 MB limit.
    const bomb = new Uint8Array(30 * 1024 * 1024).fill(32);
    const file = makeXlsx([['Kind']], { 'xl/sharedStrings.xml': bomb });
    expect(file.length).toBeLessThan(200_000);
    expect(code(() => readXlsx(file))).toBe('too_big');
  });
  it('refuses a file over 2 MB', () => {
    expect(code(() => readXlsx(new Uint8Array(2 * 1024 * 1024 + 1)))).toBe('too_big');
  });
  it('refuses too many rows', () => {
    const rows = Array.from({ length: 1001 }, (_, i) => [`Row ${i}`]);
    expect(code(() => readXlsx(makeXlsx(rows)))).toBe('too_many_rows');
  });
  it('refuses a cell past column 50', () => {
    const sheet = '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="BZ1"><v>1</v></c></row></sheetData></worksheet>';
    expect(code(() => readXlsx(makeXlsx([], {}, sheet)))).toBe('too_big');
  });
  it('refuses XML with a DOCTYPE or ENTITY', () => {
    const sheet = '<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "aaaa">]><worksheet><sheetData/></worksheet>';
    expect(code(() => readXlsx(makeXlsx([], {}, sheet)))).toBe('unsafe');
  });
  it('refuses more than 50 sheets', () => {
    const many = '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheets>' + Array.from({ length: 51 }, (_, i) => `<sheet name="S${i}" sheetId="${i + 1}"/>`).join('') + '</sheets></workbook>';
    expect(code(() => readXlsx(makeXlsx([['a']], { 'xl/workbook.xml': strToU8(many) })))).toBe('too_big');
  });
  it('refuses files that are not xlsx', () => {
    expect(code(() => readXlsx(strToU8('Kind,First name\nparent,Marcia')))).toBe('not_xlsx');
    expect(code(() => readXlsx(zipSync({ 'hello.txt': strToU8('hi') })))).toBe('not_xlsx');
  });
  it('column letters', () => {
    expect([columnIndex('A1'), columnIndex('Z9'), columnIndex('AA2'), columnIndex('AX10')]).toEqual([0, 25, 26, 49]);
  });
});

describe('xml reader', () => {
  it('reads elements, attributes, entities, CDATA and comments', async () => {
    const { parseXml } = await import('./xlsx');
    const root = parseXml('<?xml version="1.0"?><!-- c --><a x="1 &amp; 2"><b>Tom &lt;3 &#65;&#x42;</b><c/><d><![CDATA[<raw>]]></d></a>');
    const a = root.children[0]!;
    expect(a.attrs.x).toBe('1 & 2');
    expect(a.children.map((c) => c.name)).toEqual(['b', 'c', 'd']);
    expect(a.children[0]!.text).toBe('Tom <3 AB');
    expect(a.children[2]!.text).toBe('<raw>');
  });
  it('refuses broken XML', async () => {
    const { parseXml } = await import('./xlsx');
    expect(code(() => parseXml('<a><b></a>'))).toBe('not_xlsx');
    expect(code(() => parseXml('<a>'))).toBe('not_xlsx');
  });
});
