import { supabase } from "@/lib/supabase";
import { branchFilter, type BranchScope } from "@/lib/branches";
import { normalizeJamaicanPhone } from "@/lib/format";
import type { Enum } from "@/lib/database.types";

/** A quote or job a deposit / balance can be taken against, with what is owing (same rule as record_payment). */
export interface Account {
  type: "quote" | "job";
  id: string;
  number: string;
  /** job: its quote number; quote: its job number if it became one */
  related: string | null;
  status: string;
  customer_name: string | null;
  customer_phone: string | null;
  total: number | null;
  paid: number;
  balance: number | null;
  deposit_due: number | null;
  is_sample: boolean;
}

interface Pay { id: string; amount: number; is_refund: boolean; voided_at: string | null; kind: Enum<"payment_kind"> }
function paidOf(list: Pay[]) {
  const seen = new Set<string>();
  let paid = 0;
  for (const p of list) {
    if (seen.has(p.id) || p.voided_at) continue;
    seen.add(p.id);
    paid += (p.is_refund ? -1 : 1) * Number(p.amount);
  }
  return Math.round(paid * 100) / 100;
}
const bal = (total: number | null, paid: number) => (total === null ? null : Math.round((total - paid) * 100) / 100);
/** Strip characters that would break a PostgREST or() filter. */
const clean = (s: string) => s.replace(/[,()*%\\"']/g, " ").trim();

const PAY = "payments(id, amount, is_refund, voided_at, kind)";

export async function searchAccounts(raw: string, scope: BranchScope): Promise<Account[]> {
  const q = clean(raw);
  if (q.length < 2) return [];
  const phone = normalizeJamaicanPhone(q);
  // Customers this search could mean: by phone, or (for a name) by name. Jobs only carry customer_id,
  // so a name search finds jobs through these ids; quotes also keep their own customer_name.
  const custIds: string[] = [];
  {
    const base = supabase.from("customers").select("id");
    const { data } = await (phone ? base.eq("phone", `+1${phone}`) : base.ilike("name", `%${q}%`).limit(25));
    custIds.push(...(data ?? []).map((c) => c.id));
  }
  const ids = custIds.length ? custIds.join(",") : "00000000-0000-0000-0000-000000000000";

  let quotes = branchFilter(supabase.from("quotes")
    .select(`id, number, status, total, customer_name, customer_phone, is_sample, customer:customers(name, phone), jobs!jobs_quote_id_fkey(number), ${PAY}`), scope)
    .in("status", ["sent", "accepted"]);
  quotes = phone
    ? quotes.or(`customer_phone.eq.+1${phone},customer_id.in.(${ids})`)
    : quotes.or(`number.ilike.%${q}%,customer_name.ilike.%${q}%,customer_id.in.(${ids})`);

  let jobs = branchFilter(supabase.from("jobs")
    .select(`id, number, stage, contract_total, deposit_due, is_sample, customer:customers(name, phone), quote:quotes!jobs_quote_id_fkey(number, ${PAY}), invoices(total, status), ${PAY}`), scope)
    .neq("stage", "closed");
  jobs = phone ? jobs.in("customer_id", custIds.length ? custIds : ["00000000-0000-0000-0000-000000000000"]) : jobs.or(`number.ilike.%${q}%,customer_id.in.(${ids})`);

  const [qr, jr] = await Promise.all([quotes.order("created_at", { ascending: false }).limit(10), jobs.order("created_at", { ascending: false }).limit(10)]);
  if (qr.error) throw qr.error;
  if (jr.error) throw jr.error;

  type QRow = { id: string; number: string; status: string; total: number | null; customer_name: string | null; customer_phone: string | null; is_sample: boolean;
    customer: { name: string; phone: string } | null; jobs: { number: string }[] | null; payments: Pay[] | null };
  type JRow = { id: string; number: string; stage: string; contract_total: number | null; deposit_due: number | null; is_sample: boolean;
    customer: { name: string; phone: string } | null; quote: { number: string; payments: Pay[] | null } | null;
    invoices: { total: number | null; status: string }[] | null; payments: Pay[] | null };

  const jobList: Account[] = ((jr.data ?? []) as unknown as JRow[]).map((j) => {
    const live = (j.invoices ?? []).filter((i) => i.status !== "void" && i.total !== null);
    const total = live.length ? live.reduce((a, i) => a + Number(i.total), 0) : j.contract_total === null ? null : Number(j.contract_total);
    const paid = paidOf([...(j.payments ?? []), ...(j.quote?.payments ?? [])]);
    return {
      type: "job", id: j.id, number: j.number, related: j.quote?.number ?? null, status: j.stage,
      customer_name: j.customer?.name ?? null, customer_phone: j.customer?.phone ?? null,
      total, paid, balance: bal(total, paid), deposit_due: j.deposit_due === null ? null : Number(j.deposit_due), is_sample: j.is_sample
    };
  });
  const quotedJobs = new Set(jobList.map((j) => j.related).filter(Boolean));
  const quoteList: Account[] = ((qr.data ?? []) as unknown as QRow[])
    // a quote that already became a job is paid against the job
    .filter((x) => !(x.jobs ?? []).length && !quotedJobs.has(x.number))
    .map((x) => {
      const total = x.total === null ? null : Number(x.total);
      const paid = paidOf(x.payments ?? []);
      return {
        type: "quote", id: x.id, number: x.number, related: null, status: x.status,
        customer_name: x.customer?.name ?? x.customer_name, customer_phone: x.customer?.phone ?? x.customer_phone,
        total, paid, balance: bal(total, paid), deposit_due: null, is_sample: x.is_sample
      };
    });
  return [...jobList, ...quoteList];
}
