import { Bell, BookOpen, CalendarX } from 'lucide-react';
import { Badge, Card, EmptyState, ListRow, Loadable, PageHeader } from '../../design/v2';
import { useAuth } from '../../auth/AuthProvider';
import { formatDate, formatDateLong, formatTime, greeting } from '../../lib/format';
import { useRpc } from '../../lib/useRpc';

interface StudentToday {
  today: string;
  student: { id: string; first_name: string; class: string | null } | null;
  lessons: { starts_at: string; ends_at: string; room: string | null; subject: string }[];
  homework: { id: string; title: string; due_on: string; subject: string; done: boolean }[];
  notices: { id: string; title: string; publish_at: string; read: boolean }[];
}

export function StudentHome() {
  const { ctx } = useAuth();
  const state = useRpc<StudentToday>('home_student');
  return (
    <>
      <PageHeader title={`${greeting()}, ${ctx?.profile?.first_name ?? ''}`} subtitle={state.data ? `${formatDateLong(state.data.today)}${state.data.student?.class ? ` · ${state.data.student.class}` : ''}` : undefined} />
      <Loadable state={state}>
        {(d) => (
          <div className="space-y-4">
            <Card title="Today's lessons">
              {d.lessons.length === 0 ? (
                <EmptyState icon={CalendarX} title="No lessons today">Enjoy the day off.</EmptyState>
              ) : (
                <ol className="divide-y divide-rule">
                  {d.lessons.map((l) => (
                    <li key={l.starts_at} className="flex items-baseline gap-4 py-4">
                      <span className="w-20 shrink-0 font-semibold text-ink-900 tabular-nums">{formatTime(l.starts_at)}</span>
                      <span className="min-w-0 flex-1">{l.subject}</span>
                      {l.room && <span className="text-sec text-fg-2">{l.room}</span>}
                    </li>
                  ))}
                </ol>
              )}
            </Card>
            <Card title="Homework due soon">
              {d.homework.length === 0 ? (
                <EmptyState icon={BookOpen} title="Nothing due this week" />
              ) : (
                <div className="divide-y divide-rule">
                  {d.homework.map((h) => (
                    <ListRow key={h.id} to="/homework" icon={BookOpen} title={h.title} detail={`${h.subject} · Due ${formatDate(h.due_on)}`}
                      trailing={h.done ? <Badge kind="approved">Done</Badge> : undefined} />
                  ))}
                </div>
              )}
            </Card>
            <Card title="Notices">
              {d.notices.length === 0 ? (
                <EmptyState icon={Bell} title="No new notices" />
              ) : (
                <div className="divide-y divide-rule">
                  {d.notices.map((n) => (
                    <ListRow key={n.id} to="/notices" icon={Bell} title={n.title} detail={formatDate(n.publish_at)}
                      trailing={n.read ? undefined : <Badge kind="pending">New</Badge>} />
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}
      </Loadable>
    </>
  );
}
