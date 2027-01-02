// School admin home, step 2b "B and C mixed" (docs/design/STEP2-MIX-BC.md):
// the greeting (C), the hero card with who is here today across the school
// (B), quick actions for Invite, Classes, Notices and Fees (B), today's
// attendance as three chunky tiles, "Needs doing" as chunky cards with
// pills (C), the early warning list with rings, and broadcasts with the
// emergency broadcast row.
import { ClipboardList, FileWarning, Flag, Megaphone, Scale, Siren, UserPlus, Users, Wallet, ShieldAlert, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { Loadable } from '../../design';
import {
  CountUp, EmptyIllustrated, Greeting, Hero, HeroButton, HeroRate, QuickActions, Section, StatusPill, TaskCard,
} from '../../design/bold';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, greeting, relativeTime, todayJm } from '../../lib/format';
import { t, tn } from '../../lib/i18n';
import { registrationColour } from '../../lib/gradeColour';
import { useRpc } from '../../lib/useRpc';
import { isNoSchool } from '../../lib/termState';
import { useTermState } from '../../lib/useTermState';
import type { WarningStudent } from '../academics/EarlyWarning';
import { WarningList } from './WarningList';
import { NoSchoolHero } from './NoSchool';
import { PullToRefresh } from '../../design/PullToRefresh';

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

function Tile({ label, value, of, tone, reg, to }: { label: string; value: number; of?: number; tone?: 'good'; reg?: 'absent' | 'late'; to: string }) {
  // V17: the tile takes the attendance wash; a number with no status takes the area's deeper shade.
  // Checkpoint 5: Absent and Late counts take the registration colours from the one shared function.
  const r = reg ? registrationColour(reg) : null;
  // A register count still to come is a reminder, not a grade: neutral, never the Watch orange (31 Dec 2026).
  const colour = r ? '' : tone === 'good' ? 'text-good' : 'sh-area-num';
  return (
    <Link to={to} data-area="attendance" className="sh-chunky sh-area-card flex min-h-[88px] flex-col justify-between px-4 py-4 text-ink no-underline hover:no-underline">
      <span className="text-caption text-ink-600">{label}</span>
      <span className={`sh-display text-large tabular-nums ${colour}`} style={r ? { color: r.ink } : undefined} data-band={r?.band}><CountUp value={value} />{of != null && `/${of}`}</span>
    </Link>
  );
}

export function AdminHome({ school }: { school: string | null }) {
  const { ctx, active } = useAuth();
  const state = useRpc<AdminToday>(school ? 'home_admin' : null, { p_school: school });
  const warn = useRpc<{ students: WarningStudent[]; threshold: number }>(school ? 'early_warning' : null, { p_school: school ?? '' });
  // The one shared term state: on a holiday or between terms, "No school today" and no registers to
  // chase (item 2, 31 December 2026).
  const term = useTermState(school);
  const d0 = state.data;
  return (
    <>
      <PullToRefresh />
      <Greeting hello={greeting()} name={ctx?.profile?.first_name ?? ''} date={formatDay(d0?.today ?? todayJm())} />
      <Loadable state={state} lines={6} heading={t('sStates.homeTitle')}>
        {(d) => {
          const marked = d.present + d.late + d.absent + d.excused;
          const rate = marked ? ((d.present + d.late) / marked) * 100 : null;
          const off = isNoSchool(term.data);
          const missing = off ? [] : d.classes_without_register;
          const target = active?.settings?.attendance_alert_percent ?? null;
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
              <div className="space-y-6">
                {off && term.data ? (
                  <NoSchoolHero day={term.data} aside={t('admin.onRoll', { n: d.students })}>
                    <HeroButton to="/attendance" icon={Users}>{t('admin.seeAttendance')}</HeroButton>
                  </NoSchoolHero>
                ) : <Hero title={t('admin.hereToday')} label={t('admin.hereToday')} aside={t('admin.onRoll', { n: d.students })}>
                  {/* No registers yet: no bar, so no grade word (Support) on a register reminder (31 Dec 2026).
                      Part 3 (31 Dec 2026): the number and its bar count up as one. */}
                  {rate == null ? (
                    <>
                      <p className="sh-display mb-1 mt-4 text-huge">{t('admin.waiting')}</p>
                      <p className="sh-hero-sub text-subhead">{t('admin.noRegisters')}{' · '}{t('admin.registersOf', { taken: d.registers_taken, n: d.classes })}</p>
                    </>
                  ) : (
                    <HeroRate value={Math.round(rate * 10) / 10} target={target} kind="attendance" label={t('admin.hereToday')}>
                      <p className="sh-hero-sub text-subhead">
                        {t('admin.marked', { here: d.present + d.late, n: marked })}{' · '}{t('admin.registersOf', { taken: d.registers_taken, n: d.classes })}
                      </p>
                    </HeroRate>
                  )}
                  {missing.length > 0 ? (
                    <HeroButton to="/register" icon={ClipboardList}>{tn('admin.chase', missing.length)}</HeroButton>
                  ) : (
                    <HeroButton to="/attendance" icon={Users}>{t('admin.seeAttendance')}</HeroButton>
                  )}
                </Hero>}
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
                  <div className="space-y-4">
                    {waiting.map((w) => (
                      <TaskCard key={w.title} to={w.to} icon={w.icon} title={w.title} detail={w.detail || undefined}
                        pill={<StatusPill tone={w.pill}>{w.pill === 'overdue' ? t('pill.check') : t('pill.waiting')}</StatusPill>} />
                    ))}
                  </div>
                )}
              </Section>

              <Section title={t('admin.attendanceToday')}>
                <div className="grid grid-cols-3 gap-4">
                  <Tile to="/attendance" label={t('admin.absent')} value={d.absent} reg={d.absent ? 'absent' : undefined} />
                  <Tile to="/attendance" label={t('admin.late')} value={d.late} reg={d.late ? 'late' : undefined} />
                  <Tile to="/register" label={t('admin.registersTaken')} value={d.registers_taken} of={d.classes} tone={!off && d.registers_taken >= d.classes ? 'good' : undefined} />
                </div>
              </Section>

              {warn.data && <WarningList data={warn.data} />}

              <Section title={t('admin.broadcasts')}>
                <div className="space-y-4">
                  <Link to="/alerts/broadcast" className="sh-chunky flex min-h-[72px] items-center gap-4 px-4 py-4 text-danger no-underline hover:no-underline">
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
