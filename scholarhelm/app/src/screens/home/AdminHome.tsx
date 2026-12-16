// School admin home, step 2b "B and C mixed" (docs/design/STEP2-MIX-BC.md):
// the greeting (C), the hero card with who is here today across the school
// (B), quick actions for Invite, Classes, Notices and Fees (B), today's
// attendance as three chunky tiles, "Needs doing" as chunky cards with
// pills (C), the early warning list with rings, and broadcasts with the
// emergency broadcast row.
import { ClipboardList, FileWarning, Flag, Megaphone, Scale, Siren, UserPlus, Users, Wallet, ShieldAlert, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { Alert, ButtonLink, Loadable } from '../../design';
import {
  EmptyIllustrated, Greeting, Hero, HeroBar, HeroButton, HeroNumber, QuickActions, Section, StatusPill, TaskCard,
} from '../../design/bold';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, greeting, relativeTime, todayJm } from '../../lib/format';
import { t, tn } from '../../lib/i18n';
import { useRpc } from '../../lib/useRpc';
import type { WarningStudent } from '../academics/EarlyWarning';
import { WarningList } from './WarningList';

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

function Tile({ label, value, tone, to }: { label: string; value: string; tone?: 'danger' | 'warn' | 'good'; to: string }) {
  // V17: the tile takes the attendance wash; a number with no status takes the area's deeper shade.
  const colour = tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn' : tone === 'good' ? 'text-good' : 'sh-area-num';
  return (
    <Link to={to} data-area="attendance" className="sh-chunky sh-area-card flex min-h-[88px] flex-col justify-between px-3.5 py-3 text-ink no-underline hover:no-underline">
      <span className="text-caption text-ink-600">{label}</span>
      <span className={`sh-display text-large tabular-nums ${colour}`}>{value}</span>
    </Link>
  );
}

export function AdminHome({ school }: { school: string | null }) {
  const { ctx, active } = useAuth();
  const state = useRpc<AdminToday>(school ? 'home_admin' : null, { p_school: school });
  const warn = useRpc<{ students: WarningStudent[]; threshold: number }>(school ? 'early_warning' : null, { p_school: school ?? '' });
  const d0 = state.data;
  return (
    <>
      <Greeting hello={greeting()} name={ctx?.profile?.first_name ?? ''} date={formatDay(d0?.today ?? todayJm())} />
      <Loadable state={state} lines={6}>
        {(d) => {
          const marked = d.present + d.late + d.absent + d.excused;
          const rate = marked ? ((d.present + d.late) / marked) * 100 : null;
          const missing = d.classes_without_register;
          const target = active?.settings?.attendance_alert_percent ?? null;
          const low = rate != null && target != null && rate < target;
          const waiting = [
            { to: '/register', n: missing.length, icon: ClipboardList, title: tn('admin.registersMissing', missing.length), detail: missing.map((c) => c.name).join(', '), pill: 'waiting' as const },
            { to: '/attendance', n: d.absence_notes_waiting, icon: FileWarning, title: tn('admin.notes', d.absence_notes_waiting), pill: 'waiting' as const },
            { to: '/alerts', n: d.reported_messages, icon: Flag, title: tn('admin.reported', d.reported_messages), pill: 'overdue' as const },
            { to: '/alerts', n: d.data_requests_open, icon: Scale, title: tn('admin.dataRequests', d.data_requests_open),
              detail: d.data_request_next_due ? t('admin.nextDue', { date: formatDay(d.data_request_next_due) }) : undefined, pill: 'waiting' as const },
            { to: '/alerts', n: d.incidents_open, icon: ShieldAlert, title: tn('admin.incidents', d.incidents_open), pill: 'waiting' as const },
          ].filter((w) => w.n > 0);
          return (
            <div className="space-y-8" data-home="">
              {d.open_sos > 0 && (
                <Alert tone="error" title={t('admin.sos', { n: d.open_sos })} action={<ButtonLink to="/alerts" variant="danger" icon={Siren}>{t('admin.openNow')}</ButtonLink>}>
                  {t('admin.sosBody')}
                </Alert>
              )}

              <div className="space-y-6">
                <Hero title={t('admin.hereToday')} label={t('admin.hereToday')} aside={t('admin.onRoll', { n: d.students })}>
                  {rate == null ? <p className="sh-display mb-1 mt-4 text-huge">{t('admin.waiting')}</p> : <HeroNumber value={Math.round(rate * 10) / 10} unit="%" />}
                  <p className={`text-subhead ${low ? 'sh-hero-red' : 'sh-hero-sub'}`}>
                    {marked ? t('admin.marked', { here: d.present + d.late, n: marked }) : t('admin.noRegisters')}
                    {' · '}{t('admin.registersOf', { taken: d.registers_taken, n: d.classes })}
                  </p>
                  <HeroBar pct={rate ?? 0} target={target} tone={low ? 'red' : 'green'} label={t('admin.hereToday')} />
                  {missing.length > 0 ? (
                    <HeroButton to="/register" icon={ClipboardList}>{tn('admin.chase', missing.length)}</HeroButton>
                  ) : (
                    <HeroButton to="/attendance" icon={Users}>{t('admin.seeAttendance')}</HeroButton>
                  )}
                </Hero>
                <QuickActions items={[
                  { to: '/people', label: t('quick.invite'), icon: UserPlus },
                  { to: '/register', label: t('quick.classes'), icon: Users },
                  { to: '/notices', label: t('quick.notices'), icon: Megaphone },
                  { to: '/fees', label: t('quick.fees'), icon: Wallet },
                ]} />
              </div>

              <Section title={t('admin.needsDoing')} count={waiting.length}>
                {waiting.length === 0 ? (
                  <EmptyIllustrated kind="caught-up" title={t('empty.caughtUp')}>{t('admin.nothingWaiting')}</EmptyIllustrated>
                ) : (
                  <div className="space-y-3">
                    {waiting.map((w) => (
                      <TaskCard key={w.title} to={w.to} icon={w.icon} title={w.title} detail={w.detail || undefined}
                        pill={<StatusPill tone={w.pill}>{w.pill === 'overdue' ? t('pill.check') : t('pill.waiting')}</StatusPill>} />
                    ))}
                  </div>
                )}
              </Section>

              <Section title={t('admin.attendanceToday')}>
                <div className="grid grid-cols-3 gap-3">
                  <Tile to="/attendance" label={t('admin.absent')} value={String(d.absent)} tone={d.absent ? 'danger' : undefined} />
                  <Tile to="/attendance" label={t('admin.late')} value={String(d.late)} tone={d.late ? 'warn' : undefined} />
                  <Tile to="/register" label={t('admin.registersTaken')} value={`${d.registers_taken}/${d.classes}`} tone={d.registers_taken < d.classes ? 'warn' : 'good'} />
                </div>
              </Section>

              {warn.data && <WarningList data={warn.data} />}

              <Section title={t('admin.broadcasts')}>
                <div className="space-y-3">
                  <Link to="/alerts/broadcast" className="sh-chunky flex min-h-[72px] items-center gap-3.5 px-4 py-3 text-danger no-underline hover:no-underline">
                    <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-danger-50"><Siren className="size-[22px]" /></span>
                    <span className="flex-1 text-row font-semibold">{t('admin.emergency')}</span>
                    <ChevronRight aria-hidden="true" className="size-5 text-ink-500" />
                  </Link>
                  {d.last_broadcast ? (
                    <TaskCard to="/alerts" icon={Megaphone} title={d.last_broadcast.title} detail={t('admin.lastSent', { when: relativeTime(d.last_broadcast.sent_at) })} />
                  ) : (
                    <p className="px-1 text-meta text-ink-600">{t('admin.noBroadcasts', { n: d.students })}</p>
                  )}
                </div>
              </Section>
            </div>
          );
        }}
      </Loadable>
    </>
  );
}
