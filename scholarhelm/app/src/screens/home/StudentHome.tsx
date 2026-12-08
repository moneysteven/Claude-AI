// Student home, laid out like parent home in the original demo: a compact
// greeting card, then "Today" (what needs attention), then the day's
// lessons, homework and notices.
import { Bell, BookOpen, CalendarX } from 'lucide-react';
import { Link } from 'react-router';
import { Badge, Card, EmptyState, ListRow, Loadable } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { dueLabel, formatDay, formatTime } from '../../lib/format';
import { useRpc } from '../../lib/useRpc';
import { GreetingCard } from './GreetingCard';

interface StudentToday {
  today: string;
  student: { id: string; first_name: string; class: string | null } | null;
  lessons: { starts_at: string; ends_at: string; room: string | null; subject: string }[];
  homework: { id: string; title: string; due_on: string; subject: string; done: boolean }[];
  notices: { id: string; title: string; publish_at: string; read: boolean }[];
}

/** One line in "Today": a status dot and a short sentence that opens the screen it is about. */
function TodayRow({ dot, to, children }: { dot: string; to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="flex min-h-12 items-center gap-3 py-3 text-ink no-underline hover:no-underline">
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dot}`} />
      <span className="min-w-0 flex-1">{children}</span>
    </Link>
  );
}

export function StudentHome() {
  const { ctx } = useAuth();
  const state = useRpc<StudentToday>('home_student');
  const d = state.data;
  const todo = d?.homework.filter((h) => !h.done) ?? [];
  const unread = d?.notices.filter((n) => !n.read) ?? [];
  const next = d?.lessons[0];
  return (
    <>
      <GreetingCard
        name={ctx?.profile?.first_name ?? ''}
        dateLine={d ? `${formatDay(d.today)}${d.student?.class ? ` · ${d.student.class}` : ''}` : undefined}
        needs={d ? todo.length + unread.length : null}
      />
      <Loadable state={state}>
        {(d) => (
          <div className="space-y-6">
            <section aria-labelledby="today-h">
              <h2 id="today-h" className="mb-2 px-1 text-title-sm font-bold">Today</h2>
              <div className="sh-card divide-y divide-line rounded-card border border-transparent bg-white px-4 shadow-card">
                <TodayRow to="/homework" dot={todo.length ? 'bg-dot-orange' : 'bg-dot-green'}>
                  {todo.length === 0 ? 'No homework due' : todo.length === 1 ? '1 homework due soon' : `${todo.length} homework due soon`}
                </TodayRow>
                <TodayRow to="/notices" dot={unread.length ? 'bg-tint' : 'bg-dot-green'}>
                  {unread.length === 0 ? 'No new notices' : unread.length === 1 ? '1 new notice' : `${unread.length} new notices`}
                </TodayRow>
                <TodayRow to="/timetable" dot={next ? 'bg-tint' : 'bg-ink-500'}>
                  {next ? `First lesson: ${next.subject} at ${formatTime(next.starts_at)}` : 'No lessons today'}
                </TodayRow>
              </div>
            </section>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card title="Today's lessons">
                {d.lessons.length === 0 ? (
                  <EmptyState icon={CalendarX} title="No lessons today">Enjoy the day off.</EmptyState>
                ) : (
                  <ol className="divide-y divide-line">
                    {d.lessons.map((l) => (
                      <li key={l.starts_at} className="flex items-center gap-4 py-3">
                        <span className="w-20 shrink-0 font-semibold tabular-nums">{formatTime(l.starts_at)}</span>
                        <span className="min-w-0 flex-1">{l.subject}</span>
                        {l.room && <span className="text-caption text-ink-600">{l.room}</span>}
                      </li>
                    ))}
                  </ol>
                )}
              </Card>
              <Card title="Homework due soon">
                {d.homework.length === 0 ? (
                  <EmptyState icon={BookOpen} title="No homework due">New homework from your teachers shows here.</EmptyState>
                ) : (
                  <div className="divide-y divide-line">
                    {d.homework.map((h) => (
                      <ListRow key={h.id} to="/homework" icon={BookOpen} title={h.title} detail={`${h.subject} · ${dueLabel(h.due_on, d.today)}`}
                        trailing={h.done ? <Badge kind="approved">Done</Badge> : undefined} />
                    ))}
                  </div>
                )}
              </Card>
              <Card title="Notices">
                {d.notices.length === 0 ? (
                  <EmptyState icon={Bell} title="No new notices" />
                ) : (
                  <div className="divide-y divide-line">
                    {d.notices.map((n) => (
                      <ListRow key={n.id} to="/notices" icon={Bell} title={n.title} detail={formatDay(n.publish_at)}
                        trailing={n.read ? undefined : <Badge kind="pending">New</Badge>} />
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        )}
      </Loadable>
    </>
  );
}
