// Parent or guardian home, laid out as in the original demo: a compact
// greeting card, then "Today" (what needs attention, with a status dot per
// child), then each child's day, then alerts from the school.
import { useState } from 'react';
import { Link } from 'react-router';
import { Bell, Bus, ClipboardCheck, ShieldAlert, TrendingDown, UserRound } from 'lucide-react';
import { Badge, Button, ButtonLink, Card, EmptyState, ListRow, Loadable, type BadgeKind } from '../../design';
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

const DOT: Record<Mark, string> = { present: 'bg-dot-green', late: 'bg-dot-orange', absent: 'bg-dot-red', excused: 'bg-ink-500' };

function isLow(child: Child, fallbackAlert: number | null): { low: boolean; alertAt: number | null } {
  const alertAt = child.alert_percent ?? fallbackAlert;
  return { low: alertAt != null && child.attendance_rate != null && child.attendance_rate < alertAt, alertAt };
}

/** One child's day: attendance this term and the bus. Today's register is in "Today" above. */
function ChildCard({ child, fallbackAlert }: { child: Child; fallbackAlert: number | null }) {
  const { low, alertAt } = isLow(child, fallbackAlert);
  return (
    <Card as="article" title={`${child.first_name} ${child.last_name}`} action={child.class ? <span className="text-caption text-ink-600">{child.class}</span> : undefined}>
      <ul className="divide-y divide-line">
        <li className="flex min-h-12 items-center gap-3 py-2">
          <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${low ? 'bg-dot-red' : 'bg-dot-green'}`} />
          <span className="flex-1">Attendance this term</span>
          <span className={`font-semibold ${low ? 'text-danger' : ''}`}>{formatPercent(child.attendance_rate)}</span>
        </li>
        {child.bus && (
          <li className="flex min-h-12 items-center gap-3 py-2">
            <Bus aria-hidden="true" className="size-5 shrink-0 text-helm" />
            <span className="flex-1">{child.bus.route}</span>
            <span className="text-right text-ink-600">{busLine(child.bus)}</span>
          </li>
        )}
      </ul>
      {low && (
        <p className="mt-2 text-caption text-danger">
          Below the school's {formatPercent(alertAt)} target. <Link to="/attendance">See the days missed</Link>.
        </p>
      )}
    </Card>
  );
}

/** The greeting card, compact: the day and date, "Good afternoon, name" and how many things need the parent. */
function Hero({ name, today, needs }: { name: string; today?: string; needs: number | null }) {
  return (
    <div className="sh-hero relative mb-6 overflow-hidden rounded-sheet px-5 pb-8 pt-4 text-white shadow-card">
      {today && <p className="text-caption font-semibold uppercase tracking-wide text-white/90">{formatDay(today)}</p>}
      <h1 id="page-title" tabIndex={-1} className="mt-1 text-title font-extrabold tracking-tight">
        {greeting()}, {name}
      </h1>
      {needs != null && (
        <p className="mt-1 text-body font-medium">
          {needs === 0 ? 'Nothing needs you right now' : needs === 1 ? '1 thing needs your attention' : `${needs} things need your attention`}
        </p>
      )}
      <svg aria-hidden="true" viewBox="0 0 400 40" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-6 w-full">
        <path d="M0 24 C70 8 120 14 190 20 C250 26 300 6 400 14 V40 H0 Z" fill="#6d9a83" />
        <path d="M0 32 C80 22 140 30 210 30 C270 30 320 22 400 28 V40 H0 Z" fill="#3f6f55" />
      </svg>
    </div>
  );
}

function todayText(c: Child): string {
  const m = c.attendance_today;
  if (!m) return `${c.first_name}: register not taken yet`;
  return `${c.first_name}: ${MARK_TEXT[m.status].toLowerCase()} today${m.minutes_late ? `, ${m.minutes_late} min` : ''}`;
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
      <Hero name={ctx?.profile?.first_name ?? ''} today={d?.today} needs={needs} />
      <Loadable state={state}>
        {(d) => (
          <div className="space-y-6">
            <section aria-labelledby="today-h">
              <h2 id="today-h" className="mb-2 px-1 text-title-sm font-bold">Today</h2>
              {d.children.length === 0 ? (
                <Card>
                  <EmptyState icon={UserRound} title="No children linked yet">
                    The school links your children to your account. If one is missing, contact the school office.
                  </EmptyState>
                </Card>
              ) : (
                <div className="sh-card divide-y divide-line rounded-card border border-transparent bg-white px-4 shadow-card">
                  {d.children.map((c) => {
                    const m = c.attendance_today;
                    return (
                      <div key={`t-${c.id}`} className="flex min-h-12 items-center gap-3 py-3">
                        <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${m ? DOT[m.status] : 'bg-ink-500'}`} />
                        <span className="min-w-0 flex-1">{todayText(c)}</span>
                        {m && <Badge kind={m.status as BadgeKind}>{MARK_TEXT[m.status]}</Badge>}
                      </div>
                    );
                  })}
                  {consent.map((c) => (
                    <div key={`c-${c.id}`} className="flex gap-3 py-3">
                      <ShieldAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warn" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">Consent needed for {c.first_name}</p>
                        <p className="text-caption text-ink-600">The school needs your decision on how {c.first_name}'s information is used.</p>
                        <ButtonLink to="/privacy" variant="secondary" className="mt-2">Review and decide</ButtonLink>
                      </div>
                    </div>
                  ))}
                  {low.map((c) => (
                    <ListRow key={`l-${c.id}`} to="/attendance" icon={TrendingDown}
                      title={`${c.first_name}'s attendance is ${formatPercent(c.attendance_rate)}`}
                      detail="Below the school's target. See the days missed." />
                  ))}
                </div>
              )}
            </section>

            {d.children.length > 0 && (
              <section aria-labelledby="kids-h">
                <h2 id="kids-h" className="mb-2 px-1 text-title-sm font-bold">{d.children.length === 1 ? `${d.children[0]?.first_name ?? ''}'s day` : "Your children's day"}</h2>
                <div className="grid gap-4 lg:grid-cols-2">
                  {d.children.map((c) => (
                    <ChildCard key={c.id} child={c} fallbackAlert={fallback} />
                  ))}
                </div>
              </section>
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
