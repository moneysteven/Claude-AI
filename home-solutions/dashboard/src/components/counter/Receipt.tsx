import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { formatDateTime, formatJMD, formatNumber, formatPhone } from "@/lib/format";
import { OwnerFill } from "@/components/ui";
import { cn } from "@/lib/cn";
import { METHOD_LABEL, type ReceiptData } from "@/features/counter/types";
import type { ReceiptSettings } from "@/features/counter/data";

const qtyText = (n: number) => formatNumber(n, Number.isInteger(n) ? 0 : 2);
const money = (n: number) => formatJMD(n) ?? "";
const businessName = (s: ReceiptSettings | undefined) => s?.legal_name || s?.business_name || null;

export function receiptTitle(r: ReceiptData) {
  if (r.kind === "payment") return r.against ? `${r.against.kind === "deposit" ? "Deposit" : "Balance"} receipt` : "Payment receipt";
  return r.receipt_no === null ? "Receipt (number pending sync)" : `Receipt #${r.receipt_no}`;
}

/** Plain-text receipt for WhatsApp (wa.me ?text=). Staff press send; nothing is sent automatically. */
export function receiptText(r: ReceiptData, s: ReceiptSettings | undefined): string {
  const out: string[] = [];
  const name = businessName(s);
  if (name) out.push(`*${name}*`);
  out.push(`${r.branch_name}${r.branch_address ? ` · ${r.branch_address}` : ""}`);
  if (r.branch_phones.length) out.push(`Tel ${r.branch_phones.map(formatPhone).join(" / ")}`);
  out.push("");
  out.push(`${receiptTitle(r)} · ${formatDateTime(r.at)}`);
  if (r.kind === "sale" && r.receipt_no === null) out.push("Not synced yet; the receipt number is given when it syncs.");
  if (r.against) out.push(`${r.against.kind === "deposit" ? "Deposit" : "Balance"} on ${r.against.label}`);
  out.push("");
  for (const l of r.lines) out.push(`${qtyText(l.qty)} × ${l.name} @ ${money(l.price)} = ${money(Math.round(l.qty * l.price * 100) / 100)}`);
  out.push(`*Total: ${money(r.total)}*`);
  for (const p of r.payments) out.push(`${METHOD_LABEL[p.method]}: ${money(p.amount)}${p.method === "cash" && p.tendered ? ` (given ${money(p.tendered)})` : ""}`);
  if (r.change > 0) out.push(`Change: ${money(r.change)}`);
  if (r.against && r.against.balance_after !== null) out.push(`Balance still owing: ${money(Math.max(0, r.against.balance_after))}`);
  if (s?.receipt_footer) { out.push(""); out.push(s.receipt_footer); }
  return out.join("\n");
}

/** The receipt as it looks on paper (80mm) and on screen. */
export function ReceiptPaper({ r, settings, className, screen }: { r: ReceiptData; settings: ReceiptSettings | undefined; className?: string; screen?: boolean }) {
  const name = businessName(settings);
  return (
    <div className={cn("hs-receipt mx-auto w-full max-w-[302px] bg-white px-4 py-5 text-[12.5px] leading-[1.45] text-[#182333]", screen && "rounded-[8px] border border-line shadow-card", className)}>
      <div className="text-center">
        {name ? <p className="font-head text-[15px] font-extrabold tracking-head">{name}</p> : null}
        <p className="font-semibold">{r.branch_name}</p>
        {r.branch_address ? <p>{r.branch_address}</p> : null}
        {r.branch_phones.length ? <p className="tnum">Tel {r.branch_phones.map(formatPhone).join(" / ")}</p> : null}
      </div>
      <Rule />
      <div className="flex justify-between gap-2 font-semibold"><span>{receiptTitle(r)}</span></div>
      <p className="tnum">{formatDateTime(r.at)}</p>
      {r.cashier ? <p>Served by {r.cashier}</p> : null}
      {r.customer_name || r.customer_phone ? <p>Customer: {[r.customer_name, r.customer_phone ? formatPhone(r.customer_phone) : null].filter(Boolean).join(" · ")}</p> : null}
      {r.kind === "sale" && r.receipt_no === null ? <p className="mt-1 font-semibold">Not synced yet. Receipt number given when it syncs.</p> : null}
      {r.against ? <p className="mt-1 font-semibold">{r.against.kind === "deposit" ? "Deposit" : "Balance"} on {r.against.label}</p> : null}
      <Rule />
      <table className="w-full border-collapse tnum">
        <tbody>
          {r.lines.map((l, i) => (
            <tr key={i} className="align-top">
              <td className="py-0.5 pr-2">
                <span className="block">{l.name}</span>
                <span className="block text-[11.5px]">{qtyText(l.qty)}{l.unit && l.unit !== "each" ? ` ${l.unit}` : ""} × {money(l.price)}</span>
              </td>
              <td className="whitespace-nowrap py-0.5 text-right">{money(Math.round(l.qty * l.price * 100) / 100)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Rule />
      <Line label="Total" value={money(r.total)} strong />
      {r.payments.map((p, i) => (
        <Line key={i} label={`${METHOD_LABEL[p.method]}${p.reference ? ` (${p.reference})` : ""}`} value={money(p.amount)} />
      ))}
      {r.payments.some((p) => p.method === "cash" && p.tendered) ? (
        <Line label="Cash given" value={money(r.payments.filter((p) => p.method === "cash").reduce((a, p) => a + (p.tendered ?? p.amount), 0))} />
      ) : null}
      {r.change > 0 ? <Line label="Change" value={money(r.change)} strong /> : null}
      {r.against && r.against.balance_after !== null ? <Line label="Balance still owing" value={money(Math.max(0, r.against.balance_after))} /> : null}
      <Rule />
      {settings?.receipt_footer ? <p className="whitespace-pre-line text-center">{settings.receipt_footer}</p>
        : screen ? <p className="hs-no-print text-center"><OwnerFill>receipt footer</OwnerFill></p> : null}
    </div>
  );
}

function Rule() { return <div className="my-2 border-t border-dashed border-[#9AA1AB]" aria-hidden />; }
function Line({ label, value, strong }: { label: ReactNode; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3 tnum", strong && "text-[14px] font-bold")}>
      <span>{label}</span><span className="whitespace-nowrap">{value}</span>
    </div>
  );
}

/**
 * Renders children only on paper: while mounted, printing shows just this (80mm roll, no margins).
 * Scoped with :has() so it never affects another screen's window.print().
 */
export function PrintOnly({ children }: { children: ReactNode }) {
  return createPortal(
    <div className="hs-print-root">
      <style>{`
        .hs-print-root { display: none; }
        @media print {
          @page { size: 80mm auto; margin: 0; }
          html, body { background: #fff !important; }
          body:has(.hs-print-root) > *:not(.hs-print-root) { display: none !important; }
          .hs-print-root { display: block; width: 80mm; }
          .hs-print-root .hs-receipt { max-width: none; width: 80mm; padding: 4mm 4mm 8mm; border: 0; box-shadow: none; border-radius: 0; color: #000; }
          .hs-print-root .hs-no-print { display: none !important; }
        }
      `}</style>
      {children}
    </div>,
    document.body
  );
}
