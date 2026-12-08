// Weekly timetable for a student (their class) or a teacher (their lessons).
import { useEffect, useState } from 'react';
import { CalendarX } from 'lucide-react';
import { Card, EmptyState, ErrorState, PageHeader, Skeleton } from '../../design';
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
  const [day, setDay] = useState(today <= 5 ? today : 1);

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

  const forDay = (slots ?? []).filter((s) => s.weekday === day);
  return (
    <>
      <PageHeader title="Timetable" />
      <div role="tablist" aria-label="Day" className="mb-4 grid grid-cols-5 gap-1 rounded-control bg-white p-1 shadow-card">
        {DAYS.map((d, i) => (
          <button key={d} role="tab" type="button" aria-selected={day === i + 1} onClick={() => setDay(i + 1)}
            className={`min-h-12 rounded-control font-semibold ${day === i + 1 ? 'bg-helm text-white' : 'text-ink'}`}>
            <span className="sm:hidden">{d.slice(0, 3)}</span><span className="hidden sm:inline">{d}</span>
          </button>
        ))}
      </div>
      {error ? <ErrorState message={error} /> : !slots ? <Skeleton lines={5} /> : (
        <Card title={`${DAYS[day - 1]}${day === today ? ' (today)' : ''}`}>
          {forDay.length === 0 ? <EmptyState icon={CalendarX} title="No lessons" /> : (
            <ol className="divide-y divide-line">
              {forDay.map((s) => (
                <li key={`${s.starts_at}-${s.class_subjects.class_id}`} className="flex items-center gap-4 py-3">
                  <span className="w-24 shrink-0 tabular-nums">
                    <span className="font-semibold">{formatTime(s.starts_at)}</span>
                    <span className="block text-caption text-ink-600">to {formatTime(s.ends_at)}</span>
                  </span>
                  <span className="flex-1">
                    {s.class_subjects.subjects.name}
                    {active?.role !== 'student' && <span className="text-ink-600"> · {s.class_subjects.classes.name}</span>}
                  </span>
                  {s.room && <span className="text-caption text-ink-600">{s.room}</span>}
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}
    </>
  );
}
