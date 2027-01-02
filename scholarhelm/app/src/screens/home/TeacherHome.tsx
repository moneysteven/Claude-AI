// Teacher home, step 2b "B and C mixed" (docs/design/STEP2-MIX-BC.md):
// the greeting (C); the hero card (B) is the form class register with the
// green "Take the register" button, or the lesson on now once every
// register is taken; quick actions for Marks, Merit, Timetable and
// Message (B); "Needs doing" and today's lessons as chunky cards (C), and
// the early warning count with rings around each student's initial.
import { Award, CalendarDays, ClipboardCheck, ChartColumn, FileWarning, MessageCircle, MessageSquare } from 'lucide-react';
import { Link } from 'react-router';
import { Loadable } from '../../design';
import {
  EmptyIllustrated, Greeting, Hero, HeroButton, HeroLesson, HeroNowLabel, HeroNumber, LessonCard, QuickActions, Section,
  StatusPill, TaskCard,
} from '../../design/bold';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatTime, greeting, todayJm } from '../../lib/format';
import { t, tn } from '../../lib/i18n';
import { lessonState, minutesLeft, nowAndNext, nowMinutesJm, progressOf } from '../../lib/lessons';
import { subjectIcon } from '../../lib/subjects';
import { useRpc } from '../../lib/useRpc';
import { isNoSchool, noSchoolWords, registerReminder } from '../../lib/termState';
import { useTermState } from '../../lib/useTermState';
import type { WarningStudent } from '../academics/EarlyWarning';
import { WarningList } from './WarningList';
import { NoSchoolHero } from './NoSchool';
import { PullToRefresh } from '../../design/PullToRefresh';

interface TeacherToday {
  today: string;
  unread: number;
  absence_notes_waiting: number;
  form_classes: { id: string; name: string; pupils: number; register: { taken_at: string; version: number; absent: number; late: number } | null }[];
  lessons: { starts_at: string; ends_at: string; room: string | null; subject: string; class: string; class_id: string }[];
}

export function TeacherHome({ school }: { school: string | null }) {
  const { ctx } = useAuth();
  const state = useRpc<TeacherToday>(school ? 'home_teacher' : null, { p_school: school });
  const warn = useRpc<{ students: WarningStudent[]; threshold: number }>(school ? 'early_warning' : null, { p_school: school ?? '' });
  // The one shared term state: on a holiday or between terms, "No school today" and no register
  // reminder (item 2, 31 December 2026).
  const term = useTermState(school);
  const d = state.data;
  return (
    <>
      <PullToRefresh />
      <Greeting hello={greeting()} name={ctx?.profile?.first_name ?? ''} date={formatDay(d?.today ?? todayJm())} />
      <Loadable state={state} heading={t('sStates.homeTitle')}>
        {(d) => {
          const off = isNoSchool(term.data);
          const isToday = d.today === todayJm();
          const nowMin = nowMinutesJm();
          const { now, next } = isToday ? nowAndNext(d.lessons, nowMin) : { now: null, next: d.lessons[0] ?? null };
          const lesson = now ?? next;
          const pending = off ? null : d.form_classes.find((c) => !c.register) ?? null;
          const others = off ? [] : d.form_classes.filter((c) => c !== pending);
          const waiting = d.absence_notes_waiting + d.unread;
          return (
            <div className="space-y-8" data-home="">
              <div className="space-y-6">
                {off && term.data ? (
                  <NoSchoolHero day={term.data} aside={t('teacher.registerToday')} />
                ) : pending ? (
                  <Hero heading title={t('teacher.formClass', { name: pending.name })} label={t('teacher.formClass', { name: pending.name })} aside={t('teacher.registerToday')}>
                    <HeroNumber value={pending.pupils} />
                    <p className="sh-hero-sub mb-6 text-subhead">{t('teacher.heroPupils')}</p>
                    <HeroButton to={`/register/${pending.id}`} icon={ClipboardCheck}>{t('teacher.takeRegister')}</HeroButton>
                  </Hero>
                ) : (
                  <Hero title={t('student.heroTitle')}
                    label={lesson ? <HeroNowLabel pill={now ? t('timetable.now') : t('timetable.next')} times={t('timetable.range', { from: formatTime(lesson.starts_at), to: formatTime(lesson.ends_at) })} /> : t('teacher.noMoreLessons')}>
                    {lesson ? (
                      <HeroLesson subject={lesson.subject} meta={[lesson.class, lesson.room].filter(Boolean).join(' · ')}
                        progress={now ? progressOf(lesson, nowMin) : undefined}
                        next={now && next ? { when: t('timetable.nextAt', { time: formatTime(next.starts_at) }), what: [next.subject, next.class].filter(Boolean).join(' · ') } : undefined} />
                    ) : (
                      <p className="sh-display mb-1 mt-4 text-large">{t('teacher.allRegisters')}</p>
                    )}
                  </Hero>
                )}
                <QuickActions items={[
                  { to: '/classes', label: t('quick.marks'), icon: ChartColumn },
                  { to: '/merits', label: t('quick.merit'), icon: Award },
                  { to: '/timetable', label: t('quick.timetable'), icon: CalendarDays },
                  { to: '/messages', label: t('quick.message'), icon: MessageCircle },
                ]} />
              </div>

              {others.length > 0 && (
                <div className="space-y-4">
                  {others.map((c) => (
                    <section key={c.id} aria-labelledby={`fc-${c.id}`} data-area="attendance" className="sh-chunky sh-area-card px-4 py-4">
                      <div className="flex items-center gap-4">
                        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-good-50 text-good"><ClipboardCheck className="size-[22px]" /></span>
                        <span className="min-w-0 flex-1">
                          <h2 id={`fc-${c.id}`} className="sh-display text-row">{t('teacher.formClass', { name: c.name })}</h2>
                          <span className="block text-meta text-ink-600">
                            {c.register ? t('teacher.takenLine', { absent: c.register.absent, late: c.register.late, n: c.pupils }) : t('teacher.notTaken', { n: c.pupils })}
                          </span>
                        </span>
                        <Link to={`/register/${c.id}`} className="inline-flex min-h-11 items-center text-subhead font-semibold text-ink">
                          {c.register ? <><span className="sr-only">{t('teacher.registerTaken')} </span>{t('teacher.changeRegister')}</> : t('teacher.takeRegister')}
                        </Link>
                      </div>
                    </section>
                  ))}
                </div>
              )}

              <Section title={t('teacher.needsDoing')} count={waiting}>
                {waiting === 0 ? (
                  <EmptyIllustrated kind="caught-up" title={t('empty.caughtUp')}>{t('teacher.nothingWaiting')}</EmptyIllustrated>
                ) : (
                  <div className="space-y-4">
                    {d.absence_notes_waiting > 0 && (
                      <TaskCard to="/register" icon={FileWarning} title={tn('teacher.notes', d.absence_notes_waiting)} detail={t('teacher.notesDetail')}
                        pill={<StatusPill tone="waiting">{t('pill.waiting')}</StatusPill>} />
                    )}
                    {d.unread > 0 && (
                      <TaskCard to="/messages" icon={MessageSquare} title={tn('teacher.unread', d.unread)} detail={t('teacher.unreadDetail')}
                        pill={<StatusPill tone="date">{t('pill.new')}</StatusPill>} />
                    )}
                  </div>
                )}
              </Section>

              <Section title={t('teacher.today')} action={<Link to="/timetable" className="inline-flex min-h-11 items-center text-ink no-underline">{t('quick.timetable')}</Link>}>
                {off ? (
                  <EmptyIllustrated kind="no-lessons" title={registerReminder(term.data, false)}>{[noSchoolWords(term.data)?.why, noSchoolWords(term.data)?.back].filter(Boolean).join(' · ')}</EmptyIllustrated>
                ) : d.lessons.length === 0 ? (
                  <EmptyIllustrated kind="no-lessons" title={t('empty.noLessons')}>{t('teacher.noLessonsBody')}</EmptyIllustrated>
                ) : (
                  <ol className="space-y-4">
                    {d.lessons.map((l) => {
                      const st = lessonState(l, nowMin, isToday);
                      return (
                        <li key={`${l.starts_at}-${l.class_id}`}>
                          <LessonCard icon={subjectIcon(l.subject)} title={l.subject} state={st}
                            meta={[formatTime(l.starts_at), l.class, l.room].filter(Boolean).join(' · ')}
                            nowText={st === 'now' ? t('timetable.nowLeft', { left: tn('timetable.minutesLeft', minutesLeft(l, nowMin)) }) : undefined}
                            progress={st === 'now' ? progressOf(l, nowMin) : undefined} />
                        </li>
                      );
                    })}
                  </ol>
                )}
              </Section>

              {warn.data && <WarningList data={warn.data} />}
            </div>
          );
        }}
      </Loadable>
    </>
  );
}
