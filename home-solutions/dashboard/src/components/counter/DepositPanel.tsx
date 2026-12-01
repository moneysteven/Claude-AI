import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Briefcase, FileText, Search, WifiOff } from "lucide-react";
import { Badge, Button, EmptyState, Field, Input, ListSkeleton, Money, SampleDataLabel, StatusPill } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { formatJMD, formatPhone } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Branch, BranchScope } from "@/lib/branches";
import { searchAccounts, type Account } from "@/features/counter/accounts";
import { useOnline, type ReceiptSettings } from "@/features/counter/data";
import { newClientId } from "@/features/counter/recordSale";
import type { PayMethod, ReceiptData } from "@/features/counter/types";
import { CashChange, MethodPicker, MoneyInput, buildPayments, parseMoney } from "./PaymentFields";
import { ReceiptDone } from "./ReceiptActions";
import { navyButton } from "./styles";

/**
 * Deposits and balances against a quote or job (record_payment; idempotent client_id).
 * Needs the internet: the database checks the balance owing and who may take more.
 */
export function DepositPanel({ scope, branch, cashier, settings }: { scope: BranchScope; branch: Branch; cashier: string | null; settings: ReceiptSettings | undefined }) {
  const online = useOnline();
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [pick, setPick] = useState<Account | null>(null);
  const [done, setDone] = useState<ReceiptData | null>(null);
  useEffect(() => { const t = window.setTimeout(() => setTerm(q.trim()), 300); return () => window.clearTimeout(t); }, [q]);

  const res = useQuery({ queryKey: ["counter-accounts", scope, term], enabled: term.length >= 2 && online, queryFn: () => searchAccounts(term, scope) });

  if (done) {
    return (
      <div className="card mx-auto grid max-w-[520px] gap-4 p-5">
        <ReceiptDone r={done} settings={settings} title={`${done.against?.kind === "deposit" ? "Deposit" : "Balance payment"} recorded`}
          note={done.against ? `${formatJMD(done.total)} on ${done.against.label}.` : undefined} />
        <Button variant="secondary" onClick={() => { setDone(null); setPick(null); setQ(""); }}>Take another payment</Button>
      </div>
    );
  }
  if (!online) {
    return <div className="card"><EmptyState icon={WifiOff} title="Deposits need the internet">The database checks what is owing before it takes a deposit or balance. Walk-in sales still work offline on the Sale tab.</EmptyState></div>;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:gap-6">
      <section className="card lg:col-span-7" aria-labelledby="acc-h">
        <div className="border-b border-line p-4">
          <h2 id="acc-h" className="mb-2 text-[17px] font-bold">Find the quote or job</h2>
          <label className="relative block">
            <span className="sr-only">Quote number, job number or customer phone</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} type="search" autoComplete="off" placeholder="HS-Q-0012, HS-J-0004, customer name or 876 phone"
              className="w-full min-h-12 rounded-pill border border-line-strong bg-surface pl-11 pr-4 text-[16px] text-ink placeholder:text-muted focus:border-sky focus:shadow-[0_0_0_4px_var(--c-accent-tint)] focus:outline-none" />
          </label>
        </div>
        {term.length < 2 ? (
          <EmptyState icon={FileText} title="Type a quote or job number" compact>Or the customer's name or phone number. Quotes that are sent or accepted, and open jobs, at {branch.shortName} are listed.</EmptyState>
        ) : res.isLoading ? <div className="p-4"><ListSkeleton rows={3} /></div>
          : res.error ? <EmptyState icon={Search} title="Search didn't work" compact>{(res.error as Error).message}</EmptyState>
          : !res.data?.length ? <EmptyState icon={Search} title={`No quote or job matches “${term}”`} compact>Check the number, or search by the customer's name or phone. A quote must be sent or accepted to take a deposit.</EmptyState>
          : (
            <ul className="divide-y divide-line">
              {res.data.map((a) => (
                <li key={`${a.type}:${a.id}`}>
                  <button type="button" onClick={() => setPick(a)} aria-pressed={pick?.id === a.id}
                    className={cn("flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2", pick?.id === a.id && "bg-accent-tint hover:bg-accent-tint")}>
                    <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-surface-2 text-muted">{a.type === "job" ? <Briefcase className="size-5" aria-hidden /> : <FileText className="size-5" aria-hidden />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2 font-semibold text-ink">{a.number}{a.related ? <span className="font-normal text-muted">· {a.related}</span> : null}<StatusPill status={a.status} />{a.is_sample ? <SampleDataLabel /> : null}</span>
                      <span className="block truncate text-[13.5px] text-muted">{a.customer_name ?? "No name"}{a.customer_phone ? ` · ${formatPhone(a.customer_phone)}` : ""}</span>
                    </span>
                    <span className="shrink-0 text-right text-[13.5px]">
                      <span className="block text-muted">Owing</span>
                      <Money value={a.balance} empty="tbc" className="font-semibold text-ink" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
      </section>
      <div className="lg:col-span-5">
        {pick ? <DepositForm key={`${pick.type}:${pick.id}`} a={pick} branch={branch} cashier={cashier} onDone={setDone} />
          : <div className="card"><EmptyState icon={Briefcase} title="Choose a quote or job" compact>Pick one from the list to take its deposit or balance.</EmptyState></div>}
      </div>
    </div>
  );
}

function DepositForm({ a, branch, cashier, onDone }: { a: Account; branch: Branch; cashier: string | null; onDone: (r: ReceiptData) => void }) {
  const qc = useQueryClient();
  const defKind: "deposit" | "balance" = a.paid > 0 ? "balance" : "deposit";
  const [kind, setKind] = useState<"deposit" | "balance">(defKind);
  const suggested = kind === "deposit" && a.deposit_due !== null ? Math.min(a.deposit_due, a.balance ?? a.deposit_due) : a.balance !== null && a.balance > 0 ? a.balance : null;
  const [amount, setAmount] = useState(suggested !== null ? String(suggested) : "");
  const [method, setMethod] = useState<PayMethod | "split">("cash");
  const [tendered, setTendered] = useState("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [clientId] = useState(newClientId); // one id per attempt: pressing twice records once
  const amt = parseMoney(amount) ?? 0;

  const submit = async () => {
    setError(null);
    if (amt <= 0) return setError("Enter the amount the customer is paying.");
    const p = buildPayments(amt, method, tendered, reference, []);
    if (!p.ok) return setError(p.error);
    const part = p.payments[0]!;
    setBusy(true);
    const { data, error: e } = await supabase.rpc("record_payment", {
      p_payload: {
        client_id: clientId, kind, method: part.method, amount: amt, [a.type === "job" ? "job_id" : "quote_id"]: a.id,
        reference: part.reference ?? null, tendered: part.tendered ?? null
      }
    });
    setBusy(false);
    if (e) return setError(e.message);
    const row = data as { received_at?: string; amount?: number };
    void qc.invalidateQueries({ queryKey: ["counter-accounts"] });
    void qc.invalidateQueries({ queryKey: ["jobs"] });
    void qc.invalidateQueries({ queryKey: ["quotes"] });
    onDone({
      kind: "payment", client_id: clientId, branch_id: branch.id, branch_name: branch.name, branch_address: branch.address, branch_phones: branch.phones,
      cashier, at: row.received_at ?? new Date().toISOString(),
      lines: [{ name: `${kind === "deposit" ? "Deposit" : "Balance"} · ${a.number}`, sku: a.number, qty: 1, unit: "payment", price: amt }],
      total: amt, payments: [part], change: p.change, customer_name: a.customer_name, customer_phone: a.customer_phone, receipt_no: null,
      against: { label: a.type === "job" ? `job ${a.number}` : `quote ${a.number}`, kind, balance_after: a.balance === null ? null : Math.round((a.balance - amt) * 100) / 100 }
    });
  };

  return (
    <section className="card grid gap-4 p-5" aria-labelledby="dep-h">
      <div>
        <p className="eyebrow mb-1">{a.type === "job" ? "Job" : "Quote"}</p>
        <h2 id="dep-h" className="text-[19px] font-bold">{a.number} · {a.customer_name ?? "No name"}</h2>
      </div>
      <dl className="grid grid-cols-3 gap-2 rounded-card bg-surface-2 p-3 text-[13.5px]">
        <div><dt className="text-muted">Total</dt><dd><Money value={a.total} empty="tbc" className="font-semibold text-ink" /></dd></div>
        <div><dt className="text-muted">Paid</dt><dd><Money value={a.paid} className="font-semibold text-ink" /></dd></div>
        <div><dt className="text-muted">Owing</dt><dd><Money value={a.balance} empty="tbc" className="font-semibold text-ink" /></dd></div>
      </dl>
      {a.total === null ? <p className="text-[14px] text-warning dark:text-[#F0B44C]">This quote has no price yet. Price it first; only a manager can take money on an unpriced quote.</p> : null}
      <fieldset>
        <legend className="mb-2 text-[14px] font-semibold text-ink">Payment type</legend>
        <div className="grid grid-cols-2 gap-2" role="radiogroup">
          {(["deposit", "balance"] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
              className={cn("min-h-touch rounded-card border px-3 font-semibold", kind === k ? "border-sky bg-accent-tint text-ink" : "border-line bg-surface text-body hover:bg-surface-2")}>
              {k === "deposit" ? "Deposit" : "Balance"}
            </button>
          ))}
        </div>
      </fieldset>
      <MoneyInput label="Amount" value={amount} onChange={setAmount}
        hint={a.balance !== null ? `Owing: ${formatJMD(Math.max(0, a.balance))}${a.deposit_due !== null ? ` · deposit due ${formatJMD(a.deposit_due)}` : ""}` : undefined} />
      <MethodPicker value={method} onChange={setMethod} />
      {method === "cash" ? (amt > 0 ? <CashChange due={amt} tendered={tendered} setTendered={setTendered} /> : null)
        : <Field label="Reference" optional><Input value={reference} onChange={(e) => setReference(e.target.value)} autoComplete="off" /></Field>}
      {error ? <p role="alert" className="rounded-card border border-[#F3B8B2] bg-error-bg px-3 py-2 text-[14.5px] font-medium text-error dark:bg-[#B42318]/25 dark:text-[#F2877E]">{error}</p> : null}
      {a.is_sample ? <Badge tone="warning">Sample data record</Badge> : null}
      <button type="button" className={navyButton} disabled={busy || amt <= 0} onClick={() => void submit()}>
        {busy ? "Recording…" : `Record ${kind} · ${amt > 0 ? formatJMD(amt) : "JMD $0.00"}`}
      </button>
    </section>
  );
}
