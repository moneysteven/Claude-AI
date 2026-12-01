// Data for the Site visits calendar, the visit detail and the installer phone view.
// Reads: React Query + supabase (RLS is the guard; branch scope only through branchFilter()).
// Writes: plain row updates where RLS + the site_visits column guard allow them (reschedule,
// assign, status, measurements, photos), and four RPCs from migration 2026120204_visits.sql:
//   schedule_visit_request   request -> confirmed visit at the request's branch (one transaction)
//   visit_contacts           name / phone / address for visits the caller can see (installers: own)
//   send_visit_measurements  measurements -> the linked quote's lines, one per measurement (safe to press twice)
//   book_visit_for_caller    phone booking: request + confirmed visit in one transaction
// Until the integrator regenerates database.types.ts these RPCs are called through UntypedRpc.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { qk } from "@/lib/queryClient";
import { branchFilter, branchRealtimeFilter, type BranchScope } from "@/lib/branches";
import { useRealtime } from "@/lib/realtime";
import type { Enum, Row } from "@/lib/database.types";
import { normalizeJamaicanPhone } from "@/lib/format";

export type Visit = Row<"site_visits">;
export type VisitRequest = Row<"site_visit_requests">;
export type Measurement = Row<"visit_measurements">;
export type VisitPhoto = Row<"visit_photos">;
export type Job = Row<"jobs">;
export type JobTask = Row<"job_tasks">;
export type Slot = Enum<"visit_slot">;
export type VisitStatus = Enum<"site_visit_status">;

export interface Contact {
  site_visit_id: string; name: string | null; phone: string | null; needs: string[];
  request_notes: string | null; address: string | null; lat: number | null; lng: number | null;
}
export interface StaffLite { id: string; name: string | null; email: string | null; role: Enum<"staff_role"> | null; branch_id: string | null }
export interface ProductLite {
  id: string; slug: string; name: string; category: Enum<"product_category">; material: string | null;
  finishes_allowed: string[]; size_mode: Enum<"size_mode">; fixed_width_in: number | null; fixed_height_in: number | null; sort_order: number;
}

type UntypedRpc = (fn: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;
const rpc = supabase.rpc.bind(supabase) as unknown as UntypedRpc;

/** Friendly message from a Supabase error (DB messages are already written for staff). */
export function errorText(e: unknown): string {
  const m = (e as { message?: string } | null)?.message ?? String(e);
  if (/row-level security|permission denied|42501/i.test(m)) return "You don't have permission to do that.";
  if (/Failed to fetch|NetworkError/i.test(m)) return "No connection. Check the internet and try again.";
  return m;
}
const check = <T,>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw r.error; return r.data; };

export const visitKeys = {
  all: ["visits"] as const,
  range: (scope: string, from: string, to: string) => qk.list("visits", scope, { from, to }),
  requests: (scope: string) => qk.list("visit-requests", scope),
  detail: (id: string) => qk.detail("visits", id),
  contacts: (ids: string[]) => ["visits", "contacts", ids.slice().sort().join(",")] as const,
  staff: ["visits", "staff"] as const,
  products: ["visits", "products"] as const,
  measurements: (id: string) => ["visits", "measurements", id] as const,
  photos: (id: string) => ["visits", "photos", id] as const,
  mine: (uid: string, from: string) => ["visits", "mine", uid, from] as const,
  myJobs: (uid: string) => ["visits", "my-jobs", uid] as const,
  job: (id: string) => ["visits", "job", id] as const
};

/* ---------------------------------------------------------------- reads */

export function useVisitsRange(scope: BranchScope, from: string, to: string) {
  return useQuery({
    queryKey: visitKeys.range(scope, from, to),
    queryFn: async () => check(await branchFilter(
      supabase.from("site_visits").select("*").gte("scheduled_date", from).lte("scheduled_date", to).neq("status", "cancelled")
        .order("scheduled_date").order("slot").order("created_at"), scope)) as Visit[]
  });
}

/** Open requests (new / contacted) to confirm and schedule, oldest preferred date first. */
export function useOpenRequests(scope: BranchScope) {
  return useQuery({
    queryKey: visitKeys.requests(scope),
    queryFn: async () => check(await branchFilter(
      supabase.from("site_visit_requests").select("*").in("status", ["new", "contacted"])
        .order("preferred_date").order("slot").order("created_at").limit(300), scope)) as VisitRequest[]
  });
}

export function useContacts(ids: string[]) {
  const key = ids.slice().sort();
  return useQuery({
    queryKey: visitKeys.contacts(key),
    enabled: key.length > 0,
    queryFn: async () => {
      const rows = check(await rpc("visit_contacts", { p_ids: key })) as Contact[] | null;
      return new Map((rows ?? []).map((c) => [c.site_visit_id, { ...c, lat: c.lat === null ? null : Number(c.lat), lng: c.lng === null ? null : Number(c.lng) }]));
    }
  });
}

/** Active staff (for "assign to" and the per-installer view). RLS: active staff can read staff. */
export function useStaffList() {
  return useQuery({
    queryKey: visitKeys.staff,
    staleTime: 5 * 60_000,
    queryFn: async () => check(await supabase.from("staff").select("id,name,email,role,branch_id").eq("active", true).not("role", "is", null).order("name")) as StaffLite[]
  });
}

/** Who can be given a visit at this branch (same rule as the database: that branch's staff, or owner / manager). */
export function assignableFor(staff: StaffLite[] | undefined, branchId: string | null | undefined): StaffLite[] {
  if (!staff) return [];
  const rank: Record<string, number> = { installer: 0, sales_rep: 1, branch_manager: 2, manager: 3, owner: 4 };
  return staff
    .filter((s) => s.role && (s.role === "owner" || s.role === "manager" || (branchId && s.branch_id === branchId)))
    .sort((a, b) => (rank[a.role ?? ""] ?? 9) - (rank[b.role ?? ""] ?? 9) || staffName(a).localeCompare(staffName(b)));
}
export const staffName = (s: StaffLite | null | undefined) => s?.name?.trim() || s?.email?.split("@")[0] || "Staff";

export function useProducts() {
  return useQuery({
    queryKey: visitKeys.products,
    staleTime: 10 * 60_000,
    queryFn: async () => check(await supabase.from("products")
      .select("id,slug,name,category,material,finishes_allowed,size_mode,fixed_width_in,fixed_height_in,sort_order")
      .eq("active", true).order("sort_order")) as ProductLite[]
  });
}

export function useVisit(id: string | undefined) {
  return useQuery({
    queryKey: visitKeys.detail(id ?? ""),
    enabled: !!id,
    queryFn: async () => check(await supabase.from("site_visits").select("*").eq("id", id!).maybeSingle()) as Visit | null
  });
}

export function useQuoteNumber(quoteId: string | null | undefined) {
  return useQuery({
    queryKey: ["visits", "quote-number", quoteId],
    enabled: !!quoteId,
    queryFn: async () => (check(await supabase.from("quotes").select("number").eq("id", quoteId!).maybeSingle()) as { number: string } | null)?.number ?? null
  });
}

export function useMeasurements(visitId: string | undefined) {
  return useQuery({
    queryKey: visitKeys.measurements(visitId ?? ""),
    enabled: !!visitId,
    queryFn: async () => check(await supabase.from("visit_measurements").select("*").eq("site_visit_id", visitId!).order("position").order("created_at")) as Measurement[]
  });
}

export function usePhotos(visitId: string | undefined) {
  return useQuery({
    queryKey: visitKeys.photos(visitId ?? ""),
    enabled: !!visitId,
    queryFn: async () => {
      const rows = check(await supabase.from("visit_photos").select("*").eq("site_visit_id", visitId!).order("created_at")) as VisitPhoto[];
      if (!rows.length) return [] as Array<VisitPhoto & { url: string | null }>;
      const { data } = await supabase.storage.from("visit-photos").createSignedUrls(rows.map((r) => r.storage_path), 3600);
      const byPath = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
      return rows.map((r) => ({ ...r, url: byPath.get(r.storage_path) ?? null }));
    }
  });
}

/** The signed-in installer's own visits from `from` onwards (explicitly filtered to them, on top of RLS). */
export function useMyVisits(uid: string | undefined, from: string, to?: string) {
  return useQuery({
    queryKey: [...visitKeys.mine(uid ?? "", from), to ?? ""],
    enabled: !!uid,
    queryFn: async () => {
      let q = supabase.from("site_visits").select("*").eq("assigned_to", uid!).gte("scheduled_date", from);
      if (to) q = q.lte("scheduled_date", to);
      return check(await q.order("scheduled_date").order("slot").order("created_at").limit(200)) as Visit[];
    }
  });
}

export function useMyJobs(uid: string | undefined) {
  return useQuery({
    queryKey: visitKeys.myJobs(uid ?? ""),
    enabled: !!uid,
    queryFn: async () => check(await supabase.from("jobs").select("*").eq("assigned_installer", uid!)
      .in("stage", ["ready", "install_scheduled", "installed", "snagging"]).order("install_date", { nullsFirst: false }).limit(100)) as Job[]
  });
}

export function useJob(id: string | undefined) {
  return useQuery({
    queryKey: visitKeys.job(id ?? ""),
    enabled: !!id,
    queryFn: async () => {
      const job = check(await supabase.from("jobs").select("*").eq("id", id!).maybeSingle()) as Job | null;
      if (!job) return null;
      const [tasks, cust, prop] = await Promise.all([
        supabase.from("job_tasks").select("*").eq("job_id", job.id).order("position"),
        job.customer_id ? supabase.from("customers").select("name,phone").eq("id", job.customer_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
        job.property_id ? supabase.from("properties").select("address,lat,lng").eq("id", job.property_id).maybeSingle() : Promise.resolve({ data: null, error: null })
      ]);
      let signatureUrl: string | null = null;
      if (job.signature_path) {
        const { data } = await supabase.storage.from("job-signatures").createSignedUrl(job.signature_path, 3600);
        signatureUrl = data?.signedUrl ?? null;
      }
      return {
        job, tasks: (tasks.data ?? []) as JobTask[],
        customer: cust.data as { name: string; phone: string } | null,
        property: prop.data as { address: string; lat: number | null; lng: number | null } | null,
        signatureUrl
      };
    }
  });
}

/** Keep the calendar live: any visit / request change in scope refetches (RLS decides what arrives). */
export function useVisitsLive(scope: BranchScope) {
  const qc = useQueryClient();
  const filter = branchRealtimeFilter(scope);
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["visits"] }); void qc.invalidateQueries({ queryKey: ["visit-requests"] }); };
  useRealtime("site_visits", { filter }, refresh);
  useRealtime("site_visit_requests", { filter }, refresh);
}

/** Installer: live updates for their own visits / jobs. */
export function useMyLive(uid: string | undefined) {
  const qc = useQueryClient();
  const refresh = () => void qc.invalidateQueries({ queryKey: ["visits"] });
  useRealtime("site_visits", { filter: uid ? `assigned_to=eq.${uid}` : undefined, enabled: !!uid }, refresh);
  useRealtime("jobs", { filter: uid ? `assigned_installer=eq.${uid}` : undefined, enabled: !!uid }, refresh);
}

/* ---------------------------------------------------------------- writes */

export async function updateVisit(id: string, patch: Partial<Pick<Visit, "scheduled_date" | "slot" | "assigned_to" | "status" | "notes" | "address" | "completed_at">>) {
  return check(await supabase.from("site_visits").update(patch).eq("id", id).select("*").single()) as Visit;
}

export async function updateRequest(id: string, patch: Partial<Pick<VisitRequest, "status" | "notes">>) {
  return check(await supabase.from("site_visit_requests").update(patch).eq("id", id).select("*").single()) as VisitRequest;
}

export async function scheduleRequest(args: { requestId: string; date: string; slot: Slot; assignedTo: string | null; address: string | null; notes: string | null }) {
  return check(await rpc("schedule_visit_request", {
    p_request_id: args.requestId, p_date: args.date, p_slot: args.slot, p_assigned_to: args.assignedTo, p_address: args.address, p_notes: args.notes
  })) as Visit;
}

export async function sendMeasurements(visitId: string) {
  return check(await rpc("send_visit_measurements", { p_site_visit_id: visitId })) as {
    quote_id: string; quote_number: string; lines_added: number; lines_updated: number; already_sent: number;
    /** Re-measured openings whose quote line was already priced (left unchanged): the office must re-check them. */
    changed_after_pricing: Array<{ measurement_id: string; line_id: string; label: string; line_size: string | null; measured_size: string | null }>;
  };
}

export async function saveMeasurement(m: Partial<Measurement> & { site_visit_id: string; label: string }) {
  const row = {
    site_visit_id: m.site_visit_id, label: m.label.trim(), position: m.position ?? 0,
    width_in: m.width_in ?? null, height_in: m.height_in ?? null, quantity: m.quantity ?? 1,
    product_id: m.product_id ?? null, finish: m.finish ?? null, notes: m.notes?.trim() || null
  };
  if (m.id) return check(await supabase.from("visit_measurements").update(row).eq("id", m.id).select("*").single()) as Measurement;
  return check(await supabase.from("visit_measurements").insert({ ...row, created_by: m.created_by ?? null }).select("*").single()) as Measurement;
}

export async function deleteMeasurement(id: string) {
  check(await supabase.from("visit_measurements").delete().eq("id", id));
}

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" };
export const PHOTO_MAX = 10 * 1024 * 1024;
/** Same rule as the website: an image up to 10 MB (JPEG, PNG, WebP or HEIC). */
export function photoProblem(f: File): string | null {
  if (!EXT[f.type] || f.size > PHOTO_MAX) return "Photos must be an image up to 10 MB.";
  return null;
}

/** Upload to the PRIVATE visit-photos bucket at <visit id>/<random>.<ext>, then link it to the visit. */
export async function uploadVisitPhoto(args: { visitId: string; file: File | Blob; type?: string; measurementId?: string | null; caption?: string | null; uid: string | null }) {
  const type = args.type ?? (args.file as File).type;
  const ext = EXT[type];
  if (!ext) throw new Error("Photos must be an image up to 10 MB.");
  const path = `${args.visitId}/${crypto.randomUUID()}.${ext}`;
  const up = await supabase.storage.from("visit-photos").upload(path, args.file, { contentType: type, upsert: false });
  if (up.error) throw up.error;
  return check(await supabase.from("visit_photos").insert({
    site_visit_id: args.visitId, measurement_id: args.measurementId ?? null, storage_path: path, caption: args.caption ?? null, created_by: args.uid
  }).select("*").single()) as VisitPhoto;
}

export async function deletePhoto(p: VisitPhoto) {
  check(await supabase.from("visit_photos").delete().eq("id", p.id));
  await supabase.storage.from("visit-photos").remove([p.storage_path]);
}

/** Install sign-off: signature PNG into the private job-signatures bucket, then mark the job installed. */
export async function signOffJob(args: { jobId: string; png: Blob; signedBy: string; notes: string | null; snagging: boolean }) {
  const path = `${args.jobId}/signature-${Date.now()}.png`;
  const up = await supabase.storage.from("job-signatures").upload(path, args.png, { contentType: "image/png", upsert: false });
  if (up.error) throw up.error;
  const now = new Date().toISOString();
  return check(await supabase.from("jobs").update({
    signature_path: path, signed_by_name: args.signedBy.trim(), signed_at: now,
    stage: args.snagging ? "snagging" : "installed", installed_at: now, ...(args.notes ? { notes: args.notes } : {})
  }).eq("id", args.jobId).select("*").single()) as Job;
}

export async function setTaskDone(task: JobTask, done: boolean, uid: string | null) {
  return check(await supabase.from("job_tasks").update({ done_at: done ? new Date().toISOString() : null, done_by: done ? uid : null })
    .eq("id", task.id).select("*").single()) as JobTask;
}

/** Find or create the customer for a phone booking (only ever links a customer of this branch or of no branch). */
export async function bookForCaller(args: {
  branchId: string; name: string; phone: string; date: string; slot: Slot; needs: string[]; notes: string | null;
  source: Enum<"quote_source">; assignedTo: string | null; address: string | null;
}) {
  const digits = normalizeJamaicanPhone(args.phone);
  if (!digits) throw new Error("Enter a phone number we can call.");
  const e164 = `+1${digits}`;
  let customerId: string | null = null;
  const found = await supabase.from("customers").select("id,branch_id").eq("phone", e164).maybeSingle();
  if (found.data && (found.data.branch_id === null || found.data.branch_id === args.branchId)) customerId = found.data.id;
  if (!found.data) {
    const made = await supabase.from("customers").insert({ phone: e164, name: args.name.trim(), branch_id: args.branchId }).select("id").single();
    if (!made.error) customerId = made.data.id; // a phone that belongs to another branch's customer: keep name + phone on the request only
  }
  // Request + confirmed visit in ONE database transaction: if scheduling fails (e.g. a bad assignee),
  // no orphan "new" request is left behind and retrying the form cannot create a duplicate.
  return check(await rpc("book_visit_for_caller", {
    p_branch_id: args.branchId, p_name: args.name.trim(), p_phone: e164, p_date: args.date, p_slot: args.slot,
    p_needs: args.needs, p_notes: args.notes, p_source: args.source, p_assigned_to: args.assignedTo, p_address: args.address,
    p_customer_id: customerId
  })) as Visit;
}
