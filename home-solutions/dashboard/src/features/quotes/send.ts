// Send a quote (DASHBOARD-BRIEF §4): a wa.me link or a mailto: link with the message filled in.
// Staff press send in WhatsApp / their email app; nothing is ever sent automatically.
import { formatJMD, formatPhone, inches, whatsappHref } from "@/lib/format";
import type { Branch } from "@/lib/branches";
import type { QuoteLineRow, QuoteRow, SettingsRow } from "./api";
import { displayName } from "./drawing";
import { validityText } from "./pdf/quotePdf";

export function quoteMessage(quote: QuoteRow, lines: QuoteLineRow[], branch: Branch | undefined, settings: SettingsRow | null, name: string | null): string {
  const first = (name ?? "").trim().split(/\s+/)[0] || "there";
  const items = lines.map((l) => {
    const size = l.width_in && l.height_in ? ` ${inches(Number(l.width_in))} × ${inches(Number(l.height_in))}` : l.size_to_confirm ? " (size to confirm)" : "";
    const price = l.line_total !== null ? ` – ${formatJMD(l.line_total)}` : " – TBC";
    return `• ${l.quantity}× ${displayName({ name: l.product_name, material: l.material })}${size}${l.finish ? `, ${l.finish}` : ""}${price}`;
  });
  const total = quote.total !== null ? `Total: ${formatJMD(quote.total)}${quote.gct_rate !== null && Number(quote.gct_rate) > 0 ? " (incl. GCT)" : ""}` : "Total: TBC (we will confirm once every item is priced)";
  const valid = validityText(quote, settings);
  const sign = branch ? `${branch.name}${branch.phones[0] ? ` · ${formatPhone(branch.phones[0])}` : ""}` : "Home Solutions";
  return [
    `Hello ${first}, here is your Home Solutions quote ${quote.number}:`,
    "",
    ...items,
    "",
    total,
    valid.placeholder ? "" : valid.text + ".",
    "The PDF quote is attached.",
    "",
    sign
  ].filter((s, i, a) => !(s === "" && a[i - 1] === "")).join("\n").trim();
}

export function whatsappLink(phone: string | null, message: string): string | null {
  return phone ? whatsappHref(phone, message) : null;
}

export function mailtoLink(email: string | null, quote: QuoteRow, message: string): string | null {
  if (!email) return null;
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`Your Home Solutions quote ${quote.number}`)}&body=${encodeURIComponent(message)}`;
}
