import { formatDate, formatJMD, sizeInches } from "@/lib/format";
import type { ActivityLine, ActivityRow } from "./api";

/** "Marsha Brown" -> "Marsha" (the feed's short form; the full name is on the quote). */
export const firstName = (who: string | null | undefined) => (who ?? "").trim().split(/\s+/)[0] || null;

/** "2× uPVC Friction Casement 36″ × 48″ White" — exactly what the basket held (size or "Size to confirm"). */
export function lineText(l: ActivityLine): string {
  // Material first, as on the website ("uPVC Friction Casement"), unless the name already says it.
  const has = (part: string) => l.name.toLowerCase().includes(part.toLowerCase());
  const name = l.material && !has(l.material) ? `${l.material} ${l.name}` : l.name;
  // Stock items carry their size and finish in the name ("6-Panel Steel Door 32″×80″ (White)"): don't repeat them.
  const nameHasSize = /\d+(\.\d+)?\s*(″|"|in)\s*[×x]\s*\d+(\.\d+)?\s*(″|"|in)/i.test(l.name);
  const size = nameHasSize ? null : l.stc || l.w === null || l.h === null ? "Size to confirm" : sizeInches(l.w, l.h);
  const finish = l.finish && !has(l.finish) ? l.finish : null;
  return [`${l.qty}× ${name}`, size, finish].filter(Boolean).join(" ");
}

export function linesText(row: ActivityRow): string | null {
  const lines = row.lines ?? [];
  if (!lines.length) return null;
  const more = (row.line_count ?? lines.length) - 1;
  return more > 0 ? `${lineText(lines[0])} + ${more} more item${more === 1 ? "" : "s"}` : lineText(lines[0]);
}

const METHOD: Record<string, string> = { cash: "Cash", card_terminal: "Card terminal", bank_transfer: "Bank transfer", lynk: "Lynk", cheque: "Cheque" };
const NEEDS: Record<string, string> = { windows: "Windows", doors: "Doors", showers: "Showers & glass", railings: "Railings", blinds: "Blinds", commercial: "Commercial" };
const SOURCE: Record<string, string> = { website: "Website", phone: "Phone", walk_in: "Walk-in", whatsapp: "WhatsApp", email: "Email" };
export const sourceLabel = (s: string | null) => (s ? SOURCE[s] ?? s : null);

/** Title (who/what) and the detail that follows the branch in the feed line. */
export function describe(row: ActivityRow): { title: string; detail: string | null } {
  const name = firstName(row.who);
  switch (row.kind) {
    case "quote":
      return { title: `Quote from ${name ?? "a customer"}`, detail: linesText(row) };
    case "quote_sent":
      return { title: `Quote ${row.ref ?? ""} sent${name ? ` to ${name}` : ""}`.replace("  ", " "), detail: formatJMD(row.amount) ?? "Total TBC" };
    case "quote_accepted":
      return { title: `Quote ${row.ref ?? ""} accepted${name ? ` by ${name}` : ""}`.replace("  ", " "), detail: formatJMD(row.amount) ?? "Total TBC" };
    case "visit_request": {
      const d = row.detail ?? {};
      const needs = Array.isArray(d.needs) ? (d.needs as string[]).map((n) => NEEDS[n] ?? n).join(", ") : "";
      const when = typeof d.date === "string" ? `${formatDate(`${d.date}T12:00:00-05:00`)}${d.slot ? `, ${d.slot}` : ""}` : "";
      return { title: `Site visit request from ${name ?? "a customer"}`, detail: [needs, when].filter(Boolean).join(" · ") || null };
    }
    case "payment": {
      const what = row.status === "refund" ? "Refund given" : row.status === "balance" ? "Balance paid" : "Deposit taken";
      return { title: what, detail: [formatJMD(row.amount), row.source ? METHOD[row.source] ?? row.source : null].filter(Boolean).join(" · ") };
    }
    case "sale":
      return { title: `Counter sale${row.ref ? ` #${row.ref}` : ""}`, detail: [formatJMD(row.amount), name].filter(Boolean).join(" · ") };
    case "installed":
      return { title: `Job ${row.ref ?? ""} installed`, detail: null };
    default:
      return { title: "Activity", detail: null };
  }
}

/** Where a feed row opens. */
export function hrefFor(row: ActivityRow): string {
  switch (row.kind) {
    case "quote": case "quote_sent": case "quote_accepted": return `/quotes/${row.ref_id}`;
    case "visit_request": return "/visits";
    case "payment": return typeof row.detail?.job_id === "string" ? `/jobs/${row.detail.job_id}` : typeof row.detail?.quote_id === "string" ? `/quotes/${row.detail.quote_id}` : "/jobs";
    case "sale": return "/counter";
    case "installed": return `/jobs/${row.ref_id}`;
    default: return "/today";
  }
}
