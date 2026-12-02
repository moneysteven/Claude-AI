// Data for the Quotes screens. Reads with React Query (RLS decides what each role sees);
// every write that touches price, status or totals goes through the DB RPCs:
//   price_quote(p_quote_id, p_payload)       re-price / status change; saves a quote_versions snapshot each time
//   convert_quote_to_job(p_quote_id, …)       accepted quote -> job + invoice (safe to press twice)
// A new phone / walk-in / WhatsApp / email quote is a plain insert (RLS + app.guard_quotes set the number,
// author and times), then its lines go in through price_quote so the first version is recorded.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { qk } from "@/lib/queryClient";
import { branchFilter, branchRealtimeFilter, type BranchScope } from "@/lib/branches";
import { useRealtime } from "@/lib/realtime";
import type { Enum, Json, Row } from "./types";

export type QuoteStatus = Enum<"quote_status">;
export type QuoteSource = Enum<"quote_source">;
export type QuoteRow = Row<"quotes">;
export type QuoteLineRow = Row<"quote_lines">;
export type ProductRow = Row<"products">;
export type PriceRuleRow = Row<"price_rules">;
export type SettingsRow = Row<"settings">;

/** Kanban columns (brief §4): New → Measuring → Pricing → Sent → Accepted / Lost. Expired quotes sit in Lost. */
export const COLUMNS: { status: QuoteStatus; label: string; hint: string }[] = [
  { status: "new", label: "New", hint: "Call the customer back" },
  { status: "measuring", label: "Measuring", hint: "Site visit to measure" },
  { status: "pricing", label: "Pricing", hint: "Work out the price" },
  { status: "sent", label: "Sent", hint: "Waiting on the customer" },
  { status: "accepted", label: "Accepted", hint: "Convert to a job" },
  { status: "lost", label: "Lost", hint: "Lost or expired" }
];
export const columnOf = (s: QuoteStatus): QuoteStatus => (s === "expired" ? "lost" : s);
/** Statuses whose age timer counts (the customer is waiting on us). */
export const WAITING_ON_US: QuoteStatus[] = ["new", "measuring", "pricing"];

export const SOURCE_LABEL: Record<QuoteSource, string> = { website: "Website", phone: "Phone", walk_in: "Walk-in", whatsapp: "WhatsApp", email: "Email" };

/** Lost reasons offered as quick picks (free text is always allowed). Feeds the Reports lost-reason breakdown. */
export const LOST_REASONS = ["Price too high", "Went with another supplier", "No reply from customer", "Project postponed or cancelled", "Could not supply in time"];

export interface BoardQuote {
  id: string; number: string; status: QuoteStatus; branch_id: string; source: QuoteSource;
  customer_name: string | null; customer_phone: string | null; customer: { name: string } | null;
  total: number | null; subtotal: number | null; created_at: string; updated_at: string;
  sent_at: string | null; accepted_at: string | null; lost_at: string | null; first_response_at: string | null;
  lost_reason: string | null; is_sample: boolean; bulk_flagged: boolean; line_count: number; item_count: number;
}

const BOARD_COLS = "id, number, status, branch_id, source, customer_name, customer_phone, total, subtotal, created_at, updated_at, sent_at, accepted_at, lost_at, first_response_at, lost_reason, is_sample, bulk_flagged, customer:customers(name), quote_lines(quantity)";

/** Closed quotes (accepted / lost / expired) stay on the board for this many days. */
export const CLOSED_DAYS = 45;

export const quoteKeys = {
  board: (scope: BranchScope, q: string) => qk.list("quotes", scope, { q }),
  detail: (id: string) => qk.detail("quotes", id),
  versions: (id: string) => ["quotes", "versions", id] as const,
  photo: (path: string) => ["quotes", "photo", path] as const
};

export function useQuoteBoard(scope: BranchScope, search: string) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: quoteKeys.board(scope, search),
    queryFn: async (): Promise<BoardQuote[]> => {
      const since = new Date(Date.now() - CLOSED_DAYS * 86_400_000).toISOString();
      let q = supabase.from("quotes").select(BOARD_COLS)
        .or(`status.in.(new,measuring,pricing,sent),updated_at.gte.${since}`)
        .order("created_at", { ascending: false }).limit(500);
      const s = search.trim();
      if (s) {
        const safe = s.replace(/[,()*%]/g, " ").trim();
        const digits = s.replace(/\D/g, "");
        const ors = [`number.ilike.%${safe}%`, `customer_name.ilike.%${safe}%`];
        if (digits.length >= 4) ors.push(`customer_phone.ilike.%${digits.slice(-7)}%`);
        q = q.or(ors.join(","));
      }
      const { data, error } = await branchFilter(q, scope);
      if (error) throw new Error(error.message);
      return ((data ?? []) as unknown as Array<Record<string, unknown>>).map((r) => {
        const lines = (r.quote_lines as Array<{ quantity: number }> | null) ?? [];
        return {
          ...(r as unknown as BoardQuote),
          total: r.total === null ? null : Number(r.total),
          subtotal: r.subtotal === null ? null : Number(r.subtotal),
          line_count: lines.length,
          item_count: lines.reduce((a, l) => a + (Number(l.quantity) || 0), 0)
        };
      });
    }
  });
  const filter = branchRealtimeFilter(scope);
  useRealtime("quotes", { filter }, () => void qc.invalidateQueries({ queryKey: ["quotes"] }));
  useRealtime("quote_lines", {}, () => void qc.invalidateQueries({ queryKey: ["quotes", "list"] }));
  return query;
}

export interface QuoteDetail {
  quote: QuoteRow;
  lines: QuoteLineRow[];
  customer: { id: string; name: string; phone: string; email: string | null } | null;
  job: { id: string; number: string } | null;
}

/** One quote with its lines, customer and job (the editor's data). */
async function fetchQuoteDetail(id: string): Promise<QuoteDetail | null> {
  const byNumber = /^HS-QS?-\d+$/i.test(id);
  const q = supabase.from("quotes").select("*");
  const { data: quote, error } = await (byNumber ? q.eq("number", id.toUpperCase()) : q.eq("id", isUuid(id) ? id : NIL)).maybeSingle();
  if (error) throw new Error(error.message);
  if (!quote) return null;
  const [lines, customer, job] = await Promise.all([
    supabase.from("quote_lines").select("*").eq("quote_id", quote.id).order("position").order("created_at"),
    quote.customer_id ? supabase.from("customers").select("id, name, phone, email").eq("id", quote.customer_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
    supabase.from("jobs").select("id, number").eq("quote_id", quote.id).maybeSingle()
  ]);
  if (lines.error) throw new Error(lines.error.message);
  return {
    quote, lines: lines.data ?? [],
    customer: (customer.data as QuoteDetail["customer"]) ?? null,
    job: job.error ? null : ((job.data as QuoteDetail["job"]) ?? null)
  };
}

/**
 * Warm the editor's data before a card opens it, so the View Transition morphs the card into the real
 * editor (not a skeleton). Called on hover / focus / press of a board card; a no-op when already cached.
 */
export function prefetchQuote(qc: ReturnType<typeof useQueryClient>, id: string) {
  return qc.prefetchQuery({ queryKey: quoteKeys.detail(id), queryFn: () => fetchQuoteDetail(id), staleTime: 15_000 });
}

export function useQuote(id: string | undefined) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: quoteKeys.detail(id ?? "none"),
    enabled: Boolean(id),
    queryFn: () => fetchQuoteDetail(id!)
  });
  const qid = query.data?.quote.id;
  useRealtime("quotes", { filter: qid ? `id=eq.${qid}` : undefined, enabled: Boolean(qid) }, () => void qc.invalidateQueries({ queryKey: quoteKeys.detail(id ?? "none") }));
  return query;
}

export function useQuoteVersions(quoteId: string | undefined) {
  return useQuery({
    queryKey: quoteKeys.versions(quoteId ?? "none"),
    enabled: Boolean(quoteId),
    queryFn: async () => {
      const { data, error } = await supabase.from("quote_versions")
        .select("id, version, subtotal, total, created_at, created_by, snapshot").eq("quote_id", quoteId!).order("version", { ascending: false }).limit(50);
      if (error) throw new Error(error.message);
      return data ?? [];
    }
  });
}

export function useProducts() {
  return useQuery({
    queryKey: ["products", "list", "quotes"],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<ProductRow[]> => {
      const { data, error } = await supabase.from("products").select("*").eq("active", true).order("sort_order");
      if (error) throw new Error(error.message);
      return data ?? [];
    }
  });
}

export function usePriceRules() {
  return useQuery({
    queryKey: ["price_rules", "list"],
    staleTime: 60_000,
    queryFn: async (): Promise<PriceRuleRow[]> => {
      const { data, error } = await supabase.from("price_rules").select("*").eq("active", true);
      if (error) throw new Error(error.message);
      return data ?? [];
    }
  });
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings", "row"],
    staleTime: 60_000,
    queryFn: async (): Promise<SettingsRow | null> => {
      const { data, error } = await supabase.from("settings").select("*").eq("id", 1).maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    }
  });
}

export function useStaffNames() {
  return useQuery({
    queryKey: ["staff", "names"],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Record<string, string>> => {
      const { data } = await supabase.from("staff").select("id, name, email");
      const m: Record<string, string> = {};
      for (const s of data ?? []) m[s.id] = s.name || (s.email ?? "").split("@")[0] || "Staff";
      return m;
    }
  });
}

/** Signed URL (10 minutes) for the customer's photo in the private quote-photos bucket. Staff only (storage RLS). */
export function useQuotePhoto(path: string | null | undefined) {
  return useQuery({
    queryKey: quoteKeys.photo(path ?? "none"),
    enabled: Boolean(path),
    staleTime: 8 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("quote-photos").createSignedUrl(path!, 600);
      if (error) throw new Error(error.message);
      return data.signedUrl;
    }
  });
}

/* ---------- writes ---------- */

export interface PriceLinePayload {
  id?: string; product?: string; product_name?: string; material?: string | null; model?: string | null; finish?: string | null;
  width_in?: number | null; height_in?: number | null; quantity?: number; unit_price?: number | null;
  size_to_confirm?: boolean; price_note?: string | null;
}
export interface PricePayload {
  lines?: PriceLinePayload[]; remove_line_ids?: string[]; gct_rate?: number | null; discount?: number;
  valid_until?: string | null; status?: QuoteStatus; lost_reason?: string | null; notes?: string | null; assigned_to?: string | null;
}

/** Friendly error text from a PostgREST / RPC error (the DB raises plain-English messages). */
export const errText = (e: unknown) => {
  const m = (e as { message?: string })?.message ?? String(e);
  return m.replace(/^.*?ERROR:\s*/, "");
};

export async function priceQuote(quoteId: string, payload: PricePayload): Promise<{ version: number; total: number | null }> {
  const { data, error } = await supabase.rpc("price_quote", { p_quote_id: quoteId, p_payload: payload as unknown as Json });
  if (error) throw new Error(error.message);
  const d = data as Record<string, unknown> | null;
  return { version: Number(d?.version ?? 0), total: d?.total === null || d?.total === undefined ? null : Number(d.total) };
}

export async function convertToJob(quoteId: string): Promise<{ job_id: string; job_number: string; created: boolean }> {
  const { data, error } = await supabase.rpc("convert_quote_to_job", { p_quote_id: quoteId });
  if (error) throw new Error(error.message);
  const d = data as Record<string, unknown>;
  return { job_id: String(d.job_id), job_number: String(d.job_number), created: Boolean(d.created) };
}

export const NIL = "00000000-0000-0000-0000-000000000000";
export const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
