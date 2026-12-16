// Step 4c: the small PDF writer and the term report PDF.
import { describe, expect, it } from 'vitest';
import { PdfDoc, textWidth, wrap } from './pdf';
import { buildReportPdf, reportFileName } from './reportPdf';

const latin1 = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join('');

/** Checks the cross-reference table: every offset points at "n 0 obj". */
function xrefOk(file: string): boolean {
  const start = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(file)?.[1]);
  const table = file.slice(start).split('\n');
  if (table[0] !== 'xref') return false;
  const count = Number(table[1]!.split(' ')[1]);
  for (let i = 1; i < count; i++) {
    const offset = Number(table[2 + i]!.slice(0, 10));
    if (!file.startsWith(`${i} 0 obj`, offset)) return false;
  }
  return true;
}

const REPORT = {
  student: 'Kemar Demofamily', class: '7A', school: 'Demo High School', term: 'Term 1 2026-2027',
  starts_on: '2026-09-07', ends_on: '2026-12-18', published_at: '2026-12-15T15:15:00Z',
  comment: 'A steady term (DEMO comment). Kemar works well (in groups) and should keep reading every night.', principal_comment: null,
  subjects: [{ subject: 'Mathematics', percent: 78, grade: 'B', comment: 'Good work on fractions.' }, { subject: 'English Language', percent: 85, grade: 'A', comment: null }],
  attendance: { present: 60, absent: 2, late: 1, marked: 62 }, demo: true, downloaded_by: 'Andrea Demofamily', downloaded_at: '2026-12-16T15:15:00Z',
};

describe('pdf', () => {
  it('report › the PDF has real text, not a picture', () => {
    const file = latin1(buildReportPdf(REPORT));
    expect(file.startsWith('%PDF-1.4\n')).toBe(true);
    expect(file).toContain('/BaseFont /Helvetica');
    expect(file).not.toContain('/Image');
    expect(file).toContain('(Report for Term 1 2026-2027) Tj');
    expect(file).toContain('(Mathematics) Tj');
    expect(file).toContain('(78%) Tj');
    expect(file).toContain('(Demo data - not real) Tj');
    expect(file).toContain('Kemar works well \\(in groups\\)');
    expect(file).toMatch(/Downloaded by Andrea Demofamily, Wednesday 16 December 2026, 10:15 am/);
    expect(xrefOk(file)).toBe(true);
  });
  it('accented letters as WinAnsi bytes, anything else as ?', () => {
    const doc = new PdfDoc('t');
    doc.text(10, 10, 'Zoë Brown – 日本');
    const file = latin1(doc.bytes());
    expect(file).toContain('(Zo\\353 Brown \\226 ??) Tj');
    expect(xrefOk(file)).toBe(true);
  });
  it('long text wraps and runs onto a second page', () => {
    const many = { ...REPORT, subjects: Array.from({ length: 40 }, (_, i) => ({ subject: `Subject ${i}`, percent: 50, grade: 'D', comment: 'A comment that is long enough to wrap onto a second line in the subject column of the table.' })) };
    const file = latin1(buildReportPdf(many));
    expect(Number(/\/Count (\d+)/.exec(file)?.[1])).toBeGreaterThan(1);
    expect(xrefOk(file)).toBe(true);
    for (const line of wrap('word '.repeat(200), 'regular', 11, 300)) expect(textWidth(line, 'regular', 11)).toBeLessThanOrEqual(300);
  });
  it('a safe file name', () => {
    expect(reportFileName({ student: 'Kemar / Demo<family>', term: 'Term 1' })).toBe('Term report - Kemar Demofamily - Term 1.pdf');
  });
});
