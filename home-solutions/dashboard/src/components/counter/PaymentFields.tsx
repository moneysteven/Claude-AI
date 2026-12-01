import type { InputHTMLAttributes } from "react";
import { Banknote, CreditCard, Landmark, Plus, Smartphone, Split, Trash2, type LucideIcon } from "lucide-react";
import { Field, IconButton, Input, Select } from "@/components/ui";
import { formatJMD } from "@/lib/format";
import { cn } from "@/lib/cn";
import { METHOD_LABEL, type PaymentPart, type PayMethod } from "@/features/counter/types";

export const METHODS: { id: PayMethod; icon: LucideIcon }[] = [
  { id: "cash", icon: Banknote }, { id: "card_terminal", icon: CreditCard }, { id: "bank_transfer", icon: Landmark }, { id: "lynk", icon: Smartphone }
];

/** "4,500" / "JMD $4,500.00" / "4500.5" -> 4500.5; empty/invalid -> null */
export function parseMoney(s: string): number | null {
  const t = s.replace(/JMD|\$|,|\s/gi, "");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Quick "cash given" amounts for a total: exact, then the next round notes. */
export function quickCash(total: number): number[] {
  const out = new Set<number>([r2(total)]);
  for (const step of [100, 500, 1000, 5000]) { const v = Math.ceil(total / step) * step; if (v > total) out.add(v); }
  return [...out].sort((a, b) => a - b).slice(0, 5);
}

/** Input with a "JMD $" prefix; takes the id / aria props Field gives its child and puts them on the <input>. */
function PrefixedInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-muted" aria-hidden>JMD $</span>
      <Input {...props} inputMode="decimal" autoComplete="off" className="pl-[62px] tnum text-[17px] font-semibold" />
    </div>
  );
}

export function MoneyInput({ value, onChange, label, hint, error, autoFocus }: {
  value: string; onChange: (v: string) => void; label: string; hint?: string; error?: string | null; autoFocus?: boolean;
}) {
  return (
    <Field label={label} hint={hint} error={error ?? undefined}>
      <PrefixedInput value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} />
    </Field>
  );
}

/** Method tiles: Cash / Card terminal / Bank transfer / Lynk (+ Split when allowSplit). 44px+ targets. */
export function MethodPicker({ value, onChange, allowSplit }: { value: PayMethod | "split"; onChange: (m: PayMethod | "split") => void; allowSplit?: boolean }) {
  const all: { id: PayMethod | "split"; label: string; icon: LucideIcon }[] = [
    ...METHODS.map((m) => ({ id: m.id, label: METHOD_LABEL[m.id], icon: m.icon })),
    ...(allowSplit ? [{ id: "split" as const, label: "Split", icon: Split }] : [])
  ];
  return (
    <fieldset>
      <legend className="mb-2 text-[14px] font-semibold text-ink">How is the customer paying?</legend>
      <div className={cn("grid gap-2", allowSplit ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-5" : "grid-cols-2 md:grid-cols-4")} role="radiogroup">
        {all.map((m) => {
          const on = value === m.id;
          return (
            <button key={m.id} type="button" role="radio" aria-checked={on} onClick={() => onChange(m.id)}
              className={cn("flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-card border px-2 py-2 text-[13.5px] font-semibold transition-colors",
                on ? "border-sky bg-accent-tint text-ink shadow-[inset_0_0_0_1px_#26A8E0]" : "border-line bg-surface text-body hover:border-line-strong hover:bg-surface-2")}>
              <m.icon className={cn("size-5", on ? "text-sky-ink dark:text-sky-hover" : "text-muted")} aria-hidden />
              {m.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Cash given + quick notes + live change. */
export function CashChange({ due, tendered, setTendered }: { due: number; tendered: string; setTendered: (s: string) => void }) {
  const t = parseMoney(tendered);
  const change = t === null ? null : r2(t - due);
  return (
    <div className="grid gap-3">
      <MoneyInput label="Cash given" value={tendered} onChange={setTendered} autoFocus
        error={t !== null && change !== null && change < 0 ? `That is ${formatJMD(-change)} short.` : null} />
      <div className="flex flex-wrap gap-2" aria-label="Quick amounts">
        {quickCash(due).map((v, i) => (
          <button key={v} type="button" onClick={() => setTendered(String(v))}
            className="min-h-touch rounded-pill border border-line bg-surface px-3.5 text-[14px] font-semibold tnum text-ink hover:bg-surface-2">
            {i === 0 ? "Exact" : formatJMD(v)}
          </button>
        ))}
      </div>
      <div className="flex items-baseline justify-between rounded-card bg-surface-2 px-4 py-3" aria-live="polite">
        <span className="font-semibold text-muted">Change to give</span>
        <span className={cn("num text-[26px] font-extrabold tnum", change !== null && change >= 0 ? "text-success-ink dark:text-[#5BC48A]" : "text-muted")}>
          {change !== null && change >= 0 ? formatJMD(change) : "—"}
        </span>
      </div>
    </div>
  );
}

export interface SplitRow { method: PayMethod; amount: string; tendered: string; reference: string }

export function SplitRows({ rows, setRows, due }: { rows: SplitRow[]; setRows: (r: SplitRow[]) => void; due: number }) {
  const sum = r2(rows.reduce((a, r) => a + (parseMoney(r.amount) ?? 0), 0));
  const left = r2(due - sum);
  const upd = (i: number, p: Partial<SplitRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  return (
    <div className="grid gap-3">
      {rows.map((r, i) => (
        <div key={i} className="grid gap-2 rounded-card border border-line p-3">
          <div className="grid grid-cols-[1fr_auto] items-end gap-2">
            <Field label={`Part ${i + 1}`}>
              <Select value={r.method} onChange={(e) => upd(i, { method: e.target.value as PayMethod })}>
                {METHODS.map((m) => <option key={m.id} value={m.id}>{METHOD_LABEL[m.id]}</option>)}
              </Select>
            </Field>
            <IconButton icon={Trash2} label={`Remove part ${i + 1}`} onClick={() => setRows(rows.filter((_, j) => j !== i))} disabled={rows.length <= 2} />
          </div>
          <MoneyInput label="Amount" value={r.amount} onChange={(v) => upd(i, { amount: v })} />
          {r.method === "cash" ? (
            <MoneyInput label="Cash given" hint="Optional. Works out the change." value={r.tendered} onChange={(v) => upd(i, { tendered: v })} />
          ) : (
            <Field label="Reference" optional><Input value={r.reference} onChange={(e) => upd(i, { reference: e.target.value })} placeholder="Slip or transfer number" /></Field>
          )}
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={() => setRows([...rows, { method: "card_terminal", amount: left > 0 ? String(left) : "", tendered: "", reference: "" }])}
          className="inline-flex min-h-touch items-center gap-1.5 rounded-pill px-3 font-semibold text-sky-ink hover:bg-accent-tint dark:text-sky-hover">
          <Plus className="size-4" aria-hidden /> Add another method
        </button>
        <p className={cn("font-semibold tnum", left === 0 ? "text-success-ink dark:text-[#5BC48A]" : "text-warning dark:text-[#F0B44C]")} aria-live="polite">
          {left === 0 ? "Adds up to the total" : left > 0 ? `${formatJMD(left)} still to allocate` : `${formatJMD(-left)} too much`}
        </p>
      </div>
    </div>
  );
}

/** Turn the form state into RPC payment parts; returns an error message when it does not add up. */
export function buildPayments(due: number, method: PayMethod | "split", tendered: string, reference: string, rows: SplitRow[]):
  { ok: true; payments: PaymentPart[]; change: number } | { ok: false; error: string } {
  if (method === "split") {
    const parts: PaymentPart[] = [];
    let change = 0;
    for (const r of rows) {
      const a = parseMoney(r.amount);
      if (a === null || a <= 0) return { ok: false, error: "Enter an amount for every part, or remove it." };
      const t = r.method === "cash" ? parseMoney(r.tendered) : null;
      if (t !== null && t < a) return { ok: false, error: "Cash given is less than the cash part." };
      if (t !== null) change += t - a;
      parts.push({ method: r.method, amount: a, tendered: t, reference: r.reference.trim() || null });
    }
    const sum = r2(parts.reduce((x, p) => x + p.amount, 0));
    if (sum !== r2(due)) return { ok: false, error: `The parts add up to ${formatJMD(sum)}, not ${formatJMD(due)}.` };
    return { ok: true, payments: parts, change: r2(change) };
  }
  if (method === "cash") {
    const t = parseMoney(tendered);
    if (t !== null && t < due) return { ok: false, error: "Cash given is less than the total." };
    return { ok: true, payments: [{ method: "cash", amount: r2(due), tendered: t }], change: t === null ? 0 : r2(t - due) };
  }
  return { ok: true, payments: [{ method, amount: r2(due), reference: reference.trim() || null }], change: 0 };
}
