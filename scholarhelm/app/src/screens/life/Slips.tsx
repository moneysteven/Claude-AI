// Permission slips (step 4b). Parents answer Yes or No for each child,
// with an optional note. The class's teachers and the school admin send a
// slip to a class, see who has answered and who is still waiting, and can
// send one reminder. Every list of children goes through a counted,
// logged server function.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BellRing, Check, ChevronLeft, FileSignature, Send, X } from 'lucide-react';
import { Alert, Badge, Button, Card, DateField, EmptyState, Loadable, PageHeader, TextField } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { t } from '../../lib/i18n';
import { formatDay, formatTime, todayJm } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { SelectField } from '../academics/shared';
import { SignaturePad, SignatureView, type Strokes } from './Signature';

interface FamilySlip {
  slip_id: string; title: string; details: string | null; event_on: string; reply_by: string;
  student_id: string; child: string; child_full?: string; class: string; answer: boolean | null; note: string | null; answered_at: string | null;
  signed_name?: string | null; signature_kind?: 'drawn' | 'typed' | null; signature?: Strokes | null; can_answer: boolean;
}
interface StaffSlip { id: string; title: string; details: string | null; event_on: string; reply_by: string; class: string; reminded: boolean; pupils: number; yes: number; no: number }
interface StaffData { classes: { id: string; name: string }[]; slips: StaffSlip[] }
interface Row {
  student_id: string; name: string; answer: boolean | null; note: string | null; answered_at: string | null;
  signed_name?: string | null; signature_kind?: 'drawn' | 'typed' | null; signature?: Strokes | null; account?: string | null;
}

export default function Slips() {
  const { active } = useAuth();
  const family = active?.role === 'parent';
  return (
    <>
      <PageHeader title={t('slips.title')} subtitle={active?.school?.name} />
      {family ? <FamilySlips /> : <StaffSlips />}
    </>
  );
}

function FamilySlips() {
  const state = useRpc<FamilySlip[]>('family_permission_slips');
  return (
    <div className="space-y-4">
      <Loadable state={state} lines={3}>
        {(rows) => rows.length === 0 ? <Card><EmptyState icon={FileSignature} title={t('slips.none')} /></Card> : (
          <>{rows.map((s) => <AnswerCard key={`${s.slip_id}-${s.student_id}`} s={s} onDone={state.reload} />)}</>
        )}
      </Loadable>
    </div>
  );
}

function AnswerCard({ s, onDone }: { s: FamilySlip; onDone: () => void }) {
  const [note, setNote] = useState(s.note ?? '');
  const [choice, setChoice] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <Card title={`${s.title} · ${s.child}`}>
      <div className="space-y-3" data-slip-card="">
        <p className="text-ink-600">{t('slips.when', { date: formatDay(s.event_on), class: s.class })}</p>
        {s.details && <p>{s.details}</p>}
        {s.answer === null ? (
          <p className="font-semibold">{t('slips.answerBy', { date: formatDay(s.reply_by) })}</p>
        ) : (
          <div className="space-y-2" data-answer={s.answer ? 'yes' : 'no'}>
            <p>
              <Badge kind={s.answer ? 'approved' : 'absent'}>{s.answer ? t('slips.saidYes') : t('slips.saidNo')}</Badge>
            </p>
            {s.answered_at && s.signed_name && (
              <p className="text-caption text-ink-600" data-signed="">
                {t('sign.signedBy', { name: s.signed_name, date: formatDay(s.answered_at), time: formatTime(s.answered_at) })}
              </p>
            )}
            {s.signature ? <SignatureView strokes={s.signature} name={s.signed_name ?? ''} /> : s.signature_kind === 'typed' && (
              <p className="text-caption text-ink-600">{t('sign.typedOnly')}</p>
            )}
            <p className="text-caption text-ink-600">{s.can_answer ? t('sign.change', { date: formatDay(s.reply_by) }) : t('sign.locked')}</p>
          </div>
        )}
        {s.can_answer && (
          <>
            <TextField label={t('slips.note')} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
            <div className="grid grid-cols-2 gap-2">
              <Button icon={Check} variant={choice === true ? 'primary' : choice === false ? 'secondary' : 'primary'} aria-pressed={choice === true}
                onClick={() => { setChoice(true); setError(null); }} aria-label={t('slips.yesFor', { name: s.child })}>{t('slips.yes')}</Button>
              <Button variant={choice === false ? 'primary' : 'secondary'} icon={X} aria-pressed={choice === false}
                onClick={() => { setChoice(false); setError(null); }} aria-label={t('slips.noFor', { name: s.child })}>{t('slips.no')}</Button>
            </div>
            {choice !== null && (
              <SignSection key={String(choice)} s={s} yes={choice} note={note}
                onCancel={() => setChoice(null)} onError={setError}
                onDone={() => { setChoice(null); setError(null); onDone(); }} />
            )}
          </>
        )}
        {error && <Alert tone="error" title={t('slips.notDone')}>{error}</Alert>}
      </div>
    </Card>
  );
}

/** Shown after Yes or No: draw (optional), type the full name, tick the parent or guardian line, then send. */
function SignSection({ s, yes, note, onCancel, onError, onDone }:
  { s: FamilySlip; yes: boolean; note: string; onCancel: () => void; onError: (e: string | null) => void; onDone: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [strokes, setStrokes] = useState<Strokes | null>(null);
  const [name, setName] = useState('');
  const [declared, setDeclared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  async function send(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) { setProblem(t('sign.needName')); return; }
    if (!declared) { setProblem(t('sign.needDeclare')); return; }
    setProblem(null);
    setBusy(true);
    const { error: err } = await supabase.rpc('answer_permission_slip', {
      p_slip: s.slip_id, p_student: s.student_id, p_yes: yes, p_signed_name: name.trim(),
      p_signature: strokes, p_declared: declared, p_note: note.trim() || null,
    });
    setBusy(false);
    if (err) { onError(friendlyError(err)); return; }
    onDone();
  }
  const answer = yes ? t('sign.choseYes', { name: s.child }) : t('sign.choseNo', { name: s.child });
  return (
    <form onSubmit={send} className="space-y-3 border-t border-line pt-3" data-sign-section="" aria-labelledby={`sign-${s.slip_id}-${s.student_id}`}>
      <h3 ref={heading} tabIndex={-1} id={`sign-${s.slip_id}-${s.student_id}`} className="text-row font-semibold focus-visible:outline-2">{t('sign.title')}</h3>
      <p>{t('sign.chose', { answer })}</p>
      <p className="text-ink-600">{t('sign.howTo')} {t('sign.typedCounts')}</p>
      <SignaturePad onChange={setStrokes} />
      <TextField label={t('sign.name')} value={name} maxLength={80} autoComplete="name" onChange={(e) => setName(e.target.value)} required />
      <label className="flex min-h-12 cursor-pointer items-start gap-3">
        <input type="checkbox" className="mt-1 size-5 accent-helm" checked={declared} onChange={(e) => setDeclared(e.target.checked)} required />
        <span>{t('sign.declare', { child: s.child_full ?? s.child })}</span>
      </label>
      {problem && <p className="text-danger" role="alert">{problem}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button type="submit" icon={FileSignature} busy={busy}>{t('sign.submit')}</Button>
        <Button variant="ghost" onClick={onCancel}>{t('sign.cancel')}</Button>
      </div>
    </form>
  );
}

function StaffSlips() {
  const { active } = useAuth();
  const school = active?.school?.id;
  const state = useRpc<StaffData>(school ? 'staff_permission_slips' : null, { p_school: school });
  const [open, setOpen] = useState<StaffSlip | null>(null);
  const [sent, setSent] = useState(false);
  if (open) return <SlipStatus slip={open} onBack={() => { setOpen(null); state.reload(); }} />;
  return (
    <div className="space-y-4">
      {sent && <Alert tone="success" title={t('slips.sentTitle')}>{t('slips.sent')}</Alert>}
      <Loadable state={state} lines={3}>
        {(d) => (
          <>
            <Card title={t('slips.yours')}>
              {d.slips.length === 0 ? <p className="text-ink-600">{t('slips.noneSent')}</p> : (
                <ul className="divide-y divide-line">
                  {d.slips.map((s) => (
                    <li key={s.id}>
                      <button type="button" onClick={() => setOpen(s)} className="sh-row flex min-h-14 w-full flex-col justify-center py-2 text-left focus-visible:outline-2">
                        <span className="font-semibold">{s.title} · {s.class}</span>
                        <span className="text-caption text-ink-600">
                          {t('slips.counts', { date: formatDay(s.event_on), yes: s.yes, no: s.no, waiting: s.pupils - s.yes - s.no })}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            {d.classes.length > 0 && <SendSlip classes={d.classes} onSent={() => { setSent(true); state.reload(); }} />}
          </>
        )}
      </Loadable>
    </div>
  );
}

function SlipStatus({ slip, onBack }: { slip: StaffSlip; onBack: () => void }) {
  const state = useRpc<Row[]>('permission_slip_status', { p_slip: slip.id });
  const [reminded, setReminded] = useState<string | null>(slip.reminded ? t('slips.remindedAlready') : null);
  const [busy, setBusy] = useState(false);
  async function remind() {
    setBusy(true);
    const { data, error } = await supabase.rpc('remind_permission_slip', { p_slip: slip.id });
    setBusy(false);
    setReminded(error ? friendlyError(error) : t('slips.reminded', { n: Number(data ?? 0) }));
  }
  return (
    <div className="space-y-4">
      <Button variant="ghost" icon={ChevronLeft} onClick={onBack} data-page-back="">{t('slips.back')}</Button>
      <Card title={`${slip.title} · ${slip.class}`}>
        <p className="mb-3 text-ink-600">{t('slips.when', { date: formatDay(slip.event_on), class: slip.class })}</p>
        <Loadable state={state} lines={4}>
          {(rows) => {
            const waiting = rows.filter((r) => r.answer === null);
            const answered = rows.filter((r) => r.answer !== null);
            return (
              <div className="space-y-4">
                <section aria-label={t('slips.waiting', { n: waiting.length })} data-waiting="">
                  <h3 className="font-semibold">{t('slips.waiting', { n: waiting.length })}</h3>
                  <ul className="mt-1 divide-y divide-line">
                    {waiting.map((r) => <li key={r.student_id} className="flex min-h-11 items-center">{r.name}</li>)}
                  </ul>
                </section>
                <section aria-label={t('slips.answered', { n: answered.length })}>
                  <h3 className="font-semibold">{t('slips.answered', { n: answered.length })}</h3>
                  <ul className="mt-1 divide-y divide-line">
                    {answered.map((r) => (
                      <li key={r.student_id} className="flex min-h-11 flex-wrap items-center gap-2 py-2" data-signed-row="">
                        <span className="flex-1 font-semibold">{r.name}</span>
                        <Badge kind={r.answer ? 'approved' : 'absent'}>{r.answer ? t('slips.yes') : t('slips.no')}</Badge>
                        {r.signed_name && r.answered_at && (
                          <span className="w-full text-caption text-ink-600">
                            {t('sign.signedBy', { name: r.signed_name, date: formatDay(r.answered_at), time: formatTime(r.answered_at) })}
                          </span>
                        )}
                        {r.signature ? <span className="w-full"><SignatureView strokes={r.signature} name={r.signed_name ?? ''} /></span>
                          : r.signature_kind === 'typed' && <span className="w-full text-caption text-ink-600">{t('sign.typedOnly')}</span>}
                        {r.account && r.account !== r.signed_name && <span className="w-full text-caption text-ink-600">{t('sign.account', { name: r.account })}</span>}
                        {r.note && <span className="w-full text-caption text-ink-600">{r.note}</span>}
                      </li>
                    ))}
                  </ul>
                </section>
                {reminded ? <p className="text-ink-600" aria-live="polite">{reminded}</p> : waiting.length > 0 && (
                  <Button variant="secondary" icon={BellRing} busy={busy} onClick={() => void remind()}>{t('slips.remind')}</Button>
                )}
              </div>
            );
          }}
        </Loadable>
      </Card>
    </div>
  );
}

function SendSlip({ classes, onSent }: { classes: { id: string; name: string }[]; onSent: () => void }) {
  const [cls, setCls] = useState(classes[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [on, setOn] = useState('');
  const [by, setBy] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error: err } = await supabase.rpc('send_permission_slip', { p_class: cls, p_title: title, p_details: details || null, p_event_on: on || null, p_reply_by: by || null });
    setBusy(false);
    if (err) { setError(friendlyError(err)); return; }
    setError(null); setTitle(''); setDetails(''); setOn(''); setBy('');
    onSent();
  }
  return (
    <Card title={t('slips.send')}>
      <form onSubmit={send} className="space-y-4">
        <SelectField label={t('slips.class')} value={cls} onChange={setCls}>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </SelectField>
        <TextField label={t('slips.what')} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} required />
        <TextField label={t('slips.details')} value={details} maxLength={1000} onChange={(e) => setDetails(e.target.value)} />
        <DateField label={t('slips.day')} value={on} min={todayJm()} onChange={(e) => setOn(e.target.value)} required />
        <DateField label={t('slips.by')} value={by} min={todayJm()} max={on || undefined} onChange={(e) => setBy(e.target.value)} required />
        {error && <Alert tone="error" title={t('slips.notDone')}>{error}</Alert>}
        <Button type="submit" icon={Send} busy={busy}>{t('slips.sendButton')}</Button>
      </form>
    </Card>
  );
}
