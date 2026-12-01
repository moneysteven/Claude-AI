import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { BUSINESS } from "@website/config";
import { supabase } from "./supabase";
import { useStaff } from "./session";
import { can } from "./permissions";

/**
 * Branch context. The owner/manager can pick "All branches" or any branch; branch managers,
 * sales reps and installers are locked to their home branch (staff.branch_id).
 * Screens read `scope` and filter their queries ONLY with branchFilter() (never a raw .eq on branch_id):
 *
 *   const { scope } = useBranch();
 *   const { data } = useQuery({ queryKey: qk.list("quotes", scope), queryFn: async () =>
 *     (await branchFilter(supabase.from("quotes").select("*"), scope)).data });
 *
 * `scope` can be a value that is not a branch uuid: "unassigned" for a branch-locked user with no home
 * branch, or a website slug while the DB branches table is unreachable. branchFilter() turns those into a
 * filter that matches no rows (an empty state), instead of PostgREST's 22P02 "invalid input syntax for type uuid".
 */

export interface Branch {
  id: string;            // DB uuid; while the DB branches table is unreachable, the website slug (labels only: never a filter id)
  name: string;          // exactly as on the website
  shortName: string;     // "Negril" for "Negril (Head Office)"
  address: string;
  phones: string[];
  fax?: string;
  lat: number;
  lng: number;
  approxPin: boolean;    // 8 of 9 pins are town-level [Owner to fill in: exact map pins]
}

export const ALL_BRANCHES = "all" as const;
export type BranchScope = string | typeof ALL_BRANCHES;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** True for a real DB branch id. Website slugs ("negril") and "unassigned" are not. */
export const isBranchId = (v: string | null | undefined): v is string => typeof v === "string" && UUID_RE.test(v);
/** Matches no row: used when the scope is not a real branch id. */
const NO_BRANCH = "00000000-0000-0000-0000-000000000000";

/**
 * The only way to filter a query by branch. "all" ⇒ no filter; a branch uuid ⇒ .eq(column, uuid);
 * anything else ("unassigned", a website slug) ⇒ a filter that matches nothing (empty result, no error).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function branchFilter<Q extends { eq: (column: any, value: any) => Q }>(q: Q, scope: BranchScope, column = "branch_id"): Q {
  if (scope === ALL_BRANCHES) return q;
  return q.eq(column, isBranchId(scope) ? scope : NO_BRANCH);
}

/** Realtime channel filter for the same scope (undefined = all rows the user's RLS allows). */
export function branchRealtimeFilter(scope: BranchScope, column = "branch_id"): string | undefined {
  if (scope === ALL_BRANCHES) return undefined;
  return `${column}=eq.${isBranchId(scope) ? scope : NO_BRANCH}`;
}

const shortName = (n: string) => n.replace(/\s*\(.*\)\s*/, "").trim();

/** The 9 branches from the website's single source of truth: labels/addresses only until the DB is reachable.
 *  Their ids are slugs, so branchFilter() treats them as "no branch" and they can never reach a uuid filter. */
export const WEBSITE_BRANCHES: Branch[] = BUSINESS.branches.map((b) => ({
  id: b.id, name: b.name, shortName: shortName(b.name), address: b.address, phones: b.phones, fax: b.fax,
  lat: b.lat, lng: b.lng, approxPin: Boolean(b.approx)
}));

async function fetchBranches(): Promise<Branch[]> {
  const { data, error } = await supabase.from("branches").select("*").eq("active", true).order("sort_order");
  if (error || !data || data.length === 0) return WEBSITE_BRANCHES;
  // public.branches: id, slug, name, address, phones[], fax, lat, lng, location_approximate, sort_order, active.
  // Falls back to the website facts per branch for any missing field.
  return (data as Array<Record<string, unknown>>).map((r) => {
    const name = String(r.name ?? "");
    const site = WEBSITE_BRANCHES.find((w) => w.id === r.slug || w.name === name || w.shortName === shortName(name));
    const phones = Array.isArray(r.phones) ? (r.phones as string[]) : site?.phones ?? [];
    return {
      id: String(r.id),
      name: name || site?.name || "Branch",
      shortName: shortName(name || site?.name || "Branch"),
      address: (r.address as string) ?? site?.address ?? "",
      phones,
      fax: (r.fax as string | undefined) ?? site?.fax,
      lat: Number(r.lat ?? site?.lat ?? 0),
      lng: Number(r.lng ?? site?.lng ?? 0),
      approxPin: Boolean(r.location_approximate ?? site?.approxPin ?? true)
    };
  });
}

interface BranchContextValue {
  branches: Branch[];
  /** "all" or a branch id */
  scope: BranchScope;
  setScope: (s: BranchScope) => void;
  /** the user may not leave their home branch */
  locked: boolean;
  current: Branch | null;
  byId: (id: string | null | undefined) => Branch | undefined;
}

const BranchContext = createContext<BranchContextValue | null>(null);
const STORE_KEY = "hs:branch-scope";

export function BranchProvider({ children }: { children: ReactNode }) {
  const { staff, role, status } = useStaff();
  // RLS: only active staff can read branches, so wait for the staff row (key includes the user).
  const { data: branches = WEBSITE_BRANCHES, isSuccess } = useQuery({
    queryKey: ["branches", staff?.id], queryFn: fetchBranches, staleTime: 5 * 60_000, enabled: status === "active"
  });
  const locked = Boolean(role) && !can(role, "branch.viewAll");

  const [picked, setPicked] = useState<BranchScope>(() => {
    try { return localStorage.getItem(STORE_KEY) || ALL_BRANCHES; } catch { return ALL_BRANCHES; }
  });

  // A locked user with no home branch yet sees nothing rather than everything.
  const scope: BranchScope = locked ? (staff?.branch_id ?? "unassigned") : picked;

  const setScope = useCallback((s: BranchScope) => {
    if (locked) return;
    setPicked(s);
    try { localStorage.setItem(STORE_KEY, s); } catch { /* private mode */ }
  }, [locked]);

  // If a saved branch no longer exists, fall back to All branches. Only once the DB branches have really
  // loaded (before that, `branches` is the website fallback whose slug ids never match a saved uuid), and
  // never from the slug fallback that fetchBranches returns on error.
  const fromDb = isSuccess && branches !== WEBSITE_BRANCHES;
  useEffect(() => {
    if (!fromDb || locked || picked === ALL_BRANCHES || !branches.length || branches.some((b) => b.id === picked)) return;
    setPicked(ALL_BRANCHES);
    try { localStorage.setItem(STORE_KEY, ALL_BRANCHES); } catch { /* private mode */ }
  }, [fromDb, branches, picked, locked]);

  const value = useMemo<BranchContextValue>(() => {
    const byId = (id: string | null | undefined) => branches.find((b) => b.id === id);
    return { branches, scope, setScope, locked, current: scope === ALL_BRANCHES ? null : byId(scope) ?? null, byId };
  }, [branches, scope, setScope, locked]);

  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
}

export function useBranch(): BranchContextValue {
  const v = useContext(BranchContext);
  if (!v) throw new Error("useBranch must be used inside <BranchProvider>");
  return v;
}

/** Label for the current scope: "All branches" or the branch's short name. */
export function scopeLabel(scope: BranchScope, branches: Branch[]): string {
  if (scope === ALL_BRANCHES) return "All branches";
  return branches.find((b) => b.id === scope)?.shortName ?? "No branch assigned";
}
