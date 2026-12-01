// Data for Settings (DASHBOARD-BRIEF §4 "Settings", owner only). Row Level Security lets only the
// owner write settings, branches, price rules and staff; every change is audited by the DB triggers
// (app.audit_row). The website reads the same rows through public_settings() / public_branches(),
// so an edit here shows on the site after a reload (hours, OPEN NOW badges, phones, pins…).
//   - counter PIN reset: reset_staff_pin(p_staff_id) (migration 2026120209_reports_settings.sql;
//     staff_pins is unreadable to every API role, so a plain DELETE is refused)
//   - sample data: load_sample_data() / clear_sample_data() (owner only)
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { Enum, Row, Update } from "@/lib/database.types";

export type SettingsRow = Row<"settings">;
export type BranchRow = Row<"branches">;
export type StaffRowFull = Row<"staff">;
export type PriceRuleRow = Row<"price_rules">;
export type StaffRole = Enum<"staff_role">;

type UntypedRpc = (fn: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;
export const rpcUntyped = supabase.rpc.bind(supabase) as unknown as UntypedRpc;

/** Database messages are written for people already (e.g. the last-owner guard); fall back to a plain sentence. */
export function errText(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e ?? "");
  if (/permission denied|row-level security|42501/i.test(m)) return "Only the owner can change this.";
  if (/Failed to fetch|NetworkError|network/i.test(m)) return "No connection. Check your internet and try again.";
  return m || "Something went wrong. Try again.";
}

export const settingsKeys = { row: ["settings", "row"] as const, branches: ["settings", "branches"] as const, staff: ["settings", "staff"] as const, rules: ["settings", "price_rules"] as const };

/** After any settings write: every screen that reads settings, branches or staff refetches. */
export function invalidateSettings(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: ["settings"] });
  void qc.invalidateQueries({ queryKey: ["branches"] });
  void qc.invalidateQueries({ queryKey: ["staff"] });
}

export function useSettingsRow() {
  return useQuery({
    queryKey: settingsKeys.row,
    staleTime: 60_000,
    queryFn: async (): Promise<SettingsRow | null> => {
      const { data, error } = await supabase.from("settings").select("*").eq("id", 1).maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    }
  });
}

export async function updateSettings(patch: Update<"settings">): Promise<SettingsRow> {
  const { data, error } = await supabase.from("settings").update(patch).eq("id", 1).select("*").single();
  if (error) throw new Error(error.message);
  return data;
}

export function useBranchRows() {
  return useQuery({
    queryKey: settingsKeys.branches,
    staleTime: 60_000,
    queryFn: async (): Promise<BranchRow[]> => {
      const { data, error } = await supabase.from("branches").select("*").order("sort_order");
      if (error) throw new Error(error.message);
      return data ?? [];
    }
  });
}

export async function updateBranch(id: string, patch: Update<"branches">): Promise<BranchRow> {
  const { data, error } = await supabase.from("branches").update(patch).eq("id", id).select("*").single();
  if (error) throw new Error(error.message);
  return data;
}

export function useStaffRows() {
  return useQuery({
    queryKey: settingsKeys.staff,
    staleTime: 30_000,
    queryFn: async (): Promise<StaffRowFull[]> => {
      const { data, error } = await supabase.from("staff").select("*").order("created_at");
      if (error) throw new Error(error.message);
      return data ?? [];
    }
  });
}

export async function updateStaff(id: string, patch: Update<"staff">): Promise<StaffRowFull> {
  const { data, error } = await supabase.from("staff").update(patch).eq("id", id).select("*").single();
  if (error) throw new Error(error.message);
  return data;
}

export async function resetStaffPin(id: string): Promise<boolean> {
  const { data, error } = await rpcUntyped("reset_staff_pin", { p_staff_id: id });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export function usePriceRules() {
  return useQuery({
    queryKey: settingsKeys.rules,
    staleTime: 60_000,
    queryFn: async (): Promise<PriceRuleRow[]> => {
      const { data, error } = await supabase.from("price_rules").select("*").order("category").order("material");
      if (error) throw new Error(error.message);
      return data ?? [];
    }
  });
}

export async function updatePriceRule(id: string, patch: Update<"price_rules">): Promise<PriceRuleRow> {
  const { data, error } = await supabase.from("price_rules").update(patch).eq("id", id).select("*").single();
  if (error) throw new Error(error.message);
  return data;
}

export async function setSampleData(on: boolean): Promise<void> {
  const { error } = await rpcUntyped(on ? "load_sample_data" : "clear_sample_data");
  if (error) throw new Error(error.message);
}

/* ---------------------------------------------------------------- hours */

export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Day = (typeof DAYS)[number];
export const DAY_LABEL: Record<Day, string> = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
/** Same shape the website reads: {"mon":["09:00","17:00"], …, "sun":null}. */
export type Hours = Record<Day, [string, string] | null>;

export function parseHours(v: unknown): Hours | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const out = {} as Hours;
  for (const d of DAYS) {
    const x = o[d];
    out[d] = Array.isArray(x) && x.length === 2 && typeof x[0] === "string" && typeof x[1] === "string" ? [x[0], x[1]] : null;
  }
  return out;
}

/** "" when valid, else a sentence for the first problem. */
export function hoursError(h: Hours): string {
  for (const d of DAYS) {
    const x = h[d];
    if (!x) continue;
    if (!/^\d{2}:\d{2}$/.test(x[0]) || !/^\d{2}:\d{2}$/.test(x[1])) return `Enter an opening and closing time for ${DAY_LABEL[d]}.`;
    if (x[0] >= x[1]) return `${DAY_LABEL[d]}: closing time must be after opening time.`;
  }
  return "";
}

/** "9:00 AM" from "09:00". */
export function time12(t: string): string {
  const [h, m] = t.split(":").map(Number);
  if (h === undefined || m === undefined || Number.isNaN(h)) return t;
  const ap = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${ap}`;
}

/* ---------------------------------------------------------------- backups */

/** Every public table the owner may read (staff_pins is unreadable by design: PIN hashes never leave the DB). */
export const BACKUP_TABLES = [
  "settings", "branches", "staff", "customers", "properties", "products", "product_costs", "price_rules", "suppliers",
  "quotes", "quote_lines", "quote_versions", "site_visit_requests", "site_visits", "visit_measurements", "visit_photos",
  "jobs", "job_tasks", "invoices", "payments", "sales", "sale_items", "expenses", "cash_drawer_sessions",
  "stock_items", "stock_item_costs", "stock_levels", "stock_movements", "stock_transfers", "stock_transfer_lines",
  "purchase_orders", "purchase_order_lines", "site_events", "site_event_daily", "audit_log"
] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];

type AnyFrom = (t: string) => { select: (c: string) => { range: (a: number, b: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }> } };

/** Reads a whole table in pages of 1000 (PostgREST's default cap), as the signed-in owner (RLS applies). */
export async function readTable(table: BackupTable, onPage?: (n: number) => void): Promise<Record<string, unknown>[]> {
  const from = supabase.from.bind(supabase) as unknown as AnyFrom;
  const out: Record<string, unknown>[] = [];
  const size = 1000;
  for (let i = 0; ; i += size) {
    const { data, error } = await from(table).select("*").range(i, i + size - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as Record<string, unknown>[];
    out.push(...rows);
    onPage?.(out.length);
    if (rows.length < size) break;
  }
  return out;
}
