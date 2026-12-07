// Parent or guardian: each child at a glance, then alerts from the school.
import { useState } from 'react';
import { Link } from 'react-router';
import { Bell, Bus, ClipboardCheck, ShieldAlert, UserRound } from 'lucide-react';
import { Alert, Badge, Button, ButtonLink, Card, EmptyState, ListRow, Loadable, PageHeader, type BadgeKind } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatPercent, greeting, relativeTime } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';

type Mark = 'present' | 'late' | 'absent' | 'excused';

export interface Child {
  id: string;
  first_name: string;
  last_name: string;
  class: string | null;
  school: string;
  attendance_today: { status: Mark; minutes_late: number | null } | null;
  attendance_rate: number | null;
  alert_percent: number | null;
  consent_given: boolean;
  bus: { route: string; stop: string; trip_status: string | null; last_event: { event: string; at: string } | null; delay_minutes: number | null } | null;
}

interface FamilyToday {
  today: string;
  unread: number;
  children: Child[];
  alerts: { id: string; kind: string; title: string; body: string | null; link: string | null; read: boolean; created_at: string }[];
}

const MARK_TEXT: Record<Mark, string> = { present: 'Present', late: 'Late', absent: 'Absent', excused: 'Excused' };

export function busLine(bus: NonNullable<Child['bus']>): string {
  const ev = bus.last_event?.event ?? null;
  if (bus.trip_status === 'active') {
    if (ev === 'boarded') return 'On the bus now';
    if (ev === 'dropped_off') return 'Dropped off';
    if (ev === 'not_at_stop') return 'Was not at the stop';
    return bus.delay_minutes ? `Bus on the way, about ${bus.delay_minutes} min late` : 'Bus is on the way';
  }
  if (bus.trip_status === 'completed') return ev === 'dropped_off' ? 'Dropped off' : 'Route finished';
  if (bus.trip_status === 'cancelled') return 'Route cancelled today';
  return `Stop: ${bus.stop}`;
}

function ChildCard({ child, fallbackAlert }: { child: Child; fallbackAlert: number | null }) {
  const alertAt = child.alert_percent ?? fallbackAlert;
  const low = alertAt != null && child.attendance_rate != null && child.attendance_rate < alertAt;
  return (
    <Card as="article" title={`${child.first_name} ${child.last_name}`} action={child.class ? <span className="text-caption text-ink-600">{child.class}</span> : undefined}>
      <dl className="grid grid-cols-2 gap-4">
        <div>
          <dt className="text-caption text-ink-600">Today</dt>
          <dd className="mt-1">
            {child.attendance_today ? (
              <Badge kind={child.attendance_today.status as BadgeKind}>
                {MARK_TEXT[child.attendance_today.status]}
                {child.attendance_today.minutes_late ? `, ${child.attendance_today.minutes_late} min` : ''}
              </Badge>
            ) : (
              <span className="text-ink-600">Register not taken yet</span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-caption text-ink-600">Attendance this term</dt>
          <dd className={`mt-1 text-title-sm font-bold ${low ? 'text-danger' : ''}`}>{formatPercent(child.attendance_rate)}</dd>
        </div>
      </dl>
      {low && (
        <p className="mt-3 text-danger">
          Below the school's {formatPercent(alertAt)} target. <Link to="/attendance">See the days missed</Link>.
        </p>
      )}
      {child.bus && (
        <p className="mt-3 flex items-center gap-2 text-ink-600">
          <Bus aria-hidden="true" className="size-5" /> {child.bus.route}: {busLine(child.bus)}
        </p>
      )}
      {!child.consent_given && (
        <div className="mt-4">
          <Alert tone="warning" title={`Consent needed for ${child.first_name}`} action={<ButtonLink to="/privacy" variant="secondary" icon={ShieldAlert}>Review and decide</ButtonLink>}>
            The school needs your decision on how {child.first_name}'s information is used.
          </Alert>
        </div>
      )}
    </Card>
  );
}

export function FamilyHome() {
  const { ctx, active } = useAuth();
  const state = useRpc<FamilyToday>('home_family');
  const [busy, setBusy] = useState(false);

  async function markAllRead() {
    setBusy(true);
    await supabase.rpc('mark_notifications_read', { p_ids: null });
    setBusy(false);
    state.reload();
  }

  return (
    <>
      <PageHeader title={`${greeting()}, ${ctx?.profile?.first_name ?? ''}`} subtitle={state.data ? formatDay(state.data.today) : undefined} />
      <Loadable state={state}>
        {(d) => (
          <div className="space-y-4">
            {d.children.length === 0 ? (
              <EmptyState icon={UserRound} title="No children linked yet">
                The school links your children to your account. If one is missing, contact the school office.
              </EmptyState>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {d.children.map((c) => (
                  <ChildCard key={c.id} child={c} fallbackAlert={active?.settings?.attendance_alert_percent ?? null} />
                ))}
              </div>
            )}
            <Card
              title="Alerts from the school"
              action={d.unread > 0 ? <Button variant="ghost" busy={busy} onClick={markAllRead}>Mark all read</Button> : undefined}
            >
              {d.alerts.length === 0 ? (
                <EmptyState icon={Bell} title="No alerts">You will see absences, bus updates and school notices here.</EmptyState>
              ) : (
                <div className="divide-y divide-line">
                  {d.alerts.map((a) => (
                    <ListRow
                      key={a.id}
                      to={a.link ?? '/notifications'}
                      icon={a.kind.startsWith('attendance') ? ClipboardCheck : a.kind.startsWith('bus') ? Bus : Bell}
                      title={a.title}
                      detail={`${a.body ? `${a.body} · ` : ''}${relativeTime(a.created_at)}`}
                      trailing={a.read ? undefined : <Badge kind="pending">New</Badge>}
                    />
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
