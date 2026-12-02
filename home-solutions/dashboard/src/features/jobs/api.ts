// Data for the Jobs screens (DASHBOARD-BRIEF §4 "Jobs").
// Reads: React Query, RLS decides what each role sees (installers only their own jobs; branch staff
// their branch; owner / manager all). Writes:
//   - stage, dates, installer, deposit due, notes, signature: plain updates on public.jobs (the DB
//     column guard app.guard_jobs + RLS decide who may change what; app.audit_row logs it)
//   - tasks: plain insert / update / delete on public.job_tasks (RLS: the job must be visible)
//   - money: ONLY the RPCs record_payment / void_payment / refund_payment / convert_quote_to_job
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { qk } from "@/lib/queryClient";
import { branchFilter, branchRealtimeFilter, type BranchScope } from "@/lib/branches";
import { useRealtime } from "@/lib/realtime";
import type { Enum, Row } from "@/lib/database.types";
import type { Json } from "../../../../dashboard-types/database.types";

export type JobStage = Enum<"job_stage">;
export type PaymentMethod = Enum<"payment_method">;
export type PaymentKind = Enum<"payment_kind">;
export type JobRow = Row<"jobs">;
export type JobTask = Row<"job_tasks">;
export type InvoiceRow = Row<"invoices">;
export type PaymentRow = Row<"payments">;

/** Pipeline (brief §4): deposit → production/ordering → ready → install scheduled → installed → snagging → closed. */
export const STAGES: { stage: JobStage; label: string; hint: string }[] = [
  { stage: "deposit", label: "Deposit", hint: "Take the deposit" },
  { stage: "production", label: "Production / ordering", hint: "Make or order the items" },
  { stage: "ready", label: "Ready", hint: "Ready to install" },
  { stage: "install_scheduled", label: "Install scheduled", hint: "Date and installer booked" },
  { stage: "installed", label: "Installed", hint: "Signed off by the customer" },
  { stage: "snagging", label: "Snagging", hint: "Something to put right" },
  { stage: "closed", label: "Closed", hint: "Paid and finished" }
];
export const stageIndex = (s: JobStage) => STAGES.findIndex((x) => x.stage === s);
export const stageLabel = (s: JobStage) => STAGES.find((x) => x.stage === s)?.label ?? s;
export const nextStage = (s: JobStage): JobStage | null => STAGES[stageIndex(s) + 1]?.stage ?? null;

export const METHODS: { method: PaymentMethod; label: string; ref: string | null }[] = [
  { method: "cash", label: "Cash", ref: null },
  { method: "card_terminal", label: "Card terminal", ref: "Terminal slip number" },
  { method: "bank_transfer", label: "Bank transfer", ref: "Transfer reference" },
  { method: "lynk", label: "Lynk", ref: "Lynk reference" },
  { method: "cheque", label: "Cheque", ref: "Cheque number" }
];
export const methodLabel = (m: PaymentMethod) => METHODS.find((x) => x.method === m)?.label ?? m;
export const KIND_LABEL: Record<PaymentKind, string> = { deposit: "Deposit", balance: "Balance", counter: "Counter" };

/** Closed jobs stay on the board for this many days. */
export const CLOSED_DAYS = 60;

export const jobKeys = {
  board: (scope: BranchScope) => qk.list("jobs", scope),
  detail: (id: string) => qk.detail("jobs", id),
  audit: (id: string) => ["jobs", "audit", id] as const,
  installers: (branch: string) => ["jobs", "installers", branch] as const,
  accepted: (scope: BranchScope) => ["jobs", "accepted-quotes", scope] as const,
  file: (bucket: string, path: string) => ["jobs", "file", bucket, path] as const
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID_RE.test(v);
const NIL = "00000000-0000-0000-0000-000000000000";

export const errText = (e: unknown) => {
  const m = (e as { message?: string })?.message ?? String(e);
  return m.replace(/^.*?ERROR:\s*/, "");
};

/* ------------------------------------------------------------------ money */

export interface PayLite { id: string; amount: number; is_refund: boolean; voided_at: string | null; kind: PaymentKind }

/** Net of refunds, ignoring voided payments. Each payment counted once (a job's and its quote's payments overlap). */
export function money(total: number | null, payments: PayLite[]) {
  const seen = new Set<string>();
  let paid = 0;
  let deposit = 0;
  for (const p of payments) {
    if (seen.has(p.id) || p.voided_at) continue;
    seen.add(p.id);
    const v = (p.is_refund ? -1 : 1) * Number(p.amount);
    paid += v;
    if (p.kind === "deposit") deposit += v;
  }
  paid = Math.round(paid * 100) / 100;
  return { total, paid, deposit: Math.round(deposit * 100) / 100, balance: total === null ? null : Math.round((total - paid) * 100) / 100 };
}

/** What the job is worth: the live invoice total(s), else the contract total. null = not priced. */
export function jobTotal(job: { contract_total: number | null }, invoices: { total: number | null; status: string }[]): number | null {
  const live = invoices.filter((i) => i.status !== "void" && i.total !== null);
  if (live.length) return Math.round(live.reduce((a, i) => a + Number(i.total), 0) * 100) / 100;
  return job.contract_total === null ? null : Number(job.contract_total);
}

/* ------------------------------------------------------------------ board */

export interface BoardJob {
  id: string; number: string; stage: JobStage; branch_id: string; quote_id: string | null;
  assigned_installer: string | null; contract_total: number | null; deposit_due: number | null; deposit_paid_at: string | null;
  production_due: string | null; install_date: string | null; ready_at: string | null; installed_at: string | null; closed_at: string | null;
  signed_at: string | null; is_sample: boolean; created_at: string; updated_at: string;
  customer: { name: string; phone: string } | null;
  installer: { name: string | null; email: string | null } | null;
  quote_number: string | null;
  total: number | null; paid: number; balance: number | null; depositPaid: number;
  tasksDone: number; tasksTotal: number;
}

const BOARD_COLS = [
  "id, number, stage, branch_id, quote_id, assigned_installer, contract_total, deposit_due, deposit_paid_at, production_due, install_date",
  "ready_at, installed_at, closed_at, signed_at, is_sample, created_at, updated_at",
  "customer:customers(name, phone)",
  "installer:staff!jobs_assigned_installer_fkey(name, email)",
  "quote:quotes!jobs_quote_id_fkey(number, payments(id, amount, is_refund, voided_at, kind))",
  "invoices(total, status)",
  "payments(id, amount, is_refund, voided_at, kind)",
  "job_tasks(done_at)"
].join(", ");

type RawBoard = Omit<BoardJob, "quote_number" | "total" | "paid" | "balance" | "depositPaid" | "tasksDone" | "tasksTotal"> & {
  quote: { number: string; payments: PayLite[] | null } | null;
  invoices: { total: number | null; status: string }[] | null;
  payments: PayLite[] | null;
  job_tasks: { done_at: string | null }[] | null;
};

async function fetchJobBoard(scope: BranchScope): Promise<BoardJob[]> {
  const since = new Date(Date.now() - CLOSED_DAYS * 86_400_000).toISOString();
  const q = supabase.from("jobs").select(BOARD_COLS).or(`stage.neq.closed,updated_at.gte.${since}`).order("created_at", { ascending: false }).limit(500);
  const { data, error } = await branchFilter(q, scope);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as RawBoard[]).map(toBoardJob);
}

/**
 * Load the jobs pipeline (fresh) before "Convert to job" navigates there, so the new job's card is on the
 * page when the View Transition snapshots it and the editor can morph into it.
 */
export function loadJobBoard(qc: ReturnType<typeof useQueryClient>, scope: BranchScope) {
  return qc.fetchQuery({ queryKey: jobKeys.board(scope), queryFn: () => fetchJobBoard(scope), staleTime: 0 });
}

export function useJobBoard(scope: BranchScope) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: jobKeys.board(scope),
    queryFn: () => fetchJobBoard(scope)
  });
  const refresh = () => void qc.invalidateQueries({ queryKey: ["jobs"] });
  useRealtime("jobs", { filter: branchRealtimeFilter(scope) }, refresh);
  useRealtime("payments", { filter: branchRealtimeFilter(scope) }, refresh);
  return query;
}

/** Search box: job number, quote number, customer name or the last digits of their phone. */
export function matchJob(j: BoardJob, search: string): boolean {
  const s = search.trim().toLowerCase();
  if (!s) return true;
  const digits = s.replace(/\D/g, "");
  return j.number.toLowerCase().includes(s) || (j.quote_number ?? "").toLowerCase().includes(s)
    || (j.customer?.name ?? "").toLowerCase().includes(s)
    || (digits.length >= 4 && (j.customer?.phone ?? "").replace(/\D/g, "").includes(digits.slice(-7)));
}

function toBoardJob(r: RawBoard): BoardJob {
  const total = jobTotal(r, r.invoices ?? []);
  const m = money(total, [...(r.payments ?? []), ...(r.quote?.payments ?? [])]);
  const tasks = r.job_tasks ?? [];
  const { quote, invoices: _i, payments: _p, job_tasks: _t, ...rest } = r;
  void _i; void _p; void _t;
  return {
    ...rest, quote_number: quote?.number ?? null, total, paid: m.paid, balance: m.balance, depositPaid: m.deposit,
    tasksDone: tasks.filter((t) => t.done_at).length, tasksTotal: tasks.length
  };
}

/* ------------------------------------------------------------------ detail */

export interface JobDetail {
  job: JobRow;
  customer: { id: string; name: string; phone: string; email: string | null } | null;
  property: { address: string | null; parish: string | null } | null;
  quote: { id: string; number: string; total: number | null; photo_path: string | null; accepted_at: string | null } | null;
  tasks: JobTask[];
  invoices: InvoiceRow[];
  payments: PaymentRow[];
  visits: { id: string; scheduled_date: string; status: string }[];
  photos: { id: string; storage_path: string; caption: string | null; site_visit_id: string; created_at: string }[];
  total: number | null; paid: number; balance: number | null; depositPaid: number;
}

const check = <T,>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data; };

export function useJobDetail(idOrNumber: string | undefined) {
  const qc = useQueryClient();
  const key = jobKeys.detail(idOrNumber ?? "none");
  const query = useQuery({
    queryKey: key,
    enabled: Boolean(idOrNumber),
    queryFn: async (): Promise<JobDetail | null> => {
      const v = idOrNumber!;
      const byNumber = /^HS-JS?-\d+$/i.test(v);
      const base = supabase.from("jobs").select("*");
      const job = check(await (byNumber ? base.eq("number", v.toUpperCase()) : base.eq("id", isUuid(v) ? v : NIL)).maybeSingle()) as JobRow | null;
      if (!job) return null;
      const [customer, property, quote, tasks, invoices, payments, visits] = await Promise.all([
        job.customer_id ? supabase.from("customers").select("id, name, phone, email").eq("id", job.customer_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
        job.property_id ? supabase.from("properties").select("address, parish").eq("id", job.property_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
        job.quote_id ? supabase.from("quotes").select("id, number, total, photo_path, accepted_at").eq("id", job.quote_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
        supabase.from("job_tasks").select("*").eq("job_id", job.id).order("position").order("created_at"),
        supabase.from("invoices").select("*").eq("job_id", job.id).order("created_at"),
        supabase.from("payments").select("*").or(job.quote_id ? `job_id.eq.${job.id},quote_id.eq.${job.quote_id}` : `job_id.eq.${job.id}`).order("received_at", { ascending: false }),
        job.quote_id ? supabase.from("site_visits").select("id, scheduled_date, status").eq("quote_id", job.quote_id).order("scheduled_date") : Promise.resolve({ data: [], error: null })
      ]);
      const visitRows = (check(visits) ?? []) as JobDetail["visits"];
      const photos = visitRows.length
        ? (check(await supabase.from("visit_photos").select("id, storage_path, caption, site_visit_id, created_at").in("site_visit_id", visitRows.map((x) => x.id)).order("created_at")) ?? []) as JobDetail["photos"]
        : [];
      const inv = (check(invoices) ?? []) as InvoiceRow[];
      const pays = (check(payments) ?? []) as PaymentRow[];
      const total = jobTotal(job, inv);
      const m = money(total, pays);
      return {
        job, customer: (check(customer) as JobDetail["customer"]) ?? null, property: (check(property) as JobDetail["property"]) ?? null,
        quote: (check(quote) as JobDetail["quote"]) ?? null,
        tasks: (check(tasks) ?? []) as JobTask[], invoices: inv, payments: pays, visits: visitRows, photos,
        total, paid: m.paid, balance: m.balance, depositPaid: m.deposit
      };
    }
  });
  const jid = query.data?.job.id;
  const refresh = () => { void qc.invalidateQueries({ queryKey: key }); if (jid) void qc.invalidateQueries({ queryKey: jobKeys.audit(jid) }); };
  useRealtime("jobs", { filter: jid ? `id=eq.${jid}` : undefined, enabled: Boolean(jid) }, refresh);
  useRealtime("payments", { filter: jid ? `job_id=eq.${jid}` : undefined, enabled: Boolean(jid) }, refresh);
  // Deposits taken at the Counter against the quote (before conversion) carry only quote_id.
  const qid = query.data?.job.quote_id;
  useRealtime("payments", { filter: qid ? `quote_id=eq.${qid}` : undefined, enabled: Boolean(qid) }, refresh);
  return query;
}

/** Signed URL (10 min) for a private file the user may read (storage RLS decides). */
export function useSignedUrl(bucket: "job-signatures" | "quote-photos" | "visit-photos", path: string | null | undefined) {
  return useQuery({
    queryKey: jobKeys.file(bucket, path ?? "none"),
    enabled: Boolean(path),
    staleTime: 8 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path!, 600);
      if (error) throw new Error(error.message);
      return data.signedUrl;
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

/** Active staff at the job's branch who can be given the install (installers first). */
export function useAssignable(branchId: string | undefined) {
  return useQuery({
    queryKey: jobKeys.installers(branchId ?? "none"),
    enabled: Boolean(branchId),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("staff").select("id, name, email, role, branch_id").eq("active", true).not("role", "is", null);
      if (error) throw new Error(error.message);
      return (data ?? [])
        .filter((s) => s.branch_id === branchId || s.role === "owner" || s.role === "manager")
        .map((s) => ({ id: s.id, role: s.role, name: s.name || (s.email ?? "").split("@")[0] || "Staff" }))
        .sort((a, b) => Number(b.role === "installer") - Number(a.role === "installer") || a.name.localeCompare(b.name));
    }
  });
}

/* ------------------------------------------------------------------ audit (owner / manager) */

export interface AuditRow {
  id: number; table_name: string; row_id: string | null; action: "INSERT" | "UPDATE" | "DELETE";
  changed_fields: string[] | null; old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null;
  actor: string | null; at: string;
}

export function useJobAudit(d: JobDetail | null | undefined, enabled: boolean) {
  const id = d?.job.id;
  const payIds = d?.payments.map((p) => p.id) ?? [];
  const invIds = d?.invoices.map((i) => i.id) ?? [];
  return useQuery({
    queryKey: [...jobKeys.audit(id ?? "none"), payIds.length, invIds.length],
    enabled: Boolean(id) && enabled,
    queryFn: async (): Promise<AuditRow[]> => {
      const ors = [`and(table_name.eq.jobs,row_id.eq.${id})`];
      if (payIds.length) ors.push(`and(table_name.eq.payments,row_id.in.(${payIds.join(",")}))`);
      if (invIds.length) ors.push(`and(table_name.eq.invoices,row_id.in.(${invIds.join(",")}))`);
      const { data, error } = await supabase.from("audit_log").select("id, table_name, row_id, action, changed_fields, old_data, new_data, actor, at")
        .or(ors.join(",")).order("at", { ascending: false }).limit(200);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as AuditRow[];
    }
  });
}

/* ------------------------------------------------------------------ accepted quotes waiting to become jobs */

export interface AcceptedQuote { id: string; number: string; total: number | null; branch_id: string; accepted_at: string | null; name: string; is_sample: boolean }

export function useAcceptedQuotes(scope: BranchScope, enabled: boolean) {
  return useQuery({
    queryKey: jobKeys.accepted(scope),
    enabled,
    queryFn: async (): Promise<AcceptedQuote[]> => {
      const q = supabase.from("quotes").select("id, number, total, branch_id, accepted_at, customer_name, is_sample, customer:customers(name), jobs!jobs_quote_id_fkey(id)")
        .eq("status", "accepted").order("accepted_at", { ascending: false }).limit(100);
      const { data, error } = await branchFilter(q, scope);
      if (error) throw new Error(error.message);
      type R = { id: string; number: string; total: number | null; branch_id: string; accepted_at: string | null; customer_name: string | null; is_sample: boolean; customer: { name: string } | null; jobs: { id: string }[] | { id: string } | null };
      return ((data ?? []) as unknown as R[])
        .filter((r) => !r.jobs || (Array.isArray(r.jobs) && r.jobs.length === 0))
        .map((r) => ({ id: r.id, number: r.number, total: r.total, branch_id: r.branch_id, accepted_at: r.accepted_at, is_sample: r.is_sample, name: r.customer?.name || r.customer_name || "Customer" }));
    }
  });
}

/* ------------------------------------------------------------------ writes */

/** Timestamps that go with a stage (the DB keeps them; we set them when the stage is reached). */
export function stagePatch(job: Pick<JobRow, "ready_at" | "installed_at" | "closed_at">, to: JobStage): Partial<JobRow> {
  const now = new Date().toISOString();
  const p: Partial<JobRow> = { stage: to };
  if (to === "ready" && !job.ready_at) p.ready_at = now;
  if (to === "installed" && !job.installed_at) p.installed_at = now;
  if (to === "closed") p.closed_at = now;
  else if (job.closed_at) p.closed_at = null;
  return p;
}

export async function updateJob(id: string, patch: Partial<JobRow>): Promise<JobRow> {
  const { data, error } = await supabase.from("jobs").update(patch).eq("id", id).select("*").single();
  if (error) throw new Error(error.message);
  return data as JobRow;
}

export async function addTask(jobId: string, title: string, position: number, extra: { due_date?: string | null; assigned_to?: string | null } = {}) {
  const { data, error } = await supabase.from("job_tasks").insert({ job_id: jobId, title: title.trim(), position, ...extra }).select("*").single();
  if (error) throw new Error(error.message);
  return data as JobTask;
}
export async function updateTask(id: string, patch: Partial<JobTask>) {
  const { data, error } = await supabase.from("job_tasks").update(patch).eq("id", id).select("*").single();
  if (error) throw new Error(error.message);
  return data as JobTask;
}
export async function deleteTask(id: string) {
  const { error } = await supabase.from("job_tasks").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
export async function restoreTask(t: JobTask) {
  const { error } = await supabase.from("job_tasks").insert({
    id: t.id, job_id: t.job_id, title: t.title, position: t.position, assigned_to: t.assigned_to, due_date: t.due_date, done_at: t.done_at, done_by: t.done_by
  });
  if (error) throw new Error(error.message);
}

export interface PaymentInput {
  client_id: string; job_id: string; kind: "deposit" | "balance"; method: PaymentMethod; amount: number;
  reference?: string | null; tendered?: number | null; notes?: string | null;
}
export type RecordedPayment = PaymentRow & { duplicate: boolean };

/** record_payment RPC (safe to resend: the client_id makes a retry return the same payment). */
export async function recordPayment(p: PaymentInput): Promise<RecordedPayment> {
  const { data, error } = await supabase.rpc("record_payment", { p_payload: p as unknown as Json });
  if (error) throw new Error(error.message);
  return data as unknown as RecordedPayment;
}
export async function voidPayment(id: string, reason: string) {
  const { error } = await supabase.rpc("void_payment", { p_payment_id: id, p_reason: reason });
  if (error) throw new Error(error.message);
}
export async function refundPayment(id: string, amount: number, reason: string, method?: PaymentMethod) {
  const { error } = await supabase.rpc("refund_payment", { p_payment_id: id, p_amount: amount, p_reason: reason, ...(method ? { p_method: method } : {}) });
  if (error) throw new Error(error.message);
}

export async function convertQuote(quoteId: string, installer: string | null, installDate: string | null) {
  const { data, error } = await supabase.rpc("convert_quote_to_job", {
    p_quote_id: quoteId, ...(installer ? { p_assigned_installer: installer } : {}), ...(installDate ? { p_install_date: installDate } : {})
  });
  if (error) throw new Error(error.message);
  return data as unknown as { job_id: string; job_number: string; created: boolean };
}

/** Customer sign-off on install: PNG into the private job-signatures bucket (<job id>/<file>), then mark installed / snagging. */
export async function signOff(args: { job: JobRow; png: Blob; signedBy: string; snagging: boolean; note: string | null }) {
  const path = `${args.job.id}/signature-${Date.now()}.png`;
  const up = await supabase.storage.from("job-signatures").upload(path, args.png, { contentType: "image/png", upsert: false });
  if (up.error) throw new Error(up.error.message);
  const now = new Date().toISOString();
  return updateJob(args.job.id, {
    signature_path: path, signed_by_name: args.signedBy.trim(), signed_at: now,
    stage: args.snagging ? "snagging" : "installed", installed_at: args.job.installed_at ?? now,
    ...(args.note ? { notes: [args.job.notes, args.note].filter(Boolean).join("\n") } : {})
  });
}
