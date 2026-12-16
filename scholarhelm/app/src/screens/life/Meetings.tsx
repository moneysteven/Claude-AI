// Parent and teacher meetings (step 4b). A teacher opens times; a parent
// books one with a teacher who teaches their child. The database lets a
// time be booked only once. Either side can cancel.
import { useState, type FormEvent } from 'react';
import { CalendarCheck, CalendarPlus, CalendarX, Users } from 'lucide-react';
import { Alert, Button, Card, DateField, EmptyState, Loadable, PageHeader, TextField } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { t } from '../../lib/i18n';
import { formatDay, formatTime, todayJm } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { SelectField } from '../academics/shared';

interface Free { slot_id: string; starts_at: string; minutes: number; place: string | null; teacher: string; student_id: string; child: string }
interface Booked { booking_id: string; starts_at: string; minutes: number; place: string | null; teacher: string; child: string }
interface TeacherSlot { slot_id: string; starts_at: string; minutes: number; place: string | null; booking_id: string | null; child: string | null; parent: string | null; note: string | null }

const when = (iso: string, minutes: number, place: string | null) =>
  [`${formatDay(iso)}, ${formatTime(iso)}`, t('meet.minutes', { n: minutes }), place].filter(Boolean).join(' · ');

export default function Meetings() {
  const { active } = useAuth();
  return (
    <>
      <PageHeader title={t('meet.title')} subtitle={active?.school?.name} />
      {active?.role === 'parent' ? <FamilyMeetings /> : <TeacherMeetings />}
    </>
  );
}

function FamilyMeetings() {
  const state = useRpc<{ free: Free[]; booked: Booked[] }>('family_meetings');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  async function book(f: Free) {
    setBusy(f.slot_id);
    const { error } = await supabase.rpc('book_meeting', { p_slot: f.slot_id, p_student: f.student_id });
    setBusy(null);
    setMsg(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: t('meet.booked', { teacher: f.teacher, when: when(f.starts_at, f.minutes, null) }) });
    state.reload();
  }
  async function cancel(b: Booked) {
    setBusy(b.booking_id);
    const { error } = await supabase.rpc('cancel_meeting_booking', { p_booking: b.booking_id });
    setBusy(null);
    setMsg(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: t('meet.cancelled') });
    state.reload();
  }
  return (
    <div className="space-y-4">
      {msg && <Alert tone={msg.ok ? 'success' : 'error'} title={msg.ok ? t('meet.doneTitle') : t('meet.notDone')}>{msg.text}</Alert>}
      <Loadable state={state} lines={3}>
        {(d) => (
          <>
            <Card title={t('meet.yourBookings')}>
              {d.booked.length === 0 ? <p className="text-ink-600">{t('meet.noBookings')}</p> : (
                <ul className="divide-y divide-line" data-bookings="">
                  {d.booked.map((b) => (
                    <li key={b.booking_id} className="flex min-h-14 flex-wrap items-center gap-2 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{t('meet.with', { teacher: b.teacher, child: b.child })}</span>
                        <span className="block text-caption text-ink-600">{when(b.starts_at, b.minutes, b.place)}</span>
                      </span>
                      <Button variant="secondary" icon={CalendarX} busy={busy === b.booking_id} onClick={() => void cancel(b)}
                        aria-label={t('meet.cancelLabel', { teacher: b.teacher })}>{t('meet.cancel')}</Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title={t('meet.free')}>
              {d.free.length === 0 ? <EmptyState icon={Users} title={t('meet.noFree')} /> : (
                <ul className="divide-y divide-line">
                  {d.free.map((f) => (
                    <li key={`${f.slot_id}-${f.student_id}`} className="flex min-h-14 flex-wrap items-center gap-2 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{t('meet.with', { teacher: f.teacher, child: f.child })}</span>
                        <span className="block text-caption text-ink-600">{when(f.starts_at, f.minutes, f.place)}</span>
                      </span>
                      <Button icon={CalendarCheck} busy={busy === f.slot_id} onClick={() => void book(f)}
                        aria-label={t('meet.bookLabel', { teacher: f.teacher, when: when(f.starts_at, f.minutes, null) })}>{t('meet.book')}</Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        )}
      </Loadable>
    </div>
  );
}

function TeacherMeetings() {
  const { active } = useAuth();
  const teacher = active?.role === 'teacher';
  const state = useRpc<TeacherSlot[]>(teacher ? 'teacher_meetings' : null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function removeSlot(s: TeacherSlot) {
    const { error } = await supabase.rpc('cancel_meeting_slot', { p_slot: s.slot_id });
    setMsg(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: t('meet.removed') });
    state.reload();
  }
  if (!teacher) return <Card><p className="text-ink-600">{t('meet.adminNote')}</p></Card>;
  return (
    <div className="space-y-4">
      {msg && <Alert tone={msg.ok ? 'success' : 'error'} title={msg.ok ? t('meet.doneTitle') : t('meet.notDone')}>{msg.text}</Alert>}
      <Card title={t('meet.yourTimes')}>
        <Loadable state={state} lines={3}>
          {(rows) => rows.length === 0 ? <p className="text-ink-600">{t('meet.noTimes')}</p> : (
            <ul className="divide-y divide-line" data-teacher-slots="">
              {rows.map((s) => (
                <li key={s.slot_id} className="flex min-h-14 flex-wrap items-center gap-2 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{when(s.starts_at, s.minutes, s.place)}</span>
                    <span className="block text-caption text-ink-600">
                      {s.booking_id ? t('meet.bookedBy', { parent: s.parent ?? '', child: s.child ?? '' }) : t('meet.freeTime')}
                      {s.note ? ` · ${s.note}` : ''}
                    </span>
                  </span>
                  <Button variant="ghost" icon={CalendarX} onClick={() => void removeSlot(s)} aria-label={t('meet.removeLabel', { when: when(s.starts_at, s.minutes, null) })}>
                    <span className="sr-only">{t('meet.remove')}</span>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Loadable>
      </Card>
      {active?.school && <OpenSlots school={active.school.id} onDone={(n) => { setMsg({ ok: true, text: t('meet.opened', { n }) }); state.reload(); }} />}
    </div>
  );
}

function OpenSlots({ school, onDone }: { school: string; onDone: (n: number) => void }) {
  const [day, setDay] = useState('');
  const [start, setStart] = useState('15:00');
  const [count, setCount] = useState('4');
  const [minutes, setMinutes] = useState('15');
  const [place, setPlace] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function open(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data, error: err } = await supabase.rpc('open_meeting_slots', {
      p_school: school, p_day: day || null, p_start: start || null, p_count: Number(count), p_minutes: Number(minutes), p_place: place || null,
    });
    setBusy(false);
    if (err) { setError(friendlyError(err)); return; }
    setError(null);
    onDone(Number(data ?? 0));
  }
  return (
    <Card title={t('meet.open')}>
      <form onSubmit={open} className="space-y-4">
        <DateField label={t('meet.day')} value={day} min={todayJm()} onChange={(e) => setDay(e.target.value)} required />
        <TextField label={t('meet.start')} type="time" value={start} onChange={(e) => setStart(e.target.value)} required />
        <SelectField label={t('meet.howMany')} value={count} onChange={setCount}>
          {[1, 2, 3, 4, 6, 8, 10, 12].map((n) => <option key={n} value={String(n)}>{n}</option>)}
        </SelectField>
        <SelectField label={t('meet.length')} value={minutes} onChange={setMinutes}>
          {[10, 15, 20, 30].map((n) => <option key={n} value={String(n)}>{t('meet.minutes', { n })}</option>)}
        </SelectField>
        <TextField label={t('meet.place')} value={place} maxLength={80} onChange={(e) => setPlace(e.target.value)} />
        {error && <Alert tone="error" title={t('meet.notDone')}>{error}</Alert>}
        <Button type="submit" icon={CalendarPlus} busy={busy}>{t('meet.openButton')}</Button>
      </form>
    </Card>
  );
}
