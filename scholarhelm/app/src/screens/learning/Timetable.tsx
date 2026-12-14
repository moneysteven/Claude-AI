// Timetable for a student (their class) or a teacher (their lessons).
// V12 brief, rule 8: a Mon-Fri day strip (today selected) above that day's
// lessons as an agenda: time on the left, the subject with a small dot,
// the class (for teachers) and room underneath, "Now" on the current
// lesson, breaks as a thin grey line. The week grid is still there, neutral.
// Teachers' names are not shown: students cannot read staff records.
import { useEffect, useState } from 'react';
import { CalendarX } from 'lucide-react';
import { Button, Card, Dialog, EmptyState, ErrorState, PageHeader, Skeleton } from '../../design';
import { EmptyRow, isNowJm, LessonRow, subjectHue } from '../home/rows';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatTime, todayJm } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';

interface Slot {
  weekday: number;
  starts_at: string;
  ends_at: string;
  room: string | null;
  class_subjects: { class_id: string; teacher_id: string | null; subjects: { name: string }; classes: { name: string } };
}

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

/** 1 = Monday ... 7 = Sunday, in Jamaica. */
export function isoWeekday(date: string): number {
  const d = new Date(`${date}T12:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

export default function Timetable() {
  const { active, session } = useAuth();
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const today = isoWeekday(todayJm());
  
  useEffect(() => {
    if (!active || !session) return;
    (async () => {
      let q = supabase.from('timetable_slots')
        .select('weekday, starts_at, ends_at, room, class_subjects!inner(class_id, teacher_id, subjects(name), classes(name))')
        .order('starts_at');
      if (active.role === 'student') {
        const { data: me, error: e } = await supabase.from('students').select('class_id').eq('user_id', session.user.id).maybeSingle();
        if (e) return setError(friendlyError(e));
        if (!me?.class_id) return setSlots([]);
        q = q.eq('class_subjects.class_id', me.class_id);
      } else {
        q = q.eq('class_subjects.teacher_id', active.membership_id);
      }
      const { data, error: e2 } = await q;
      if (e2) return setError(friendlyError(e2));
      setSlots((data as unknown as Slot[]) ?? []);
    })();
  }, [active, session]);

  const [open, setOpen] = useState<Slot | null>(null);
  const [view, setView] = useState<'day' | 'week'>('day');
  const week = weekDates(todayJm());
  const [day, setDay] = useState(today <= 5 ? today : 1);
  const all = slots ?? [];
  // One row per lesson time, one column per school day.
  const times = [...new Set(all.map((s) => s.starts_at))].sort();
  const at = (d: number, t: string) => all.filter((s) => s.weekday === d && s.starts_at === t);
  const showClass = active?.role !== 'student';
  const isNow = (s: Slot) => s.weekday === today && isNowJm(s.starts_at, s.ends_at);
  const meta = (s: Slot) => [showClass ? s.class_subjects.classes.name : null, s.room].filter(Boolean).join(' · ');
  const lessons = all.filter((s) => s.weekday === day).sort((a, b) => a.starts_at.localeCompare(b.starts_at));

  return (
    <>
      <PageHeader title="Timetable" />
      {error ? <ErrorState message={error} /> : !slots ? <Skeleton lines={5} /> : all.length === 0 ? (
        <Card><EmptyState icon={CalendarX} title="No lessons" /></Card>
      ) : (
        <div className="space-y-6">
          <div role="tablist" aria-label="View" className="sh-seg">
            <button type="button" role="tab" aria-selected={view === 'day'} onClick={() => setView('day')}>Day</button>
            <button type="button" role="tab" aria-selected={view === 'week'} onClick={() => setView('week')}>Week</button>
          </div>

          {view === 'day' ? (
            <>
              <div role="tablist" aria-label="Day" className="grid grid-cols-5 gap-1">
                {DAYS.map((d, i) => {
                  const on = i + 1 === day;
                  return (
                    <button key={d} type="button" role="tab" aria-selected={on}
                      aria-current={i + 1 === today ? 'date' : undefined} onClick={() => setDay(i + 1)}
                      className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-control">
                      <span className="sr-only">{formatDay(week[i]!)}</span>
                      <span aria-hidden="true" className={`text-caption font-semibold ${on ? 'text-ink' : 'text-ink-600'}`}>{d.slice(0, 3)}</span>
                      <span aria-hidden="true" className={`flex size-9 items-center justify-center rounded-full text-row font-semibold tabular-nums ${
                        on ? 'bg-helm text-white' : i + 1 === today ? 'text-ink underline underline-offset-4' : 'text-ink'}`}>
                        {Number(week[i]!.slice(8, 10))}
                      </span>
                    </button>
                  );
                })}
              </div>

              <Card title={formatDay(week[day - 1]!)} flush>
                {lessons.length === 0 ? (
                  <EmptyRow>No lessons on this day.</EmptyRow>
                ) : (
                  <ol>
                    {lessons.map((s, i) => {
                      const prev = lessons[i - 1];
                      const gap = prev && prev.ends_at.slice(0, 5) < s.starts_at.slice(0, 5);
                      return (
                        <li key={`${s.starts_at}-${s.class_subjects.class_id}`} className={i > 0 && !gap ? 'border-t border-line' : ''}>
                          {gap && (
                            <div className="flex items-center gap-3 py-1 text-caption text-ink-600">
                              <span className="h-px flex-1 bg-line" aria-hidden="true" />
                              <span>Break <span className="sh-mono">{formatTime(prev.ends_at)}</span><span className="sr-only"> to {formatTime(s.starts_at)}</span></span>
                              <span className="h-px flex-1 bg-line" aria-hidden="true" />
                            </div>
                          )}
                          <button type="button" className="block w-full text-left" onClick={() => setOpen(s)}>
                            <LessonRow time={formatTime(s.starts_at)} subject={s.class_subjects.subjects.name}
                              meta={meta(s) || undefined} hue={subjectHue(s.class_subjects.subjects.name)} now={isNow(s)} />
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </Card>
            </>
          ) : (
            <div className="sh-card -mx-1 overflow-x-auto rounded-card border border-transparent bg-white p-2 shadow-card">
              <table className="sh-week w-full min-w-[340px] table-fixed border-separate border-spacing-1">
                <caption className="sr-only">Your week. Tap a lesson for details.</caption>
                <thead>
                  <tr>
                    <th scope="col" className="w-[52px]"><span className="sr-only">Time</span></th>
                    {DAYS.map((d, i) => (
                      <th key={d} scope="col" aria-current={i + 1 === today ? 'date' : undefined}
                        className={`py-1.5 text-caption font-semibold ${i + 1 === today ? 'text-ink' : 'text-ink-600'}`}>
                        <abbr title={d} className="no-underline">{d.slice(0, 3)}</abbr>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {times.map((t) => (
                    <tr key={t}>
                      <th scope="row" className="sh-mono whitespace-nowrap align-top pt-1.5 text-left text-footnote text-ink-600">{formatTime(t)}</th>
                      {DAYS.map((d, i) => {
                        const here = at(i + 1, t);
                        return (
                          <td key={d} className={`align-top ${i + 1 === today ? 'sh-week-today' : ''}`}>
                            {here.map((s) => (
                              <button key={s.class_subjects.class_id} type="button" onClick={() => setOpen(s)}
                                className={`sh-week-cell block min-h-12 w-full rounded-[10px] px-1.5 py-1 text-left ${isNow(s) ? 'sh-week-now' : ''}`}>
                                <span className="flex items-center gap-1 truncate text-footnote font-semibold leading-tight" title={s.class_subjects.subjects.name}>
                                  <span aria-hidden="true" className="sh-dot size-1.5 shrink-0 rounded-full" style={{ ['--hue' as string]: String(subjectHue(s.class_subjects.subjects.name)) }} />
                                  {shortName(s.class_subjects.subjects.name)}
                                </span>
                                {' '}<span className="block truncate text-footnote leading-tight text-ink-600">{showClass ? s.class_subjects.classes.name : s.room ?? ''}</span>
                                <span className="sr-only">, {d}, {formatTime(s.starts_at)}</span>
                              </button>
                            ))}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      <Dialog open={!!open} title={open?.class_subjects.subjects.name ?? ''} onClose={() => setOpen(null)}
        actions={<Button onClick={() => setOpen(null)}>Done</Button>}>
        {open && (
          <dl className="space-y-2">
            <div className="flex justify-between gap-4"><dt className="text-ink-600">Day</dt><dd className="font-semibold">{DAYS[open.weekday - 1]}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-ink-600">Time</dt><dd className="font-semibold tabular-nums">{formatTime(open.starts_at)} to {formatTime(open.ends_at)}</dd></div>
            {showClass && <div className="flex justify-between gap-4"><dt className="text-ink-600">Class</dt><dd className="font-semibold">{open.class_subjects.classes.name}</dd></div>}
            {open.room && <div className="flex justify-between gap-4"><dt className="text-ink-600">Room</dt><dd className="font-semibold">{open.room}</dd></div>}
          </dl>
        )}
      </Dialog>
    </>
  );
}

/** The Monday to Friday dates ("YYYY-MM-DD") of this school week; at the weekend, the coming week. */
export function weekDates(today: string): string[] {
  const wd = isoWeekday(today);
  const base = new Date(`${today}T12:00:00Z`);
  const monday = new Date(base.getTime() + (wd > 5 ? 8 - wd : 1 - wd) * 86_400_000);
  return [0, 1, 2, 3, 4].map((i) => new Date(monday.getTime() + i * 86_400_000).toISOString().slice(0, 10));
}

/** A short name that fits a narrow cell; the full name is in the details. */
export function shortName(name: string): string {
  const known: Record<string, string> = {
    'Mathematics': 'Maths', 'English Language': 'English', 'English Literature': 'Lit.', 'Information Technology': 'IT',
    'Integrated Science': 'Science', 'Social Studies': 'Soc. St.', 'Physical Education': 'PE', 'Physics': 'Physics',
    'Chemistry': 'Chem.', 'Biology': 'Bio.', 'Geography': 'Geog.', 'History': 'History', 'Spanish': 'Spanish', 'French': 'French',
  };
  if (known[name]) return known[name];
  return name.length <= 8 ? name : `${name.split(' ')[0]!.slice(0, 6)}.`;
}
