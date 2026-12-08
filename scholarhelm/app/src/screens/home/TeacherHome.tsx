// Teacher: form class register first, then today's lessons.
import { ClipboardCheck, CalendarX, FileText, MessageSquare } from 'lucide-react';
import { Badge, ButtonLink, Card, EmptyState, ListRow, Loadable, PageHeader } from '../../design/v2';
import { useAuth } from '../../auth/AuthProvider';
import { formatDateLong, formatTime, greeting } from '../../lib/format';
import { useRpc } from '../../lib/useRpc';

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
  return (
    <>
      <PageHeader title={`${greeting()}, ${ctx?.profile?.first_name ?? ''}`} subtitle={state.data ? formatDateLong(state.data.today) : undefined} />
      <Loadable state={state}>
        {(d) => (
          <div className="grid gap-4 lg:grid-cols-2">
            {d.form_classes.map((c) => (
              <Card key={c.id} title={`Form class ${c.name}`} action={<span className="text-sec text-fg-2">{c.pupils} pupils</span>}>
                {c.register ? (
                  <div className="space-y-4">
                    <Badge kind="approved">Register taken</Badge>
                    <p>{c.register.absent} absent, {c.register.late} late.</p>
                    <ButtonLink to={`/register/${c.id}`} variant="secondary" icon={ClipboardCheck}>Change the register</ButtonLink>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <Badge kind="warning">Not taken yet</Badge>
                    <ButtonLink to={`/register/${c.id}`} full icon={ClipboardCheck}>Take the register</ButtonLink>
                  </div>
                )}
              </Card>
            ))}
            <Card title="Your lessons today">
              {d.lessons.length === 0 ? (
                <EmptyState icon={CalendarX} title="No lessons today" />
              ) : (
                <ol className="divide-y divide-rule">
                  {d.lessons.map((l) => (
                    <li key={`${l.starts_at}-${l.class_id}`} className="flex items-center gap-4 py-4">
                      <span className="w-20 shrink-0 font-semibold tabular-nums">{formatTime(l.starts_at)}</span>
                      <span className="flex-1">{l.subject} · {l.class}</span>
                      {l.room && <span className="text-sec text-fg-2">{l.room}</span>}
                    </li>
                  ))}
                </ol>
              )}
            </Card>
            <Card title="Waiting for you">
              <div className="divide-y divide-rule">
                <ListRow to="/register" icon={FileText} title="Absence notes to review" trailing={<span className="font-semibold text-ink-900 tabular-nums">{d.absence_notes_waiting}</span>} />
                <ListRow to="/messages" icon={MessageSquare} title="Unread messages" trailing={<span className="font-semibold text-ink-900 tabular-nums">{d.unread}</span>} />
              </div>
            </Card>
          </div>
        )}
      </Loadable>
    </>
  );
}
