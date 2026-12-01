// Data for the Reports screen (DASHBOARD-BRIEF §4 "Reports"). Two SECURITY INVOKER RPCs from
// migration 2026120209_reports_settings.sql (RLS decides what each role can count; profit is
// returned only to the owner and managers, NULL for everyone else):
//   report_summary(p_from, p_to, p_branch)   every figure for a branch and a date range
//   report_day_close(p_day, p_branch)        end-of-day close per branch
// Until the integrator regenerates database.types.ts both are called through a narrow untyped cast.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { qk } from "@/lib/queryClient";
import { ALL_BRANCHES, isBranchId, type BranchScope } from "@/lib/branches";

type UntypedRpc = (fn: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
const rpc = supabase.rpc.bind(supabase) as unknown as UntypedRpc;

const NO_BRANCH = "00000000-0000-0000-0000-000000000000";
/** "all" ⇒ null (every branch RLS allows), uuid ⇒ it, anything else ⇒ a branch that matches nothing. */
export const branchArg = (scope: BranchScope): string | null => (scope === ALL_BRANCHES ? null : isBranchId(scope) ? scope : NO_BRANCH);

const num = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v));
const numOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});
const arr = (v: unknown): Obj[] => (Array.isArray(v) ? (v as Obj[]) : []);

export interface PipelineRow { status: string; count: number; value: number | null; unpriced: number }
export interface DailyRow { day: string; quotes: number; accepted_value: number; deposits: number; counter_sales: number }
export interface ProductRow { name: string; slug: string; quoted_qty: number; quoted_lines: number; add_to_quote: number }
export interface FinishRow { finish: string; quoted_qty: number; picked: number }
export interface InstallerRow { staff_id: string; name: string | null; email: string | null; visits_done: number; no_shows: number; openings_measured: number; installs: number; snagging_now: number }
export interface BranchRow { branch_id: string; slug: string; name: string; quotes: number; accepted: number; response_mins: number | null; accepted_value: number | null; deposits: number; counter_sales: number }
export interface Profit {
  counter_revenue: number; counter_revenue_costed: number; counter_cost: number | null; counter_gross_profit: number | null; counter_lines_without_cost: number;
  jobs_revenue_costed: number | null; jobs_cost: number | null; jobs_lines_without_cost: number; expenses: number;
}

export interface ReportSummary {
  from: string; to: string; profitVisible: boolean;
  quotes: { created: number; website: number; accepted: number; lost: number; expired: number; open: number; responded: number;
    avg_response_mins: number | null; median_response_mins: number | null; awaiting_response: number };
  acceptedInRange: { count: number; value: number | null; unpriced: number };
  pipeline: PipelineRow[];
  money: { deposits: number; deposits_count: number; balances: number; counter_sales: number; counter_count: number; by_method: Record<string, number> };
  profit: Profit | null;
  daily: DailyRow[];
  lostReasons: Array<{ reason: string; count: number }>;
  topProducts: ProductRow[];
  topFinishes: FinishRow[];
  funnel: { visits: number; page_views: number; add_to_quote: number; quote_sent: number; accepted: number; visit_booked: number; calls: number; whatsapp: number; directions: number };
  installers: InstallerRow[];
  branches: BranchRow[];
  sampleRows: number;
}

export function parseSummary(raw: unknown): ReportSummary {
  const d = obj(raw);
  const q = obj(d.quotes), a = obj(d.accepted_in_range), m = obj(d.money), f = obj(d.funnel);
  const p = d.profit ? obj(d.profit) : null;
  return {
    from: String(d.from ?? ""), to: String(d.to ?? ""), profitVisible: Boolean(d.profit_visible),
    quotes: {
      created: num(q.created), website: num(q.website), accepted: num(q.accepted), lost: num(q.lost), expired: num(q.expired), open: num(q.open),
      responded: num(q.responded), avg_response_mins: numOrNull(q.avg_response_mins), median_response_mins: numOrNull(q.median_response_mins),
      awaiting_response: num(q.awaiting_response)
    },
    acceptedInRange: { count: num(a.count), value: numOrNull(a.value), unpriced: num(a.unpriced) },
    pipeline: arr(d.pipeline).map((r) => ({ status: String(r.status), count: num(r.count), value: numOrNull(r.value), unpriced: num(r.unpriced) })),
    money: {
      deposits: num(m.deposits), deposits_count: num(m.deposits_count), balances: num(m.balances), counter_sales: num(m.counter_sales), counter_count: num(m.counter_count),
      by_method: Object.fromEntries(Object.entries(obj(m.by_method)).map(([k, v]) => [k, num(v)]))
    },
    profit: p ? {
      counter_revenue: num(p.counter_revenue), counter_revenue_costed: num(p.counter_revenue_costed), counter_cost: numOrNull(p.counter_cost),
      counter_gross_profit: numOrNull(p.counter_gross_profit), counter_lines_without_cost: num(p.counter_lines_without_cost),
      jobs_revenue_costed: numOrNull(p.jobs_revenue_costed), jobs_cost: numOrNull(p.jobs_cost), jobs_lines_without_cost: num(p.jobs_lines_without_cost),
      expenses: num(p.expenses)
    } : null,
    daily: arr(d.daily).map((r) => ({ day: String(r.day), quotes: num(r.quotes), accepted_value: num(r.accepted_value), deposits: num(r.deposits), counter_sales: num(r.counter_sales) })),
    lostReasons: arr(d.lost_reasons).map((r) => ({ reason: String(r.reason ?? ""), count: num(r.count) })),
    topProducts: arr(d.top_products).map((r) => ({ name: String(r.name ?? r.slug ?? ""), slug: String(r.slug ?? ""), quoted_qty: num(r.quoted_qty), quoted_lines: num(r.quoted_lines), add_to_quote: num(r.add_to_quote) })),
    topFinishes: arr(d.top_finishes).map((r) => ({ finish: String(r.finish ?? ""), quoted_qty: num(r.quoted_qty), picked: num(r.picked) })),
    funnel: {
      visits: num(f.visits), page_views: num(f.page_views), add_to_quote: num(f.add_to_quote), quote_sent: num(f.quote_sent), accepted: num(f.accepted),
      visit_booked: num(f.visit_booked), calls: num(f.calls), whatsapp: num(f.whatsapp), directions: num(f.directions)
    },
    installers: arr(d.installers).map((r) => ({
      staff_id: String(r.staff_id), name: (r.name as string | null) ?? null, email: (r.email as string | null) ?? null, visits_done: num(r.visits_done),
      no_shows: num(r.no_shows), openings_measured: num(r.openings_measured), installs: num(r.installs), snagging_now: num(r.snagging_now)
    })),
    branches: arr(d.branches).map((r) => ({
      branch_id: String(r.branch_id), slug: String(r.slug ?? ""), name: String(r.name ?? ""), quotes: num(r.quotes), accepted: num(r.accepted),
      response_mins: numOrNull(r.response_mins), accepted_value: numOrNull(r.accepted_value), deposits: num(r.deposits), counter_sales: num(r.counter_sales)
    })),
    sampleRows: num(d.sample_rows)
  };
}

export interface DrawerRow { id: string; opened_at: string; closed_at: string | null; opening_float: number; expected_cash: number | null; counted_cash: number | null; variance: number | null; is_sample: boolean }
export interface DayCloseRow {
  branch_id: string; slug: string; name: string; sales_count: number; sales_total: number; voided_sales: number;
  deposits: number; balances: number; refunds: number; by_method: Record<string, number>; drawers: DrawerRow[];
}
export interface DayClose { day: string; branches: DayCloseRow[] }

export function parseDayClose(raw: unknown): DayClose {
  const d = obj(raw);
  return {
    day: String(d.day ?? ""),
    branches: arr(d.branches).map((r) => ({
      branch_id: String(r.branch_id), slug: String(r.slug ?? ""), name: String(r.name ?? ""), sales_count: num(r.sales_count), sales_total: num(r.sales_total),
      voided_sales: num(r.voided_sales), deposits: num(r.deposits), balances: num(r.balances), refunds: num(r.refunds),
      by_method: Object.fromEntries(Object.entries(obj(r.by_method)).map(([k, v]) => [k, num(v)])),
      drawers: arr(r.drawers).map((x) => ({
        id: String(x.id), opened_at: String(x.opened_at), closed_at: (x.closed_at as string | null) ?? null, opening_float: num(x.opening_float),
        expected_cash: numOrNull(x.expected_cash), counted_cash: numOrNull(x.counted_cash), variance: numOrNull(x.variance), is_sample: Boolean(x.is_sample)
      }))
    }))
  };
}

export const reportKeys = {
  summary: (scope: string, from: string, to: string) => qk.stats("report", scope, { from, to }),
  dayClose: (scope: string, day: string) => qk.stats("report-day-close", scope, { day }),
  all: ["stats", "report"] as const
};

export function useReportSummary(scope: BranchScope, from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: reportKeys.summary(scope, from, to),
    enabled: enabled && Boolean(from && to) && from <= to,
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const { data, error } = await rpc("report_summary", { p_from: from, p_to: to, p_branch: branchArg(scope) });
      if (error) throw new Error(error.message);
      return parseSummary(data);
    }
  });
}

export function useDayClose(scope: BranchScope, day: string, enabled = true) {
  return useQuery({
    queryKey: reportKeys.dayClose(scope, day),
    enabled: enabled && Boolean(day),
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const { data, error } = await rpc("report_day_close", { p_day: day, p_branch: branchArg(scope) });
      if (error) throw new Error(error.message);
      return parseDayClose(data);
    }
  });
}

export function useSampleMode() {
  return useQuery({
    queryKey: ["settings", "sample-mode"],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("settings").select("sample_data_enabled").eq("id", 1).maybeSingle();
      if (error) throw new Error(error.message);
      return Boolean(data?.sample_data_enabled);
    }
  });
}
