// Parent and teacher meetings (step 4b). A teacher opens times; a parent
// books one with a teacher who teaches their child. The database lets a
// time be booked only once. Either side can cancel.
import { useMemo, useState, type FormEvent } from 'react';
import { CalendarPlus, CalendarX, Users } from 'lucide-react';
import { Alert, Button, Card, Chip, ChipRow, DateField, EmptyState, Group, Loadable, PageHeader, SectionHeader, TextField } from '../../design';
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
            {/* Stage 2, Checkpoint 3: a grouped date and time pill picker. Pick a day (or all days); each day is a
                section, each teacher a row of time pills. One tap on a time books it; Cancel is in Your bookings. */}
            {d.free.length === 0 ? <Card title={t('meet.free')}><EmptyState icon={Users} title={t('meet.noFree')} /></Card> : (
              <SlotPicker free={d.free} busy={busy} onBook={(f) => void book(f)} />
            )}
          </>
        )}
      </Loadable>
    </div>
  );
}

/** The free times grouped by day, then by teacher and child; day pills on top filter the list. */
function SlotPicker({ free, busy, onBook }: { free: Free[]; busy: string | null; onBook: (f: Free) => void }) {
  const days = useMemo(() => [...new Set(free.map((f) => todayJm(new Date(f.starts_at))))].sort(), [free]);
  const [day, setDay] = useState<string>('all');
  const shown = day === 'all' || !days.includes(day) ? days : [day];
  const dayPill = (iso: string) => new Date(`${iso}T12:00:00-05:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'America/Jamaica' });
  return (
    <section className="space-y-4" aria-labelledby="meet-free-h" data-slot-picker="">
      <SectionHeader id="meet-free-h" title={t('meet.free')} count={free.length} />
      <ChipRow label={t('meet2.pickDay')}>
        <Chip selected={day === 'all'} onClick={() => setDay('all')} data-day-pill="all">{t('meet2.allDays')}</Chip>
        {days.map((iso) => <Chip key={iso} selected={day === iso} onClick={() => setDay(iso)} data-day-pill={iso}>{dayPill(iso)}</Chip>)}
      </ChipRow>
      {shown.map((iso) => {
        const onDay = free.filter((f) => todayJm(new Date(f.starts_at)) === iso);
        const groups = Object.values(onDay.reduce<Record<string, { key: string; teacher: string; child: string; place: string | null; slots: Free[] }>>((acc, f) => {
          const key = `${f.teacher}|${f.student_id}`;
          (acc[key] ??= { key, teacher: f.teacher, child: f.child, place: f.place, slots: [] }).slots.push(f);
          return acc;
        }, {}));
        return (
          <Group key={iso} title={formatDay(iso)} count={onDay.length} flush={false} testid={`day-${iso}`}>
            <div className="divide-y divide-line">
              {groups.map((g) => (
                <div key={g.key} className="py-3 first:pt-0 last:pb-0">
                  <p className="sh-row-title">{t('meet.with', { teacher: g.teacher, child: g.child })}</p>
                  <p className="sh-row-detail text-caption text-ink-600">{[t('meet.minutes', { n: g.slots[0]!.minutes }), g.place].filter(Boolean).join(' · ')}</p>
                  <div className="sh-time-pills" role="group" aria-label={t('meet2.times', { teacher: g.teacher })}>
                    {g.slots.sort((a, b) => a.starts_at.localeCompare(b.starts_at)).map((f) => (
                      <button key={`${f.slot_id}-${f.student_id}`} type="button" className="sh-time-pill sh-num" disabled={busy === f.slot_id} onClick={() => onBook(f)}
                        aria-label={t('meet.bookLabel', { teacher: f.teacher, when: when(f.starts_at, f.minutes, null) })} data-time-pill="">
                        {formatTime(f.starts_at)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Group>
        );
      })}
    </section>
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
