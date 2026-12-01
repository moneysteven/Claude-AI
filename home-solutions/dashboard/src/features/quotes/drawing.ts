// To-scale window/door drawing: a TypeScript port of the website estimator's preview
// (../../../../src/sections/estimator/model.js drawPreview / defaultSize / previewColour and
// ../../../../src/lib/icons.js iconTypeFor). Same geometry, same classes (est-pv-*), same
// colours, so a quote line in the dashboard looks exactly like the line the customer drew.
// Inches; origin at the bottom-centre, y up is negative. Illustrative only, not a specification.
import { BUSINESS } from "@website/config";

export type DrawType =
  | "slider" | "picture" | "awning" | "casement" | "louver" | "singlehung"
  | "swing" | "sliding" | "shower" | "railing" | "blind" | "storefront" | "curtainwall";

/** Product fields the drawing needs (DB product or quote line). */
export interface DrawProduct { name?: string | null; slug?: string | null; category?: string | null; material?: string | null }

/** Same rules as the website's iconTypeFor(product). */
export function iconTypeFor(p: DrawProduct = {}): DrawType {
  const n = `${p.name || ""} ${p.slug || ""}`.toLowerCase();
  const cat = p.category || "";
  if (/curtain/.test(n)) return "curtainwall";
  if (/store ?front/.test(n)) return "storefront";
  if (cat === "blinds" || /shade|blind/.test(n)) return "blind";
  if (cat === "railings" || /railing/.test(n)) return "railing";
  if (cat === "showers" || /shower/.test(n)) return "shower";
  if (/louver|louvre|jalousie/.test(n)) return "louver";
  if (/casement/.test(n)) return "casement";
  if (/awning|vent/.test(n)) return "awning";
  if (/single hung|singlehung|push up/.test(n)) return "singlehung";
  if (/picture|fixed/.test(n)) return "picture";
  if (cat === "windows") return "slider";
  if (/slid/.test(n)) return "sliding";
  if (cat === "doors") return "swing";
  if (cat === "commercial") return "storefront";
  return "picture";
}

/** Size printed in the product name, e.g. "… 32″×80″ (White)" -> {w:32,h:80}. */
export function fixedSize(name: string | null | undefined): { w: number; h: number } | null {
  const m = /(\d+(?:\.\d+)?)\s*[″"]\s*[×x]\s*(\d+(?:\.\d+)?)\s*[″"]/.exec(name || "");
  return m ? { w: Number(m[1]), h: Number(m[2]) } : null;
}

/** Sensible starting size for the preview (staff edit it). Same table as the website. */
export function defaultSize(p: DrawProduct): { w: number; h: number } {
  const f = fixedSize(p.name);
  if (f) return f;
  const t: Partial<Record<DrawType, [number, number]>> = {
    swing: [36, 80], sliding: [72, 80], shower: [36, 72], railing: [96, 42], storefront: [72, 84], curtainwall: [144, 120], blind: [48, 60]
  };
  const v = t[iconTypeFor(p)];
  return v ? { w: v[0], h: v[1] } : { w: 36, h: 48 };
}

/** "Friction Casement" + uPVC -> "uPVC Friction Casement" (website displayName). */
export function displayName(p: { name: string; material?: string | null }): string {
  const m = p.material || "";
  return /^(aluminium|upvc)$/i.test(m) && !p.name.toLowerCase().includes(m.toLowerCase()) ? `${m} ${p.name}` : p.name;
}

/** Finish swatches exactly as on the site (settings.finishes from the DB wins when present). */
export function swatches(fromDb?: Record<string, string> | null): Record<string, string> {
  return { ...BUSINESS.finishes.swatches, ...(fromDb ?? {}) };
}

/** Frame colour (website previewColour). */
export function previewColour(p: DrawProduct, finish: string | null | undefined, sw: Record<string, string>): string {
  if (finish && sw[finish]) return sw[finish]!;
  const n = `${p?.name || ""} ${p?.material || ""}`;
  if (/bronze/i.test(n)) return sw.Bronze ?? "#5A4636";
  if (/mahogany|wood/i.test(n)) return sw.Wood ?? "#8A5A3B";
  if (/white|steel/i.test(n)) return sw.White ?? "#F4F5F2";
  return sw.Anodised ?? "#B9BEC4";
}

/** "wood" | "alu" | "" texture for the frame (website data-tex). */
export const finishTexture = (finish: string | null | undefined) => (/wood/i.test(finish || "") ? "wood" : /anodi/i.test(finish || "") ? "alu" : "");

export const LIMITS = { w: [12, 240] as const, h: [12, 192] as const, qty: [1, 99] as const };

/* ---------- drawing primitives (verbatim geometry from model.js) ---------- */
const r = (x: number, y: number, w: number, h: number, cls: string, extra = "") =>
  `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" class="${cls}"${extra}/>`;
const ringPath = (x: number, y: number, w: number, h: number, t: number) =>
  `M${x} ${y}h${w}v${h}h${-w}Z M${x + t} ${y + t}v${h - 2 * t}h${w - 2 * t}v${-(h - 2 * t)}Z`;
const fr = (x: number, y: number, w: number, h: number, t: number) => `<path class="est-pv-frame" d="${ringPath(x, y, w, h, Math.min(t, w / 4, h / 4))}"/>`;
const gl = (x: number, y: number, w: number, h: number) => r(x, y, w, h, "est-pv-glass");
const ln = (d: string, cls = "est-pv-line") => `<path class="${cls}" d="${d}"/>`;
const sash = (x: number, y: number, w: number, h: number, t: number) => gl(x + t, y + t, w - 2 * t, h - 2 * t) + fr(x, y, w, h, t);

/** SVG markup (no <svg> wrapper) for one opening, w × h inches. */
export function drawPreview(type: DrawType, w: number, h: number, p: DrawProduct = {}): string {
  const x = -w / 2, y = -h, T = 2.5, t = 2;
  const ix = x + T, iy = y + T, iw = w - 2 * T, ih = h - 2 * T;
  const name = (p.name || "").toLowerCase();
  let s = "";
  switch (type) {
    case "picture":
      s = gl(ix, iy, iw, ih) + fr(x, y, w, h, T); break;
    case "slider": {
      const n = 2, pw = (iw + t) / n;
      for (let i = 0; i < n; i++) s += sash(ix + i * (pw - t), iy, pw, ih, t);
      s += fr(x, y, w, h, T); break;
    }
    case "singlehung": {
      const ph = (ih + t) / 2;
      s = sash(ix, iy, iw, ph, t) + sash(ix, iy + ph - t, iw, ph, t) + fr(x, y, w, h, T); break;
    }
    case "casement": {
      const pw = iw / 2;
      s = sash(ix, iy, pw, ih, t) + sash(ix + pw, iy, pw, ih, t) + fr(x, y, w, h, T) +
        ln(`M${ix + pw} ${iy}L${ix} ${iy + ih / 2}L${ix + pw} ${iy + ih}M${ix + pw} ${iy}L${ix + iw} ${iy + ih / 2}L${ix + pw} ${iy + ih}`, "est-pv-dash");
      break;
    }
    case "awning": {
      const top = ih * 0.45;
      s = gl(ix, iy, iw, top) + sash(ix, iy + top, iw, ih - top, t) + fr(x, y, w, h, T) +
        ln(`M${ix} ${iy + ih}L${ix + iw / 2} ${iy + top}L${ix + iw} ${iy + ih}`, "est-pv-dash"); break;
    }
    case "louver": {
      const n = Math.max(3, Math.round(ih / 4.5)), step = ih / n;
      s = gl(ix, iy, iw, ih);
      for (let i = 1; i < n; i++) s += ln(`M${ix} ${iy + i * step + step * 0.3}L${ix + iw} ${iy + i * step - step * 0.1}`);
      s += fr(x, y, w, h, T); break;
    }
    case "sliding": {
      const n = 2, pw = (iw + t) / n;
      for (let i = 0; i < n; i++) s += sash(ix + i * (pw - t), iy, pw, ih, t);
      s += fr(x, y, w, h, T); break;
    }
    case "swing": {
      if (/6-panel/.test(name)) {
        s = r(ix, iy, iw, ih, "est-pv-leaf");
        const cw = (iw - 9) / 2, rh = (ih - 12) / 3;
        for (let c = 0; c < 2; c++) for (let k = 0; k < 3; k++) s += r(ix + 3 + c * (cw + 3), iy + 3 + k * (rh + 3), cw, rh, "est-pv-panel");
      } else if (/wrought|oval|fanlight|french|texas|tuscany/.test(name)) {
        s = r(ix, iy, iw, ih, "est-pv-leaf") + `<ellipse cx="0" cy="${iy + ih * 0.35}" rx="${iw * 0.3}" ry="${ih * 0.25}" class="est-pv-glass"/>`;
      } else {
        s = gl(ix + t, iy + t, iw - 2 * t, ih * 0.55) + r(ix + t, iy + ih * 0.62, iw - 2 * t, ih * 0.36, "est-pv-panel");
      }
      s += fr(x, y, w, h, T) + `<circle cx="${x + w - 6}" cy="${y + h * 0.52}" r="1.4" class="est-pv-knob"/>`; break;
    }
    case "shower": {
      const n = /screen/.test(name) ? 1 : 2, pw = w / n;
      for (let i = 0; i < n; i++) s += r(x + i * pw + 0.5, y, pw - 1, h, "est-pv-glass est-pv-glass--shower");
      s += ln(`M${x} ${y}V0`, "est-pv-line est-pv-line--metal"); break;
    }
    case "railing": {
      const n = Math.max(1, Math.ceil(w / 48)), pw = w / n;
      for (let i = 0; i < n; i++) s += r(x + i * pw + 1.5, y + 3, pw - 3, h - 4, "est-pv-glass");
      for (let i = 0; i <= n; i++) s += ln(`M${x + i * pw} ${y}V0`, "est-pv-line est-pv-line--metal");
      s += ln(`M${x - 1} ${y}H${x + w + 1}`, "est-pv-line est-pv-line--metal"); break;
    }
    case "blind":
      s = gl(ix, iy, iw, ih) + r(ix, iy, iw, ih * 0.58, "est-pv-shade") + fr(x, y, w, h, T); break;
    case "storefront": {
      const tr = Math.min(18, ih * 0.2), side = Math.min(iw * 0.18, 24), dw = (iw - 2 * side) / 2;
      s = gl(ix, iy, iw, ih) +
        ln(`M${ix} ${iy + tr}H${ix + iw}M${ix + side} ${iy + tr}V0M${ix + iw - side} ${iy + tr}V0M0 ${iy + tr}V0`, "est-pv-mullion") +
        ln(`M${-dw * 0.5} ${iy + ih * 0.55}h${dw * 0.3}M${dw * 0.2} ${iy + ih * 0.55}h${dw * 0.3}`, "est-pv-line est-pv-line--metal") +
        fr(x, y, w, h, T); break;
    }
    case "curtainwall": {
      const cols = Math.max(1, Math.ceil(w / 60)), rows = Math.max(1, Math.ceil(h / 60));
      s = gl(x, y, w, h);
      let d = "";
      for (let i = 1; i < cols; i++) d += `M${x + (w * i) / cols} ${y}V0`;
      for (let i = 1; i < rows; i++) d += `M${x} ${y + (h * i) / rows}H${x + w}`;
      s += (d ? ln(d, "est-pv-mullion") : "") + fr(x, y, w, h, T); break;
    }
    default:
      s = gl(ix, iy, iw, ih) + fr(x, y, w, h, T);
  }
  return s;
}

export const clamp = (v: number, [a, b]: readonly [number, number]) => Math.min(b, Math.max(a, v));

/** "4′ 0″" like the website's caption. */
export const ftIn = (n: number) => { const ft = Math.floor(n / 12), i = +(n - ft * 12).toFixed(2); return `${ft}′ ${i}″`; };

/** Website camera zoom: fit the opening in the 120×96 viewBox (108 × 82 usable). */
export const zoomFor = (w: number, h: number) => Math.min(1, 108 / w, 82 / h);
