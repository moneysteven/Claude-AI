// Fees. Parents see what was charged and paid for each child. The
// school office (admin, or staff with the fees clerk capability) sees
// who owes what and records payments taken at the office.
// Paying online is OFF: [Owner to fill in: payment provider and budget].
import { useState } from 'react';
import { useParams } from 'react-router';
import { Receipt, Search, Wallet } from 'lucide-react';
import {
  Alert, Badge, Button, Card, DataTable, Dialog, EmptyState, ListRow, Loadable, PageHeader, Stat, TextField, DateField, useWide, useWidePage } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatMoney, todayJm } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import type { Child } from '../home/FamilyHome';

export type PaymentMethod = 'cash' | 'bank_transfer' | 'cheque' | 'card_in_person' | 'online';
export const METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: 'Cash', bank_transfer: 'Bank transfer', cheque: 'Cheque', card_in_person: 'Card at the office', online: 'Online',
};
export interface Statement {
  student: { id: string; name: string; student_number: string; class: string | null };
  charges: { id: string; name: string; amount_jmd: number; due_on: string | null }[];
  payments: { id: string; amount_jmd: number; method: PaymentMethod; receipt_number: string; received_on: string; voided: boolean; void_reason: string | null }[];
  charged: number;
  paid: number;
  balance: number;
}
interface Overview {
  totals: { charged: number; paid: number; owing_students: number };
  items: { id: string; name: string; amount_jmd: number; grade_level: number | null; charged_count: number }[];
  students: { id: string; name: string; student_number: string; class: string | null; charged: number; paid: number; balance: number }[];
  more: boolean;
}

/** "J$500.00 to pay", "Paid in full" or "J$200.00 paid in advance" */
export function balanceText(balance: number): string {
  if (balance > 0) return `${formatMoney(balance)} to pay`;
  if (balance < 0) return `${formatMoney(-balance)} paid in advance`;
  return 'Paid in full';
}

/** Can this person work in the fees office? (The server checks again.) */
export function useFeesOffice(): boolean {
  const { active } = useAuth();
  return Boolean(active && (active.role === 'school_admin' || active.capabilities.includes('fees_clerk')));
}

const inputClass = 'min-h-[52px] w-full rounded-control border border-ink-500 bg-white px-4 focus:border-2 focus:border-helm';

function StatementView({ s, canVoid, onChanged }: { s: Statement; canVoid: boolean; onChanged: () => void }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Charged" value={formatMoney(Number(s.charged))} />
        <Stat label="Paid" value={formatMoney(Number(s.paid))} tone="ok" />
        <Stat label="To pay" value={formatMoney(Math.max(0, Number(s.balance)))} tone={Number(s.balance) > 0 ? 'warn' : 'ok'} />
      </div>
      <Card title="Charges">
        {s.charges.length === 0 ? <p className="text-ink-600">No fees charged.</p> : (
          <ul className="divide-y divide-line">
            {s.charges.map((c) => (
              <li key={c.id} className="flex justify-between gap-3 py-2">
                <span>{c.name}{c.due_on && <span className="block text-caption text-ink-600">Due {formatDay(c.due_on)}</span>}</span>
                <span className="font-semibold">{formatMoney(Number(c.amount_jmd))}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Payments">
        {s.payments.length === 0 ? <p className="text-ink-600">No payments recorded yet.</p> : (
          <ul className="divide-y divide-line">
            {s.payments.map((p) => (
              <li key={p.id} className="space-y-1 py-2">
                <div className="flex justify-between gap-3">
                  <span className={p.voided ? 'line-through' : undefined}>
                    {formatDay(p.received_on)} · {METHOD_LABEL[p.method]}
                    <span className="block text-caption text-ink-600">Receipt <span className="sh-mono">{p.receipt_number}</span></span>
                  </span>
                  <span className={`font-semibold ${p.voided ? 'line-through' : ''}`}>{formatMoney(Number(p.amount_jmd))}</span>
                </div>
                {p.voided && <p className="text-caption"><Badge kind="neutral">Voided</Badge> {p.void_reason}</p>}
                {canVoid && !p.voided && <VoidPayment id={p.id} receipt={p.receipt_number} onDone={onChanged} />}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function VoidPayment({ id, receipt, onDone }: { id: string; receipt: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    const { error: e } = await supabase.rpc('void_payment', { p_payment_id: id, p_reason: reason });
    setBusy(false);
    if (e) return setError(friendlyError(e));
    setOpen(false);
    onDone();
  }
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)}>Void receipt {receipt}</Button>
      <Dialog open={open} title={`Void receipt ${receipt}?`} onClose={() => setOpen(false)}
        actions={<>
          <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="danger" busy={busy} disabled={reason.trim().length < 3} onClick={go}>Void it</Button>
        </>}>
        <p className="mb-3">The payment stays on record, marked voided. Your reason is saved in the audit log and the principal is told. Record the correct payment afterwards.</p>
        <TextField label="Reason" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} error={error} />
      </Dialog>
    </>
  );
}

function RecordPayment({ studentId, onDone }: { studentId: string; onDone: () => void }) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [receipt, setReceipt] = useState('');
  const [day, setDay] = useState(todayJm());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(null);
    const { error: err } = await supabase.rpc('record_payment', {
      p_student_id: studentId, p_amount_jmd: Number(amount), p_method: method, p_receipt_number: receipt.trim() || null, p_received_on: day,
    });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    const which = receipt.trim() ? `receipt ${receipt.trim().toUpperCase()}` : 'receipt numbered in order';
    setSaved(`${formatMoney(Number(amount))} recorded, ${which}. The parents have been told.`);
    setAmount('');
    setReceipt('');
    onDone();
  }

  return (
    <Card title="Record a payment">
      <form className="space-y-4" onSubmit={save}>
        <TextField label="Amount (J$)" inputMode="decimal" required value={amount} pattern="[0-9]+(\.[0-9]{1,2})?"
          onChange={(e) => setAmount(e.target.value)} help="Numbers only, for example 3000" />
        <div className="space-y-1">
          <label htmlFor="pay-method" className="mb-1 block px-1 text-caption font-semibold text-ink-600">How it was paid</label>
          <select id="pay-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className={inputClass}>
            {(['cash', 'bank_transfer', 'cheque', 'card_in_person'] as PaymentMethod[]).map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
          </select>
        </div>
        <TextField label="Receipt number" value={receipt} maxLength={30} onChange={(e) => setReceipt(e.target.value)}
          help="Leave blank and the app numbers it in order, or type the number from the school's receipt book." />
        <DateField label="Day it was paid" required value={day} max={todayJm()} onChange={(e) => setDay(e.target.value)} />
        {error && <Alert tone="error" title="Not recorded">{error}</Alert>}
        {saved && <Alert tone="success" title="Payment recorded">{saved}</Alert>}
        <Button type="submit" busy={busy} icon={Receipt}>Record payment</Button>
      </form>
    </Card>
  );
}

function NewFeeItem({ onDone }: { onDone: () => void }) {
  const { active } = useAuth();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [grade, setGrade] = useState('');
  const [due, setDue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!active?.school) return;
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase.rpc('create_fee_item', {
      p_school: active.school.id, p_name: name, p_amount_jmd: Number(amount),
      p_grade_level: grade ? Number(grade) : null, p_due_on: due || null,
    });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setResult(`Charged to ${(data as { charged: number }).charged} students.`);
    setOpen(false);
    setName('');
    setAmount('');
    onDone();
  }

  if (!open) {
    return (
      <div className="space-y-2">
        {result && <Alert tone="success" title="Fee added">{result}</Alert>}
        <Button variant="secondary" onClick={() => { setOpen(true); setResult(null); }}>Add a fee</Button>
      </div>
    );
  }
  return (
    <form className="space-y-4" onSubmit={save}>
      <TextField label="Name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} help="The name parents will see" />
      <TextField label="Amount (J$)" inputMode="decimal" required value={amount} pattern="[0-9]+(\.[0-9]{1,2})?" onChange={(e) => setAmount(e.target.value)} />
      <div className="space-y-1">
        <label htmlFor="fee-grade" className="mb-1 block px-1 text-caption font-semibold text-ink-600">Who pays it</label>
        <select id="fee-grade" value={grade} onChange={(e) => setGrade(e.target.value)} className={inputClass}>
          <option value="">Every student</option>
          {Array.from({ length: 13 }, (_, i) => i + 1).map((g) => <option key={g} value={g}>Grade {g} only</option>)}
        </select>
      </div>
      <DateField label="Due date (optional)" value={due} onChange={(e) => setDue(e.target.value)} />
      <Alert tone="info" title="Charged straight away">Every enrolled student in the group is charged as soon as you save.</Alert>
      {error && <Alert tone="error" title="Not saved">{error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" busy={busy}>Save and charge</Button>
        <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}

function FeesOffice() {
  const { active } = useAuth();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const state = useRpc<Overview>(active?.school ? 'fee_overview' : null, { p_school: active?.school?.id, p_search: search || null });
  const isAdmin = active?.role === 'school_admin';
  const wide = useWide();
  useWidePage(wide);
  return (
    <>
      <PageHeader title="Fees" subtitle="Payments taken at the school office" />
      <Loadable state={state} lines={4}>
        {(d) => (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Stat label="Charged" value={formatMoney(Number(d.totals.charged))} />
              <Stat label="Paid" value={formatMoney(Number(d.totals.paid))} tone="ok" />
              <Stat label="Students owing" value={d.totals.owing_students} tone={d.totals.owing_students ? 'warn' : 'ok'} />
            </div>
            <Card title="Fees this year">
              {d.items.length === 0 ? <p className="text-ink-600">No fees set up yet.</p> : (
                <ul className="divide-y divide-line">
                  {d.items.map((i) => (
                    <li key={i.id} className="flex justify-between gap-3 py-2">
                      <span>{i.name}<span className="block text-caption text-ink-600">{i.grade_level ? `Grade ${i.grade_level}` : 'Every student'} · {i.charged_count} charged</span></span>
                      <span className="font-semibold">{formatMoney(Number(i.amount_jmd))}</span>
                    </li>
                  ))}
                </ul>
              )}
              {isAdmin && <div className="mt-4"><NewFeeItem onDone={state.reload} /></div>}
            </Card>
            <Card title="Students">
              <form role="search" className="mb-4 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); setSearch(query.trim()); }}>
                <TextField className="flex-1" label="Find a student by name or number" value={query} maxLength={60} onChange={(e) => setQuery(e.target.value)} />
                <Button type="submit" icon={Search} className="min-h-[52px]!">Find</Button>
              </form>
              {d.students.length === 0 ? <EmptyState icon={Search} title="No students found" /> : wide ? (
                <DataTable caption="Students and what they owe" bare
                  columns={[{ key: 'name', label: 'Student' }, { key: 'class', label: 'Class' }, { key: 'number', label: 'Student number' }, { key: 'owes', label: 'Owes', align: 'right' }]}
                  rows={d.students.map((s) => ({
                    key: s.id, to: `/fees/${s.id}`,
                    cells: {
                      name: s.name, class: s.class ?? 'No class', number: s.student_number,
                      owes: <Badge kind={s.balance > 0 ? 'overdue' : 'paid'}>{s.balance > 0 ? formatMoney(Number(s.balance)) : 'Paid'}</Badge>,
                    },
                  }))} />
              ) : (
                <div className="divide-y divide-line">
                  {d.students.map((s) => (
                    <ListRow key={s.id} to={`/fees/${s.id}`} icon={Wallet} title={s.name}
                      detail={`${s.class ?? 'No class'} · ${s.student_number}`}
                      trailing={<Badge kind={s.balance > 0 ? 'overdue' : 'paid'}>{s.balance > 0 ? formatMoney(Number(s.balance)) : 'Paid'}</Badge>} />
                  ))}
                </div>
              )}
              {d.more && <p className="mt-3 text-caption text-ink-600">Showing the 100 who owe most. Search to find others.</p>}
            </Card>
          </div>
        )}
      </Loadable>
    </>
  );
}

/** One student's statement for the office, with "Record a payment". */
export function StudentFees() {
  const { studentId = '' } = useParams();
  const { active } = useAuth();
  const state = useRpc<Statement>('fee_statement', { p_student_id: studentId });
  return (
    <Loadable state={state} lines={4}>
      {(s) => (
        <>
          <PageHeader title={s.student.name} subtitle={`${s.student.class ?? 'No class'} · ${s.student.student_number} · ${balanceText(Number(s.balance))}`} />
          <div className="space-y-6">
            <RecordPayment studentId={studentId} onDone={state.reload} />
            <StatementView s={s} canVoid={active?.role === 'school_admin'} onChanged={state.reload} />
          </div>
        </>
      )}
    </Loadable>
  );
}

function ChildFees({ child }: { child: Child }) {
  const state = useRpc<Statement>('fee_statement', { p_student_id: child.id });
  return (
    <section aria-labelledby={`fees-${child.id}`} className="space-y-3">
      <h2 id={`fees-${child.id}`} className="text-title-sm font-semibold">{child.first_name} {child.last_name}</h2>
      <Loadable state={state} lines={2}>
        {(s) => (
          <>
            <p className="text-lead font-semibold">{balanceText(Number(s.balance))}</p>
            <StatementView s={s} canVoid={false} onChanged={state.reload} />
          </>
        )}
      </Loadable>
    </section>
  );
}

function FamilyFees() {
  const family = useRpc<{ children: Child[] }>('home_family');
  return (
    <>
      <PageHeader title="Fees" />
      <div className="space-y-6">
        <Alert tone="info" title="How to pay">
          Pay at the bursary by cash, cheque, bank transfer or card. Ask for a receipt. It shows here once the bursary records it.
          Paying in the app is not available.
        </Alert>
        <Loadable state={family}>
          {(d) => d.children.length === 0 ? <EmptyState icon={Wallet} title="No children linked yet" /> : (
            <div className="space-y-8">{d.children.map((c) => <ChildFees key={c.id} child={c} />)}</div>
          )}
        </Loadable>
      </div>
    </>
  );
}

export default function Fees() {
  const { active } = useAuth();
  const office = useFeesOffice();
  if (active?.role === 'parent') return <FamilyFees />;
  if (office) return <FeesOffice />;
  return (
    <>
      <PageHeader title="Fees" />
      <EmptyState icon={Wallet} title="Fees are handled by the school office" />
    </>
  );
}
