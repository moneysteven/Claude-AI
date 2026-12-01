import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { UserRound } from "lucide-react";
import { Button, Drawer, Field, Input, Money } from "@/components/ui";
import { formatJMD, formatPhone, normalizeJamaicanPhone } from "@/lib/format";
import type { Branch } from "@/lib/branches";
import { lookupCustomer, useOnline, type CustomerHit, type ReceiptSettings } from "@/features/counter/data";
import { recordSale, cartTotal } from "@/features/counter/recordSale";
import type { CartLine, PayMethod, ReceiptData } from "@/features/counter/types";
import { CashChange, MethodPicker, SplitRows, buildPayments, type SplitRow } from "./PaymentFields";
import { ReceiptDone } from "./ReceiptActions";
import { navyButton } from "./styles";

type Done = { receipt: ReceiptData; queued: boolean; unreachable?: boolean };

/**
 * Checkout: method (cash with change / card terminal / bank transfer / Lynk / split), optional customer by phone,
 * then record. Works offline: the sale is queued on the device and the receipt says its number is pending.
 */
export function PaymentSheet({ open, onClose, onRecorded, cart, branch, cashier, settings }: {
  open: boolean; onClose: () => void; onRecorded: (r: Done) => void;
  cart: CartLine[]; branch: Branch; cashier: string | null; settings: ReceiptSettings | undefined;
}) {
  const online = useOnline();
  const qc = useQueryClient();
  const due = cartTotal(cart);
  const [method, setMethod] = useState<PayMethod | "split">("cash");
  const [tendered, setTendered] = useState("");
  const [reference, setReference] = useState("");
  const [rows, setRows] = useState<SplitRow[]>([]);
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [found, setFound] = useState<CustomerHit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  useEffect(() => {
    if (!open) return;
    setMethod("cash"); setTendered(""); setReference(""); setPhone(""); setName(""); setFound(null); setError(null); setDone(null);
    setRows([{ method: "cash", amount: "", tendered: "", reference: "" }, { method: "card_terminal", amount: "", tendered: "", reference: "" }]);
  }, [open]);

  // Existing customer by phone (online only; offline the name typed is kept on the sale).
  const digits = normalizeJamaicanPhone(phone);
  useEffect(() => {
    setFound(null);
    if (!digits) return;
    let alive = true;
    const t = window.setTimeout(() => { void lookupCustomer(digits).then((c) => { if (alive) setFound(c); }).catch(() => undefined); }, 300);
    return () => { alive = false; window.clearTimeout(t); };
  }, [digits]);

  const phoneErr = phone.trim() && !digits ? "Enter a Jamaican number, e.g. 876-555-0123, or leave it blank." : null;
  const needName = Boolean(digits) && !found && !name.trim();

  const submit = async () => {
    setError(null);
    if (phoneErr) return setError(phoneErr);
    if (needName) return setError("Enter the customer's name, or clear the phone number.");
    const p = buildPayments(due, method, tendered, reference, rows);
    if (!p.ok) return setError(p.error);
    setBusy(true);
    try {
      const out = await recordSale({
        branch, cart, payments: p.payments, change: p.change, cashier,
        customer: digits ? { phone: `+1${digits}`, name: name.trim() || found?.name || "" } : null
      });
      if (out.status === "rejected") {
        // A price changed: reload the item list so the cart (and this sheet's total) shows the current prices.
        if (out.priceChanged) void qc.invalidateQueries({ queryKey: ["counter-items"] });
        setError(out.message);
        return;
      }
      const d: Done = { receipt: out.receipt, queued: out.status === "queued", unreachable: out.status === "queued" && out.unreachable };
      setDone(d);
      onRecorded(d);
    } catch (e) {
      setError(`The sale could not be saved on this device: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer open={open} onClose={onClose} title={done ? "Sale recorded" : "Take payment"} width={520}
      footer={done
        ? <Button variant="secondary" onClick={onClose}>New sale</Button>
        : <>
            <Button variant="secondary" onClick={onClose} aria-label="Back to cart"><span className="md:hidden">Back</span><span className="hidden md:inline">Back to cart</span></Button>
            <button type="button" className={navyButton} disabled={busy || due <= 0} aria-busy={busy || undefined} onClick={() => void submit()} data-testid="record-sale">
              {busy ? "Recording…" : `Record sale · ${formatJMD(due)}`}
            </button>
          </>}>
      {done ? (
        <ReceiptDone r={done.receipt} settings={settings}
          title={done.queued ? "Sale saved on this device" : `Receipt #${done.receipt.receipt_no}`}
          note={!done.queued ? `Stock taken off at ${branch.shortName}.`
            : done.unreachable ? "Couldn't reach the server. It will sync by itself, once, and stock comes off at this branch then."
            : "No connection right now. It syncs by itself, once, when you're back online, and stock comes off at this branch then."} />
      ) : (
        <div className="grid gap-5">
          <div className="flex items-baseline justify-between rounded-card bg-accent-tint px-4 py-3">
            <span className="font-semibold text-ink">Total due</span>
            <Money value={due} className="num text-[28px] font-extrabold text-ink" />
          </div>
          {!online ? <p className="rounded-card border border-[#E8C77A] bg-warning-bg px-3 py-2 text-[14px] font-medium text-warning dark:bg-[#9A5B00]/25 dark:text-[#F0B44C]">
            Offline. The sale will be saved on this device and synced once when the connection is back.</p> : null}
          <MethodPicker value={method} onChange={setMethod} allowSplit />
          {method === "cash" ? <CashChange due={due} tendered={tendered} setTendered={setTendered} />
            : method === "split" ? <SplitRows rows={rows} setRows={setRows} due={due} />
            : <Field label="Reference" optional hint={method === "card_terminal" ? "Terminal slip number." : method === "lynk" ? "Lynk transaction ID." : "Transfer reference."}>
                <Input value={reference} onChange={(e) => setReference(e.target.value)} autoComplete="off" />
              </Field>}
          <fieldset className="grid gap-3 rounded-card border border-line p-4">
            <legend className="px-1 text-[14px] font-semibold text-ink"><UserRound className="mr-1 inline size-4 align-[-2px]" aria-hidden />Customer <span className="font-normal text-muted">(optional)</span></legend>
            <Field label="Phone" error={phoneErr ?? undefined} hint={found ? `Existing customer: ${found.name} · ${formatPhone(found.phone)}` : "Links the sale to the customer's record."}>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="off" placeholder="876-555-0123" />
            </Field>
            {digits && !found ? (
              <Field label="Name" required hint="New customer: saved with this phone at this branch.">
                <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
              </Field>
            ) : null}
          </fieldset>
          {error ? <p role="alert" className="rounded-card border border-[#F3B8B2] bg-error-bg px-3 py-2 text-[14.5px] font-medium text-error dark:bg-[#B42318]/25 dark:text-[#F2877E]">{error}</p> : null}
        </div>
      )}
    </Drawer>
  );
}
