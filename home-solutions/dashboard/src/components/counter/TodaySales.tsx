import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Printer, Receipt as ReceiptIcon } from "lucide-react";
import { Badge, Button, ConfirmDialog, Drawer, EmptyState, Field, Money, SampleDataLabel, Table, TableSkeleton, TBody, Td, Th, THead, Tr, Textarea, useToast } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { formatPhone, formatTime } from "@/lib/format";
import type { Branch } from "@/lib/branches";
import { useTodaySales, type ReceiptSettings, type TodaySale } from "@/features/counter/data";
import { METHOD_LABEL, type PayMethod, type ReceiptData } from "@/features/counter/types";
import { PrintOnly, ReceiptPaper } from "./Receipt";

function toReceipt(s: TodaySale, b: Branch): ReceiptData {
  const pays = s.payments.filter((p) => !p.is_refund && !p.voided_at);
  return {
    kind: "sale", client_id: s.client_id, branch_id: s.branch_id, branch_name: b.name, branch_address: b.address, branch_phones: b.phones,
    cashier: null, at: s.sold_at, receipt_no: s.receipt_no, total: Number(s.total),
    lines: s.sale_items.map((i) => ({ name: i.description ?? i.sku ?? "Item", sku: i.sku ?? "", qty: Number(i.quantity), unit: "", price: Number(i.unit_price) })),
    payments: pays.map((p) => ({ method: (p.method === "cheque" ? "bank_transfer" : p.method) as PayMethod, amount: Number(p.amount), tendered: p.tendered === null ? null : Number(p.tendered) })),
    change: pays.reduce((a, p) => a + Number(p.change_given ?? 0), 0), customer_name: s.customer_name, customer_phone: s.customer_phone
  };
}

const paidBy = (s: TodaySale) => [...new Set(s.payments.filter((p) => !p.is_refund).map((p) => METHOD_LABEL[p.method]))].join(" + ") || "—";

/** Today's counter sales at the branch (live), reprint, and void for managers (real confirmation). */
export function TodaySales({ branch, canVoid, settings }: { branch: Branch; canVoid: boolean; settings: ReceiptSettings | undefined }) {
  const { data, isLoading, error } = useTodaySales(branch.id);
  const [view, setView] = useState<TodaySale | null>(null);
  const [voiding, setVoiding] = useState<TodaySale | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const qc = useQueryClient();

  const doVoid = async () => {
    if (!voiding) return;
    if (!reason.trim()) { toast.show({ title: "Give a reason for the void", tone: "warning" }); return; }
    setBusy(true);
    const { error: e } = await supabase.rpc("void_sale", { p_sale_id: voiding.id, p_reason: reason.trim() });
    setBusy(false);
    if (e) { toast.show({ title: "Sale not voided", description: e.message, tone: "error" }); return; }
    toast.show({ title: `Receipt #${voiding.receipt_no} voided`, description: "Stock went back on the shelf and its payments were voided. Give the customer their money back from the drawer." });
    setVoiding(null); setView(null); setReason("");
    void qc.invalidateQueries({ queryKey: ["counter-sales"] });
    void qc.invalidateQueries({ queryKey: ["counter-items"] });
  };

  if (isLoading) return <div className="card p-4"><TableSkeleton rows={4} cols={5} /></div>;
  if (error) return <div className="card"><EmptyState icon={ReceiptIcon} title="Today's sales need the internet" compact>Sales made offline are listed under “Waiting to sync” on the Sale tab.</EmptyState></div>;
  if (!data?.length) return <div className="card"><EmptyState icon={ReceiptIcon} title={`No counter sales at ${branch.shortName} today yet`}>Each sale you record appears here with its receipt number, ready to reprint.</EmptyState></div>;

  return (
    <>
      {/* Phone: a stacked list, so the total and the Receipt button are always in reach. */}
      <div className="card md:hidden">
        <h2 className="sr-only">Counter sales today at {branch.shortName}</h2>
        <ul className="divide-y divide-line" data-testid="today-list">
          {data.map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-1.5 font-semibold tnum text-ink">
                  #{s.receipt_no}
                  {s.status === "voided" ? <Badge tone="error">Voided</Badge> : null}
                  {s.is_sample ? <SampleDataLabel /> : null}
                </p>
                <p className="truncate text-[13.5px] text-muted"><span className="tnum">{formatTime(s.sold_at)}</span> · {s.customer_name ?? "Walk-in"} · {paidBy(s)}</p>
              </div>
              <Money value={s.total} className={s.status === "voided" ? "line-through tnum" : "font-semibold text-ink tnum"} />
              <Button size="sm" variant="ghost" icon={ReceiptIcon} onClick={() => setView(s)} aria-label={`Receipt #${s.receipt_no}`}>Receipt</Button>
            </li>
          ))}
        </ul>
      </div>
      <div className="card hidden overflow-x-auto md:block">
        <Table caption={`Counter sales today at ${branch.shortName}`}>
          <THead><Tr><Th>Receipt</Th><Th>Time</Th><Th>Customer</Th><Th>Paid by</Th><Th numeric>Total</Th><Th><span className="sr-only">Actions</span></Th></Tr></THead>
          <TBody>
            {data.map((s) => (
              <Tr key={s.id}>
                <Td className="font-semibold tnum text-ink">#{s.receipt_no} {s.status === "voided" ? <Badge tone="error" className="ml-1">Voided</Badge> : null} {s.is_sample ? <SampleDataLabel className="ml-1" /> : null}</Td>
                <Td className="tnum">{formatTime(s.sold_at)}</Td>
                <Td>{s.customer_name ?? <span className="text-muted">Walk-in</span>}{s.customer_phone ? <span className="block text-[13px] text-muted">{formatPhone(s.customer_phone)}</span> : null}</Td>
                <Td>{paidBy(s)}</Td>
                <Td numeric><Money value={s.total} className={s.status === "voided" ? "line-through" : "font-semibold text-ink"} /></Td>
                <Td className="text-right"><Button size="sm" variant="ghost" icon={ReceiptIcon} onClick={() => setView(s)}>Receipt</Button></Td>
              </Tr>
            ))}
          </TBody>
        </Table>
      </div>
      <Drawer open={Boolean(view)} onClose={() => setView(null)} title={view ? `Receipt #${view.receipt_no}` : "Receipt"}
        footer={<>
          {canVoid && view?.status === "completed" ? <Button variant="ghost" className="mr-auto text-error" onClick={() => setVoiding(view)}>Void sale</Button> : null}
          <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print</Button>
        </>}>
        {view ? <><ReceiptPaper r={toReceipt(view, branch)} settings={settings} screen /><PrintOnly><ReceiptPaper r={toReceipt(view, branch)} settings={settings} /></PrintOnly></> : null}
      </Drawer>
      <ConfirmDialog open={Boolean(voiding)} onCancel={() => setVoiding(null)} busy={busy} onConfirm={() => void doVoid()} confirmLabel="Void sale"
        title={`Void receipt #${voiding?.receipt_no ?? ""}?`}
        description={<div className="grid gap-3">
          <p>The sale stays on record as voided, its items go back into stock at {branch.shortName} and its payments are voided. Give the customer their money back from the drawer. This cannot be undone.</p>
          <Field label="Reason" required><Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        </div>} />
    </>
  );
}
