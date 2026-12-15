// Parent or guardian home (V12 makeover): the greeting, then three plain
// groups of rows: "Today" (each child's register and anything to decide),
// "Your children" (attendance this term) and alerts from the school.
// The bus is not shown here: there is no live bus until the schools fit
// GPS trackers (busLine is kept for when they do).
import { useState } from 'react';
import { UserRound } from 'lucide-react';
import { Badge, Card, EmptyState, Loadable, type BadgeKind } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatPercent, relativeTime } from '../../lib/format';
import { GreetingCard } from './GreetingCard';
import { EmptyRow, Row, type Status } from './rows';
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
  return `Bus: ${bus.route}`;
}

const STATUS: Record<Mark, Status> = { present: 'green', late: 'orange', absent: 'red', excused: null };

function isLow(child: Child, fallbackAlert: number | null): { low: boolean; alertAt: number | null } {
  const alertAt = child.alert_percent ?? fallbackAlert;
  return { low: alertAt != null && child.attendance_rate != null && child.attendance_rate < alertAt, alertAt };
}

function todayText(c: Child): string {
  const m = c.attendance_today;
  if (!m) return 'Register not taken yet';
  return `${MARK_TEXT[m.status]} today${m.minutes_late ? `, ${m.minutes_late} min` : ''}`;
}

export function FamilyHome() {
  const { ctx, active } = useAuth();
  const state = useRpc<FamilyToday>('home_family');
  const [busy, setBusy] = useState(false);
  const fallback = active?.settings?.attendance_alert_percent ?? null;

  async function markAllRead() {
    setBusy(true);
    await supabase.rpc('mark_notifications_read', { p_ids: null });
    setBusy(false);
    state.reload();
  }

  const d = state.data;
  const consent = d?.children.filter((c) => !c.consent_given) ?? [];
  const low = d?.children.filter((c) => isLow(c, fallback).low) ?? [];
  const needs = d ? consent.length + low.length + (d.unread > 0 ? 1 : 0) : null;

  return (
    <>
      <GreetingCard name={ctx?.profile?.first_name ?? ''} dateLine={d ? formatDay(d.today) : undefined} needs={needs} />
      <Loadable state={state}>
        {(d) => (
          <div className="space-y-8">
            {d.children.length === 0 ? (
              <Card>
                <EmptyState icon={UserRound} title="No children linked yet">
                  The school links your children to your account. If one is missing, contact the school office.
                </EmptyState>
              </Card>
            ) : (
              <Card title="Today" flush>
                <div className="divide-y divide-line">
                  {d.children.map((c) => {
                    const m = c.attendance_today;
                    return (
                      <Row key={`t-${c.id}`} status={m ? STATUS[m.status] : null} title={c.first_name} detail={todayText(c)}
                        trailing={m ? <Badge kind={m.status as BadgeKind}>{MARK_TEXT[m.status]}</Badge> : undefined} />
                    );
                  })}
                  {consent.map((c) => (
                    <Row key={`c-${c.id}`} to="/privacy" status="orange" title={`Consent needed for ${c.first_name}`}
                      detail={`Decide how ${c.first_name}'s information is used`} />
                  ))}
                </div>
              </Card>
            )}

            {d.children.length > 0 && (
              <Card title={d.children.length === 1 ? 'Your child' : 'Your children'} flush>
                <div className="divide-y divide-line">
                  {d.children.map((c) => {
                    const { low, alertAt } = isLow(c, fallback);
                    return (
                      <Row key={c.id} to="/attendance" status={low ? 'red' : null}
                        title={`${c.first_name} ${c.last_name}`}
                        detail={`${c.class ? `${c.class} · ` : ''}Attendance this term${low ? `, below the ${formatPercent(alertAt)} target` : ''}`}
                        trailing={<span className={`text-row font-semibold tabular-nums ${low ? 'text-danger' : 'text-ink'}`}>{formatPercent(c.attendance_rate)}</span>} />
                    );
                  })}
                </div>
              </Card>
            )}

            <Card title="Alerts from the school" flush
              action={d.unread > 0 ? (
                <button type="button" className="inline-flex min-h-11 items-center font-semibold text-ink disabled:opacity-60" disabled={busy} onClick={markAllRead}>Mark all read</button>
              ) : undefined}>
              {d.alerts.length === 0 ? (
                <EmptyRow>No alerts. Absences and school notices show here.</EmptyRow>
              ) : (
                <div className="divide-y divide-line">
                  {d.alerts.map((a) => (
                    <Row key={a.id} to={a.link ?? '/notifications'} title={a.title}
                      detail={`${a.body ? `${a.body} · ` : ''}${relativeTime(a.created_at)}`}
                      trailing={a.read ? undefined : <span className="size-2 shrink-0 rounded-full bg-helm" role="img" aria-label="New" />} />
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
