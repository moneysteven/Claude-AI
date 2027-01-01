// The Medical & Safety card (Stage 1, Checkpoint 3, item 3; Friday 1 January 2027): a student's
// allergies, medical notes and two emergency contacts with tappable phone pills. Parents of the
// child read it and tap "Request update"; only the school admin edits it (public.set_student_safety).
// The server decides who may read it (public.student_safety_card and the row rule on student_safety).
import { useState, type FormEvent } from 'react';
import { HeartPulse, Pencil, Phone } from 'lucide-react';
import { Alert, Button, Card, Dialog, Loadable, TextField } from '../../design';
import { formatDay } from '../../lib/format';
import { t } from '../../lib/i18n';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc, type RpcState } from '../../lib/useRpc';

export interface SafetyContact { n: number; name: string; relationship: string | null; phone: string }
export interface Safety {
  student_id: string; name: string; allergies: string | null; medical_notes: string | null;
  contacts: SafetyContact[]; updated_at: string | null; open_requests: number; can_edit: boolean;
}

/** "876-555-0101" -> "tel:8765550101"; a leading + is kept. */
export function telHref(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, '');
  return `tel:${digits}`;
}

export function SafetyCard({ studentId, title, inlineEdit = false }: { studentId: string; title?: string; inlineEdit?: boolean }) {
  const state = useRpc<Safety>('student_safety_card', { p_student: studentId });
  return <SafetyCardView state={state} title={title} inlineEdit={inlineEdit} />;
}

/**
 * Every child's card from one call (public.student_safety_cards with no list: the parent's own
 * children), so My Children makes the same number of requests with one child or five (the N+1 rule).
 * My Children starts the call at the same time as its list of children (open time) and passes it in.
 */
export function useSafetyCards(): RpcState<Safety[]> {
  return useRpc<Safety[]>('student_safety_cards', { p_students: null });
}

export function SafetyCards({ kids, state }: { kids: { student_id: string; first_name: string }[]; state: RpcState<Safety[]> }) {
  return (
    <>
      {kids.map((k) => {
        const card = state.data?.find((c) => c.student_id === k.student_id) ?? null;
        // A child the server gives no card for (not this parent's to read) shows none, not a skeleton.
        if (state.data && !card) return null;
        return <SafetyCardView key={`safety-${k.student_id}`} title={`${t('safety.title')}: ${k.first_name}`} state={{ ...state, data: card }} />;
      })}
    </>
  );
}

function SafetyCardView({ state, title, inlineEdit = false }: { state: RpcState<Safety>; title?: string; inlineEdit?: boolean }) {
  const [asking, setAsking] = useState(false);
  const [editing, setEditing] = useState(false);
  const [sent, setSent] = useState(false);
  return (
    <Card title={title ?? t('safety.title')}>
      <Loadable state={state} lines={3}>
        {(s) => (
          <div className="space-y-4" data-safety-card={s.student_id}>
            <dl className="space-y-3">
              <div>
                <dt className="text-caption font-semibold text-ink-600">{t('safety.allergies')}</dt>
                <dd data-safety-allergies="">{s.allergies || t('safety.none')}</dd>
              </div>
              <div>
                <dt className="text-caption font-semibold text-ink-600">{t('safety.medical')}</dt>
                <dd className="whitespace-pre-line">{s.medical_notes || t('safety.none')}</dd>
              </div>
              <div>
                <dt className="text-caption font-semibold text-ink-600">{t('safety.contacts')}</dt>
                <dd>
                  {s.contacts.length === 0 ? <p className="text-ink-600">{t('safety.noContacts')}</p> : (
                    <ul className="mt-1 flex flex-col gap-2">
                      {s.contacts.map((c) => (
                        <li key={c.n} className="flex flex-wrap items-center gap-2">
                          <span className="min-w-0 flex-1"><span className="font-semibold">{c.name}</span>{c.relationship && <span className="text-ink-600"> · {c.relationship}</span>}</span>
                          <a href={telHref(c.phone)} className="sh-tel-pill" data-tel="" aria-label={t('safety.call', { name: c.name, phone: c.phone })}>
                            <Phone aria-hidden="true" className="size-4" /><span className="sh-num">{c.phone}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </dd>
              </div>
            </dl>
            <p className="text-caption text-ink-600">
              {s.updated_at ? `${t('safety.updated', { date: formatDay(s.updated_at) })} · ` : ''}{t('safety.onlyAdmin')}
            </p>
            {sent && <Alert tone="success" title={t('safety.requestSent')} />}
            {!sent && s.open_requests > 0 && !s.can_edit && <p className="text-caption font-semibold">{t('safety.requestOpen')}</p>}
            <div className="flex flex-wrap gap-2">
              {s.can_edit
                ? <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)} data-safety-edit="">{t('safety.edit')}</Button>
                : <Button variant="secondary" icon={HeartPulse} onClick={() => setAsking(true)} data-safety-request="">{t('safety.request')}</Button>}
            </div>
            {asking && <RequestDialog open studentId={s.student_id} onClose={() => setAsking(false)} onSent={() => { setSent(true); state.reload(); }} />}
            {s.can_edit && (inlineEdit
              ? editing && <EditForm safety={s} onSaved={state.reload} onDone={() => setEditing(false)} />
              : <EditDialog open={editing} safety={s} onClose={() => setEditing(false)} onSaved={state.reload} />)}
          </div>
        )}
      </Loadable>
    </Card>
  );
}

function RequestDialog({ open, studentId, onClose, onSent }: { open: boolean; studentId: string; onClose: () => void; onSent: () => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function send(e?: FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc('request_safety_update', { p_student: studentId, p_note: text });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setText('');
    onClose();
    onSent();
  }
  return (
    <Dialog open={open} title={t('safety.requestTitle')} onClose={onClose}
      actions={<>
        <Button variant="secondary" onClick={onClose}>{t('qr.cancel')}</Button>
        <Button busy={busy} disabled={text.trim().length < 3} onClick={() => void send()} data-safety-send="">{t('safety.requestSend')}</Button>
      </>}>
      <form onSubmit={send} className="space-y-2">
        {error && <Alert tone="error" title={t('study.notSaved')}>{error}</Alert>}
        <TextField label={t('safety.requestLabel')} value={text} maxLength={500} onChange={(e) => setText(e.target.value)} help={t('safety.requestHelp')} data-safety-note="" />
      </form>
    </Dialog>
  );
}

function EditDialog({ open, safety, onClose, onSaved }: { open: boolean; safety: Safety; onClose: () => void; onSaved: () => void }) {
  return (
    <Dialog open={open} title={t('safety.editTitle', { name: safety.name })} onClose={onClose}
      actions={<Button variant="secondary" onClick={onClose}>{t('sheet.done')}</Button>}>
      {open && <EditForm safety={safety} onSaved={onSaved} onDone={onClose} />}
    </Dialog>
  );
}

function EditForm({ safety, onSaved, onDone }: { safety: Safety; onSaved: () => void; onDone: () => void }) {
  const c1 = safety.contacts.find((c) => c.n === 1);
  const c2 = safety.contacts.find((c) => c.n === 2);
  const [f, setF] = useState({
    allergies: safety.allergies ?? '', medical: safety.medical_notes ?? '',
    n1: c1?.name ?? '', r1: c1?.relationship ?? '', p1: c1?.phone ?? '',
    n2: c2?.name ?? '', r2: c2?.relationship ?? '', p2: c2?.phone ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  async function save(e?: FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc('set_student_safety', {
      p_student: safety.student_id, p_allergies: f.allergies, p_medical_notes: f.medical,
      p_contact1_name: f.n1, p_contact1_relationship: f.r1, p_contact1_phone: f.p1,
      p_contact2_name: f.n2, p_contact2_relationship: f.r2, p_contact2_phone: f.p2,
    });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setSaved(true);
    onSaved();
  }
  return (
      <form onSubmit={save} className="space-y-4" data-safety-form="">
        {error && <Alert tone="error" title={t('study.notSaved')}>{error}</Alert>}
        {saved && <Alert tone="success" title={t('safety.saved')} />}
        <TextField label={t('safety.allergies')} value={f.allergies} maxLength={300} onChange={set('allergies')} />
        <TextField label={t('safety.medical')} value={f.medical} maxLength={600} onChange={set('medical')} />
        <fieldset className="space-y-2">
          <legend className="font-semibold">{t('safety.contact1')}</legend>
          <TextField label={t('safety.name')} value={f.n1} maxLength={80} onChange={set('n1')} />
          <TextField label={t('safety.relationship')} value={f.r1} maxLength={40} onChange={set('r1')} />
          <TextField label={t('safety.phone')} type="tel" inputMode="tel" value={f.p1} maxLength={20} onChange={set('p1')} />
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="font-semibold">{t('safety.contact2')}</legend>
          <TextField label={t('safety.name')} value={f.n2} maxLength={80} onChange={set('n2')} />
          <TextField label={t('safety.relationship')} value={f.r2} maxLength={40} onChange={set('r2')} />
          <TextField label={t('safety.phone')} type="tel" inputMode="tel" value={f.p2} maxLength={20} onChange={set('p2')} />
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" busy={busy} data-safety-save="">{t('safety.save')}</Button>
          <Button variant="secondary" onClick={onDone}>{t('qr.cancel')}</Button>
        </div>
      </form>
  );
}

/** The admin's list of open update requests from parents, each opening the student's card. */
export function SafetyRequests({ schoolId }: { schoolId: string }) {
  const state = useRpc<{ id: string; student_id: string; name: string; note: string; created_at: string }[]>('safety_update_requests_open', { p_school: schoolId });
  const [open, setOpen] = useState<{ id: string; name: string } | null>(null);
  if (state.data && state.data.length === 0) return null;
  return (
    <Card title={t('safety.requestsTitle')}>
      <Loadable state={state} lines={2}>
        {(rows) => (
          <ul className="divide-y divide-line" data-safety-requests="">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 py-2">
                <span className="min-w-0 flex-1"><span className="block font-semibold">{r.name}</span><span className="block text-caption text-ink-600">{r.note} · {formatDay(r.created_at)}</span></span>
                <Button variant="secondary" onClick={() => setOpen({ id: r.student_id, name: r.name })}>{t('safety.open')}</Button>
              </li>
            ))}
          </ul>
        )}
      </Loadable>
      <SafetyDialog student={open} onClose={() => { setOpen(null); state.reload(); }} />
    </Card>
  );
}

/** The card in a sheet (admin, from People). */
export function SafetyDialog({ student, onClose }: { student: { id: string; name: string } | null; onClose: () => void }) {
  return (
    <Dialog open={student !== null} title={student ? t('safety.editTitle', { name: student.name }) : ''} onClose={onClose}
      actions={<Button variant="secondary" onClick={onClose}>{t('sheet.done')}</Button>}>
      {student && <SafetyCard studentId={student.id} inlineEdit />}
    </Dialog>
  );
}
