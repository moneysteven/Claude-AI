// Parent or guardian: each child at a glance, then alerts from the school.
import { useState } from 'react';
import { Link } from 'react-router';
import { Bell, Bus, ClipboardCheck, ShieldAlert, UserRound } from 'lucide-react';
import { Alert, Badge, Button, ButtonLink, Card, EmptyState, ListRow, Loadable, PageHeader, type BadgeKind } from '../../design/v2';
import { useAuth } from '../../auth/AuthProvider';
import { formatDateLong, formatPercent, greeting, relativeTime } from '../../lib/format';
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

/** One compact status row per child: name, today, this term, the bus. */
function ChildRow({ child, fallbackAlert }: { child: Child; fallbackAlert: number | null }) {
  const alertAt = child.alert_percent ?? fallbackAlert;
  const low = alertAt != null && child.attendance_rate != null && child.attendance_rate < alertAt;
  return (
    <article aria-labelledby={`child-${child.id}`} className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 id={`child-${child.id}`} className="text-intro font-semibold text-ink-900">{child.first_name} {child.last_name}</h3>
        {child.class && <span className="text-sec text-fg-2">{child.class}</span>}
      </div>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        <dt className="text-fg-2">Today</dt>
        <dd>
          {child.attendance_today ? (
            <Badge kind={child.attendance_today.status as BadgeKind}>
              {MARK_TEXT[child.attendance_today.status]}
              {child.attendance_today.minutes_late ? `, ${child.attendance_today.minutes_late} min` : ''}
            </Badge>
          ) : (
            <span className="text-fg-2">Register not taken yet</span>
          )}
        </dd>
        <dt className="text-fg-2">This term</dt>
        <dd>
          <span className={`font-semibold tabular-nums ${low ? 'text-error' : 'text-ink-900'}`}>{formatPercent(child.attendance_rate)}</span>
          {low && (
            <span className="block text-sec text-error">
              Below the school's {formatPercent(alertAt)} target. <Link to="/attendance">See the days missed</Link>.
            </span>
          )}
        </dd>
        {child.bus && (
          <>
            <dt className="text-fg-2">Bus</dt>
            <dd>{child.bus.route} · {busLine(child.bus)}</dd>
          </>
        )}
      </dl>
      {!child.consent_given && (
        <div className="mt-4">
          <Alert tone="warning" title={`Consent needed for ${child.first_name}`} action={<ButtonLink to="/privacy" variant="secondary" icon={ShieldAlert}>Review and decide</ButtonLink>}>
            The school needs your decision on how {child.first_name}'s information is used.
          </Alert>
        </div>
      )}
    </article>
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
      <PageHeader title={`${greeting()}, ${ctx?.profile?.first_name ?? ''}`} subtitle={state.data ? formatDateLong(state.data.today) : undefined} />
      <Loadable state={state}>
        {(d) => (
          <div className="space-y-4">
            {d.children.length === 0 ? (
              <EmptyState icon={UserRound} title="No children linked yet">
                The school links your children to your account. If one is missing, contact the school office.
              </EmptyState>
            ) : (
              <Card title={d.children.length === 1 ? 'Your child' : 'Your children'}>
                <div className="divide-y divide-rule">
                  {d.children.map((c) => (
                    <ChildRow key={c.id} child={c} fallbackAlert={active?.settings?.attendance_alert_percent ?? null} />
                  ))}
                </div>
              </Card>
            )}
            <Card
              title="Alerts from the school"
              action={d.unread > 0 ? <Button variant="ghost" busy={busy} onClick={markAllRead}>Mark all read</Button> : undefined}
            >
              {d.alerts.length === 0 ? (
                <EmptyState icon={Bell} title="No alerts">You will see absences, bus updates and school notices here.</EmptyState>
              ) : (
                <div className="divide-y divide-rule">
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
