// GLOBAL SEARCH data function (top-bar GlobalSearch + command palette "find …").
// Brief §5: "global search by name/phone/quote number". Importing this module registers it under the
// provider id "database", replacing the placeholder in src/lib/search.ts (same id, so it is never
// counted twice). Everything goes through RLS, and results follow the branch switcher (branchFilter).
//
//   name   "marsha"                  -> customers (name / email), quotes and visit requests by the name typed
//   phone  "876 957 9360", "957-9360" -> customers, quotes and visit requests by phone (partial digits work)
//   number "HS-Q-0012", "q12"         -> that quote;  "HS-J-0003", "j3" -> that job
import { supabase } from "@/lib/supabase";
import { branchFilter, type BranchScope } from "@/lib/branches";
import { registerSearchProvider, type SearchProvider, type SearchResult } from "@/lib/search";
import { formatDate } from "@/lib/format";
import { cleanText, searchIntent } from "./api";
import { displayPhone } from "./phone";

const PER_KIND = 6;

/** "j-3", "HS-J-0003", "hsj3" -> "HS-J-0003" */
export function parseJobNumber(q: string): string | null {
  const m = q.trim().match(/^(?:hs-?)?j-?0*(\d{1,6})$/i);
  return m ? `HS-J-${m[1]!.padStart(4, "0")}` : null;
}

const STATUS: Record<string, string> = {
  new: "New", measuring: "Measuring", pricing: "Pricing", sent: "Sent", accepted: "Accepted", lost: "Lost", expired: "Expired",
  contacted: "Contacted", scheduled: "Scheduled", cancelled: "Cancelled",
  deposit: "Deposit", production: "Production / ordering", ready: "Ready", install_scheduled: "Install scheduled",
  installed: "Installed", snagging: "Snagging", closed: "Closed"
};

async function branchNames(signal: AbortSignal): Promise<Map<string, string>> {
  const { data } = await supabase.from("branches").select("id, name").abortSignal(signal);
  return new Map((data ?? []).map((b) => [b.id, b.name.replace(/\s*\(.*\)\s*/, "").trim()]));
}

/** The data function behind global search. Exported for tests and for screens that want it directly. */
export async function searchDatabase(raw: string, scope: BranchScope, signal: AbortSignal): Promise<SearchResult[]> {
  const intent = searchIntent(raw);
  if (intent.kind === "none") return [];
  const job = parseJobNumber(raw);
  const branchesP = branchNames(signal);
  const out: SearchResult[] = [];
  const cust = () => branchFilter(supabase.from("customers").select("id, name, phone, parish, branch_id, is_sample"), scope);
  const quotes = () => branchFilter(supabase.from("quotes").select("id, number, status, customer_id, customer_name, customer_phone, branch_id, created_at"), scope);
  const reqs = () => branchFilter(supabase.from("site_visit_requests").select("id, name, phone, preferred_date, status, branch_id, customer_id"), scope);

  type C = { id: string; name: string; phone: string; parish: string | null; branch_id: string | null; is_sample: boolean };
  type Q = { id: string; number: string; status: string; customer_id: string | null; customer_name: string | null; customer_phone: string | null; branch_id: string; created_at: string };
  type R = { id: string; name: string; phone: string; preferred_date: string; status: string; branch_id: string; customer_id: string | null };
  type J = { id: string; number: string; stage: string; branch_id: string; customers: { name: string } | null };
  let cs: C[] = [], qs: Q[] = [], rs: R[] = [], js: J[] = [];

  if (job) {
    const r = await branchFilter(supabase.from("jobs").select("id, number, stage, branch_id, customers(name)").eq("number", job), scope).limit(1).abortSignal(signal);
    js = (r.data ?? []) as unknown as J[];
  } else if (intent.kind === "quote") {
    const r = await quotes().eq("number", intent.number).limit(1).abortSignal(signal);
    qs = (r.data ?? []) as Q[];
  } else if (intent.kind === "phone") {
    const like = `%${intent.digits}%`;
    const [a, b, c] = await Promise.all([
      cust().ilike("phone", like).order("name").limit(PER_KIND).abortSignal(signal),
      quotes().ilike("customer_phone", like).order("created_at", { ascending: false }).limit(PER_KIND * 2).abortSignal(signal),
      reqs().ilike("phone", like).order("created_at", { ascending: false }).limit(PER_KIND * 2).abortSignal(signal)
    ]);
    cs = (a.data ?? []) as C[]; qs = (b.data ?? []) as Q[]; rs = (c.data ?? []) as R[];
  } else {
    const t = cleanText(intent.text);
    const [a, b, c] = await Promise.all([
      cust().or(`name.ilike.%${t}%,email.ilike.%${t}%`).order("name").limit(PER_KIND).abortSignal(signal),
      quotes().ilike("customer_name", `%${t}%`).order("created_at", { ascending: false }).limit(PER_KIND * 2).abortSignal(signal),
      reqs().ilike("name", `%${t}%`).order("created_at", { ascending: false }).limit(PER_KIND * 2).abortSignal(signal)
    ]);
    cs = (a.data ?? []) as C[]; qs = (b.data ?? []) as Q[]; rs = (c.data ?? []) as R[];
  }
  if (signal.aborted) return [];
  const bn = await branchesP.catch(() => new Map<string, string>());
  const br = (id: string | null) => (id ? bn.get(id) : undefined);

  for (const c of cs) {
    out.push({ kind: "customer", id: c.id, title: c.name, href: `/customers/${c.id}`,
      subtitle: [displayPhone(c.phone), br(c.branch_id), c.parish, c.is_sample ? "Sample data" : null].filter(Boolean).join(" · ") });
  }
  const seenCustomer = new Set(cs.map((c) => c.id));
  for (const q of qs.slice(0, PER_KIND)) {
    out.push({ kind: "quote", id: q.id, title: `${q.number} · ${q.customer_name ?? "No name given"}`, href: `/quotes/${encodeURIComponent(q.number)}`,
      subtitle: [STATUS[q.status] ?? q.status, br(q.branch_id), formatDate(q.created_at)].filter(Boolean).join(" · ") });
  }
  // visit requests from people who are not (yet) a customer shown above
  for (const r of rs.filter((x) => !x.customer_id || !seenCustomer.has(x.customer_id)).slice(0, PER_KIND)) {
    out.push({ kind: "visit", id: r.id, title: `${r.name} · visit request`, href: `/visits?date=${r.preferred_date}`,
      subtitle: [displayPhone(r.phone), br(r.branch_id), formatDate(`${r.preferred_date}T12:00:00-05:00`), STATUS[r.status] ?? r.status].filter(Boolean).join(" · ") });
  }
  for (const j of js) {
    out.push({ kind: "job", id: j.id, title: `${j.number}${j.customers?.name ? ` · ${j.customers.name}` : ""}`, href: `/jobs/${encodeURIComponent(j.number)}`,
      subtitle: [STATUS[j.stage] ?? j.stage, br(j.branch_id)].filter(Boolean).join(" · ") });
  }
  return out;
}

export const databaseSearchProvider: SearchProvider = (q, signal) => searchDatabase(q.q, q.scope, signal);

/** Registers (or re-registers) the provider. Safe to call more than once; returns the unregister fn. */
export function registerCustomerSearch(): () => void {
  return registerSearchProvider("database", databaseSearchProvider);
}

registerCustomerSearch();
