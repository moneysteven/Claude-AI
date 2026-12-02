// A tiny, dependency-free PDF 1.4 writer (free, no network). The quote PDF now uses pdf-lib (quotePdf.ts);
// this writer is kept because the Reports export (src/features/reports/export.ts) still imports it. Draws
// A4 pages, the two standard Helvetica fonts (WinAnsi), filled rectangles, lines, text and SVG-path vector shapes (for the exact website logo).
// Enough for a branded quote; no images, no font embedding. Coordinates are in points, origin TOP-left
// (converted to PDF's bottom-left internally).

export type RGB = [number, number, number];
export const hex = (h: string): RGB => {
  const v = h.replace("#", "");
  return [parseInt(v.slice(0, 2), 16) / 255, parseInt(v.slice(2, 4), 16) / 255, parseInt(v.slice(4, 6), 16) / 255];
};

export const A4 = { w: 595.28, h: 841.89 };
type Font = "regular" | "bold";

/* ---------- text encoding (WinAnsi) ---------- */
const WIN: Record<string, number> = {
  "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "™": 0x99
};
const SUB: Record<string, string> = { "″": "\"", "′": "'", "≤": "<=", "≥": ">=", "→": "->", "✓": "v", " ": " ", " ": " " };
export function winAnsi(s: string): number[] {
  const out: number[] = [];
  for (const ch of s) {
    const c = SUB[ch] ?? ch;
    for (const cc of c) {
      const code = cc.codePointAt(0)!;
      if (WIN[cc] !== undefined) out.push(WIN[cc]!);
      else if (code >= 0x20 && code <= 0x7e) out.push(code);
      else if (code >= 0xa0 && code <= 0xff) out.push(code);
      else out.push(0x3f); // "?"
    }
  }
  return out;
}
const pdfString = (s: string) =>
  "(" + winAnsi(s).map((c) => (c === 0x28 || c === 0x29 || c === 0x5c ? "\\" + String.fromCharCode(c) : c < 0x20 || c > 0x7e ? "\\" + c.toString(8).padStart(3, "0") : String.fromCharCode(c))).join("") + ")";

/* ---------- text metrics: Arial/Liberation Sans are metric-compatible with Helvetica ---------- */
let ctx: CanvasRenderingContext2D | null = null;
export function textWidth(s: string, size: number, font: Font = "regular"): number {
  const plain = winAnsi(s).map((c) => String.fromCharCode(c)).join("");
  try {
    ctx ??= document.createElement("canvas").getContext("2d");
    if (ctx) {
      ctx.font = `${font === "bold" ? "bold " : ""}100px Helvetica, Arial, "Liberation Sans", sans-serif`;
      return (ctx.measureText(plain).width / 100) * size;
    }
  } catch { /* no canvas (tests) */ }
  return plain.length * size * (font === "bold" ? 0.58 : 0.53);
}

/** Greedy word wrap to a width. */
export function wrap(s: string, size: number, width: number, font: Font = "regular"): string[] {
  const out: string[] = [];
  for (const para of s.split(/\n/)) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (textWidth(next, size, font) <= width || !line) line = next;
      else { out.push(line); line = word; }
    }
    out.push(line);
  }
  return out;
}

/* ---------- SVG path -> PDF path operators ---------- */
export function svgPathToPdf(d: string, tx: (x: number, y: number) => [number, number]): string {
  const tokens = d.match(/[MLHVQCZmlhvqcz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
  let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0;
  const ops: string[] = [];
  const num = () => Number(tokens[i++]);
  const f = (n: number) => (Math.round(n * 1000) / 1000).toString();
  const pt = (px: number, py: number) => { const [a, b] = tx(px, py); return `${f(a)} ${f(b)}`; };
  while (i < tokens.length) {
    const t = tokens[i]!;
    if (/[A-Za-z]/.test(t)) { cmd = t; i++; if (cmd === "Z" || cmd === "z") { ops.push("h"); x = sx; y = sy; } continue; }
    const rel = cmd === cmd.toLowerCase();
    switch (cmd.toUpperCase()) {
      case "M": { const nx = num() + (rel ? x : 0), ny = num() + (rel ? y : 0); ops.push(`${pt(nx, ny)} m`); x = sx = nx; y = sy = ny; cmd = rel ? "l" : "L"; break; }
      case "L": { x = num() + (rel ? x : 0); y = num() + (rel ? y : 0); ops.push(`${pt(x, y)} l`); break; }
      case "H": { x = num() + (rel ? x : 0); ops.push(`${pt(x, y)} l`); break; }
      case "V": { y = num() + (rel ? y : 0); ops.push(`${pt(x, y)} l`); break; }
      case "Q": {
        const qx = num() + (rel ? x : 0), qy = num() + (rel ? y : 0), ex = num() + (rel ? x : 0), ey = num() + (rel ? y : 0);
        const c1x = x + (2 / 3) * (qx - x), c1y = y + (2 / 3) * (qy - y), c2x = ex + (2 / 3) * (qx - ex), c2y = ey + (2 / 3) * (qy - ey);
        ops.push(`${pt(c1x, c1y)} ${pt(c2x, c2y)} ${pt(ex, ey)} c`); x = ex; y = ey; break;
      }
      case "C": {
        const a = num() + (rel ? x : 0), b = num() + (rel ? y : 0), c = num() + (rel ? x : 0), e = num() + (rel ? y : 0), ex = num() + (rel ? x : 0), ey = num() + (rel ? y : 0);
        ops.push(`${pt(a, b)} ${pt(c, e)} ${pt(ex, ey)} c`); x = ex; y = ey; break;
      }
      default: i++; // unsupported command: skip its number
    }
  }
  return ops.join("\n");
}

/* ---------- document ---------- */
export class PdfDoc {
  private pages: string[][] = [];
  private cur: string[] = [];
  readonly w = A4.w;
  readonly h = A4.h;
  constructor(private meta: { title: string; author?: string }) { this.addPage(); }

  addPage() { this.cur = []; this.pages.push(this.cur); }
  get pageCount() { return this.pages.length; }
  /** Draw on a given page (0-based), e.g. footers after layout. */
  onPage(n: number, draw: () => void) { const keep = this.cur; this.cur = this.pages[n]!; draw(); this.cur = keep; }

  private Y = (y: number) => this.h - y;
  private f = (n: number) => (Math.round(n * 100) / 100).toString();
  private col = ([r, g, b]: RGB) => `${this.f(r)} ${this.f(g)} ${this.f(b)}`;

  rect(x: number, y: number, w: number, h: number, fill: RGB) {
    this.cur.push(`${this.col(fill)} rg ${this.f(x)} ${this.f(this.Y(y + h))} ${this.f(w)} ${this.f(h)} re f`);
  }
  line(x1: number, y1: number, x2: number, y2: number, color: RGB, width = 0.75) {
    this.cur.push(`${this.col(color)} RG ${this.f(width)} w ${this.f(x1)} ${this.f(this.Y(y1))} m ${this.f(x2)} ${this.f(this.Y(y2))} l S`);
  }
  /** Text with its BASELINE at y. align: left (x = start), right (x = end), center. */
  text(s: string, x: number, y: number, opts: { size?: number; font?: Font; color?: RGB; align?: "left" | "right" | "center" } = {}) {
    const size = opts.size ?? 10, font = opts.font ?? "regular";
    const w = opts.align && opts.align !== "left" ? textWidth(s, size, font) : 0;
    const x0 = opts.align === "right" ? x - w : opts.align === "center" ? x - w / 2 : x;
    this.cur.push(`BT ${this.col(opts.color ?? [0, 0, 0])} rg /${font === "bold" ? "F2" : "F1"} ${size} Tf ${this.f(x0)} ${this.f(this.Y(y))} Td ${pdfString(s)} Tj ET`);
  }
  /** Fill an SVG path drawn in its own units: scale s, its origin placed at (ox, oy) (top-left based page coords). */
  svgPath(d: string, ox: number, oy: number, s: number, fill: RGB) {
    const ops = svgPathToPdf(d, (x, y) => [ox + x * s, this.Y(oy + y * s)]);
    this.cur.push(`${this.col(fill)} rg\n${ops}\nf`);
  }

  /** Serialise to a PDF file. */
  toBlob(): Blob {
    const objs: string[] = [];
    const add = (s: string) => { objs.push(s); return objs.length; };
    const catalog = add(""); const pagesId = add("");
    const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    const f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    const pageIds: number[] = [];
    for (const p of this.pages) {
      const content = p.join("\n");
      // content is pure ASCII (pdfString escapes everything else), so length in chars = bytes
      const cid = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
      pageIds.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${this.f(this.w)} ${this.f(this.h)}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${cid} 0 R >>`));
    }
    objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objs[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((i) => `${i} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
    const info = add(`<< /Title ${pdfString(this.meta.title)} /Author ${pdfString(this.meta.author ?? "")} /Producer (Home Solutions Command Centre) >>`);
    let out = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
    const offsets: number[] = [];
    objs.forEach((o, n) => { offsets.push(out.length); out += `${n + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
    out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF`;
    // every char is < 256 (binary comment line + escaped strings), so a 1:1 byte array is exact
    const buf = new Uint8Array(out.length);
    for (let k = 0; k < out.length; k++) buf[k] = out.charCodeAt(k) & 0xff;
    return new Blob([buf], { type: "application/pdf" });
  }
}
