// Student home (V12 makeover): the greeting, then plain groups of rows:
// "Today" (what needs doing), the day's lessons as an agenda (time on the
// left, the subject's small dot, the room underneath, "Now" on the current
// lesson), homework due and new notices.
import { Badge, Card, Loadable } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { dueLabel, formatDay, formatTime, todayJm } from '../../lib/format';
import { useRpc } from '../../lib/useRpc';
import { GreetingCard } from './GreetingCard';
import { EmptyRow, isNowJm, LessonRow, Row, subjectHue } from './rows';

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
  const d = state.data;
  const todo = d?.homework.filter((h) => !h.done) ?? [];
  const unread = d?.notices.filter((n) => !n.read) ?? [];
  return (
    <>
      <GreetingCard
        name={ctx?.profile?.first_name ?? ''}
        dateLine={d ? `${formatDay(d.today)}${d.student?.class ? ` · ${d.student.class}` : ''}` : undefined}
        needs={d ? todo.length + unread.length : null}
      />
      <Loadable state={state}>
        {(d) => (
          <div className="space-y-8">
            <Card title="Today" flush>
              <div className="divide-y divide-line">
                <Row to="/homework" status={todo.length ? 'orange' : 'green'}
                  title={todo.length === 0 ? 'No homework due' : todo.length === 1 ? '1 homework due soon' : `${todo.length} homework due soon`} />
                <Row to="/notices" title={unread.length === 0 ? 'No new notices' : unread.length === 1 ? '1 new notice' : `${unread.length} new notices`} />
              </div>
            </Card>

            <Card title="Today's lessons" flush>
              {d.lessons.length === 0 ? (
                <EmptyRow>No lessons today.</EmptyRow>
              ) : (
                <ol className="divide-y divide-line">
                  {d.lessons.map((l) => (
                    <li key={l.starts_at}>
                      <LessonRow time={formatTime(l.starts_at)} subject={l.subject} meta={l.room ?? undefined}
                        hue={subjectHue(l.subject)} now={d.today === todayJm() && isNowJm(l.starts_at, l.ends_at)} />
                    </li>
                  ))}
                </ol>
              )}
            </Card>

            <Card title="Homework due soon" flush>
              {d.homework.length === 0 ? (
                <EmptyRow>No homework due. New homework from your teachers shows here.</EmptyRow>
              ) : (
                <div className="divide-y divide-line">
                  {d.homework.map((h) => (
                    <Row key={h.id} to="/homework" title={h.title} detail={`${h.subject} · ${dueLabel(h.due_on, d.today)}`}
                      trailing={h.done ? <Badge kind="approved">Done</Badge> : undefined} />
                  ))}
                </div>
              )}
            </Card>

            {d.notices.length > 0 && (
              <Card title="Notices" flush>
                <div className="divide-y divide-line">
                  {d.notices.map((n) => (
                    <Row key={n.id} to="/notices" title={n.title} detail={formatDay(n.publish_at)}
                      trailing={n.read ? undefined : <span className="size-2 shrink-0 rounded-full bg-helm" role="img" aria-label="New" />} />
                  ))}
                </div>
              </Card>
            )}
          </div>
        )}
      </Loadable>
    </>
  );
}
