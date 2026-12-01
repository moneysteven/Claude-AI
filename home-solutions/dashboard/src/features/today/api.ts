import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { qk } from "@/lib/queryClient";
import { ALL_BRANCHES, isBranchId, type BranchScope } from "@/lib/branches";

/**
 * Data for the Today screen. Two SECURITY INVOKER RPCs from migration 2026120202_today.sql
 * (RLS decides what each role can count; nothing here reads cost or profit):
 *   today_summary(p_branch)            tiles + branch league
 *   today_activity(p_branch, p_limit)  live feed, newest first (last 7 days)
 * Until the integrator regenerates database.types.ts the two functions are called through a
 * narrow untyped cast (UntypedRpc below) and their results are typed here.
 */

export interface TodayTiles {
  new_quotes: number; new_quotes_today: number;
  visit_requests: number; visits_today: number; awaiting_price: number;
  sent_value_week: number; sent_count_week: number; sent_unpriced_week: number;
  deposits_today: number; deposits_count_today: number;
  counter_sales_today: number; counter_count_today: number;
  installs_week: number;
}

export interface LeagueRow {
  branch_id: string; slug: string; name: string; sort_order: number;
  sales: number; won: number; decided: number;
  response_mins: number | null; awaiting_response: number; activity_today: number;
}

export interface TodaySummary {
  today: string; week_start: string; tiles: TodayTiles; league: LeagueRow[]; has_sample: boolean;
}

export type ActivityKind = "quote" | "quote_sent" | "quote_accepted" | "visit_request" | "payment" | "sale" | "installed";

export interface ActivityLine {
  qty: number; name: string; material: string | null; finish: string | null; w: number | null; h: number | null; stc: boolean;
}

export interface ActivityRow {
  id: string; kind: ActivityKind; at: string; branch_id: string; ref_id: string; ref: string | null;
  who: string | null; source: string | null; amount: number | null; status: string | null;
  lines: ActivityLine[] | null; line_count: number | null;
  detail: Record<string, unknown> | null; is_sample: boolean;
}

type UntypedRpc = (fn: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
const rpc = supabase.rpc.bind(supabase) as unknown as UntypedRpc;

/** Matches no branch: same rule as branchFilter() for a scope that is not a branch uuid. */
const NO_BRANCH = "00000000-0000-0000-0000-000000000000";
/** RPC argument for the branch scope: "all" ⇒ null (every branch RLS allows), uuid ⇒ it, anything else ⇒ nothing. */
export const branchArg = (scope: BranchScope): string | null => (scope === ALL_BRANCHES ? null : isBranchId(scope) ? scope : NO_BRANCH);

const num = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v));
const numOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

export const todayKeys = {
  summary: (scope: string) => qk.stats("today", scope),
  activity: (scope: string) => qk.list("today-activity", scope),
  all: ["stats", "today"] as const,
  allActivity: ["today-activity"] as const
};

export function useTodaySummary(scope: BranchScope, enabled = true) {
  return useQuery({
    queryKey: todayKeys.summary(scope),
    enabled,
    // Realtime invalidates on every change; the interval only rolls the day/week windows over.
    refetchInterval: 5 * 60_000,
    queryFn: async (): Promise<TodaySummary> => {
      const { data, error } = await rpc("today_summary", { p_branch: branchArg(scope) });
      if (error) throw new Error(error.message);
      const d = (data ?? {}) as Record<string, unknown>;
      const t = (d.tiles ?? {}) as Record<string, unknown>;
      const tiles = Object.fromEntries(Object.entries(t).map(([k, v]) => [k, num(v)])) as unknown as TodayTiles;
      const league = ((d.league ?? []) as Array<Record<string, unknown>>).map((r) => ({
        branch_id: String(r.branch_id), slug: String(r.slug ?? ""), name: String(r.name ?? ""), sort_order: num(r.sort_order),
        sales: num(r.sales), won: num(r.won), decided: num(r.decided), response_mins: numOrNull(r.response_mins),
        awaiting_response: num(r.awaiting_response), activity_today: num(r.activity_today)
      }));
      return { today: String(d.today ?? ""), week_start: String(d.week_start ?? ""), tiles, league, has_sample: Boolean(d.has_sample) };
    }
  });
}

export function useTodayActivity(scope: BranchScope, enabled = true, limit = 30) {
  return useQuery({
    queryKey: todayKeys.activity(scope),
    enabled,
    refetchInterval: 5 * 60_000,
    queryFn: async (): Promise<ActivityRow[]> => {
      const { data, error } = await rpc("today_activity", { p_branch: branchArg(scope), p_limit: limit });
      if (error) throw new Error(error.message);
      return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
        id: String(r.id), kind: r.kind as ActivityKind, at: String(r.at), branch_id: String(r.branch_id), ref_id: String(r.ref_id),
        ref: (r.ref as string | null) ?? null, who: (r.who as string | null) ?? null, source: (r.source as string | null) ?? null,
        amount: numOrNull(r.amount), status: (r.status as string | null) ?? null,
        lines: Array.isArray(r.lines) ? (r.lines as Array<Record<string, unknown>>).map((l) => ({
          qty: num(l.qty), name: String(l.name ?? ""), material: (l.material as string | null) ?? null, finish: (l.finish as string | null) ?? null,
          w: numOrNull(l.w), h: numOrNull(l.h), stc: Boolean(l.stc)
        })) : null,
        line_count: numOrNull(r.line_count), detail: (r.detail as Record<string, unknown> | null) ?? null, is_sample: Boolean(r.is_sample)
      }));
    }
  });
}
