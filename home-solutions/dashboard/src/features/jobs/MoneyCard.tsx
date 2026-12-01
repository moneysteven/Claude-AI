import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, CornerUpLeft, HandCoins, Receipt } from "lucide-react";
import { Badge, Button, Card, CardHeader, DateTime, Dialog, EmptyState, Field, Input, Money, OwnerFill, SampleDataLabel, Select, Textarea, useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import { KIND_LABEL, METHODS, errText, methodLabel, refundPayment, voidPayment, type JobDetail, type PaymentMethod, type PaymentRow } from "./api";

/**
 * Money on a job: total, paid, balance due, the invoice(s) and every payment (deposit / balance, refunds and voids shown,
 * never deleted). Void and refund are the only actions with a real confirmation dialog (brief §5).
 */
export function MoneyCard({ detail, names, canTake, canVoid, onTake }: {
  detail: JobDetail; names: Record<string, string>; canTake: boolean; canVoid: boolean; onTake: () => void;
}) {
  const { job, invoices, payments, total, paid, balance } = detail;
  const [voiding, setVoiding] = useState<PaymentRow | null>(null);
  const [refunding, setRefunding] = useState<PaymentRow | null>(null);
  const refundedOf = (id: string) => payments.filter((p) => p.refund_of === id && !p.voided_at).reduce((a, p) => a + Number(p.amount), 0);

  return (
    <Card as="section" aria-labelledby="job-money">
      <CardHeader id="job-money" eyebrow="Money" title="Payments and balance"
        actions={canTake ? <Button size="sm" icon={HandCoins} onClick={onTake}>Take payment</Button> : undefined} />
      <div className="grid gap-3 px-5 pb-4 md:grid-cols-3">
        <div className="rounded-[10px] bg-surface-2 px-3 py-2.5">
          <p className="text-[12.5px] font-semibold text-muted">Job total</p>
          <Money value={total} empty="tbc" className="font-head text-[19px] font-bold text-ink" />
        </div>
        <div className="rounded-[10px] bg-surface-2 px-3 py-2.5">
          <p className="text-[12.5px] font-semibold text-muted">Paid so far</p>
          <Money value={paid} className="font-head text-[19px] font-bold text-ink" />
        </div>
        <div className={cn("rounded-[10px] px-3 py-2.5", balance !== null && balance <= 0 ? "bg-success-bg dark:bg-[#1F8A4C]/20" : "bg-accent-tint")}>
          <p className="text-[12.5px] font-semibold text-muted">Balance due</p>
          {balance !== null && balance <= 0
            ? <p className="font-head text-[19px] font-bold text-success-ink dark:text-[#5BC48A]">Paid in full</p>
            : <Money value={balance} empty="tbc" className="font-head text-[19px] font-bold text-ink" />}
        </div>
      </div>
      <p className="px-5 pb-3 text-[13.5px] text-muted">
        Deposit due: {job.deposit_due !== null ? <Money value={job.deposit_due} className="font-semibold text-body" /> : <OwnerFill>deposit policy</OwnerFill>}
        {job.deposit_paid_at ? <> · first deposit taken <DateTime value={job.deposit_paid_at} format="date" /></> : null}
      </p>

      {invoices.length ? (
        <div className="border-t border-line px-5 py-3">
          <h3 className="mb-2 text-[14px] font-bold text-ink">Invoice{invoices.length > 1 ? "s" : ""}</h3>
          <ul className="grid gap-2">
            {invoices.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                <span className="flex items-center gap-2"><Receipt className="size-4 text-muted" aria-hidden /><span className="font-semibold text-ink tnum">{i.number}</span>
                  <Badge tone={i.status === "paid" ? "success" : i.status === "void" ? "neutral" : i.status === "issued" ? "info" : "warning"}>{i.status === "issued" ? "Issued" : i.status === "paid" ? "Paid" : i.status === "void" ? "Void" : "Draft"}</Badge>
                  {i.is_sample ? <SampleDataLabel /> : null}
                </span>
                <span className="text-muted">
                  <Money value={i.amount_paid} className="text-body" /> of <Money value={i.total} empty="tbc" className="font-semibold text-ink" />
                  {i.issued_at ? <> · issued <DateTime value={i.issued_at} format="date" /></> : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="border-t border-line">
        <h3 className="px-5 pt-3 text-[14px] font-bold text-ink">Payments</h3>
        {payments.length === 0 ? (
          <EmptyState compact icon={HandCoins} title="No payments yet">
            {canTake ? <>Press <strong>Take payment</strong> when the customer pays the deposit. Cash, card terminal, bank transfer, Lynk and cheque are all recorded here.</> : "Payments taken for this job will show here."}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {payments.map((p) => {
              const left = Number(p.amount) - refundedOf(p.id);
              return (
                <li key={p.id} className={cn("flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-5 py-3", p.voided_at && "opacity-70")}>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-[14.5px] font-semibold text-ink">
                      {p.is_refund ? "Refund" : KIND_LABEL[p.kind]} · {methodLabel(p.method)}
                      {p.voided_at ? <Badge tone="error">Void</Badge> : null}
                      {p.is_sample ? <SampleDataLabel /> : null}
                    </p>
                    <p className="text-[13px] text-muted">
                      <DateTime value={p.received_at} />{p.received_by ? ` · ${names[p.received_by] ?? "Staff"}` : ""}{p.reference ? ` · ref ${p.reference}` : ""}
                    </p>
                    {p.voided_at ? <p className="text-[13px] text-muted">Voided: {p.void_reason}</p> : null}
                    {p.is_refund && p.notes ? <p className="text-[13px] text-muted">Reason: {p.notes}</p> : null}
                  </div>
                  <div className="flex items-center gap-1">
                    <Money value={p.is_refund ? -Number(p.amount) : p.amount} className={cn("text-[15px] font-bold", p.voided_at ? "text-muted line-through" : p.is_refund ? "text-error dark:text-[#F2877E]" : "text-ink")} />
                    {canVoid && !p.voided_at ? (
                      <span className="ml-1 flex gap-1">
                        {!p.is_refund && left > 0 ? <Button size="sm" variant="ghost" icon={CornerUpLeft} onClick={() => setRefunding(p)}>Refund</Button> : null}
                        <Button size="sm" variant="ghost" icon={Ban} onClick={() => setVoiding(p)}>Void</Button>
                      </span>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <VoidDialog payment={voiding} onClose={() => setVoiding(null)} />
      <RefundDialog payment={refunding} left={refunding ? Number(refunding.amount) - refundedOf(refunding.id) : 0} onClose={() => setRefunding(null)} />
    </Card>
  );
}

function VoidDialog({ payment, onClose }: { payment: PaymentRow | null; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();
  const qc = useQueryClient();
  const close = () => { setReason(""); setErr(null); onClose(); };
  const go = async () => {
    if (!payment) return;
    if (!reason.trim()) { setErr("Give a reason for the void."); return; }
    setBusy(true);
    try {
      await voidPayment(payment.id, reason.trim());
      toast.show({ title: "Payment voided", description: "It stays on the record, marked void, and no longer counts.", tone: "success" });
      void qc.invalidateQueries({ queryKey: ["jobs"] });
      close();
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  return (
    <Dialog open={Boolean(payment)} onClose={close} size="sm" title="Void this payment?"
      description={payment ? <>Voiding takes <strong><Money value={payment.amount} /></strong> off what has been paid. It cannot be undone; the payment stays on the record marked void.</> : undefined}
      footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button variant="danger" loading={busy} onClick={() => void go()}>Void payment</Button></>}>
      <Field label="Reason" required error={err ?? undefined}><Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
    </Dialog>
  );
}

function RefundDialog({ payment, left, onClose }: { payment: PaymentRow | null; left: number; onClose: () => void }) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [method, setMethod] = useState<PaymentMethod | "">("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();
  const qc = useQueryClient();
  const close = () => { setAmount(""); setReason(""); setMethod(""); setErr(null); onClose(); };
  const go = async () => {
    if (!payment) return;
    const a = Number(amount);
    if (!(a > 0) || a > left + 0.004) { setErr(`Enter an amount up to ${left.toFixed(2)}.`); return; }
    if (!reason.trim()) { setErr("Give a reason for the refund."); return; }
    setBusy(true);
    try {
      await refundPayment(payment.id, Math.round(a * 100) / 100, reason.trim(), method || undefined);
      toast.show({ title: "Refund recorded", tone: "success" });
      void qc.invalidateQueries({ queryKey: ["jobs"] });
      close();
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  return (
    <Dialog open={Boolean(payment)} onClose={close} size="sm" title="Refund this payment?"
      description={payment ? <>Money goes back to the customer. Up to <strong><Money value={left} /></strong> can be refunded. It cannot be undone.</> : undefined}
      footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button variant="danger" loading={busy} onClick={() => void go()}>Record refund</Button></>}>
      <div className="grid gap-3">
        <Field label="Refund amount (JMD)" required><Input type="number" inputMode="decimal" min={0.01} step={0.01} value={amount} onChange={(e) => setAmount(e.target.value)} className="tnum" /></Field>
        <Field label="Paid back by" optional>
          <Select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod | "")}>
            <option value="">Same as the payment{payment ? ` (${methodLabel(payment.method)})` : ""}</option>
            {METHODS.map((m) => <option key={m.method} value={m.method}>{m.label}</option>)}
          </Select>
        </Field>
        <Field label="Reason" required error={err ?? undefined}><Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </div>
    </Dialog>
  );
}
