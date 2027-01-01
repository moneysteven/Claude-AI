// Student home, step 2b "B and C mixed" (docs/design/STEP2-MIX-BC.md):
// the friendly greeting (C), the hero card with the lesson on now or next
// and its progress (B), quick actions for Homework, Grades, SBA and Study
// (B), "Things to do" as chunky cards with pills (C: homework, SBA stages,
// what to revise), merit points as a small card, then today's lessons as
// lesson cards and notices from the school.
import { Award, BookOpen, ChartColumn, ClipboardList, Bell, FlaskConical, NotebookPen, Target } from 'lucide-react';
import { Loadable } from '../../design';
import {
  EmptyIllustrated, Greeting, Hero, HeroLesson, HeroNowLabel, LessonCard, QuickActions, Section, StatusPill, TaskCard,
} from '../../design/bold';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatTime, greeting, todayJm } from '../../lib/format';
import { t, tn } from '../../lib/i18n';
import { lessonState, minutesLeft, nowAndNext, nowMinutesJm, progressOf } from '../../lib/lessons';
import { subjectIcon } from '../../lib/subjects';
import { useRpc } from '../../lib/useRpc';
import { isNoSchool, noSchoolWords } from '../../lib/termState';
import { useTermState } from '../../lib/useTermState';
import { currentStage, type FamilySba } from '../academics/shared';
import { duePill } from './pills';
import { NoSchoolHero } from './NoSchool';

interface StudentToday {
  today: string;
  student: { id: string; first_name: string; class: string | null } | null;
  lessons: { starts_at: string; ends_at: string; room: string | null; subject: string }[];
  homework: { id: string; title: string; due_on: string; subject: string; done: boolean }[];
  notices: { id: string; title: string; publish_at: string; read: boolean }[];
}
interface SbaKid { student_id: string; sbas: FamilySba[] }
interface StudyKid { student_id: string; lists: { id: string; subject: string; test_on: string; topics: { done: boolean }[] | null }[] }
interface MeritKid { student_id: string; term: string | null; total: number }

export function StudentHome() {
  const { ctx, active } = useAuth();
  const state = useRpc<StudentToday>('home_student');
  // The one shared term state: on a holiday or between terms, no live class (item 2, 31 December 2026).
  const term = useTermState(active?.school?.id);
  const sba = useRpc<SbaKid[]>('sba_family');
  const study = useRpc<StudyKid[]>('study_family');
  const merits = useRpc<MeritKid[]>('merits_family');
  const d = state.data;
  return (
    <>
      <Greeting hello={greeting()} name={ctx?.profile?.first_name ?? ''}
        date={`${formatDay(d?.today ?? todayJm())}${d?.student?.class ? ` · ${d.student.class}` : ''}`} />
      <Loadable state={state} heading={t('sStates.homeTitle')}>
        {(d) => {
          const off = isNoSchool(term.data);
          const isToday = d.today === todayJm();
          const nowMin = nowMinutesJm();
          const { now, next } = isToday ? nowAndNext(d.lessons, nowMin) : { now: null, next: d.lessons[0] ?? null };
          const lesson = now ?? next;
          const homework = d.homework.filter((h) => !h.done);
          const stages = (sba.data ?? []).flatMap((k) => k.sbas).map((s) => {
            const list = s.stages ?? [];
            const i = currentStage(list);
            return i === null ? null : { sba: s, stage: list[i]!, n: i + 1, of: list.length };
          }).filter((x): x is NonNullable<typeof x> => x !== null).slice(0, 2);
          const revise = (study.data ?? []).flatMap((k) => k.lists)
            .filter((l) => l.test_on >= d.today && (l.topics ?? []).some((tp) => !tp.done)).slice(0, 2);
          const points = (merits.data ?? [])[0];
          const things = homework.length + stages.length + revise.length;
          return (
            <div className="space-y-8" data-home="">
              <div className="space-y-6">
                {off && term.data ? <NoSchoolHero day={term.data} aside={d.student?.class ?? undefined} /> : <Hero title={t('student.heroTitle')}
                  label={lesson ? <HeroNowLabel pill={now ? t('timetable.now') : t('timetable.next')} times={t('timetable.range', { from: formatTime(lesson.starts_at), to: formatTime(lesson.ends_at) })} /> : t('student.noMoreLessons')}>
                  {lesson ? (
                    <HeroLesson subject={lesson.subject}
                      meta={[lesson.room, now ? tn('timetable.minutesLeft', minutesLeft(lesson, nowMin)) : null].filter(Boolean).join(' · ')}
                      progress={now ? progressOf(lesson, nowMin) : undefined}
                      next={now && next ? { when: t('timetable.nextAt', { time: formatTime(next.starts_at) }), what: [next.subject, next.room].filter(Boolean).join(' · ') } : undefined} />
                  ) : (
                    <>
                      <p className="sh-display mt-4 text-large">{tn('student.homeworkLeft', homework.length)}</p>
                      <p className="sh-hero-sub mb-1 text-subhead">{t('student.restOfDay')}</p>
                    </>
                  )}
                </Hero>}
                <QuickActions items={[
                  { to: '/homework', label: t('quick.homework'), icon: BookOpen },
                  { to: '/marks', label: t('quick.grades'), icon: ChartColumn },
                  { to: '/sba', label: t('quick.sba'), icon: FlaskConical },
                  { to: '/study', label: t('quick.study'), icon: Target },
                ]} />
              </div>

              <Section title={t('student.thingsToDo')} count={things}>
                <h3 className="mb-2 px-1 text-caption font-semibold text-ink-600">{t('student.homeworkDue')}</h3>
                {d.homework.length === 0 ? (
                  <EmptyIllustrated kind="no-homework" title={t('empty.noHomework')}>{t('student.noHomeworkBody')}</EmptyIllustrated>
                ) : (
                  <div className="space-y-4">
                    {d.homework.slice(0, 5).map((h) => {
                      const p = duePill(h.due_on, d.today, h.done);
                      return <TaskCard key={h.id} to="/homework" icon={NotebookPen} title={h.title} detail={h.subject} pill={<StatusPill tone={p.tone}>{p.text}</StatusPill>} />;
                    })}
                  </div>
                )}
                {(stages.length > 0 || revise.length > 0) && (
                  <>
                    <h3 className="mb-2 mt-6 px-1 text-caption font-semibold text-ink-600">{t('student.sbaAndRevision')}</h3>
                    <div className="space-y-4">
                      {stages.map(({ sba: s, stage, n, of }) => {
                        const p = duePill(stage.due_on, d.today, false);
                        return <TaskCard key={stage.id} to="/sba" icon={ClipboardList} title={t('student.sbaStage', { title: s.title, n })}
                          detail={t('student.sbaDetail', { subject: s.subject, stage: stage.title, n, of })} pill={<StatusPill tone={p.tone}>{p.text}</StatusPill>} />;
                      })}
                      {revise.map((l) => {
                        const left = (l.topics ?? []).filter((tp) => !tp.done).length;
                        const p = duePill(l.test_on, d.today, false);
                        return <TaskCard key={l.id} to="/study" icon={Target} title={t('student.revise', { subject: l.subject })}
                          detail={tn('student.topicsLeft', left)} pill={<StatusPill tone={p.tone}>{p.text}</StatusPill>} />;
                      })}
                    </div>
                  </>
                )}
              </Section>

              {points && (
                <TaskCard summary to="/merits" icon={Award} title={tn('student.points', points.total)} detail={points.term ?? t('student.pointsDetail')} />
              )}

              <Section title={t('student.lessonsToday')}>
                {off ? (
                  <EmptyIllustrated kind="no-lessons" title={t('day.head.noSchool')}>{[noSchoolWords(term.data)?.why, noSchoolWords(term.data)?.back].filter(Boolean).join(' · ')}</EmptyIllustrated>
                ) : d.lessons.length === 0 ? (
                  <EmptyIllustrated kind="no-lessons" title={t('empty.noLessons')}>{t('student.noLessonsBody')}</EmptyIllustrated>
                ) : (
                  <ol className="space-y-4">
                    {d.lessons.map((l) => {
                      const st = lessonState(l, nowMin, isToday);
                      return (
                        <li key={l.starts_at}>
                          <LessonCard icon={subjectIcon(l.subject)} title={l.subject} state={st}
                            meta={[formatTime(l.starts_at), l.room].filter(Boolean).join(' · ')}
                            nowText={st === 'now' ? t('timetable.nowLeft', { left: tn('timetable.minutesLeft', minutesLeft(l, nowMin)) }) : undefined}
                            progress={st === 'now' ? progressOf(l, nowMin) : undefined} />
                        </li>
                      );
                    })}
                  </ol>
                )}
              </Section>

              <Section title={t('student.fromSchool')}>
                {d.notices.length === 0 ? (
                  <EmptyIllustrated kind="caught-up" title={t('empty.caughtUp')}>{t('student.noNotices')}</EmptyIllustrated>
                ) : (
                  <div className="space-y-4">
                    {d.notices.map((n) => (
                      <TaskCard key={n.id} to="/notices" icon={Bell} title={n.title} detail={formatDay(n.publish_at)}
                        pill={n.read ? undefined : <StatusPill tone="date">{t('pill.new')}</StatusPill>} />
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
