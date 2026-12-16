// A small PDF writer (step 4c, term report download). It writes real,
// selectable text with the two fonts every PDF reader has built in
// (Helvetica and Helvetica-Bold), thin lines, and A4 pages; no pictures,
// no packages. Text is kept to the WinAnsi letters those fonts carry:
// English, accented Latin letters and common punctuation. Anything else
// becomes "?" so a name can never break the file.

/** Widths of characters 32 to 126 in thousandths of the font size (Adobe's metrics). */
const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
  278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667,
  611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833,
  556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const HELVETICA_BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
  333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667,
  611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889,
  611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];
/** The WinAnsi bytes for punctuation outside Latin-1, with their widths (regular, bold). */
const EXTRA: Record<string, [number, number, number]> = {
  '‘': [0x91, 222, 278], '’': [0x92, 222, 278], '“': [0x93, 333, 500], '”': [0x94, 333, 500],
  '•': [0x95, 350, 350], '–': [0x96, 556, 556], '—': [0x97, 1000, 1000], '€': [0x80, 556, 556],
};

export type FontName = 'regular' | 'bold';

/** One character as a WinAnsi byte, and its width at size 1000. */
function glyph(ch: string, font: FontName): [number, number] {
  const table = font === 'bold' ? HELVETICA_BOLD : HELVETICA;
  const code = ch.codePointAt(0) ?? 63;
  if (code >= 32 && code <= 126) return [code, table[code - 32]!];
  const extra = EXTRA[ch];
  if (extra) return [extra[0], font === 'bold' ? extra[2] : extra[1]];
  if (code >= 0xa0 && code <= 0xff) {
    // Latin-1 letters: the width of the plain letter underneath (é as e).
    const base = ch.normalize('NFD')[0] ?? '?';
    const b = base.codePointAt(0) ?? 63;
    return [code, b >= 32 && b <= 126 && base !== ch ? table[b - 32]! : 556];
  }
  return [63, table[63 - 32]!];
}

/** Width of a line of text in points. */
export function textWidth(text: string, font: FontName, size: number): number {
  let w = 0;
  for (const ch of text) w += glyph(ch, font)[1];
  return (w * size) / 1000;
}

/** Splits text into lines no wider than `width` points, at spaces (a long word is cut). */
export function wrap(text: string, font: FontName, size: number, width: number): string[] {
  const out: string[] = [];
  for (const para of text.replace(/\r/g, '').split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (textWidth(next, font, size) <= width) { line = next; continue; }
      if (line) out.push(line);
      let w = word;
      while (textWidth(w, font, size) > width && w.length > 1) {
        let cut = w.length - 1;
        while (cut > 1 && textWidth(w.slice(0, cut), font, size) > width) cut--;
        out.push(w.slice(0, cut));
        w = w.slice(cut);
      }
      line = w;
    }
    out.push(line);
  }
  return out;
}

/** A PDF string literal: WinAnsi bytes, with ( ) \ escaped and bytes above 126 as octal. */
function pdfString(text: string, font: FontName): string {
  let s = '(';
  for (const ch of text) {
    const b = glyph(ch, font)[0];
    if (b === 0x28 || b === 0x29 || b === 0x5c) s += `\\${String.fromCharCode(b)}`;
    else if (b < 32 || b > 126) s += `\\${b.toString(8).padStart(3, '0')}`;
    else s += String.fromCharCode(b);
  }
  return `${s})`;
}

const num = (n: number) => (Math.round(n * 100) / 100).toString();

/** Builds an A4 PDF page by page. Positions are in points from the top-left corner. */
export class PdfDoc {
  readonly width = 595.28;
  readonly height = 841.89;
  private pages: string[] = [];
  private ops: string[] = [];

  constructor(private title: string) {}

  /** Ends the current page and starts a new one. */
  addPage() {
    this.pages.push(this.ops.join('\n'));
    this.ops = [];
  }

  /** Text at (x, y-from-top), on its baseline; grey is 0 (black) to 1 (white). */
  text(x: number, y: number, text: string, opts: { font?: FontName; size?: number; grey?: number } = {}) {
    const font = opts.font ?? 'regular';
    const size = opts.size ?? 11;
    const g = num(opts.grey ?? 0);
    this.ops.push(`BT ${g} ${g} ${g} rg /${font === 'bold' ? 'F2' : 'F1'} ${num(size)} Tf ${num(x)} ${num(this.height - y)} Td ${pdfString(text, font)} Tj ET`);
  }

  /** A thin line from (x1, y1) to (x2, y2), from the top-left. */
  line(x1: number, y1: number, x2: number, y2: number, grey = 0.75) {
    const g = num(grey);
    this.ops.push(`${g} ${g} ${g} RG 0.6 w ${num(x1)} ${num(this.height - y1)} m ${num(x2)} ${num(this.height - y2)} l S`);
  }

  /** The finished file. */
  bytes(): Uint8Array {
    const pages = [...this.pages, this.ops.join('\n')];
    const objects: string[] = [];
    const n = pages.length;
    // 1 catalogue, 2 page list, 3 and 4 fonts, 5 information, then a page and its content for each page.
    const pageIds = pages.map((_, i) => 6 + i * 2);
    objects.push('<< /Type /Catalog /Pages 2 0 R >>');
    objects.push(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${n} >>`);
    objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    objects.push(`<< /Title ${pdfString(this.title, 'regular')} /Producer (ScholarHelm JA) >>`);
    pages.forEach((content, i) => {
      objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(this.width)} ${num(this.height)}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageIds[i]! + 1} 0 R >>`);
      objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    });
    // Every character above is a single byte (text is written as escapes), so length = bytes.
    let out = '%PDF-1.4\n%âãÏÓ\n';
    const offsets: number[] = [];
    objects.forEach((body, i) => {
      offsets.push(out.length);
      out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    });
    const xref = out.length;
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (const o of offsets) out += `${String(o).padStart(10, '0')} 00000 n \n`;
    out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
    return bytes;
  }
}
