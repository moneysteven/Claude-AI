import { describe, expect, it } from 'vitest';
import { ID_CODE_PATTERN, looksLikeIdCode, normaliseIdCode } from './idCode';
import { codeFromScan, normaliseLinkCode } from './linkCode';

describe('school ID code (Friday 1 January 2027)', () => {
  it('reads a typed or scanned code in its stored form', () => {
    expect(normaliseIdCode('ID-4KMR-7Q2X-9DHS')).toBe('ID-4KMR-7Q2X-9DHS');
    expect(normaliseIdCode(' id 4kmr 7q2x 9dhs ')).toBe('ID-4KMR-7Q2X-9DHS');
    expect(normaliseIdCode('ID4KMR7Q2X9DHS')).toBe('ID-4KMR-7Q2X-9DHS');
    expect(normaliseIdCode('ID-4KMR-7Q2X-9DHO')).toBe('ID-4KMR-7Q2X-9DH0');
  });
  it('needs the ID at the front and 12 symbols', () => {
    expect(normaliseIdCode('4KMR-7Q2X-9DHS')).toBeNull();
    expect(normaliseIdCode('ID-4KMR-7Q2X')).toBeNull();
    expect(normaliseIdCode('')).toBeNull();
    expect(normaliseIdCode(null)).toBeNull();
  });
  it('a parent code is never a school ID code, and a school ID code is never a parent code', () => {
    expect(normaliseIdCode('SH-8K4M-92QX-7P')).toBeNull();
    expect(normaliseLinkCode('ID-4KMR-7Q2X-9DHS')).toBeNull();
    expect(codeFromScan('ID-4KMR-7Q2X-9DHS')).toBeNull();
    expect(looksLikeIdCode('ID-4KMR-7Q2X-9DHS')).toBe(true);
    expect(looksLikeIdCode('SH-8K4M-92QX-7P')).toBe(false);
    expect(ID_CODE_PATTERN.test('ID-4KMR-7Q2X-9DHS')).toBe(true);
  });
});
