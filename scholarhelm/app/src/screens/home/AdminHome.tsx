// School admin: attendance across the school and everything waiting.
import { Bell, ClipboardList, FileText, Flag, Megaphone, ShieldQuestion, Siren, TriangleAlert } from 'lucide-react';
import { Alert, Badge, ButtonLink, Card, ListRow, Loadable, PageHeader, Stat } from '../../design';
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

export function AdminHome({ school }: { school: string | null }) {
  const state = useRpc<AdminToday>(school ? 'home_admin' : null, { p_school: school });
  return (
    <>
      <PageHeader
        title="Today"
        subtitle={state.data ? formatDay(state.data.today) : undefined}
        action={<ButtonLink to="/alerts/broadcast" variant="danger" icon={Megaphone}>Emergency broadcast</ButtonLink>}
      />
      <Loadable state={state} lines={6}>
        {(d) => {
          const marked = d.present + d.late + d.absent + d.excused;
          const rate = marked ? ((d.present + d.late) / marked) * 100 : null;
          return (
            <div className="space-y-4">
              {d.open_sos > 0 && (
                <Alert tone="error" title={`Bus SOS: ${d.open_sos} open`} action={<ButtonLink to="/alerts" variant="danger" icon={Siren}>Open now</ButtonLink>}>
                  A driver has pressed SOS. Respond straight away.
                </Alert>
              )}
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <Stat label="Here today" value={formatPercent(rate)} detail={marked ? `${d.present + d.late} of ${marked} marked` : 'No registers yet'} />
                <Stat label="Absent" value={d.absent} tone={d.absent ? 'warn' : undefined} />
                <Stat label="Late" value={d.late} />
                <Stat label="Registers taken" value={`${d.registers_taken} of ${d.classes}`} tone={d.registers_taken < d.classes ? 'warn' : 'ok'} />
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <Card title="Registers not taken">
                  {d.classes_without_register.length === 0 ? (
                    <p>Every class has a register for today.</p>
                  ) : (
                    <ul className="flex flex-wrap gap-2" aria-label="Classes without a register">
                      {d.classes_without_register.map((c) => (
                        <li key={c.id}><Badge kind="warning">{c.name}</Badge></li>
                      ))}
                    </ul>
                  )}
                </Card>
                <Card title="Waiting for you">
                  <div className="divide-y divide-line">
                    <ListRow to="/alerts" icon={TriangleAlert} title="Bus SOS open" trailing={<Badge kind={d.open_sos ? 'absent' : 'neutral'}>{d.open_sos}</Badge>} />
                    <ListRow to="/alerts" icon={Flag} title="Reported messages" trailing={<Badge kind={d.reported_messages ? 'pending' : 'neutral'}>{d.reported_messages}</Badge>} />
                    <ListRow to="/attendance" icon={FileText} title="Absence notes" trailing={<Badge kind={d.absence_notes_waiting ? 'pending' : 'neutral'}>{d.absence_notes_waiting}</Badge>} />
                    <ListRow to="/alerts" icon={ShieldQuestion} title="Data requests"
                      detail={d.data_request_next_due ? `Next due ${formatDay(d.data_request_next_due)}` : undefined}
                      trailing={<Badge kind={d.data_requests_open ? 'pending' : 'neutral'}>{d.data_requests_open}</Badge>} />
                    <ListRow to="/alerts" icon={ClipboardList} title="Incidents open" trailing={<Badge kind={d.incidents_open ? 'pending' : 'neutral'}>{d.incidents_open}</Badge>} />
                  </div>
                </Card>
              </div>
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
