// School admin: the compact greeting card, the emergency broadcast button,
// attendance across the school, then a "Today" list of everything waiting.
import { Bell, Megaphone, Siren } from 'lucide-react';
import { Link } from 'react-router';
import { Alert, Badge, ButtonLink, Card, ListRow, Loadable, Stat } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { GreetingCard } from './GreetingCard';
import { formatDay, formatPercent, relativeTime } from '../../lib/format';
import { useRpc } from '../../lib/useRpc';

interface AdminToday {
  today: string;
  students: number;
  classes: number;
  registers_taken: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
  classes_without_register: { id: string; name: string }[];
  open_sos: number;
  reported_messages: number;
  absence_notes_waiting: number;
  data_requests_open: number;
  data_request_next_due: string | null;
  incidents_open: number;
  last_broadcast: { id: string; title: string; sent_at: string } | null;
}

function TodayRow({ dot, to, children, detail }: { dot: string; to: string; children: React.ReactNode; detail?: string }) {
  return (
    <Link to={to} className="flex min-h-12 items-center gap-3 py-3 text-ink no-underline hover:no-underline">
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dot}`} />
      <span className="min-w-0 flex-1">
        {children}
        {detail && <span className="block text-caption text-ink-600">{detail}</span>}
      </span>
    </Link>
  );
}

function count(n: number, one: string, many: string, none: string) {
  return n === 0 ? none : n === 1 ? `1 ${one}` : `${n} ${many}`;
}

export function AdminHome({ school }: { school: string | null }) {
  const { ctx } = useAuth();
  const state = useRpc<AdminToday>(school ? 'home_admin' : null, { p_school: school });
  const d0 = state.data;
  const needs = d0
    ? [d0.open_sos, d0.reported_messages, d0.absence_notes_waiting, d0.data_requests_open, d0.incidents_open, d0.classes_without_register.length].filter((n) => n > 0).length
    : null;
  return (
    <>
      <GreetingCard name={ctx?.profile?.first_name ?? ''} dateLine={d0 ? formatDay(d0.today) : undefined} needs={needs} />
      <div className="mb-4">
        <ButtonLink to="/alerts/broadcast" variant="danger" icon={Megaphone}>Emergency broadcast</ButtonLink>
      </div>
      <Loadable state={state} lines={6}>
        {(d) => {
          const marked = d.present + d.late + d.absent + d.excused;
          const rate = marked ? ((d.present + d.late) / marked) * 100 : null;
          return (
            <div className="space-y-6">
              {d.open_sos > 0 && (
                <Alert tone="error" title={`Bus SOS: ${d.open_sos} open`} action={<ButtonLink to="/alerts" variant="danger" icon={Siren}>Open now</ButtonLink>}>
                  A driver has pressed SOS. Respond straight away.
                </Alert>
              )}

              <section aria-labelledby="today-h">
                <h2 id="today-h" className="mb-2 px-1 text-title-sm font-bold">Today</h2>
                <div className="sh-card divide-y divide-line rounded-card border border-transparent bg-white px-4 shadow-card">
                  <TodayRow to="/alerts" dot={d.open_sos ? 'bg-dot-red' : 'bg-dot-green'}>{count(d.open_sos, 'bus SOS open', 'bus SOS open', 'No bus SOS')}</TodayRow>
                  <TodayRow to="/register" dot={d.classes_without_register.length ? 'bg-dot-orange' : 'bg-dot-green'}
                    detail={d.classes_without_register.length ? d.classes_without_register.map((c) => c.name).join(', ') : undefined}>
                    {count(d.classes_without_register.length, 'register not taken', 'registers not taken', 'Every register taken')}
                  </TodayRow>
                  <TodayRow to="/attendance" dot={d.absence_notes_waiting ? 'bg-dot-orange' : 'bg-dot-green'}>{count(d.absence_notes_waiting, 'absence note to review', 'absence notes to review', 'No absence notes to review')}</TodayRow>
                  <TodayRow to="/alerts" dot={d.reported_messages ? 'bg-dot-orange' : 'bg-dot-green'}>{count(d.reported_messages, 'reported message', 'reported messages', 'No reported messages')}</TodayRow>
                  <TodayRow to="/alerts" dot={d.data_requests_open ? 'bg-dot-orange' : 'bg-dot-green'}
                    detail={d.data_request_next_due ? `Next due ${formatDay(d.data_request_next_due)}` : undefined}>
                    {count(d.data_requests_open, 'data request open', 'data requests open', 'No data requests open')}
                  </TodayRow>
                  <TodayRow to="/alerts" dot={d.incidents_open ? 'bg-dot-orange' : 'bg-dot-green'}>{count(d.incidents_open, 'incident open', 'incidents open', 'No incidents open')}</TodayRow>
                </div>
              </section>

              <section aria-labelledby="att-h">
                <h2 id="att-h" className="mb-2 px-1 text-title-sm font-bold">Attendance</h2>
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <Stat label="Here today" value={rate === null ? '–' : formatPercent(rate)} detail={marked ? `${d.present + d.late} of ${marked} marked` : 'No registers yet'} />
                  <Stat label="Absent" value={d.absent} tone={d.absent ? 'warn' : undefined} />
                  <Stat label="Late" value={d.late} />
                  <Stat label="Registers taken" value={`${d.registers_taken} of ${d.classes}`} tone={d.registers_taken < d.classes ? 'warn' : 'ok'} />
                </div>
                {d.classes_without_register.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2 px-1" aria-label="Classes without a register">
                    {d.classes_without_register.map((c) => (
                      <li key={c.id}><Badge kind="warning">{c.name}</Badge></li>
                    ))}
                  </ul>
                )}
              </section>

              <Card title="Last broadcast">
                {d.last_broadcast ? (
                  <ListRow icon={Bell} title={d.last_broadcast.title} detail={relativeTime(d.last_broadcast.sent_at)} to="/alerts" />
                ) : (
                  <p className="text-ink-600">No broadcasts sent yet. {d.students} students on roll.</p>
                )}
              </Card>
            </div>
          );
        }}
      </Loadable>
    </>
  );
}
