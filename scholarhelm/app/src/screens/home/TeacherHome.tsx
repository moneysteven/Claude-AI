// Teacher home (V12 makeover): the greeting, the form class register first
// (the main job of the morning), then "Today" (what is waiting), then
// today's lessons as an agenda. Plain rows; colour only for status.
import { ClipboardCheck } from 'lucide-react';
import { Link } from 'react-router';
import { ButtonLink, Card, Loadable } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatTime, todayJm } from '../../lib/format';
import { useRpc } from '../../lib/useRpc';
import { GreetingCard } from './GreetingCard';
import { EmptyRow, isNowJm, LessonRow, Row, subjectHue } from './rows';

interface TeacherToday {
  today: string;
  unread: number;
  absence_notes_waiting: number;
  form_classes: { id: string; name: string; pupils: number; register: { taken_at: string; version: number; absent: number; late: number } | null }[];
  lessons: { starts_at: string; ends_at: string; room: string | null; subject: string; class: string; class_id: string }[];
}

export function TeacherHome({ school }: { school: string | null }) {
  const { ctx } = useAuth();
  const state = useRpc<TeacherToday>(school ? 'home_teacher' : null, { p_school: school });
  const d = state.data;
  const notTaken = d?.form_classes.filter((c) => !c.register).length ?? 0;
  const needs = d ? notTaken + (d.absence_notes_waiting > 0 ? 1 : 0) + (d.unread > 0 ? 1 : 0) : null;
  return (
    <>
      <GreetingCard name={ctx?.profile?.first_name ?? ''} dateLine={d ? formatDay(d.today) : undefined} needs={needs} />
      <Loadable state={state}>
        {(d) => (
          <div className="space-y-8">
            {d.form_classes.map((c) => (
              <Card key={c.id} title={`Form class ${c.name}`} flush>
                <div className="divide-y divide-line">
                  {c.register ? (
                    <Row to={`/register/${c.id}`} status="green" title="Register taken"
                      detail={`${c.register.absent} absent, ${c.register.late} late · ${c.pupils} pupils`}
                      trailing={<span className="text-meta text-ink-600">Change the register</span>} />
                  ) : (
                    <div className="space-y-3 py-3">
                      <Row status="orange" title="Register not taken yet" detail={`${c.pupils} pupils`} />
                      <ButtonLink to={`/register/${c.id}`} full icon={ClipboardCheck}>Take the register</ButtonLink>
                    </div>
                  )}
                </div>
              </Card>
            ))}

            <Card title="Today" flush>
              <div className="divide-y divide-line">
                <Row to="/register" status={d.absence_notes_waiting ? 'orange' : null}
                  title={d.absence_notes_waiting === 0 ? 'No absence notes to review' : d.absence_notes_waiting === 1 ? '1 absence note to review' : `${d.absence_notes_waiting} absence notes to review`} />
                <Row to="/messages"
                  title={d.unread === 0 ? 'No unread messages' : d.unread === 1 ? '1 unread message' : `${d.unread} unread messages`} />
              </div>
            </Card>

            <Card title="Your lessons today" action={<Link to="/timetable" className="inline-flex min-h-11 items-center font-semibold text-ink no-underline">Timetable</Link>} flush>
              {d.lessons.length === 0 ? (
                <EmptyRow>No lessons today.</EmptyRow>
              ) : (
                <ol className="divide-y divide-line">
                  {d.lessons.map((l) => (
                    <li key={`${l.starts_at}-${l.class_id}`}>
                      <LessonRow time={formatTime(l.starts_at)} subject={l.subject} hue={subjectHue(l.subject)}
                        meta={[l.class, l.room].filter(Boolean).join(' · ')}
                        now={d.today === todayJm() && isNowJm(l.starts_at, l.ends_at)} />
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>
        )}
      </Loadable>
    </>
  );
}
