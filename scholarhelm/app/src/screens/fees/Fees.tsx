// Fees. Parents see what was charged and paid for each child. The
// school office (admin, or staff with the fees clerk capability) sees
// who owes what and records payments taken at the office.
// Paying online is OFF: [Owner to fill in: payment provider and budget].
import { useState } from 'react';
import { useParams } from 'react-router';
import { Receipt, ReceiptText, Search, Wallet } from 'lucide-react';
import {
  Alert, Badge, Button, Card, DataTable, Dialog, EmptyState, ListRow, Loadable, PageHeader, Stat, TextField, DateField, useWide, useWidePage } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatMoney, todayJm } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc, type RpcState } from '../../lib/useRpc';
import type { Child } from '../home/FamilyHome';
import { t } from '../../lib/i18n';
import { CountUp } from '../../design/bold';

export type PaymentMethod = 'cash' | 'bank_transfer' | 'cheque' | 'card_in_person' | 'online';
export const METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: 'Cash', bank_transfer: 'Bank transfer', cheque: 'Cheque', card_in_person: 'Card at the office', online: 'Online',
};
// Checkpoint 3 (1 January 2027): each fee has a kind, and each payment opens as a receipt.
export type FeeCategory = 'auxiliary' | 'exam' | 'uniform_booklist' | 'other';
export const FEE_CATEGORIES: FeeCategory[] = ['auxiliary', 'exam', 'uniform_booklist', 'other'];
export interface Payment { id: string; amount_jmd: number; method: PaymentMethod; receipt_number: string; received_on: string; voided: boolean; void_reason: string | null; recorded_at?: string }
export interface Statement {
  school?: { name: string; short_code: string | null };
  student: { id: string; name: string; student_number: string; class: string | null };
  charges: { id: string; name: string; amount_jmd: number; due_on: string | null; category?: FeeCategory }[];
  payments: Payment[];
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

const inputClass = 'min-h-12 w-full rounded-control border border-ink-500 bg-white px-4 focus:border-2 focus:border-helm';

/** The charges grouped by kind of fee, in a fixed order; kinds with nothing charged are left out. */
export function groupCharges(charges: Statement['charges']): { category: FeeCategory; items: Statement['charges'] }[] {
  return FEE_CATEGORIES.map((category) => ({ category, items: charges.filter((c) => (c.category ?? 'other') === category) }))
    .filter((g) => g.items.length > 0);
}

function ReceiptDialog({ s, p, onClose }: { s: Statement; p: Payment | null; onClose: () => void }) {
  return (
    <Dialog open={p !== null} title={p ? t('fees.receiptTitle', { number: p.receipt_number }) : ''} onClose={onClose}
      actions={<Button variant="secondary" onClick={onClose}>{t('sheet.done')}</Button>}>
      {p && (
        <div className="space-y-4" data-receipt={p.receipt_number}>
          {p.voided && <Alert tone="warning" title={t('fees.receiptVoided', { reason: p.void_reason ?? '' })} />}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            {s.school && <><dt className="text-ink-600">{t('fees.receiptSchool')}</dt><dd className="font-semibold">{s.school.name}</dd></>}
            <dt className="text-ink-600">{t('fees.receiptStudent')}</dt><dd className="font-semibold">{s.student.name} · <span className="sh-mono">{s.student.student_number}</span></dd>
            <dt className="text-ink-600">{t('fees.receiptAmount')}</dt><dd className="font-semibold sh-num">{formatMoney(Number(p.amount_jmd))}</dd>
            <dt className="text-ink-600">{t('fees.receiptMethod')}</dt><dd>{METHOD_LABEL[p.method]}</dd>
            <dt className="text-ink-600">{t('fees.receiptDate')}</dt><dd>{formatDay(p.received_on)}</dd>
            {p.recorded_at && <><dt className="text-ink-600">{t('fees.receiptRecorded')}</dt><dd>{formatDay(p.recorded_at)}</dd></>}
          </dl>
          <p className="text-caption text-ink-600">{t('fees.receiptNote')}</p>
        </div>
      )}
    </Dialog>
  );
}

function StatementView({ s, canVoid, onChanged }: { s: Statement; canVoid: boolean; onChanged: () => void }) {
  const [receipt, setReceipt] = useState<Payment | null>(null);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label={t('sFees.charged')} value={<CountUp value={Number(s.charged)} format="jmd" />} />
        <Stat label={t('sFees.paid')} value={<CountUp value={Number(s.paid)} format="jmd" />} tone="ok" />
        <Stat label={t('sFees.toPay')} value={<CountUp value={Math.max(0, Number(s.balance))} format="jmd" />} tone={Number(s.balance) > 0 ? 'warn' : 'ok'} />
      </div>
      <Card title={t('sFees.charges')}>
        {s.charges.length === 0 ? <p className="text-ink-600">{t('sFees.noFeesCharged')}</p> : (
          <div className="space-y-4">
            {groupCharges(s.charges).map((g) => (
              <section key={g.category} data-fee-category={g.category}>
                <h3 className="text-caption font-semibold text-ink-600">{t(`fees.cat.${g.category}`)}</h3>
                <ul className="divide-y divide-line">
                  {g.items.map((c) => (
                    <li key={c.id} className="flex justify-between gap-4 py-2">
                      <span>{c.name}{c.due_on && <span className="block text-caption text-ink-600">{t('sFees.due')} {formatDay(c.due_on)}</span>}</span>
                      <span className="font-semibold">{formatMoney(Number(c.amount_jmd))}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </Card>
      <Card title={t('sFees.payments')}>
        {s.payments.length === 0 ? <p className="text-ink-600">{t('sFees.noPaymentsRecordedYet')}</p> : (
          <ul className="divide-y divide-line">
            {s.payments.map((p) => (
              <li key={p.id} className="space-y-1 py-2">
                <div className="flex justify-between gap-4">
                  <span className={p.voided ? 'line-through' : undefined}>
                    {formatDay(p.received_on)} · {METHOD_LABEL[p.method]}
                    <span className="block text-caption text-ink-600">{t('sFees.receipt')} <span className="sh-mono">{p.receipt_number}</span></span>
                  </span>
                  <span className={`font-semibold ${p.voided ? 'line-through' : ''}`}>{formatMoney(Number(p.amount_jmd))}</span>
                </div>
                {p.voided && <p className="text-caption"><Badge kind="neutral">{t('sFees.voided')}</Badge> {p.void_reason}</p>}
                <div className="flex flex-wrap gap-2">
                  <Button variant="ghost" icon={ReceiptText} onClick={() => setReceipt(p)} data-view-receipt={p.receipt_number}>{t('fees.viewReceipt')}</Button>
                  {canVoid && !p.voided && <VoidPayment id={p.id} receipt={p.receipt_number} onDone={onChanged} />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <ReceiptDialog s={s} p={receipt} onClose={() => setReceipt(null)} />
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
      <Button variant="ghost" onClick={() => setOpen(true)}>{t('sFees.voidReceipt')} {receipt}</Button>
      <Dialog open={open} title={`Void receipt ${receipt}?`} onClose={() => setOpen(false)}
        actions={<>
          <Button variant="secondary" onClick={() => setOpen(false)}>{t('messages.cancel')}</Button>
          <Button variant="danger" busy={busy} disabled={reason.trim().length < 3} onClick={go}>{t('sFees.voidIt')}</Button>
        </>}>
        <p className="mb-4">{t('sFees.thePaymentStaysOn')}</p>
        <TextField label={t('sFees.reason')} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} error={error} />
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
    <Card title={t('sFees.recordAPayment')}>
      <form className="space-y-4" onSubmit={save}>
        <TextField label={t('sFees.amountJ')} inputMode="decimal" required value={amount} pattern="[0-9]+(\.[0-9]{1,2})?"
          onChange={(e) => setAmount(e.target.value)} help="Numbers only, for example 3000" />
        <div className="space-y-1">
          <label htmlFor="pay-method" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sFees.howItWasPaid')}</label>
          <select id="pay-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className={inputClass}>
            {(['cash', 'bank_transfer', 'cheque', 'card_in_person'] as PaymentMethod[]).map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
          </select>
        </div>
        <TextField label={t('sFees.receiptNumber')} value={receipt} maxLength={30} onChange={(e) => setReceipt(e.target.value)}
          help="Leave blank and the app numbers it in order, or type the number from the school's receipt book." />
        <DateField label={t('sFees.dayItWasPaid')} required value={day} max={todayJm()} onChange={(e) => setDay(e.target.value)} />
        {error && <Alert tone="error" title={t('sFees.notRecorded')}>{error}</Alert>}
        {saved && <Alert tone="success" title={t('sFees.paymentRecorded')}>{saved}</Alert>}
        <Button type="submit" busy={busy} icon={Receipt}>{t('sFees.recordPayment')}</Button>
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
  const [category, setCategory] = useState<FeeCategory>('auxiliary');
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
      p_grade_level: grade ? Number(grade) : null, p_due_on: due || null, p_category: category,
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
        {result && <Alert tone="success" title={t('sFees.feeAdded')}>{result}</Alert>}
        <Button variant="secondary" onClick={() => { setOpen(true); setResult(null); }}>{t('sFees.addAFee')}</Button>
      </div>
    );
  }
  return (
    <form className="space-y-4" onSubmit={save}>
      <TextField label={t('people.colName')} required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} help="The name parents will see" />
      <TextField label={t('sFees.amountJ')} inputMode="decimal" required value={amount} pattern="[0-9]+(\.[0-9]{1,2})?" onChange={(e) => setAmount(e.target.value)} />
      <div className="space-y-1">
        <label htmlFor="fee-grade" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sFees.whoPaysIt')}</label>
        <select id="fee-grade" value={grade} onChange={(e) => setGrade(e.target.value)} className={inputClass}>
          <option value="">{t('sFees.everyStudent')}</option>
          {Array.from({ length: 13 }, (_, i) => i + 1).map((g) => <option key={g} value={g}>{t('sFees.grade')} {g} {t('sFees.only')}</option>)}
        </select>
      </div>
      <div className="space-y-1">
        <label htmlFor="fee-category" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('fees.category')}</label>
        <select id="fee-category" value={category} onChange={(e) => setCategory(e.target.value as FeeCategory)} className={inputClass} data-fee-category-select="">
          {FEE_CATEGORIES.map((c) => <option key={c} value={c}>{t(`fees.cat.${c}`)}</option>)}
        </select>
      </div>
      <DateField label={t('sFees.dueDateOptional')} value={due} onChange={(e) => setDue(e.target.value)} />
      <Alert tone="info" title={t('sFees.chargedStraightAway')}>{t('sFees.everyEnrolledStudentIn')}</Alert>
      {error && <Alert tone="error" title={t('study.notSaved')}>{error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" busy={busy}>{t('sFees.saveAndCharge')}</Button>
        <Button variant="secondary" onClick={() => setOpen(false)}>{t('messages.cancel')}</Button>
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
      <PageHeader title={t('quick.fees')} subtitle="Payments taken at the school office" />
      <Loadable state={state} lines={4}>
        {(d) => (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Stat label={t('sFees.charged')} value={<CountUp value={Number(d.totals.charged)} format="jmd" />} />
              <Stat label={t('sFees.paid')} value={<CountUp value={Number(d.totals.paid)} format="jmd" />} tone="ok" />
              <Stat label={t('sFees.studentsOwing')} value={<CountUp value={Number(d.totals.owing_students)} />} tone={d.totals.owing_students ? 'warn' : 'ok'} />
            </div>
            <Card title={t('sFees.feesThisYear')}>
              {d.items.length === 0 ? <p className="text-ink-600">{t('sFees.noFeesSetUp')}</p> : (
                <ul className="divide-y divide-line">
                  {d.items.map((i) => (
                    <li key={i.id} className="flex justify-between gap-4 py-2">
                      <span>{i.name}<span className="block text-caption text-ink-600">{i.grade_level ? `Grade ${i.grade_level}` : 'Every student'} · {i.charged_count} {t('sFees.charged2')}</span></span>
                      <span className="font-semibold">{formatMoney(Number(i.amount_jmd))}</span>
                    </li>
                  ))}
                </ul>
              )}
              {isAdmin && <div className="mt-4"><NewFeeItem onDone={state.reload} /></div>}
            </Card>
            <Card title={t('sFees.students')}>
              <form role="search" className="mb-4 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); setSearch(query.trim()); }}>
                <TextField className="flex-1" label={t('sFees.findAStudentBy')} value={query} maxLength={60} onChange={(e) => setQuery(e.target.value)} />
                <Button type="submit" icon={Search} className="min-h-12!">{t('invite.find')}</Button>
              </form>
              {d.students.length === 0 ? <EmptyState icon={Search} title={t('sFees.noStudentsFound')} /> : wide ? (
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
              {d.more && <p className="mt-4 text-caption text-ink-600">{t('sFees.showingThe100Who')}</p>}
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

function ChildFees({ child, state }: { child: Child; state: RpcState<Statement> }) {
  return (
    <section aria-labelledby={`fees-${child.id}`} className="space-y-4">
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

/** N+1 pass (29 December 2026): every child's statement in one request, not one per child. */
function ChildrenFees({ kids }: { kids: Child[] }) {
  const all = useRpc<{ student_id: string; statement: Statement }[]>('family_fee_statements', { p_students: kids.map((c) => c.id) });
  return (
    <div className="space-y-8">{kids.map((c) => (
      <ChildFees key={c.id} child={c} state={{ ...all, data: all.data?.find((r) => r.student_id === c.id)?.statement ?? null }} />
    ))}</div>
  );
}

function FamilyFees() {
  const family = useRpc<{ children: Child[] }>('home_family');
  return (
    <>
      <PageHeader title={t('quick.fees')} />
      <div className="space-y-6">
        <Alert tone="info" title={t('sFees.howToPay')}>
          {t('sFees.payAtTheBursary')}
        </Alert>
        <Loadable state={family}>
          {(d) => d.children.length === 0 ? <EmptyState icon={Wallet} title={t('family.noChildren')} /> : (
            <ChildrenFees kids={d.children} />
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
      <PageHeader title={t('quick.fees')} />
      <EmptyState icon={Wallet} title={t('sFees.feesAreHandledBy')} />
    </>
  );
}
