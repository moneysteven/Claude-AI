// Create a phone / walk-in / WhatsApp / email quote. The insert goes through RLS + app.guard_quotes
// (number, author and times are set by the database; "website" is refused); the lines then go in
// through price_quote so the first version is recorded like every later re-price.
import { supabase } from "@/lib/supabase";
import { normalizeJamaicanPhone } from "@/lib/format";
import { priceQuote, type QuoteSource } from "./api";
import { linePayload, type DraftLine } from "./draft";

export const e164 = (phone: string) => { const d = normalizeJamaicanPhone(phone); return d ? `+1${d}` : null; };

export async function findCustomer(phone: string) {
  const p = e164(phone);
  if (!p) return null;
  const { data } = await supabase.from("customers").select("id, name, email, branch_id").eq("phone", p).maybeSingle();
  return data ?? null;
}

export interface NewQuoteInput {
  branchId: string; source: Exclude<QuoteSource, "website">; name: string; phone: string; email: string; notes: string;
  needsVisit: boolean; lines: DraftLine[]; canCreateCustomer: boolean;
}

export async function createQuote(input: NewQuoteInput): Promise<{ id: string; number: string }> {
  const phone = input.phone.trim() ? e164(input.phone) : null;
  // link (or create) the customer at this branch; another branch's customer stays unlinked (RLS hides them)
  let customerId: string | null = null;
  if (phone) {
    const found = await findCustomer(phone);
    if (found) customerId = found.id;
    else if (input.canCreateCustomer) {
      const { data } = await supabase.from("customers")
        .insert({ phone, name: input.name.trim(), email: input.email.trim() || null, branch_id: input.branchId })
        .select("id").maybeSingle();
      customerId = data?.id ?? null;
    }
  }
  const { data: q, error } = await supabase.from("quotes").insert({
    branch_id: input.branchId, source: input.source, customer_id: customerId,
    customer_name: input.name.trim(), customer_phone: phone ?? (input.phone.trim() || null), customer_email: input.email.trim() || null,
    notes: input.notes.trim() || null, status: input.needsVisit ? "measuring" : "new"
  }).select("id, number").single();
  if (error) throw new Error(error.message);
  if (input.lines.length) {
    await priceQuote(q.id, {
      lines: input.lines.map((l) => linePayload(l, undefined)!),
      status: input.needsVisit ? "measuring" : "new"
    });
  }
  return q;
}
