// School admin (V12 makeover): the greeting, one hero number (who is here
// today), then plain groups: attendance, what is waiting (only things that
// need doing are listed) and broadcasts, with the emergency broadcast row.
import { ChevronRight, Megaphone, Siren } from 'lucide-react';
import { Link } from 'react-router';
import { Alert, ButtonLink, Card, Loadable } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { GreetingCard } from './GreetingCard';
import { EmptyRow, Row } from './rows';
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
      <Loadable state={state} lines={6}>
        {(d) => {
          const marked = d.present + d.late + d.absent + d.excused;
          const rate = marked ? ((d.present + d.late) / marked) * 100 : null;
          const missing = d.classes_without_register;
          // Only what is waiting is listed; "none" rows are left out (no noise).
          const waiting = [
            { to: '/register', n: missing.length, text: count(missing.length, 'register not taken', 'registers not taken', ''), detail: missing.map((c) => c.name).join(', ') },
            { to: '/attendance', n: d.absence_notes_waiting, text: count(d.absence_notes_waiting, 'absence note to review', 'absence notes to review', '') },
            { to: '/alerts', n: d.reported_messages, text: count(d.reported_messages, 'reported message', 'reported messages', '') },
            { to: '/alerts', n: d.data_requests_open, text: count(d.data_requests_open, 'data request open', 'data requests open', ''),
              detail: d.data_request_next_due ? `Next due ${formatDay(d.data_request_next_due)}` : undefined },
            { to: '/alerts', n: d.incidents_open, text: count(d.incidents_open, 'incident open', 'incidents open', '') },
          ].filter((w) => w.n > 0);
          return (
            <div className="space-y-8">
              {d.open_sos > 0 && (
                <Alert tone="error" title={`Bus SOS: ${d.open_sos} open`} action={<ButtonLink to="/alerts" variant="danger" icon={Siren}>Open now</ButtonLink>}>
                  A driver has pressed SOS. Respond straight away.
                </Alert>
              )}

              <section aria-labelledby="here-h" className="px-4 text-center">
                <h2 id="here-h" className="text-caption font-semibold text-ink-600">Here today</h2>
                <p className="text-[2.75rem] font-bold leading-tight tracking-tight tabular-nums">{rate === null ? '–' : formatPercent(rate)}</p>
                <p className="text-meta text-ink-600">{marked ? `${d.present + d.late} of ${marked} marked` : 'No registers yet'}</p>
              </section>

              <Card title="Attendance" flush>
                <div className="divide-y divide-line">
                  <Row to="/attendance" title="Absent" trailing={<span className={`text-row font-semibold tabular-nums ${d.absent ? 'text-danger' : ''}`}>{d.absent}</span>} />
                  <Row to="/attendance" title="Late" trailing={<span className={`text-row font-semibold tabular-nums ${d.late ? 'text-warn' : ''}`}>{d.late}</span>} />
                  <Row to="/register" title="Registers taken" detail={missing.length ? `Not yet: ${missing.map((c) => c.name).join(', ')}` : undefined}
                    trailing={<span className={`text-row font-semibold tabular-nums ${d.registers_taken < d.classes ? 'text-warn' : 'text-good'}`}>{d.registers_taken} of {d.classes}</span>} />
                </div>
              </Card>

              <Card title="Waiting for you" flush>
                {waiting.length === 0 ? (
                  <EmptyRow>Nothing waiting.</EmptyRow>
                ) : (
                  <div className="divide-y divide-line">
                    {waiting.map((w) => <Row key={w.text} to={w.to} status="orange" title={w.text} detail={w.detail || undefined} />)}
                  </div>
                )}
              </Card>

              <Card title="Broadcasts" flush>
                <div className="divide-y divide-line">
                  <Link to="/alerts/broadcast" className="flex min-h-14 items-center gap-3 py-2.5 font-semibold text-danger no-underline hover:no-underline">
                    <Megaphone aria-hidden="true" className="size-5 shrink-0" />
                    <span className="flex-1 text-row">Emergency broadcast</span>
                    <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-500" />
                  </Link>
                  {d.last_broadcast ? (
                    <Row to="/alerts" title={d.last_broadcast.title} detail={`Last sent ${relativeTime(d.last_broadcast.sent_at)}`} />
                  ) : (
                    <EmptyRow>No broadcasts sent yet. {d.students} students on roll.</EmptyRow>
                  )}
                </div>
              </Card>
            </div>
          );
        }}
      </Loadable>
    </>
  );
}
