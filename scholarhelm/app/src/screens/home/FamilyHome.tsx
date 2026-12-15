// Parent or guardian home, step 2b "B and C mixed" (docs/design/STEP2-MIX-BC.md):
// a friendly centred greeting (C), a child switcher in the top bar and the
// hero card with the selected child's attendance and the one green button
// (B), round quick actions (B), "Things to do" as chunky cards with status
// pills (C), "Your children" with attendance rings (C) and alerts from the
// school, with a drawing when there are none (C).
// The bus is not shown here: there is no live bus until the schools fit
// GPS trackers (busLine is kept for when they do).
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { Bell, FileText, FlaskConical, MessageCircle, Megaphone, NotebookPen, Send, ShieldCheck, UserRound, Wallet } from 'lucide-react';
import { EmptyState, Loadable } from '../../design';
import {
  EmptyIllustrated, Greeting, Hero, HeroBar, HeroButton, HeroNumber, QuickActions, Ring, Section, StatusPill,
  SwitcherPill, TaskCard, Crest,
} from '../../design/bold';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatPercent, greeting, relativeTime, todayJm } from '../../lib/format';
import { setSelectedChild, useSelectedChild } from '../../lib/child';
import { t, type StringKey } from '../../lib/i18n';
import { supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { duePill } from './pills';
import { currentStage, type FamilySba } from '../academics/shared';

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

interface ChildHomework { id: string; title: string; due_on: string; subject: string; child: string; done: boolean }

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

function isLow(child: Child, fallbackAlert: number | null): { low: boolean; alertAt: number | null } {
  const alertAt = child.alert_percent ?? fallbackAlert;
  return { low: alertAt != null && child.attendance_rate != null && child.attendance_rate < alertAt, alertAt };
}

function todayText(c: Child): string {
  const m = c.attendance_today;
  if (!m) return t('family.registerNotTaken');
  return t(`family.mark.${m.status}` as StringKey) + (m.minutes_late ? t('family.minutesLate', { n: m.minutes_late }) : '');
}

/** Homework due soon for the children's classes (families can read their children's classes). */
function useChildHomework(children: Child[] | undefined, today: string | undefined) {
  const [rows, setRows] = useState<ChildHomework[] | null>(null);
  const ids = children?.map((c) => c.id).join(',') ?? '';
  useEffect(() => {
    if (!children?.length || !today) return;
    let live = true;
    (async () => {
      const s = await supabase.from('students').select('id, class_id').in('id', children.map((c) => c.id));
      const classes = ((s.data as { id: string; class_id: string | null }[]) ?? []).filter((x) => x.class_id);
      if (!classes.length) return live && setRows([]);
      const [h, done] = await Promise.all([
        supabase.from('homework').select('id, title, due_on, class_subjects!inner(class_id, subjects(name))')
          .in('class_subjects.class_id', classes.map((c) => c.class_id)).gte('due_on', today).order('due_on').limit(12),
        supabase.from('homework_completions').select('homework_id, student_id'),
      ]);
      if (!live) return;
      const doneSet = new Set(((done.data as { homework_id: string; student_id: string }[]) ?? []).map((d) => `${d.homework_id}:${d.student_id}`));
      const list: ChildHomework[] = [];
      for (const hw of (h.data as unknown as { id: string; title: string; due_on: string; class_subjects: { class_id: string; subjects: { name: string } } }[]) ?? []) {
        for (const st of classes.filter((c) => c.class_id === hw.class_subjects.class_id)) {
          list.push({ id: hw.id, title: hw.title, due_on: hw.due_on, subject: hw.class_subjects.subjects.name, child: st.id, done: doneSet.has(`${hw.id}:${st.id}`) });
        }
      }
      setRows(list);
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, today]);
  return rows;
}

/** The child switcher, put in the middle of the top bar (only with more than one child). */
function ChildSwitcher({ kids, selected }: { kids: Child[]; selected: string }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById('sh-topbar-centre')), []);
  if (!slot || kids.length < 2) return null;
  return createPortal(
    <SwitcherPill label={t('family.chooseChild')} value={selected} onChange={setSelectedChild}
      options={kids.map((k) => ({ value: k.id, text: k.first_name }))} />,
    slot,
  );
}

export function FamilyHome() {
  const { ctx, active } = useAuth();
  const state = useRpc<FamilyToday>('home_family');
  const [busy, setBusy] = useState(false);
  const fallback = active?.settings?.attendance_alert_percent ?? null;
  const d = state.data;
  const selectedId = useSelectedChild(d?.children.map((c) => c.id) ?? []);
  const homework = useChildHomework(d?.children, d?.today);
  const sba = useRpc<{ student_id: string; sbas: FamilySba[] }[]>('sba_family');

  async function markAllRead() {
    setBusy(true);
    await supabase.rpc('mark_notifications_read', { p_ids: null });
    setBusy(false);
    state.reload();
  }

  return (
    <>
      <Greeting hello={greeting()} name={ctx?.profile?.first_name ?? ''} date={formatDay(d?.today ?? todayJm())} school={(d?.children.length ?? 0) > 1 ? active?.school?.name : undefined} />
      <Loadable state={state}>
        {(d) => {
          if (d.children.length === 0) {
            return (
              <div className="sh-chunky">
                <EmptyState icon={UserRound} title={t('family.noChildren')}>{t('family.noChildrenBody')}</EmptyState>
              </div>
            );
          }
          const kid = d.children.find((c) => c.id === selectedId) ?? d.children[0]!;
          const { low, alertAt } = isLow(kid, fallback);
          const consent = d.children.filter((c) => !c.consent_given);
          const name = (id: string) => d.children.find((c) => c.id === id)?.first_name ?? '';
          // One card per piece of homework, naming every child who still has it to do.
          const todo = Object.values((homework ?? []).filter((h) => !h.done).reduce<Record<string, ChildHomework & { kids: string[] }>>((acc, h) => {
            (acc[h.id] ??= { ...h, kids: [] }).kids.push(name(h.child));
            return acc;
          }, {}));
          const stages = (sba.data ?? []).flatMap((k) => k.sbas.map((s) => {
            const list = s.stages ?? [];
            const i = currentStage(list);
            return i === null ? null : { kid: k.student_id, sba: s, stage: list[i]!, n: i + 1 };
          })).filter((x): x is NonNullable<typeof x> => x !== null).slice(0, 3);
          const things = consent.length + todo.length + stages.length;
          // At most four cards on Home; the rest are one tap away.
          const shownTodo = todo.slice(0, Math.max(0, 4 - consent.length));
          const shownStages = stages.slice(0, Math.max(0, 4 - consent.length - shownTodo.length));
          return (
            <div className="space-y-8">
              <ChildSwitcher kids={d.children} selected={kid.id} />
              <div className="space-y-6">
                <Hero title={t('family.heroTitle', { name: kid.first_name })}
                  label={d.children.length > 1 ? t('family.heroLabelNamed', { name: kid.first_name }) : t('family.heroLabel')}
                  aside={<><Crest school={active?.school} size={18} />{kid.class ?? ''}</>}>
                  <HeroNumber value={kid.attendance_rate} unit="%" />
                  <p className={`text-subhead ${low ? 'sh-hero-red' : 'sh-hero-sub'}`}>
                    {alertAt == null ? todayText(kid)
                      : low ? t('family.belowTarget', { target: formatPercent(alertAt) })
                        : t('family.onTarget', { target: formatPercent(alertAt) })}
                  </p>
                  {alertAt != null && <p className="sh-hero-sub text-caption">{todayText(kid)}</p>}
                  <HeroBar pct={kid.attendance_rate ?? 0} target={alertAt} tone={low ? 'red' : 'green'} label={t('family.heroBar')} />
                  <HeroButton to="/attendance" icon={Send}>{t('family.sendNote')}</HeroButton>
                </Hero>
                <QuickActions items={[
                  { to: '/messages', label: t('quick.message'), icon: MessageCircle },
                  { to: '/marks', label: t('quick.report'), icon: FileText },
                  { to: '/fees', label: t('quick.fees'), icon: Wallet },
                  { to: '/notices', label: t('quick.notices'), icon: Megaphone },
                ]} />
              </div>

              <Section title={t('family.thingsToDo')} count={consent.length + shownTodo.length + shownStages.length}>
                {things === 0 && homework !== null ? (
                  <EmptyIllustrated kind="no-homework" title={t('family.nothingToDo')}>{t('family.nothingToDoBody')}</EmptyIllustrated>
                ) : (
                  <div className="space-y-3">
                    {consent.map((c) => (
                      <TaskCard key={`c-${c.id}`} to="/privacy" icon={ShieldCheck} title={t('family.consentNeeded', { name: c.first_name })}
                        detail={t('family.consentDetail', { name: c.first_name })} pill={<StatusPill tone="waiting">{t('pill.waiting')}</StatusPill>} />
                    ))}
                    {shownTodo.map((h) => {
                      const p = duePill(h.due_on, d.today, h.done);
                      return (
                        <TaskCard key={h.id} icon={NotebookPen} title={h.title}
                          detail={`${h.kids.join(t('common.and'))} · ${h.subject}`} pill={<StatusPill tone={p.tone}>{p.text}</StatusPill>} />
                      );
                    })}
                    {shownStages.map(({ kid: k, sba: s, stage, n }) => {
                      const p = duePill(stage.due_on, d.today, false);
                      return (
                        <TaskCard key={stage.id + k} to="/sba" icon={FlaskConical} title={t('family.sbaStage', { title: s.title, n })}
                          detail={`${name(k)} · ${stage.title}`} pill={<StatusPill tone={p.tone}>{p.text}</StatusPill>} />
                      );
                    })}
                  </div>
                )}
              </Section>

              <Section title={d.children.length === 1 ? t('family.yourChild') : t('family.yourChildren')}>
                <div className="grid grid-cols-2 gap-4">
                  {d.children.map((c) => {
                    const r = isLow(c, fallback);
                    return (
                      <Link key={c.id} to="/attendance" onClick={() => setSelectedChild(c.id)}
                        className="sh-chunky flex flex-col items-center gap-0.5 px-3 pb-4 pt-5 text-center text-ink no-underline hover:no-underline">
                        <Ring pct={c.attendance_rate} tone={r.low ? 'red' : 'green'}>
                          <span aria-hidden="true" className="sh-display grid size-[50px] place-items-center rounded-full bg-fill text-title-sm">{c.first_name.slice(0, 1)}</span>
                        </Ring>
                        <span className="sh-display mt-2.5 text-row">{c.first_name}<span className="sr-only"> {c.last_name}</span></span>
                        <span className="text-caption text-ink-600">{c.class ?? ''}</span>
                        <span className="mt-2.5"><StatusPill tone={r.low ? 'overdue' : 'done'}>{t('family.attendancePct', { pct: formatPercent(c.attendance_rate) })}</StatusPill></span>
                      </Link>
                    );
                  })}
                </div>
                {alertAt != null && <p className="mt-3 text-center text-caption text-ink-600">{t('family.ringNote', { target: formatPercent(alertAt) })}</p>}
              </Section>

              <Section title={t('family.alerts')} id="alerts"
                action={d.unread > 0 ? (
                  <button type="button" className="inline-flex min-h-11 items-center text-ink disabled:opacity-60" disabled={busy} onClick={markAllRead}>{t('family.markAllRead')}</button>
                ) : undefined}>
                {d.alerts.length === 0 ? (
                  <EmptyIllustrated kind="caught-up" title={t('empty.caughtUp')}>{t('family.noAlerts', { school: active?.school?.name ?? '' })}</EmptyIllustrated>
                ) : (
                  <div className="space-y-3">
                    {d.alerts.slice(0, 3).map((a) => (
                      <TaskCard key={a.id} to={a.link ?? '/notifications'} icon={Bell} title={a.title}
                        detail={`${a.body ? `${a.body} · ` : ''}${relativeTime(a.created_at)}`}
                        pill={a.read ? undefined : <StatusPill tone="date">{t('pill.new')}</StatusPill>} />
                    ))}
                  </div>
                )}
              </Section>
            </div>
          );
        }}
      </Loadable>
    </>
  );
}
