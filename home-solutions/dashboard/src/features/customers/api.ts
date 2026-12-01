// Data for the Customers screens (DASHBOARD-BRIEF §4 "Customers").
// Reads: React Query + supabase-js; Row Level Security decides what each role sees (owner / manager:
// every branch; branch manager and sales rep: their branch, plus customers linked to their branch's
// quotes, visit requests and sales). Writes: plain inserts/updates on public.customers and
// public.properties (RLS + app.guard_customers decide who may change what). Money is read only.
// Nothing here reads cost or profit: sales reps never see either (brief §3).
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { qk } from "@/lib/queryClient";
import { branchFilter, type BranchScope } from "@/lib/branches";
import { parseQuoteNumber } from "@/lib/search";
import { useRealtime } from "@/lib/realtime";
import type { Row } from "@/lib/database.types";
import { normalisePhoneE164 } from "./phone";

export type CustomerRow = Row<"customers">;
export type PropertyRow = Row<"properties">;

export const customerKeys = {
  all: ["customers"] as const,
  list: (scope: BranchScope, params: Record<string, unknown>) => qk.list("customers", scope, params),
  detail: (id: string) => qk.detail("customers", id),
  byPhone: (phone: string) => ["customers", "by-phone", phone] as const
};

/** Readable message for a Supabase / Postgres error. */
export function errText(e: unknown): string {
  const err = e as { message?: string; code?: string } | null;
  const msg = err?.message ?? String(e ?? "");
  if (err?.code === "23505" || /customers_phone_key|duplicate key/i.test(msg)) {
    return "This phone number already belongs to a customer. Search for it instead, or ask the owner or a manager if they are at another branch.";
  }
  if (err?.code === "42501" || /row-level security|permission denied/i.test(msg)) return "You don't have permission to do that for this customer.";
  if (/Failed to fetch|NetworkError/i.test(msg)) return "No connection. Check the internet and try again.";
  return msg || "Something went wrong. Please try again.";
}

const check = <T,>(r: { data: T; error: unknown }): T => { if (r.error) throw r.error; return r.data; };

/* ------------------------------------------------------------------ money */

export interface PaymentLite { amount: number | string; is_refund: boolean; voided_at: string | null }
/** Money received net of refunds, ignoring voided entries. */
export function netPaid(rows: PaymentLite[]): number {
  let n = 0;
  for (const p of rows) {
    if (p.voided_at) continue;
    n += (p.is_refund ? -1 : 1) * Number(p.amount);
  }
  return Math.round(n * 100) / 100;
}

/* ------------------------------------------------------------------ search helpers */

/** Strip characters that would break a PostgREST or() filter. */
export const cleanText = (q: string) => q.replace(/[,()"\\*%:]/g, " ").replace(/\s+/g, " ").trim();

export type SearchIntent =
  | { kind: "none" }
  | { kind: "quote"; number: string }
  | { kind: "phone"; digits: string; e164: string | null }
  | { kind: "text"; text: string };

/** Name, phone (any format: 876 957 9360, 957-9360, +1…) or quote number (HS-Q-0012, q12). */
export function searchIntent(raw: string): SearchIntent {
  const q = raw.trim();
  if (!q) return { kind: "none" };
  const number = parseQuoteNumber(q);
  if (number) return { kind: "quote", number };
  if (/^[\d\s()+.-]+$/.test(q)) {
    let digits = q.replace(/\D/g, "");
    if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
    if (digits.length >= 3) return { kind: "phone", digits, e164: normalisePhoneE164(q) };
  }
  const text = cleanText(q);
  return text.length ? { kind: "text", text } : { kind: "none" };
}

/* ------------------------------------------------------------------ list */

export type ListSort = "recent" | "name";
export interface CustomerListItem {
  id: string; name: string; phone: string; email: string | null; parish: string | null; branch_id: string | null;
  is_sample: boolean; created_at: string; quoteCount: number; jobCount: number; spent: number;
}
export interface UnlinkedQuote { id: string; number: string; customer_name: string | null; customer_phone: string | null; branch_id: string }
export interface CustomerList { rows: CustomerListItem[]; total: number; unlinkedQuotes: UnlinkedQuote[]; forQ: string; forSort: ListSort }

const LIST_COLS = "id, name, phone, email, parish, branch_id, is_sample, created_at, quotes(count), jobs(count)";
type ListRaw = Omit<CustomerListItem, "quoteCount" | "jobCount" | "spent"> & { quotes: { count: number }[]; jobs: { count: number }[] };

async function fetchList(scope: BranchScope, q: string, sort: ListSort, limit: number): Promise<CustomerList> {
  const intent = searchIntent(q);
  let ids: string[] | null = null;
  let unlinkedQuotes: UnlinkedQuote[] = [];
  if (intent.kind === "quote") {
    const quotes = check(await branchFilter(
      supabase.from("quotes").select("id, number, customer_id, customer_name, customer_phone, branch_id").eq("number", intent.number), scope
    ).limit(5)) ?? [];
    ids = quotes.map((x) => x.customer_id).filter((x): x is string => !!x);
    unlinkedQuotes = quotes.filter((x) => !x.customer_id);
  }

  let query = branchFilter(supabase.from("customers").select(LIST_COLS, { count: "exact" }), scope);
  if (ids) query = query.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  if (intent.kind === "phone") query = query.ilike("phone", `%${intent.digits}%`);
  if (intent.kind === "text") query = query.or(`name.ilike.%${intent.text}%,email.ilike.%${intent.text}%`);
  query = sort === "name" ? query.order("name", { ascending: true }) : query.order("created_at", { ascending: false });
  const res = await query.range(0, limit - 1);
  if (res.error) throw res.error;
  const raw = (res.data ?? []) as unknown as ListRaw[];

  const spentBy = new Map<string, PaymentLite[]>();
  if (raw.length) {
    const pays = check(await supabase.from("payments").select("customer_id, amount, is_refund, voided_at").in("customer_id", raw.map((r) => r.id))) ?? [];
    for (const p of pays) if (p.customer_id) spentBy.set(p.customer_id, [...(spentBy.get(p.customer_id) ?? []), p]);
  }
  const rows = raw.map(({ quotes, jobs, ...c }) => ({
    ...c, quoteCount: quotes?.[0]?.count ?? 0, jobCount: jobs?.[0]?.count ?? 0, spent: netPaid(spentBy.get(c.id) ?? [])
  }));
  return { rows, total: res.count ?? rows.length, unlinkedQuotes, forQ: q.trim(), forSort: sort };
}

export function useCustomerList(scope: BranchScope, q: string, sort: ListSort, limit: number) {
  return useQuery({
    queryKey: customerKeys.list(scope, { q: q.trim(), sort, limit }),
    queryFn: () => fetchList(scope, q, sort, limit),
    placeholderData: (prev) => prev
  });
}

/** Live: new website quotes / sales create customers; payments change totals. */
export function useCustomersLive() {
  const qc = useQueryClient();
  const bump = () => void qc.invalidateQueries({ queryKey: customerKeys.all });
  useRealtime("quotes", { event: "INSERT" }, bump);
  useRealtime("payments", {}, bump);
  useRealtime("sales", { event: "INSERT" }, bump);
}

/* ------------------------------------------------------------------ detail */

export interface QuoteLite {
  id: string; number: string; branch_id: string; status: Row<"quotes">["status"]; source: Row<"quotes">["source"];
  total: number | null; subtotal: number | null; created_at: string; customer_id: string | null; is_sample: boolean;
  lost_reason: string | null; quote_lines: { count: number }[];
}
export interface RequestLite {
  id: string; branch_id: string; customer_id: string | null; preferred_date: string; slot: Row<"site_visit_requests">["slot"];
  needs: string[]; notes: string | null; status: Row<"site_visit_requests">["status"]; created_at: string; is_sample: boolean;
}
export interface VisitLite {
  id: string; branch_id: string; scheduled_date: string; slot: Row<"site_visits">["slot"]; status: Row<"site_visits">["status"];
  address: string | null; quote_id: string | null; created_at: string; is_sample: boolean;
}
export interface JobLite {
  id: string; number: string; branch_id: string; stage: Row<"jobs">["stage"]; contract_total: number | null; install_date: string | null;
  installed_at: string | null; quote_id: string | null; created_at: string; is_sample: boolean;
}
export interface InvoiceLite { id: string; number: string; job_id: string | null; total: number | null; amount_paid: number; status: Row<"invoices">["status"]; voided_at: string | null }
export interface PaymentFull {
  id: string; branch_id: string; kind: Row<"payments">["kind"]; method: Row<"payments">["method"]; amount: number; is_refund: boolean;
  quote_id: string | null; job_id: string | null; invoice_id: string | null; sale_id: string | null; reference: string | null;
  received_at: string; voided_at: string | null; void_reason: string | null; is_sample: boolean; customer_id: string | null;
}
export interface SaleItemLite { id: string; description: string; sku: string | null; quantity: number; unit_price: number; line_total: number | null }
export interface SaleLite {
  id: string; branch_id: string; receipt_no: number; customer_id: string | null; customer_name: string | null; subtotal: number; discount: number;
  gct_amount: number; total: number; status: Row<"sales">["status"]; sold_at: string; voided_at: string | null; void_reason: string | null;
  is_sample: boolean; sale_items: SaleItemLite[];
}

export interface CustomerDetail {
  customer: CustomerRow;
  properties: PropertyRow[];
  quotes: QuoteLite[];
  requests: RequestLite[];
  visits: VisitLite[];
  jobs: JobLite[];
  invoices: InvoiceLite[];
  payments: PaymentFull[];
  sales: SaleLite[];
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID_RE.test(v);

/** Records under the same phone that were saved without a customer link (e.g. a website request the
 *  database deliberately did not link) are shown too, marked "Not linked". Only rows RLS lets you see. */
const linkedOr = (id: string, phoneCol: string, phone: string) => `customer_id.eq.${id},and(customer_id.is.null,${phoneCol}.eq.${phone})`;

async function fetchDetail(id: string): Promise<CustomerDetail | null> {
  if (!isUuid(id)) return null;
  const customer = check(await supabase.from("customers").select("*").eq("id", id).maybeSingle());
  if (!customer) return null;
  const phone = customer.phone;
  const [properties, quotes, requests, visits, jobs, invoices, sales] = await Promise.all([
    supabase.from("properties").select("*").eq("customer_id", id).order("created_at"),
    supabase.from("quotes").select("id, number, branch_id, status, source, total, subtotal, created_at, customer_id, is_sample, lost_reason, quote_lines(count)")
      .or(linkedOr(id, "customer_phone", phone)).order("created_at", { ascending: false }).limit(200),
    supabase.from("site_visit_requests").select("id, branch_id, customer_id, preferred_date, slot, needs, notes, status, created_at, is_sample")
      .or(linkedOr(id, "phone", phone)).order("created_at", { ascending: false }).limit(200),
    supabase.from("site_visits").select("id, branch_id, scheduled_date, slot, status, address, quote_id, created_at, is_sample")
      .eq("customer_id", id).order("scheduled_date", { ascending: false }).limit(200),
    supabase.from("jobs").select("id, number, branch_id, stage, contract_total, install_date, installed_at, quote_id, created_at, is_sample")
      .eq("customer_id", id).order("created_at", { ascending: false }).limit(200),
    supabase.from("invoices").select("id, number, job_id, total, amount_paid, status, voided_at").eq("customer_id", id).limit(200),
    supabase.from("sales").select("id, branch_id, receipt_no, customer_id, customer_name, subtotal, discount, gct_amount, total, status, sold_at, voided_at, void_reason, is_sample, sale_items(id, description, sku, quantity, unit_price, line_total)")
      .or(linkedOr(id, "customer_phone", phone)).order("sold_at", { ascending: false }).limit(200)
  ]);
  const q = (check(quotes) ?? []) as unknown as QuoteLite[];
  const s = (check(sales) ?? []) as unknown as SaleLite[];
  // payments: linked to the customer, or to one of the unlinked quotes / sales shown above
  const extraQuotes = q.filter((x) => !x.customer_id).map((x) => x.id);
  const extraSales = s.filter((x) => !x.customer_id).map((x) => x.id);
  const ors = [`customer_id.eq.${id}`];
  if (extraQuotes.length) ors.push(`quote_id.in.(${extraQuotes.join(",")})`);
  if (extraSales.length) ors.push(`sale_id.in.(${extraSales.join(",")})`);
  const payments = check(await supabase.from("payments")
    .select("id, branch_id, kind, method, amount, is_refund, quote_id, job_id, invoice_id, sale_id, reference, received_at, voided_at, void_reason, is_sample, customer_id")
    .or(ors.join(",")).order("received_at", { ascending: false }).limit(500)) as unknown as PaymentFull[];

  return {
    customer,
    properties: check(properties) ?? [],
    quotes: q,
    requests: (check(requests) ?? []) as unknown as RequestLite[],
    visits: (check(visits) ?? []) as unknown as VisitLite[],
    jobs: (check(jobs) ?? []) as unknown as JobLite[],
    invoices: (check(invoices) ?? []) as unknown as InvoiceLite[],
    payments: payments ?? [],
    sales: s
  };
}

export function useCustomerDetail(id: string) {
  return useQuery({ queryKey: customerKeys.detail(id), queryFn: () => fetchDetail(id), enabled: !!id });
}

/** Keep the profile live: anything new for this customer appears without a refresh (RLS applies). */
export function useCustomerLive(id: string, phone?: string | null) {
  const qc = useQueryClient();
  const enabled = isUuid(id);
  const filter = `customer_id=eq.${id}`;
  const bump = () => void qc.invalidateQueries({ queryKey: customerKeys.detail(id) });
  useRealtime("quotes", { filter, enabled }, bump);
  useRealtime("payments", { filter, enabled }, bump);
  useRealtime("jobs", { filter, enabled }, bump);
  useRealtime("site_visits", { filter, enabled }, bump);
  useRealtime("site_visit_requests", { filter, enabled }, bump);
  useRealtime("sales", { filter, enabled }, bump);
  // records saved under the same phone with no customer link ("Not linked · same phone") are shown too
  const byPhone = enabled && !!phone;
  useRealtime("site_visit_requests", { filter: `phone=eq.${phone ?? ""}`, enabled: byPhone }, bump);
  useRealtime("quotes", { filter: `customer_phone=eq.${phone ?? ""}`, enabled: byPhone }, bump);
  useRealtime("sales", { filter: `customer_phone=eq.${phone ?? ""}`, enabled: byPhone }, bump);
}

export interface CustomerTotals {
  spent: number;            // payments received, net of refunds, voids ignored
  owing: number | null;     // open invoices (total - paid); null when no priced invoice
  quoteValueOpen: number;   // priced quotes still new / measuring / pricing / sent
  acceptedValue: number;
}
export function totalsOf(d: CustomerDetail): CustomerTotals {
  const spent = netPaid(d.payments);
  const open = d.invoices.filter((i) => !i.voided_at && i.status !== "void" && i.total !== null);
  const owing = open.length ? Math.max(0, Math.round(open.reduce((n, i) => n + Number(i.total) - Number(i.amount_paid), 0) * 100) / 100) : null;
  const live = ["new", "measuring", "pricing", "sent"];
  const quoteValueOpen = d.quotes.filter((x) => live.includes(x.status) && x.total !== null).reduce((n, x) => n + Number(x.total), 0);
  const acceptedValue = d.quotes.filter((x) => x.status === "accepted" && x.total !== null).reduce((n, x) => n + Number(x.total), 0);
  return { spent, owing, quoteValueOpen, acceptedValue };
}

/* ------------------------------------------------------------------ writes */

export interface CustomerInput { name: string; phone: string; email: string; parish: string; branch_id: string | null; notes: string }

export interface FormErrors { name?: string; phone?: string; email?: string; branch_id?: string; notes?: string }
/** Same messages as the website RPCs where they overlap. */
export function validateCustomer(v: CustomerInput, needBranch: boolean): FormErrors {
  const e: FormErrors = {};
  const name = v.name.replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > 120) e.name = "Enter the customer's name.";
  if (!normalisePhoneE164(v.phone) || v.phone.length > 20) e.phone = "Enter a phone number we can call.";
  const email = v.email.trim();
  if (email && (email.length > 120 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) e.email = "Check the email address, or leave it blank.";
  if (needBranch && !v.branch_id) e.branch_id = "Choose the customer's branch.";
  if (v.notes.length > 2000) e.notes = "Notes are too long (2000 characters at most).";
  return e;
}

const toRow = (v: CustomerInput) => ({
  name: v.name.replace(/\s+/g, " ").trim(),
  phone: normalisePhoneE164(v.phone)!,
  email: v.email.trim().toLowerCase() || null,
  parish: v.parish || null,
  notes: v.notes.trim() || null
});

export async function createCustomer(v: CustomerInput): Promise<CustomerRow> {
  const { data, error } = await supabase.from("customers").insert({ ...toRow(v), branch_id: v.branch_id }).select("*").single();
  if (error) throw error;
  return data;
}

export async function updateCustomer(id: string, patch: Partial<Pick<CustomerRow, "name" | "phone" | "email" | "parish" | "notes" | "branch_id">>): Promise<CustomerRow> {
  const { data, error } = await supabase.from("customers").update(patch).eq("id", id).select("*").maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Only the customer's own branch (or the owner / a manager) can change this customer.");
  return data;
}

export function customerPatch(v: CustomerInput, includeBranch: boolean) {
  const r = toRow(v);
  return includeBranch ? { ...r, branch_id: v.branch_id } : r;
}

export async function deleteCustomer(id: string): Promise<void> {
  const { data, error } = await supabase.from("customers").delete().eq("id", id).select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("Only the owner can delete a customer.");
}

export interface PropertyInput { address: string; parish: string; notes: string }
export async function saveProperty(customerId: string, v: PropertyInput, id?: string): Promise<PropertyRow> {
  const row = { address: v.address.replace(/\s+/g, " ").trim(), parish: v.parish || null, notes: v.notes.trim() || null };
  const res = id
    ? await supabase.from("properties").update(row).eq("id", id).select("*").maybeSingle()
    : await supabase.from("properties").insert({ ...row, customer_id: customerId }).select("*").maybeSingle();
  if (res.error) throw res.error;
  if (!res.data) throw new Error("You can't change this customer's properties.");
  return res.data;
}
export async function deleteProperty(id: string): Promise<void> {
  const { data, error } = await supabase.from("properties").delete().eq("id", id).select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("Only the owner can delete a property.");
}

/** Look up a visible customer by phone (the new-customer form warns before a duplicate). */
export function useCustomerByPhone(phone: string) {
  const e164 = normalisePhoneE164(phone);
  return useQuery({
    queryKey: customerKeys.byPhone(e164 ?? ""),
    enabled: !!e164,
    staleTime: 10_000,
    queryFn: async () => check(await supabase.from("customers").select("id, name, branch_id").eq("phone", e164!).maybeSingle())
  });
}
