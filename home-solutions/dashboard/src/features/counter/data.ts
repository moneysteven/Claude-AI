import { useEffect, useState, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { branchFilter, isBranchId } from "@/lib/branches";
import { useRealtime } from "@/lib/realtime";
import { qk } from "@/lib/queryClient";
import { jamaicaDateKey, normalizeJamaicanPhone } from "@/lib/format";
import type { Row } from "@/lib/database.types";
import { listQueue, loadCatalog, saveCatalog, subscribeQueue, syncQueue } from "./queue";
import type { CounterItem, QueuedSale } from "./types";

/* ------------------------------------------------------------------ online + queue state */

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); };
}
export function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}

// Auto-sync, registered once per tab when the counter code first loads (and kept while the app is open,
// even after leaving the Counter screen): on reconnect, on load, and every 30s while sales are waiting.
// syncQueue() shares one run per tab and takes a cross-tab lock, and the DB dedupes on client_id,
// so however often this fires, each sale is recorded exactly once.
let autoSyncStarted = false;
export function startAutoSync() {
  if (autoSyncStarted || typeof window === "undefined") return;
  autoSyncStarted = true;
  window.addEventListener("online", () => { void syncQueue(); });
  window.setInterval(() => {
    if (!navigator.onLine) return;
    void listQueue().then((q) => { if (q.some((s) => s.status === "pending")) void syncQueue(); }).catch(() => undefined);
  }, 30_000);
  if (navigator.onLine) void syncQueue();
}

/** Sales waiting on this device (all branches), live across tabs. */
export function useQueue() {
  const [list, setList] = useState<QueuedSale[]>([]);
  const [syncing, setSyncing] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = () => { void listQueue().then((l) => { if (alive) setList(l); }).catch(() => undefined); };
    load();
    const off = subscribeQueue(load);
    return () => { alive = false; off(); };
  }, []);
  const syncNow = async () => {
    setSyncing(true);
    try { return await syncQueue(); } finally { setSyncing(false); }
  };
  return { list, pending: list.filter((s) => s.status === "pending"), parked: list.filter((s) => s.status === "error"), syncing, syncNow };
}

/* ------------------------------------------------------------------ catalogue */

/** Counter stock with the quantity at `branchId`. Falls back to the copy cached on this device when offline. */
export function useCounterItems(branchId: string | null) {
  const qc = useQueryClient();
  const enabled = isBranchId(branchId);
  const q = useQuery({
    queryKey: qk.list("counter-items", branchId ?? "none"),
    enabled,
    networkMode: "always",
    queryFn: async (): Promise<{ items: CounterItem[]; cachedAt: string | null }> => {
      const bid = branchId!;
      try {
        if (!navigator.onLine) throw new Error("offline");
        const [items, levels] = await Promise.all([
          supabase.from("stock_items").select("id, sku, barcode, name, category, unit, sell_price, is_sample").eq("active", true).order("name"),
          branchFilter(supabase.from("stock_levels").select("stock_item_id, qty"), bid)
        ]);
        if (items.error) throw items.error;
        if (levels.error) throw levels.error;
        const qty = new Map((levels.data ?? []).map((l) => [l.stock_item_id, Number(l.qty)]));
        const list: CounterItem[] = (items.data ?? []).map((i) => ({
          ...i, sell_price: i.sell_price === null ? null : Number(i.sell_price), qty: qty.has(i.id) ? qty.get(i.id)! : null
        }));
        void saveCatalog(bid, list);
        return { items: list, cachedAt: null };
      } catch (err) {
        const cached = await loadCatalog(bid);
        if (cached) return { items: cached.items, cachedAt: cached.at };
        throw err;
      }
    }
  });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["counter-items"] }); };
  useRealtime("stock_levels", { filter: enabled ? `branch_id=eq.${branchId}` : undefined, enabled }, refresh);
  // A price, name or barcode change reaches the cart straight away (the cart re-reads its items from this list).
  useRealtime("stock_items", { enabled }, refresh);
  return q;
}

/** Exact match on barcode or SKU (what a scanner or a typed code gives). */
export function findByCode(items: CounterItem[], code: string): CounterItem | undefined {
  const c = code.trim();
  if (!c) return undefined;
  return items.find((i) => i.barcode === c) ?? items.find((i) => i.sku.toLowerCase() === c.toLowerCase());
}

export function searchItems(items: CounterItem[], q: string): CounterItem[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  return items.filter((i) => {
    const hay = `${i.name} ${i.sku} ${i.barcode ?? ""} ${i.category.replace("_", " ")}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/* ------------------------------------------------------------------ settings (receipt) */

export interface ReceiptSettings { business_name: string | null; legal_name: string | null; receipt_footer: string | null; email: string | null; is_sample_mode: boolean }
const SETTINGS_KEY = "hs:counter-receipt-settings";
export function useReceiptSettings() {
  return useQuery({
    queryKey: ["settings", "counter-receipt"],
    networkMode: "always",
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<ReceiptSettings> => {
      try {
        const { data, error } = await supabase.from("settings").select("business_name, legal_name, receipt_footer, email, sample_data_enabled").eq("id", 1).maybeSingle();
        if (error) throw error;
        const s: ReceiptSettings = {
          business_name: data?.business_name ?? null, legal_name: data?.legal_name ?? null, receipt_footer: data?.receipt_footer ?? null,
          email: data?.email ?? null, is_sample_mode: Boolean(data?.sample_data_enabled)
        };
        try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* private mode */ }
        return s;
      } catch (err) {
        try { const c = localStorage.getItem(SETTINGS_KEY); if (c) return JSON.parse(c) as ReceiptSettings; } catch { /* ignore */ }
        throw err;
      }
    }
  });
}

/* ------------------------------------------------------------------ cash drawer */

export type DrawerSession = Row<"cash_drawer_sessions">;
export function useOpenDrawer(branchId: string | null) {
  const qc = useQueryClient();
  const enabled = isBranchId(branchId);
  const q = useQuery({
    queryKey: qk.list("cash-drawer", branchId ?? "none", { open: true }),
    enabled,
    queryFn: async () => {
      const { data, error } = await branchFilter(supabase.from("cash_drawer_sessions").select("*"), branchId!)
        .is("closed_at", null).order("opened_at", { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return (data ?? null) as DrawerSession | null;
    }
  });
  useRealtime("cash_drawer_sessions", { filter: enabled ? `branch_id=eq.${branchId}` : undefined, enabled },
    () => { void qc.invalidateQueries({ queryKey: ["cash-drawer"] }); });
  return q;
}

/* ------------------------------------------------------------------ today's sales */

export interface TodaySale extends Pick<Row<"sales">, "id" | "receipt_no" | "client_id" | "total" | "sold_at" | "status" | "customer_name" | "customer_phone" | "is_sample" | "branch_id"> {
  sale_items: { quantity: number; description: string | null; unit_price: number; sku: string | null }[];
  payments: { method: Row<"payments">["method"]; amount: number; tendered: number | null; change_given: number | null; is_refund: boolean; voided_at: string | null }[];
}

/** Start of a Jamaica day as an ISO instant (Jamaica is UTC-5 all year, no DST). */
export const jamaicaDayStart = (key = jamaicaDateKey()) => `${key}T00:00:00-05:00`;

export function useTodaySales(branchId: string | null) {
  const qc = useQueryClient();
  const enabled = isBranchId(branchId);
  const day = jamaicaDateKey();
  const q = useQuery({
    queryKey: qk.list("counter-sales", branchId ?? "none", { day }),
    enabled,
    queryFn: async () => {
      const { data, error } = await branchFilter(
        supabase.from("sales").select("id, receipt_no, client_id, total, sold_at, status, customer_name, customer_phone, is_sample, branch_id, sale_items(quantity, description, unit_price, sku), payments(method, amount, tendered, change_given, is_refund, voided_at)"),
        branchId!
      ).gte("sold_at", jamaicaDayStart(day)).order("sold_at", { ascending: false }).limit(50);
      if (error) throw error;
      return (data ?? []) as unknown as TodaySale[];
    }
  });
  useRealtime("sales", { filter: enabled ? `branch_id=eq.${branchId}` : undefined, enabled },
    () => { void qc.invalidateQueries({ queryKey: ["counter-sales"] }); });
  return q;
}

/* ------------------------------------------------------------------ customers */

export interface CustomerHit { id: string; name: string; phone: string; branch_id: string | null }
/** The customer with this phone, if this user may see them (RLS). DB phones are stored +1XXXXXXXXXX. */
export async function lookupCustomer(phone: string): Promise<CustomerHit | null> {
  const d = normalizeJamaicanPhone(phone);
  if (!d || !navigator.onLine) return null;
  const { data } = await supabase.from("customers").select("id, name, phone, branch_id").eq("phone", `+1${d}`).maybeSingle();
  return (data as CustomerHit | null) ?? null;
}
