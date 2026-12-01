// Editor draft for quote lines: edited locally, saved in one price_quote call (one version per save).
import type { PriceLinePayload, ProductRow, QuoteLineRow } from "./api";
import { defaultSize, fixedSize } from "./drawing";

export interface DraftLine {
  key: string;
  id?: string;                       // existing quote_lines.id
  product_id: string | null;
  product_slug: string | null;
  product_name: string;
  category: string | null;
  material: string | null;
  model: string | null;
  finish: string | null;
  width_in: number | null;
  height_in: number | null;
  quantity: number;
  unit_price: number | null;
  size_to_confirm: boolean;
  price_note: string | null;
  /** UI only: add the installation-per-opening rate when pricing from the rules */
  withInstall: boolean;
}

let seq = 0;
export const newKey = () => `l${++seq}-${Date.now().toString(36)}`;
const n = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));

export function fromRow(l: QuoteLineRow): DraftLine {
  return {
    key: l.id, id: l.id, product_id: l.product_id, product_slug: l.product_slug, product_name: l.product_name,
    category: l.category, material: l.material, model: l.model, finish: l.finish,
    width_in: n(l.width_in), height_in: n(l.height_in), quantity: l.quantity, unit_price: n(l.unit_price),
    size_to_confirm: l.size_to_confirm, price_note: l.price_note, withInstall: true
  };
}

export function fromProduct(p: ProductRow): DraftLine {
  const fixed = fixedSize(p.name);
  const size = fixed ?? (p.fixed_width_in && p.fixed_height_in ? { w: Number(p.fixed_width_in), h: Number(p.fixed_height_in) } : defaultSize({ name: p.name, slug: p.slug, category: p.category }));
  return {
    key: newKey(), product_id: p.id, product_slug: p.slug, product_name: p.name, category: p.category, material: p.material,
    model: null, finish: p.finishes_allowed[0] ?? null, width_in: size.w, height_in: size.h, quantity: 1,
    unit_price: p.sell_price === null ? null : Number(p.sell_price), size_to_confirm: false, price_note: null, withInstall: true
  };
}

/** Fields compared to decide what changed on an existing line. */
const KEYS = ["unit_price", "quantity", "width_in", "height_in", "finish", "size_to_confirm", "price_note"] as const;

export function linePayload(d: DraftLine, orig: QuoteLineRow | undefined): PriceLinePayload | null {
  if (d.id && orig) {
    const o = fromRow(orig);
    const out: PriceLinePayload = { id: d.id };
    let changed = false;
    for (const k of KEYS) if (d[k] !== o[k]) { (out as Record<string, unknown>)[k] = d[k]; changed = true; }
    return changed ? out : null;
  }
  return {
    ...(d.product_slug ? { product: d.product_slug } : {}), product_name: d.product_name, material: d.material, model: d.model, finish: d.finish,
    width_in: d.width_in, height_in: d.height_in, quantity: d.quantity, unit_price: d.unit_price, size_to_confirm: d.size_to_confirm, price_note: d.price_note
  };
}

export function sameDraft(a: DraftLine[], rows: QuoteLineRow[]): boolean {
  if (a.length !== rows.length) return false;
  return a.every((d) => { const r = rows.find((x) => x.id === d.id); return Boolean(r) && linePayload(d, r) === null; });
}
