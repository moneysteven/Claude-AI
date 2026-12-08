// Teacher home, in the original demo's layout: the compact greeting card,
// the form class register first (the main job of the morning), then
// "Today" (what is waiting), then today's lessons.
import { ClipboardCheck, CalendarX } from 'lucide-react';
import { Link } from 'react-router';
import { Badge, ButtonLink, Card, EmptyState, Loadable } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatTime } from '../../lib/format';
import { useRpc } from '../../lib/useRpc';
import { GreetingCard } from './GreetingCard';

interface TeacherToday {
  today: string;
  unread: number;
  absence_notes_waiting: number;
  form_classes: { id: string; name: string; pupils: number; register: { taken_at: string; version: number; absent: number; late: number } | null }[];
  lessons: { starts_at: string; ends_at: string; room: string | null; subject: string; class: string; class_id: string }[];
}

function TodayRow({ dot, to, children }: { dot: string; to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="flex min-h-12 items-center gap-3 py-3 text-ink no-underline hover:no-underline">
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dot}`} />
      <span className="min-w-0 flex-1">{children}</span>
    </Link>
  );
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
          <div className="space-y-6">
            {d.form_classes.length > 0 && (
              <div className="grid gap-4 lg:grid-cols-2">
                {d.form_classes.map((c) => (
                  <Card key={c.id} title={`Form class ${c.name}`} action={<span className="text-caption text-ink-600">{c.pupils} pupils</span>}>
                    {c.register ? (
                      <div className="space-y-3">
                        <Badge kind="approved">Register taken</Badge>
                        <p>{c.register.absent} absent, {c.register.late} late.</p>
                        <ButtonLink to={`/register/${c.id}`} variant="secondary" icon={ClipboardCheck}>Change the register</ButtonLink>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <Badge kind="warning">Not taken yet</Badge>
                        <ButtonLink to={`/register/${c.id}`} full icon={ClipboardCheck}>Take the register</ButtonLink>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            )}

            <section aria-labelledby="today-h">
              <h2 id="today-h" className="mb-2 px-1 text-title-sm font-bold">Today</h2>
              <div className="sh-card divide-y divide-line rounded-card border border-transparent bg-white px-4 shadow-card">
                <TodayRow to="/register" dot={d.absence_notes_waiting ? 'bg-dot-orange' : 'bg-dot-green'}>
                  {d.absence_notes_waiting === 0 ? 'No absence notes to review' : d.absence_notes_waiting === 1 ? '1 absence note to review' : `${d.absence_notes_waiting} absence notes to review`}
                </TodayRow>
                <TodayRow to="/messages" dot={d.unread ? 'bg-tint' : 'bg-dot-green'}>
                  {d.unread === 0 ? 'No unread messages' : d.unread === 1 ? '1 unread message' : `${d.unread} unread messages`}
                </TodayRow>
              </div>
            </section>

            <Card title="Your lessons today">
              {d.lessons.length === 0 ? (
                <EmptyState icon={CalendarX} title="No lessons today" />
              ) : (
                <ol className="divide-y divide-line">
                  {d.lessons.map((l) => (
                    <li key={`${l.starts_at}-${l.class_id}`} className="flex items-center gap-4 py-3">
                      <span className="w-20 shrink-0 font-semibold tabular-nums">{formatTime(l.starts_at)}</span>
                      <span className="min-w-0 flex-1">{l.subject} · {l.class}</span>
                      {l.room && <span className="text-caption text-ink-600">{l.room}</span>}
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
