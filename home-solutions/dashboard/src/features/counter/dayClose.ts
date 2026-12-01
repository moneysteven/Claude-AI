import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { branchFilter, isBranchId } from "@/lib/branches";
import { useRealtime } from "@/lib/realtime";
import { qk } from "@/lib/queryClient";
import { jamaicaDateKey } from "@/lib/format";
import type { Enum } from "@/lib/database.types";
import { jamaicaDayStart, type DrawerSession } from "./data";

type Method = Enum<"payment_method">;
interface PayRow { method: Method; kind: Enum<"payment_kind">; amount: number; is_refund: boolean; voided_at: string | null; created_at: string; received_at: string; is_sample: boolean }

export interface DaySummary {
  day: string;
  byMethod: Record<Method, number>;
  byKind: { counter: number; deposit: number; balance: number };
  refunds: number;
  salesCount: number;
  salesTotal: number;
  voidedCount: number;
  /** float + cash in − cash refunds since the drawer opened (what close_cash_drawer will compute now) */
  expectedCash: number | null;
  hasSample: boolean;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function useDaySummary(branchId: string | null, drawer: DrawerSession | null | undefined) {
  const qc = useQueryClient();
  const enabled = isBranchId(branchId) && drawer !== undefined;
  const day = jamaicaDateKey();
  const from = drawer && drawer.opened_at < jamaicaDayStart(day) ? drawer.opened_at : jamaicaDayStart(day);
  const q = useQuery({
    queryKey: qk.stats("counter-day", branchId ?? "none", { day, drawer: drawer?.id ?? null }),
    enabled,
    queryFn: async (): Promise<DaySummary> => {
      const [pays, sales] = await Promise.all([
        branchFilter(supabase.from("payments").select("method, kind, amount, is_refund, voided_at, created_at, received_at, is_sample"), branchId!)
          .gte("created_at", from).limit(5000),
        branchFilter(supabase.from("sales").select("total, status, is_sample"), branchId!).gte("sold_at", jamaicaDayStart(day)).limit(5000)
      ]);
      if (pays.error) throw pays.error;
      if (sales.error) throw sales.error;
      const rows = (pays.data ?? []) as PayRow[];
      const dayStart = jamaicaDayStart(day);
      const byMethod: Record<Method, number> = { cash: 0, card_terminal: 0, bank_transfer: 0, lynk: 0, cheque: 0 };
      const byKind = { counter: 0, deposit: 0, balance: 0 };
      let refunds = 0;
      let drawerCash = 0;
      const sample = drawer?.is_sample ?? false;
      for (const p of rows) {
        if (p.voided_at) continue;
        const v = (p.is_refund ? -1 : 1) * Number(p.amount);
        if (new Date(p.received_at) >= new Date(dayStart)) {
          byMethod[p.method] += v;
          byKind[p.kind] += v;
          if (p.is_refund) refunds += Number(p.amount);
        }
        if (drawer && p.method === "cash" && new Date(p.created_at) >= new Date(drawer.opened_at) && p.is_sample === sample) drawerCash += v;
      }
      const s = sales.data ?? [];
      return {
        day,
        byMethod: Object.fromEntries(Object.entries(byMethod).map(([k, v]) => [k, r2(v)])) as Record<Method, number>,
        byKind: { counter: r2(byKind.counter), deposit: r2(byKind.deposit), balance: r2(byKind.balance) },
        refunds: r2(refunds),
        salesCount: s.filter((x) => x.status === "completed").length,
        salesTotal: r2(s.filter((x) => x.status === "completed").reduce((a, x) => a + Number(x.total), 0)),
        voidedCount: s.filter((x) => x.status === "voided").length,
        expectedCash: drawer ? r2(Number(drawer.opening_float) + drawerCash) : null,
        hasSample: rows.some((p) => p.is_sample) || s.some((x) => x.is_sample)
      };
    }
  });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["stats", "counter-day"] }); };
  useRealtime("payments", { filter: enabled ? `branch_id=eq.${branchId}` : undefined, enabled }, refresh);
  useRealtime("sales", { filter: enabled ? `branch_id=eq.${branchId}` : undefined, enabled }, refresh);
  return q;
}

export function useDrawerHistory(branchId: string | null) {
  return useQuery({
    queryKey: qk.list("cash-drawer", branchId ?? "none", { closed: true }),
    enabled: isBranchId(branchId),
    queryFn: async () => {
      const { data, error } = await branchFilter(supabase.from("cash_drawer_sessions").select("*, closer:staff!cash_drawer_sessions_closed_by_fkey(name)"), branchId!)
        .not("closed_at", "is", null).order("closed_at", { ascending: false }).limit(7);
      if (error) throw error;
      return (data ?? []) as unknown as (DrawerSession & { closer: { name: string | null } | null })[];
    }
  });
}
