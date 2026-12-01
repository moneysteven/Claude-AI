// Data for Catalogue & stock (DASHBOARD-BRIEF §4 "Catalogue & stock").
// Reads: React Query; Row Level Security decides what each role sees (owner / manager: everything;
// branch manager: own branch's stock, purchase orders and transfers, never costs; sales reps and
// installers never reach this screen).
// Writes:
//   - website products: plain updates on public.products (owner / manager only by RLS; audited by
//     app.audit_row). public_products() reads the same row, so the website shows a change after reload.
//   - costs: public.product_costs / public.stock_item_costs (owner / manager only by RLS)
//   - stock quantities ONLY through movements: adjust_stock, stock_take, receive_purchase_order,
//     transfers (status changes move the stock in the DB triggers)
//   - transfers / purchase orders are created with their lines in one call (create_stock_transfer /
//     create_purchase_order, migration 2026120207_catalogue.sql)
import { useQuery } from "@tanstack/react-query";
import { BUSINESS } from "@website/config";
import { supabase } from "@/lib/supabase";
import { qk } from "@/lib/queryClient";
import { ALL_BRANCHES, branchFilter, type BranchScope } from "@/lib/branches";
import type { Enum, Row } from "@/lib/database.types";
import type { Json } from "../../../../dashboard-types/database.types";

export type Product = Row<"products">;
export type ProductCost = Row<"product_costs">;
export type ProductCategory = Enum<"product_category">;
export type StockItem = Row<"stock_items">;
export type StockItemCost = Row<"stock_item_costs">;
export type StockLevel = Row<"stock_levels">;
export type StockMovement = Row<"stock_movements">;
export type StockCategory = Enum<"stock_category">;
export type StockReason = Enum<"stock_reason">;
export type Supplier = Row<"suppliers">;
export type PurchaseOrder = Row<"purchase_orders">;
export type PurchaseOrderLine = Row<"purchase_order_lines">;
export type PoStatus = Enum<"po_status">;
export type Transfer = Row<"stock_transfers">;
export type TransferLine = Row<"stock_transfer_lines">;
export type TransferStatus = Enum<"transfer_status">;

export const PRODUCT_CATEGORIES: { id: ProductCategory; label: string }[] = [
  { id: "windows", label: "Windows" }, { id: "doors", label: "Doors" }, { id: "showers", label: "Showers" },
  { id: "railings", label: "Railings" }, { id: "blinds", label: "Blinds" }, { id: "commercial", label: "Commercial" }
];
export const productCategoryLabel = (c: string) => PRODUCT_CATEGORIES.find((x) => x.id === c)?.label ?? c;

export const STOCK_CATEGORIES: { id: StockCategory; label: string }[] = [
  { id: "tiles", label: "Tiles" }, { id: "bathroom_fixtures", label: "Bathroom fixtures" }, { id: "kitchen_supplies", label: "Kitchen supplies" },
  { id: "hardware", label: "Hardware" }, { id: "glass", label: "Glass" }, { id: "profiles", label: "Profiles" }
];
export const stockCategoryLabel = (c: string) => STOCK_CATEGORIES.find((x) => x.id === c)?.label ?? c;

export const REASON_LABEL: Record<StockReason, string> = {
  opening: "Opening stock", receive: "Received", sale: "Sold", sale_void: "Sale voided", transfer_out: "Transfer out",
  transfer_in: "Transfer in", adjustment: "Adjustment", stock_take: "Stock-take", return: "Customer return", damage: "Damaged / written off"
};
/** Reasons staff may pick for a manual change (the rest are written by sales, transfers and receiving). */
export const MANUAL_REASONS: StockReason[] = ["adjustment", "opening", "return", "damage"];

export const PO_STATUS_LABEL: Record<PoStatus, string> = {
  draft: "Draft", ordered: "Ordered", partly_received: "Partly received", received: "Received", cancelled: "Cancelled"
};
export const TRANSFER_STATUS_LABEL: Record<TransferStatus, string> = { draft: "Draft", sent: "On the way", received: "Received", cancelled: "Cancelled" };

/** The website's finishes (exact swatches from ../src/config.js). */
export const FINISHES: string[] = Array.from(new Set([...BUSINESS.finishes.residential, ...BUSINESS.finishes.commercial]));
export const swatchOf = (finish: string) => BUSINESS.finishes.swatches[finish] ?? "#C9CED6";

export const catalogueKeys = {
  products: ["products", "list"] as const,
  productCosts: ["product_costs", "list"] as const,
  stockItems: ["stock_items", "list"] as const,
  stockCosts: ["stock_item_costs", "list"] as const,
  levels: (scope: BranchScope) => qk.list("stock_levels", scope),
  movements: (itemId: string, scope: BranchScope) => ["stock_movements", itemId, scope] as const,
  suppliers: ["suppliers", "list"] as const,
  pos: (scope: BranchScope) => qk.list("purchase_orders", scope),
  transfers: (scope: BranchScope) => qk.list("stock_transfers", scope)
};

/** Readable error text for a Supabase / PostgREST error. */
export function errText(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  if (/row-level security|permission denied/i.test(m)) return "You don't have permission to do that.";
  if (/duplicate key.*sku/i.test(m)) return "That SKU is already used by another item.";
  if (/duplicate key.*barcode/i.test(m)) return "That barcode is already used by another item.";
  if (/Failed to fetch|NetworkError/i.test(m)) return "Can't reach the database. Check the connection and try again.";
  return m;
}

const must = <T,>(r: { data: T | null; error: unknown }): T => {
  if (r.error) throw new Error(errText(r.error));
  return r.data as T;
};

// ------------------------------------------------------------------ reads
export function useProducts() {
  return useQuery({
    queryKey: catalogueKeys.products,
    queryFn: async () => must(await supabase.from("products").select("*").order("sort_order").order("name")) as Product[]
  });
}

export function useProductCosts(enabled: boolean) {
  return useQuery({
    queryKey: catalogueKeys.productCosts, enabled,
    queryFn: async () => must(await supabase.from("product_costs").select("*")) as ProductCost[]
  });
}

export function useStockItems() {
  return useQuery({
    queryKey: catalogueKeys.stockItems,
    queryFn: async () => must(await supabase.from("stock_items").select("*").order("name")) as StockItem[]
  });
}

export function useStockCosts(enabled: boolean) {
  return useQuery({
    queryKey: catalogueKeys.stockCosts, enabled,
    queryFn: async () => must(await supabase.from("stock_item_costs").select("*")) as StockItemCost[]
  });
}

export function useStockLevels(scope: BranchScope) {
  return useQuery({
    queryKey: catalogueKeys.levels(scope),
    queryFn: async () => must(await branchFilter(supabase.from("stock_levels").select("*"), scope)) as StockLevel[]
  });
}

export function useMovements(itemId: string | null, scope: BranchScope) {
  return useQuery({
    queryKey: catalogueKeys.movements(itemId ?? "", scope), enabled: Boolean(itemId),
    queryFn: async () => must(await branchFilter(
      supabase.from("stock_movements").select("*").eq("stock_item_id", itemId!).order("created_at", { ascending: false }).limit(40), scope
    )) as StockMovement[]
  });
}

export function useSuppliers(enabled = true) {
  return useQuery({
    queryKey: catalogueKeys.suppliers, enabled,
    queryFn: async () => must(await supabase.from("suppliers").select("*").order("name")) as Supplier[]
  });
}

export type PoWithLines = PurchaseOrder & { purchase_order_lines: PurchaseOrderLine[] };
export function usePurchaseOrders(scope: BranchScope) {
  return useQuery({
    queryKey: catalogueKeys.pos(scope),
    queryFn: async () => must(await branchFilter(
      supabase.from("purchase_orders").select("*, purchase_order_lines(*)").order("created_at", { ascending: false }).limit(200), scope
    )) as unknown as PoWithLines[]
  });
}

export type TransferWithLines = Transfer & { stock_transfer_lines: TransferLine[] };
/** Transfers out of OR into the scoped branch: two branchFilter() queries merged (never a raw branch filter). */
export function useTransfers(scope: BranchScope) {
  return useQuery({
    queryKey: catalogueKeys.transfers(scope),
    queryFn: async () => {
      const base = () => supabase.from("stock_transfers").select("*, stock_transfer_lines(*)").order("created_at", { ascending: false }).limit(200);
      if (scope === ALL_BRANCHES) return must(await base()) as unknown as TransferWithLines[];
      const [a, b] = await Promise.all([branchFilter(base(), scope, "from_branch_id"), branchFilter(base(), scope, "to_branch_id")]);
      const rows = [...(must(a) as unknown as TransferWithLines[]), ...(must(b) as unknown as TransferWithLines[])];
      const seen = new Set<string>();
      return rows.filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true))).sort((x, y) => y.created_at.localeCompare(x.created_at));
    }
  });
}

// ------------------------------------------------------------------ writes: website products
export type ProductPatch = Partial<Pick<Product, "name" | "spec" | "finishes_allowed" | "sell_price" | "price_source_note" | "image_path" | "active" | "show_on_website">>;

export async function updateProduct(id: string, patch: ProductPatch): Promise<Product> {
  const row = must(await supabase.from("products").update(patch).eq("id", id).select("*").maybeSingle()) as Product | null;
  if (!row) throw new Error("Only the owner or a manager can change website products.");
  return row;
}

/** Snapshot of the editable fields, for Undo. */
export const productSnapshot = (p: Product): ProductPatch => ({
  name: p.name, spec: p.spec, finishes_allowed: p.finishes_allowed, sell_price: p.sell_price,
  price_source_note: p.price_source_note, image_path: p.image_path, active: p.active, show_on_website: p.show_on_website
});

export async function saveProductCost(productId: string, unitCost: number | null, note: string | null) {
  must(await supabase.from("product_costs").upsert({ product_id: productId, unit_cost: unitCost, cost_note: note }, { onConflict: "product_id" }));
}

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const PHOTO_MAX = 5 * 1024 * 1024;

/** Upload a product photo to the public product-photos bucket; returns its public URL for products.image_path. */
export async function uploadProductPhoto(slug: string, file: File): Promise<string> {
  if (!PHOTO_TYPES.includes(file.type)) throw new Error("Choose a JPG, PNG or WebP photo.");
  if (file.size > PHOTO_MAX) throw new Error("Photos must be 5 MB or smaller.");
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `products/${slug}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const up = await supabase.storage.from("product-photos").upload(path, file, { contentType: file.type, upsert: false, cacheControl: "31536000" });
  if (up.error) throw new Error(/row-level|policy|403|Unauthorized/i.test(up.error.message) ? "Only the owner or a manager can change product photos." : up.error.message);
  return supabase.storage.from("product-photos").getPublicUrl(path).data.publicUrl;
}

// ------------------------------------------------------------------ writes: counter stock
export type StockItemPatch = Partial<Pick<StockItem, "sku" | "barcode" | "name" | "category" | "unit" | "sell_price" | "supplier_id" | "active">>;

export async function createStockItem(item: StockItemPatch & { sku: string; name: string; category: StockCategory }): Promise<StockItem> {
  return must(await supabase.from("stock_items").insert(item).select("*").single()) as StockItem;
}
export async function updateStockItem(id: string, patch: StockItemPatch): Promise<StockItem> {
  const row = must(await supabase.from("stock_items").update(patch).eq("id", id).select("*").maybeSingle()) as StockItem | null;
  if (!row) throw new Error("Only the owner or a manager can edit stock items.");
  return row;
}
export async function saveStockCost(itemId: string, unitCost: number | null) {
  must(await supabase.from("stock_item_costs").upsert({ stock_item_id: itemId, unit_cost: unitCost }, { onConflict: "stock_item_id" }));
}

/** Reorder level per branch. Staff may only write reorder_level (column grant), so update first, insert if missing. */
export async function setReorderLevel(itemId: string, branchId: string, level: number | null) {
  const upd = must(await supabase.from("stock_levels").update({ reorder_level: level }).eq("stock_item_id", itemId).eq("branch_id", branchId).select("stock_item_id")) as unknown[];
  if (upd.length) return;
  must(await supabase.from("stock_levels").insert({ stock_item_id: itemId, branch_id: branchId, reorder_level: level }));
}

export async function adjustStock(itemId: string, branchId: string, delta: number, reason: StockReason, note: string | null) {
  return must(await supabase.rpc("adjust_stock", { p_stock_item_id: itemId, p_branch_id: branchId, p_delta: delta, p_reason: reason, ...(note ? { p_note: note } : {}) }));
}

export async function stockTake(branchId: string, counts: { stock_item_id: string; counted: number }[], note: string | null): Promise<number> {
  return must(await supabase.rpc("stock_take", { p_branch_id: branchId, p_counts: counts as unknown as Json, ...(note ? { p_note: note } : {}) })) as number;
}

// Functions added by migration 2026120207_catalogue.sql are not in the generated types until the
// integrator regenerates them: call them through this narrow, untyped wrapper.
type LooseRpc = (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
const rpcLoose: LooseRpc = (fn, args) => (supabase.rpc as unknown as LooseRpc).call(supabase, fn, args);

export interface NewTransfer { from_branch_id: string; to_branch_id: string; notes: string | null; send: boolean; lines: { stock_item_id: string; quantity: number }[] }
export async function createTransfer(t: NewTransfer): Promise<Transfer> {
  return must(await rpcLoose("create_stock_transfer", { p_payload: t })) as Transfer;
}
export async function setTransferStatus(id: string, status: TransferStatus): Promise<Transfer> {
  const row = must(await supabase.from("stock_transfers").update({ status }).eq("id", id).select("*").maybeSingle()) as Transfer | null;
  if (!row) throw new Error("You can't change this transfer.");
  return row;
}

export interface NewPo {
  branch_id: string; supplier_id: string | null; expected_date: string | null; notes: string | null; status: "draft" | "ordered";
  lines: { stock_item_id: string | null; description: string; quantity: number; unit_cost: number | null }[];
}
export async function createPurchaseOrder(po: NewPo): Promise<PurchaseOrder> {
  return must(await rpcLoose("create_purchase_order", { p_payload: po })) as PurchaseOrder;
}
export async function setPoStatus(id: string, status: PoStatus, patch: Partial<Pick<PurchaseOrder, "ordered_at">> = {}): Promise<PurchaseOrder> {
  const row = must(await supabase.from("purchase_orders").update({ status, ...patch }).eq("id", id).select("*").maybeSingle()) as PurchaseOrder | null;
  if (!row) throw new Error("You can't change this purchase order.");
  return row;
}
export async function receivePurchaseOrder(poId: string, lines: { line_id: string; quantity: number }[]): Promise<PurchaseOrder> {
  return must(await supabase.rpc("receive_purchase_order", { p_po_id: poId, p_lines: lines as unknown as Json })) as PurchaseOrder;
}

export type SupplierPatch = Partial<Pick<Supplier, "name" | "phone" | "email" | "address" | "notes" | "active">>;
export async function createSupplier(s: SupplierPatch & { name: string }): Promise<Supplier> {
  return must(await supabase.from("suppliers").insert(s).select("*").single()) as Supplier;
}
export async function updateSupplier(id: string, s: SupplierPatch): Promise<Supplier> {
  const row = must(await supabase.from("suppliers").update(s).eq("id", id).select("*").maybeSingle()) as Supplier | null;
  if (!row) throw new Error("You can't edit this supplier.");
  return row;
}
export async function deleteSupplier(id: string) {
  const rows = must(await supabase.from("suppliers").delete().eq("id", id).select("id")) as unknown[];
  if (!rows.length) throw new Error("Only the owner can delete a supplier.");
}

// ------------------------------------------------------------------ helpers
/** "12.5" -> 12.5 ; "" -> null ; invalid -> NaN */
export function parseAmount(v: string): number | null {
  const s = v.replace(/[,\s]/g, "").replace(/^JMD\$?|^\$/i, "");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

export const qtyText = (n: number | null | undefined) =>
  n === null || n === undefined ? "—" : new Intl.NumberFormat("en-JM", { maximumFractionDigits: 3 }).format(Number(n));

export type LevelState = "out" | "low" | "ok" | "negative" | "unset";
export function levelState(qty: number, reorder: number | null): LevelState {
  if (qty < 0) return "negative";
  if (qty === 0) return "out";
  if (reorder === null) return "unset";
  return qty <= reorder ? "low" : "ok";
}

export const NEEDS_REORDER: readonly LevelState[] = ["low", "out", "negative"];
export const IS_OUT: readonly LevelState[] = ["out", "negative"];
export type StockRow = { it: StockItem; qty: number; reorder: number | null; state: LevelState; lowAt: number; stocked: number };

/** One row per item for the current scope. Used by the Stock levels list AND the page tiles, so they always agree.
 *  All branches: state is from the total (negative / out), else "low" when any stocked branch needs reordering. */
export function stockRows(items: StockItem[], levels: StockLevel[], all: boolean): StockRow[] {
  return items.map((it) => {
    const ls = levels.filter((l) => l.stock_item_id === it.id);
    const qty = ls.reduce((a, l) => a + Number(l.qty), 0);
    const one = all ? undefined : ls[0];
    const reorder = one?.reorder_level === null || one?.reorder_level === undefined ? null : Number(one.reorder_level);
    const lowAt = ls.filter((l) => NEEDS_REORDER.includes(levelState(Number(l.qty), l.reorder_level === null ? null : Number(l.reorder_level)))).length;
    const state: LevelState = all ? (qty < 0 ? "negative" : qty <= 0 ? "out" : lowAt ? "low" : levelState(qty, null)) : levelState(qty, reorder);
    return { it, qty, reorder, state, lowAt, stocked: ls.length };
  });
}
