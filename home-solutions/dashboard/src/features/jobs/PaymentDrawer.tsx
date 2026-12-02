import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { MessageCircle, Printer } from "lucide-react";
import { Button, CheckmarkDraw, Drawer, Field, Input, Money, OwnerFill, Textarea } from "@/components/ui";
import { DUR_MS, riseIn, useReducedMotion } from "@/lib/motion";
import { formatDateTime, formatJMD, whatsappHref } from "@/lib/format";
import { cn } from "@/lib/cn";
import { METHODS, errText, methodLabel, recordPayment, type JobDetail, type PaymentMethod, type RecordedPayment } from "./api";

const newClientId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID()
  : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16)));

/**
 * Take a deposit or the balance against a job through the record_payment RPC.
 * One client_id per open drawer, so pressing Save twice (or a retry after a dropped connection) records ONE payment.
 * Success: the checkmark draws itself (400ms), then the receipt slides up.
 */
export function PaymentDrawer({ open, onClose, detail, branchName }: { open: boolean; onClose: () => void; detail: JobDetail; branchName: string }) {
  const { job, customer, balance, depositPaid } = detail;
  const qc = useQueryClient();
  const reduced = useReducedMotion();
  const clientId = useRef(newClientId());
  const defaultKind: "deposit" | "balance" = depositPaid > 0 || ["installed", "snagging", "closed"].includes(job.stage) ? "balance" : "deposit";
  const suggested = (k: "deposit" | "balance") => {
    // Deposit policy unknown (deposit_due null) → leave the amount empty; the OwnerFill note explains why.
    if (k === "deposit") return job.deposit_due !== null ? Math.min(Number(job.deposit_due), balance ?? Number(job.deposit_due)) : null;
    return balance !== null && balance > 0 ? balance : null;
  };
  const [kind, setKind] = useState<"deposit" | "balance">(defaultKind);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [amount, setAmount] = useState("");
  const [tendered, setTendered] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<RecordedPayment | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  // Balance as it was when Save was pressed: the live `balance` is refetched with this payment already counted.
  const balanceAtSave = useRef<number | null>(null);
  // Guards against a second save (double Enter) while the first record_payment call is still running.
  const inFlight = useRef(false);

  useEffect(() => {
    if (!open) return;
    clientId.current = newClientId();
    const k = defaultKind;
    const s = suggested(k);
    setKind(k); setMethod("cash"); setAmount(s !== null ? s.toFixed(2) : ""); setTendered(""); setReference(""); setNotes("");
    setError(null); setDone(null); setShowReceipt(false);
    balanceAtSave.current = null; inFlight.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const amt = Number(amount);
  const tend = tendered === "" ? null : Number(tendered);
  const change = method === "cash" && tend !== null && amt > 0 && tend >= amt ? Math.round((tend - amt) * 100) / 100 : null;
  const refLabel = METHODS.find((m) => m.method === method)?.ref ?? null;
  const over = balance !== null && amt > balance + 0.004;
  const invalid = !(amt > 0) || (method === "cash" && tend !== null && tend < amt);

  const save = async () => {
    if (inFlight.current || done) return;
    if (invalid) { setError(!(amt > 0) ? "Enter an amount greater than zero." : "Cash handed over is less than the amount."); return; }
    inFlight.current = true;
    balanceAtSave.current = balance;
    setBusy(true); setError(null);
    try {
      const p = await recordPayment({
        client_id: clientId.current, job_id: job.id, kind, method, amount: Math.round(amt * 100) / 100,
        reference: reference.trim() || null, tendered: method === "cash" ? tend : null, notes: notes.trim() || null
      });
      // inFlight allows one request at a time, so this is the only reply; a later duplicate can't overwrite it.
      setDone((prev) => prev ?? p);
      window.setTimeout(() => setShowReceipt(true), reduced ? 120 : DUR_MS.checkmark);
      void qc.invalidateQueries({ queryKey: ["jobs"] });
      void qc.invalidateQueries({ queryKey: ["customers"] });
      void qc.invalidateQueries({ queryKey: ["stats"] });
    } catch (e) {
      setError(errText(e));
    } finally { inFlight.current = false; setBusy(false); }
  };

  // Stable variants: a refetch re-rendering the drawer mid-entrance must not restart the receipt's slide.
  const receiptRise = useMemo(() => riseIn(reduced), [reduced]);
  const newBalance = useMemo(() => {
    const before = balanceAtSave.current;
    if (!done || before === null) return null;
    // A duplicate reply means the payment was already counted in the balance we saw before saving.
    return Math.round((before - (done.duplicate ? 0 : Number(done.amount))) * 100) / 100;
  }, [done]);
  const receiptText = done ? [
    `Home Solutions · ${branchName}`,
    `Receipt for ${job.number}${customer?.name ? ` · ${customer.name}` : ""}`,
    `${done.kind === "deposit" ? "Deposit" : "Balance payment"}: ${formatJMD(done.amount)} (${methodLabel(done.method)}${done.reference ? `, ref ${done.reference}` : ""})`,
    `Received ${formatDateTime(done.received_at)}`,
    newBalance !== null ? (newBalance > 0 ? `Balance still due: ${formatJMD(newBalance)}` : "Paid in full. Thank you!") : null
  ].filter(Boolean).join("\n") : "";
  const wa = customer?.phone && done ? whatsappHref(customer.phone, receiptText) : null;

  return (
    <Drawer open={open} onClose={onClose} title={done ? "Payment recorded" : `Take a payment · ${job.number}`} width={460}
      footer={done ? <Button variant="secondary" onClick={onClose}>Done</Button> : <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="secondary" loading={busy} onClick={() => void save()} >Record {amt > 0 ? formatJMD(amt) : "payment"}</Button>
      </>}>
      {done ? (
        <div className="grid justify-items-center gap-4 pt-2 text-center">
          <CheckmarkDraw size={76} label={`${formatJMD(done.amount)} recorded`} />
          {done.duplicate ? <p className="text-[13.5px] text-muted">This payment was already saved, so it was not recorded twice.</p> : null}
          {showReceipt ? (
            <motion.section variants={receiptRise} initial="hidden" animate="show" aria-label="Receipt" id="job-receipt"
              className="w-full rounded-card border border-line bg-surface p-4 text-left shadow-card">
              <p className="eyebrow">Receipt</p>
              <p className="mt-1 font-head text-[17px] font-bold text-ink">Home Solutions · {branchName}</p>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[14px]">
                <dt className="text-muted">Job</dt><dd className="text-right font-semibold text-ink tnum">{job.number}</dd>
                {customer?.name ? <><dt className="text-muted">Customer</dt><dd className="text-right text-ink">{customer.name}</dd></> : null}
                <dt className="text-muted">{done.kind === "deposit" ? "Deposit" : "Balance payment"}</dt><dd className="text-right"><Money value={done.amount} strong /></dd>
                <dt className="text-muted">Method</dt><dd className="text-right text-ink">{methodLabel(done.method)}</dd>
                {done.reference ? <><dt className="text-muted">Reference</dt><dd className="text-right text-ink">{done.reference}</dd></> : null}
                {done.tendered !== null ? <><dt className="text-muted">Cash handed over</dt><dd className="text-right"><Money value={done.tendered} /></dd></> : null}
                {done.change_given !== null ? <><dt className="text-muted">Change</dt><dd className="text-right"><Money value={done.change_given} /></dd></> : null}
                <dt className="text-muted">Received</dt><dd className="text-right text-ink">{formatDateTime(done.received_at)}</dd>
              </dl>
              <div className="mt-3 flex items-baseline justify-between rounded-[10px] bg-accent-tint px-3 py-2">
                <span className="font-semibold text-ink">Balance still due</span>
                {newBalance === null ? <Money value={null} empty="tbc" /> : newBalance <= 0 ? <span className="font-bold text-success-ink dark:text-[#5BC48A]">Paid in full</span> : <Money value={newBalance} strong />}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {wa ? <a href={wa} target="_blank" rel="noreferrer" className="inline-flex min-h-touch items-center gap-2 rounded-pill border border-line bg-surface px-4 text-[15px] font-semibold text-ink hover:bg-surface-2"><MessageCircle className="size-[18px]" aria-hidden />WhatsApp receipt</a> : null}
                <Button variant="ghost" icon={Printer} onClick={() => window.print()}>Print</Button>
              </div>
            </motion.section>
          ) : null}
        </div>
      ) : (
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <div className="grid grid-cols-3 gap-2 rounded-[10px] bg-surface-2 p-3 text-[13px]">
            <div><p className="text-muted">Job total</p><Money value={detail.total} empty="tbc" className="font-semibold text-ink" /></div>
            <div><p className="text-muted">Paid</p><Money value={detail.paid} className="font-semibold text-ink" /></div>
            <div><p className="text-muted">Balance due</p><Money value={balance} empty="tbc" className="font-semibold text-ink" /></div>
          </div>

          <fieldset>
            <legend className="mb-1.5 text-[14px] font-semibold text-ink">This payment is the</legend>
            <div className="grid grid-cols-2 gap-2" role="radiogroup">
              {(["deposit", "balance"] as const).map((k) => (
                <label key={k} className={cn("flex min-h-touch cursor-pointer items-center justify-center gap-2 rounded-[10px] border px-3 text-[15px] font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--c-focus)]",
                  kind === k ? "border-sky bg-accent-tint text-ink" : "border-line text-body hover:border-line-strong")}>
                  <input type="radio" name="pay-kind" className="sr-only" checked={kind === k}
                    onChange={() => { setKind(k); const s = suggested(k); if (s !== null) setAmount(s.toFixed(2)); }} />
                  {k === "deposit" ? "Deposit" : "Balance"}
                </label>
              ))}
            </div>
            {kind === "deposit" && job.deposit_due === null ? <p className="mt-1.5 text-[13px] text-muted">Deposit due: <OwnerFill>deposit policy</OwnerFill></p> : null}
          </fieldset>

          <fieldset>
            <legend className="mb-1.5 text-[14px] font-semibold text-ink">Method</legend>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
              {METHODS.map((m) => (
                <label key={m.method} className={cn("flex min-h-touch cursor-pointer items-center justify-center rounded-[10px] border px-2 text-center text-[14.5px] font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--c-focus)]",
                  method === m.method ? "border-sky bg-accent-tint text-ink" : "border-line text-body hover:border-line-strong")}>
                  <input type="radio" name="pay-method" className="sr-only" checked={method === m.method} onChange={() => setMethod(m.method)} />
                  {m.label}
                </label>
              ))}
            </div>
          </fieldset>

          <Field label="Amount (JMD)" required hint={over ? "More than the balance due: only the owner, a manager or the branch manager can take this." : undefined}>
            <Input type="number" inputMode="decimal" min={0.01} step={0.01} value={amount} onChange={(e) => setAmount(e.target.value)} className="tnum text-[17px] font-semibold" />
          </Field>
          {method === "cash" ? (
            <div className="grid grid-cols-2 items-end gap-3">
              <Field label="Cash handed over" optional>
                <Input type="number" inputMode="decimal" min={0} step={0.01} value={tendered} onChange={(e) => setTendered(e.target.value)} className="tnum" />
              </Field>
              <div className="grid min-h-touch content-center rounded-[10px] bg-surface-2 px-3 py-2" aria-live="polite">
                <span className="text-[12.5px] text-muted">Change to give</span>
                {change !== null ? <Money value={change} strong /> : <span className="text-muted">—</span>}
              </div>
            </div>
          ) : null}
          {refLabel ? <Field label={refLabel} optional><Input value={reference} onChange={(e) => setReference(e.target.value)} autoComplete="off" /></Field> : null}
          <Field label="Notes" optional><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
          {error ? <p role="alert" className="rounded-[10px] bg-error-bg px-3 py-2 text-[14px] font-medium text-error dark:bg-[#B42318]/20 dark:text-[#F2877E]">{error}</p> : null}
          <button type="submit" hidden aria-hidden tabIndex={-1} />
        </form>
      )}
    </Drawer>
  );
}
