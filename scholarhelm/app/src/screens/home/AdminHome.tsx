// School admin: attendance across the school and everything waiting.
import { Bell, ClipboardList, FileText, Flag, Megaphone, ShieldQuestion, Siren, TriangleAlert } from 'lucide-react';
import { Alert, ButtonLink, Card, FigureList, ListRow, Loadable, PageHeader } from '../../design/v2';
import { formatDate, formatDateLong, formatPercent, relativeTime } from '../../lib/format';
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

/** A count as a plain tabular figure; red only when it is urgent and above zero. */
function Count({ n, urgent = false }: { n: number; urgent?: boolean }) {
  return <span className={`font-semibold tabular-nums ${urgent && n > 0 ? 'text-error' : 'text-ink-900'}`}>{n}</span>;
}

export function AdminHome({ school }: { school: string | null }) {
  const state = useRpc<AdminToday>(school ? 'home_admin' : null, { p_school: school });
  return (
    <>
      <PageHeader
        title="Today"
        subtitle={state.data ? formatDateLong(state.data.today) : undefined}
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
              <div className="grid gap-4 lg:grid-cols-2">
                <Card title="Attendance today">
                  <FigureList label="Attendance today" figures={[
                    { label: 'Here today', value: formatPercent(rate), note: marked ? `${d.present + d.late} of ${marked} marked` : 'No registers yet' },
                    { label: 'Present', value: d.present },
                    { label: 'Late', value: d.late },
                    { label: 'Absent', value: d.absent },
                    { label: 'Excused', value: d.excused },
                    { label: 'Registers taken', value: `${d.registers_taken} of ${d.classes}` },
                  ]} />
                  <h3 className="mt-6 font-semibold text-ink-900">Registers not taken</h3>
                  {d.classes_without_register.length === 0 ? (
                    <p className="mt-1 text-fg-2">Every class has a register for today.</p>
                  ) : (
                    <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1" aria-label="Classes without a register">
                      {d.classes_without_register.map((c) => (
                        <li key={c.id} className="tabular-nums">{c.name}</li>
                      ))}
                    </ul>
                  )}
                </Card>
                <Card title="Waiting for you">
                  <div className="divide-y divide-rule">
                    <ListRow to="/alerts" icon={TriangleAlert} title="Bus SOS open" trailing={<Count n={d.open_sos} urgent />} />
                    <ListRow to="/alerts" icon={Flag} title="Reported messages" trailing={<Count n={d.reported_messages} />} />
                    <ListRow to="/attendance" icon={FileText} title="Absence notes" trailing={<Count n={d.absence_notes_waiting} />} />
                    <ListRow to="/alerts" icon={ShieldQuestion} title="Data requests"
                      detail={d.data_request_next_due ? `Next due ${formatDate(d.data_request_next_due)}` : undefined}
                      trailing={<Count n={d.data_requests_open} />} />
                    <ListRow to="/alerts" icon={ClipboardList} title="Incidents open" trailing={<Count n={d.incidents_open} />} />
                  </div>
                </Card>
              </div>
              <Card title="Last broadcast">
                {d.last_broadcast ? (
                  <ListRow icon={Bell} title={d.last_broadcast.title} detail={relativeTime(d.last_broadcast.sent_at)} to="/alerts" />
                ) : (
                  <p className="text-fg-2">No broadcasts sent yet. {d.students} students on roll.</p>
                )}
              </Card>
            </div>
          );
        }}
      </Loadable>
    </>
  );
}
