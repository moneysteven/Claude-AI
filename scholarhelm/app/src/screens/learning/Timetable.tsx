// Weekly timetable for a student (their class) or a teacher (their lessons).
import { useEffect, useState } from 'react';
import { CalendarX } from 'lucide-react';
import { Button, Card, Dialog, EmptyState, ErrorState, PageHeader, Skeleton } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatTime, todayJm } from '../../lib/format';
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
  const all = slots ?? [];
  // One row per lesson time, one column per school day.
  const times = [...new Set(all.map((s) => s.starts_at))].sort();
  const at = (d: number, t: string) => all.filter((s) => s.weekday === d && s.starts_at === t);
  const showClass = active?.role !== 'student';
  const nowHm = new Date().toLocaleTimeString('en-GB', { timeZone: 'America/Jamaica', hour: '2-digit', minute: '2-digit', hour12: false });
  const isNow = (s: Slot) => s.weekday === today && s.starts_at.slice(0, 5) <= nowHm && nowHm < s.ends_at.slice(0, 5);

  return (
    <>
      <PageHeader title="Timetable" />
      {error ? <ErrorState message={error} /> : !slots ? <Skeleton lines={5} /> : all.length === 0 ? (
        <Card><EmptyState icon={CalendarX} title="No lessons" /></Card>
      ) : (
        <div className="sh-card -mx-1 overflow-x-auto rounded-card border border-transparent bg-white p-2 shadow-card">
          <table className="sh-week w-full min-w-[340px] table-fixed border-separate border-spacing-1">
            <caption className="sr-only">Your week. Tap a lesson for details.</caption>
            <thead>
              <tr>
                <th scope="col" className="w-[52px]"><span className="sr-only">Time</span></th>
                {DAYS.map((d, i) => (
                  <th key={d} scope="col" aria-current={i + 1 === today ? 'date' : undefined}
                    className={`rounded-control py-1.5 text-caption font-semibold ${i + 1 === today ? 'bg-helm text-white' : 'text-ink-600'}`}>
                    <abbr title={d} className="no-underline">{d.slice(0, 3)}</abbr>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {times.map((t) => (
                <tr key={t}>
                  <th scope="row" className="whitespace-nowrap align-top pt-1.5 text-left text-[10px] font-semibold tabular-nums text-ink-600">{formatTime(t)}</th>
                  {DAYS.map((d, i) => {
                    const here = at(i + 1, t);
                    return (
                      <td key={d} className={`align-top ${i + 1 === today ? 'sh-week-today' : ''}`}>
                        {here.map((s) => (
                          <button key={s.class_subjects.class_id} type="button" onClick={() => setOpen(s)}
                            className={`sh-week-cell block min-h-12 w-full rounded-[10px] px-1.5 py-1 text-left ${isNow(s) ? 'sh-week-now' : ''}`}
                            style={{ ['--hue' as string]: String(hue(s.class_subjects.subjects.name)) }}>
                            <span className="block truncate text-[12px] font-semibold leading-tight" title={s.class_subjects.subjects.name}>{shortName(s.class_subjects.subjects.name)}</span>
                            {' '}<span className="block truncate text-[11px] leading-tight">{showClass ? s.class_subjects.classes.name : s.room ?? ''}</span>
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

/** A steady colour per subject, so the same subject looks the same all week. */
function hue(name: string): number {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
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
