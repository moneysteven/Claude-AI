// Made-to-measure pricing (DASHBOARD-BRIEF §2/§4): sq ft × price rule + finish surcharge + installation per opening.
// Every rate is NULL until the owner fills it in Settings → Price rules; while it is NULL the editor shows
// [Owner to fill in: …] and staff type the unit price by hand. Nothing here invents a number.
// Totals mirror the database exactly (app.quote_before_write): the DB always recalculates on save.
import type { PriceRuleRow, ProductRow, SettingsRow } from "./api";
import { formatJMD } from "@/lib/format";

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const sqFt = (w: number, h: number) => round2((w * h) / 144);

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

/** Most specific active rule for a product + finish (category, then material, then finish). */
export function matchRule(rules: PriceRuleRow[], product: Pick<ProductRow, "category" | "material"> | null, finish: string | null): PriceRuleRow | null {
  if (!product) return null;
  let best: { r: PriceRuleRow; score: number } | null = null;
  for (const r of rules) {
    if (!r.active) continue;
    if (r.category && r.category !== product.category) continue;
    if (r.material && norm(r.material) !== norm(product.material)) continue;
    if (r.finish && norm(r.finish) !== norm(finish)) continue;
    const score = (r.category ? 4 : 0) + (r.material ? 2 : 0) + (r.finish ? 1 : 0);
    if (!best || score > best.score) best = { r, score };
  }
  return best?.r ?? null;
}

export interface RuleQuote {
  /** suggested unit price for ONE opening, or null while a needed rate is missing */
  unit: number | null;
  sqft: number | null;
  rate: number | null;
  surcharge: number | null;
  installation: number | null;
  /** owner placeholders still missing (rendered with <OwnerFill>) */
  missing: string[];
  note: string | null;
}

/** Price one made-to-measure opening from the rules. */
export function priceFromRules(opts: {
  product: Pick<ProductRow, "category" | "material" | "name"> | null; finish: string | null; width: number | null; height: number | null;
  rules: PriceRuleRow[]; settings: Pick<SettingsRow, "installation_rate_per_opening"> | null; withInstallation: boolean;
}): RuleQuote {
  const { product, finish, width, height, rules, settings, withInstallation } = opts;
  const rule = matchRule(rules, product, finish);
  const what = [product?.material, product?.category].filter(Boolean).join(" ");
  const missing: string[] = [];
  const rate = rule?.rate_per_sq_ft ?? null;
  if (rate === null) missing.push(`rate per sq ft for ${what || "this product"}`);
  const surcharge = finish ? rule?.finish_surcharge_per_sq_ft ?? null : 0;
  if (finish && surcharge === null) missing.push(`${finish} finish surcharge per sq ft`);
  const installation = withInstallation ? rule?.installation_per_opening ?? settings?.installation_rate_per_opening ?? null : 0;
  if (withInstallation && installation === null) missing.push("installation rate per opening");
  const area = width && height ? sqFt(width, height) : null;
  if (area === null) return { unit: null, sqft: null, rate, surcharge, installation, missing, note: null };
  if (rate === null || surcharge === null || installation === null) return { unit: null, sqft: area, rate, surcharge, installation, missing, note: null };
  const unit = round2(area * (Number(rate) + Number(surcharge)) + Number(installation));
  const parts = [`${area.toFixed(2)} sq ft × ${formatJMD(rate)}`];
  if (finish && Number(surcharge) > 0) parts.push(`${finish} finish ${formatJMD(surcharge)}/sq ft`);
  if (withInstallation && Number(installation) > 0) parts.push(`installation ${formatJMD(installation)}`);
  return { unit, sqft: area, rate, surcharge, installation, missing, note: parts.join(" + ") };
}

export interface Totals { subtotal: number | null; discount: number; gctAmount: number | null; total: number | null }

/** Same arithmetic as the database: any unpriced line ⇒ subtotal/total NULL ("TBC"). */
export function quoteTotals(lines: { unit_price: number | null; quantity: number }[], discount: number, gctRate: number | null): Totals {
  if (!lines.length || lines.some((l) => l.unit_price === null)) return { subtotal: null, discount, gctAmount: null, total: null };
  const subtotal = round2(lines.reduce((a, l) => a + round2(Number(l.unit_price) * l.quantity), 0));
  const net = subtotal - discount;
  const gctAmount = gctRate === null ? 0 : round2((net * gctRate) / 100);
  return { subtotal, discount, gctAmount, total: round2(net + gctAmount) };
}

/** Largest discount this role may give (null = any up to the subtotal; 0 = none). Mirrors app.quote_before_write. */
export function maxDiscount(role: string | null, subtotal: number | null, settings: Pick<SettingsRow, "sales_rep_max_discount_pct"> | null): number | null {
  if (role !== "sales_rep") return subtotal;
  const pct = settings?.sales_rep_max_discount_pct ?? null;
  if (pct === null || subtotal === null) return 0;
  return round2((subtotal * Number(pct)) / 100);
}
