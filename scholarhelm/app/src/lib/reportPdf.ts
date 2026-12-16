// The term report as a PDF (step 4c). Built on the phone or computer from
// what the server's `term_report_download` returns (released reports only,
// after a fresh sign-in, written to the audit log). Real text, A4, the
// same words as the report screen.
import { t } from './i18n';
import { formatDay, formatTime } from './format';
import { PdfDoc, wrap, type FontName } from './pdf';

export interface ReportForPdf {
  student: string; class: string | null; school: string; term: string; starts_on: string; ends_on: string;
  published_at: string | null; comment: string | null; principal_comment: string | null;
  subjects: { subject: string; percent: number | null; grade: string | null; comment: string | null }[];
  attendance: { present: number; absent: number; late: number; marked: number };
  demo?: boolean; downloaded_by?: string | null; downloaded_at?: string | null;
}

const LEFT = 56;
const RIGHT = 595.28 - 56;
const BOTTOM = 841.89 - 64;
const GREY = 0.37; // secondary text, 5.9:1 on white

export function reportFileName(r: Pick<ReportForPdf, 'student' | 'term'>): string {
  const safe = `${t('rep.title')} - ${r.student} - ${r.term}`.replace(/[^A-Za-z0-9 .,'()-]/g, '').replace(/\s+/g, ' ').trim();
  return `${safe.slice(0, 100)}.pdf`;
}

export function buildReportPdf(r: ReportForPdf): Uint8Array {
  const doc = new PdfDoc(`${t('rep.heading', { term: r.term })}: ${r.student}`);
  let y = 64;
  const room = (h: number) => { if (y + h > BOTTOM) { doc.addPage(); y = 64; } };
  const para = (text: string, font: FontName = 'regular', size = 11, grey = 0, gap = 4) => {
    for (const line of wrap(text, font, size, RIGHT - LEFT)) {
      room(size + gap);
      doc.text(LEFT, y, line, { font, size, grey });
      y += size + gap;
    }
  };

  if (r.demo) { para(t('pdf.demo'), 'bold', 10, 0); y += 4; }
  para(r.school, 'bold', 10, GREY);
  y += 12;
  para(t('rep.heading', { term: r.term }), 'bold', 20, 0, 6);
  para(`${r.student}${r.class ? ` · ${r.class}` : ''}`, 'bold', 12);
  para(t('rep.dates', { from: formatDay(r.starts_on), to: formatDay(r.ends_on) }), 'regular', 10, GREY);
  y += 10;

  // Subjects: name (and the teacher's comment under it), mark, grade.
  room(40);
  doc.text(LEFT, y, t('rep.subject'), { font: 'bold', size: 10, grey: GREY });
  doc.text(RIGHT - 110, y, t('rep.mark'), { font: 'bold', size: 10, grey: GREY });
  doc.text(RIGHT - 40, y, t('rep.grade'), { font: 'bold', size: 10, grey: GREY });
  y += 6;
  doc.line(LEFT, y, RIGHT, y);
  y += 16;
  if (r.subjects.length === 0) para(t('rep.noMarks'), 'regular', 11, GREY);
  for (const s of r.subjects) {
    const comment = s.comment ? wrap(s.comment, 'regular', 9.5, RIGHT - LEFT - 130) : [];
    room(18 + comment.length * 13);
    const name = wrap(s.subject, 'bold', 11, RIGHT - LEFT - 130);
    doc.text(LEFT, y, name[0] ?? '', { font: 'bold', size: 11 });
    if (s.percent !== null) doc.text(RIGHT - 110, y, `${s.percent}%`, { size: 11 });
    if (s.grade) doc.text(RIGHT - 40, y, s.grade, { font: 'bold', size: 11 });
    y += 15;
    for (const extra of name.slice(1)) { doc.text(LEFT, y, extra, { font: 'bold', size: 11 }); y += 15; }
    for (const c of comment) { doc.text(LEFT, y, c, { size: 9.5, grey: GREY }); y += 13; }
    y += 2;
    doc.line(LEFT, y - 8, RIGHT, y - 8, 0.85);
    y += 6;
  }
  y += 8;

  const a = r.attendance;
  room(40);
  para(t('rep.attendance'), 'bold', 12, 0, 6);
  para(a.marked === 0 ? t('rep.noRegister') : t('rep.attendanceLine', { present: a.present, marked: a.marked, absent: a.absent, late: a.late }));
  y += 10;
  room(40);
  para(t('rep.formComment'), 'bold', 12, 0, 6);
  para(r.comment ?? t('rep.noComment'));
  if (r.principal_comment) {
    y += 10;
    room(40);
    para(t('rep.principalComment'), 'bold', 12, 0, 6);
    para(r.principal_comment);
  }
  y += 14;
  if (r.published_at) para(t('rep.released', { date: formatDay(r.published_at) }), 'regular', 9.5, GREY);
  if (r.downloaded_at) {
    para(t('pdf.downloaded', { name: r.downloaded_by ?? '', date: formatDay(r.downloaded_at), time: formatTime(r.downloaded_at) }), 'regular', 9.5, GREY);
  }
  return doc.bytes();
}

/** Hands the file to the browser to save. */
export function saveFile(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
