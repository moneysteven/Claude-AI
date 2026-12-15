// Timetable for a student (their class) or a teacher (their lessons).
// Step 2b "B and C mixed" (docs/design/STEP2-MIX-BC.md): the hero card (B)
// holds the lesson on now (or next) with its time range, room, progress bar
// and "Next at 10:15 am"; under it the Day and Week switch, the rounded day
// chips (C, today marked) and that day's lessons as chunky lesson cards (C):
// finished ones fade to grey with a tick, the current one is larger with a
// green outline. Breaks sit between cards as a quiet line. The week grid is
// one tap away. Teachers' names are not shown: students cannot read staff records.
import { useEffect, useState } from 'react';
import { Coffee } from 'lucide-react';
import { Button, Dialog, ErrorState, PageHeader, Skeleton } from '../../design';
import { DayChips, EmptyIllustrated, Hero, HeroLesson, HeroNowLabel, LessonCard } from '../../design/bold';
import { subjectHue } from '../home/rows';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatTime, todayJm } from '../../lib/format';
import { t, tn } from '../../lib/i18n';
import { lessonState, minutesLeft, minutesOf, nowAndNext, nowMinutesJm, progressOf } from '../../lib/lessons';
import { subjectIcon } from '../../lib/subjects';
import { friendlyError, supabase } from '../../lib/supabase';

interface Slot {
  weekday: number;
  starts_at: string;
  ends_at: string;
  room: string | null;
  class_subjects: { class_id: string; teacher_id: string | null; subjects: { name: string }; classes: { name: string } };
}

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

/** 1 = Monday ... 7 = Sunday, in Jamaica. */
export function isoWeekday(date: string): number {
  const d = new Date(`${date}T12:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

const byStart = (a: Slot, b: Slot) => a.starts_at.localeCompare(b.starts_at);

export default function Timetable() {
  const { active, session } = useAuth();
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const today = isoWeekday(todayJm());

  useEffect(() => {
    if (!active || !session) return;
    (async () => {
      let q = supabase.from('timetable_slots')
        .select('weekday, starts_at, ends_at, room, class_subjects!inner(class_id, teacher_id, subjects(name), classes(name))')
        .order('starts_at');
      if (active.role === 'student') {
        const { data: me, error: e } = await supabase.from('students').select('class_id').eq('user_id', session.user.id).maybeSingle();
        if (e) return setError(friendlyError(e));
        if (!me?.class_id) return setSlots([]);
        q = q.eq('class_subjects.class_id', me.class_id);
      } else {
        q = q.eq('class_subjects.teacher_id', active.membership_id);
      }
      const { data, error: e2 } = await q;
      if (e2) return setError(friendlyError(e2));
      setSlots((data as unknown as Slot[]) ?? []);
    })();
  }, [active, session]);

  const [open, setOpen] = useState<Slot | null>(null);
  const [view, setView] = useState<'day' | 'week'>('day');
  const week = weekDates(todayJm());
  const [day, setDay] = useState(today <= 5 ? today : 1);
  const all = slots ?? [];
  // One row per lesson time, one column per school day.
  const times = [...new Set(all.map((s) => s.starts_at))].sort();
  const at = (d: number, tm: string) => all.filter((s) => s.weekday === d && s.starts_at === tm);
  const showClass = active?.role !== 'student';
  const nowMin = nowMinutesJm();
  const isNow = (s: Slot) => s.weekday === today && lessonState(s, nowMin, true) === 'now';
  const subject = (s: Slot) => s.class_subjects.subjects.name;
  const where = (s: Slot) => [showClass ? s.class_subjects.classes.name : null, s.room].filter(Boolean).join(' · ');
  const onDay = (d: number) => all.filter((s) => s.weekday === d).sort(byStart);
  const lessons = onDay(day);

  // The hero: the lesson on now, or the next one today, or the first lesson of the next school day.
  const todays = today <= 5 ? onDay(today) : [];
  const { now, next } = nowAndNext(todays, nowMin);
  let heroLesson = now ?? next;
  let heroDay: number | null = heroLesson ? today : null;
  if (!heroLesson) {
    for (let i = 1; i <= 7 && !heroLesson; i++) {
      const d = ((today - 1 + i) % 7) + 1;
      if (d <= 5 && onDay(d).length) { heroLesson = onDay(d)[0]!; heroDay = d; }
    }
  }
  const heroWhen = heroDay === null || heroDay === today ? null
    : heroDay === (today % 7) + 1 ? t('timetable.tomorrow') : DAYS[heroDay - 1]!;

  return (
    <>
      <PageHeader title={t('timetable.title')} />
      {error ? <ErrorState message={error} /> : !slots ? <Skeleton lines={5} /> : all.length === 0 ? (
        <EmptyIllustrated kind="no-lessons" title={t('timetable.noLessons')}>{t('timetable.noLessonsBody')}</EmptyIllustrated>
      ) : (
        <div className="space-y-6">
          {heroLesson && (
            <Hero title={t('timetable.heroTitle')}
              label={<HeroNowLabel pill={now ? t('timetable.now') : t('timetable.next')}
                times={heroWhen ? `${heroWhen} · ${formatTime(heroLesson.starts_at)}` : t('timetable.range', { from: formatTime(heroLesson.starts_at), to: formatTime(heroLesson.ends_at) })} />}>
              <HeroLesson subject={subject(heroLesson)}
                meta={[where(heroLesson), now ? tn('timetable.minutesLeft', minutesLeft(heroLesson, nowMin))
                  : heroDay === today ? t('timetable.startsIn', { left: tn('timetable.mins', minutesOf(heroLesson.starts_at) - nowMin) }) : null].filter(Boolean).join(' · ') || t('timetable.noRoom')}
                progress={now ? progressOf(heroLesson, nowMin) : undefined}
                next={now && next ? { when: t('timetable.nextAt', { time: formatTime(next.starts_at) }), what: [subject(next), where(next)].filter(Boolean).join(' · ') } : undefined} />
            </Hero>
          )}

          <div role="tablist" aria-label={t('timetable.view')} className="sh-seg">
            <button type="button" role="tab" aria-selected={view === 'day'} onClick={() => setView('day')}>{t('timetable.dayView')}</button>
            <button type="button" role="tab" aria-selected={view === 'week'} onClick={() => setView('week')}>{t('timetable.weekView')}</button>
          </div>

          {view === 'day' ? (
            <>
              <DayChips tabs label={t('timetable.dayStrip')} selected={day} today={today <= 5 ? today : undefined} onSelect={setDay}
                days={DAYS.map((_, i) => ({ key: i + 1, name: t(`timetable.short.${i + 1}` as 'timetable.short.1'), num: String(Number(week[i]!.slice(8, 10))), label: formatDay(week[i]!) }))} />

              <section aria-labelledby="tt-day">
                <h2 id="tt-day" className="mb-3 px-1 text-caption font-semibold text-ink-600">
                  {formatDay(week[day - 1]!)}<span className="font-normal">{lessons.length > 0 && ` · ${tn('timetable.lessonCount', lessons.length)}`}</span>
                </h2>
                {lessons.length === 0 ? (
                  <EmptyIllustrated kind="no-lessons" title={t('timetable.noLessonsDay')}>{t('timetable.noLessonsDayBody')}</EmptyIllustrated>
                ) : (
                  <ol className="space-y-3">
                    {lessons.map((s, i) => {
                      const prev = lessons[i - 1];
                      const gap = prev ? minutesOf(s.starts_at) - minutesOf(prev.ends_at) : 0;
                      const st = lessonState(s, nowMin, day === today);
                      return (
                        <li key={`${s.starts_at}-${s.class_subjects.class_id}`}>
                          {gap > 0 && prev && (
                            <p className="mb-3 flex items-center justify-center gap-2 py-1 text-subhead text-ink-600">
                              <Coffee aria-hidden="true" className="size-[18px]" />
                              <span>{t('timetable.break', { mins: tn('timetable.mins', gap) })}<span className="sr-only">{`, ${t('timetable.range', { from: formatTime(prev.ends_at), to: formatTime(s.starts_at) })}`}</span></span>
                            </p>
                          )}
                          <LessonCard icon={subjectIcon(subject(s))} title={subject(s)} state={st} onClick={() => setOpen(s)}
                            meta={[t('timetable.range', { from: formatTime(s.starts_at), to: formatTime(s.ends_at) }), where(s)].filter(Boolean).join(' · ')}
                            nowText={st === 'now' ? t('timetable.nowLeft', { left: tn('timetable.minutesLeft', minutesLeft(s, nowMin)) }) : undefined}
                            progress={st === 'now' ? progressOf(s, nowMin) : undefined} />
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>
            </>
          ) : (
            <div className="sh-chunky -mx-1 overflow-x-auto p-2">
              <table className="sh-week w-full min-w-[340px] table-fixed border-separate border-spacing-1">
                <caption className="sr-only">{t('timetable.weekCaption')}</caption>
                <thead>
                  <tr>
                    <th scope="col" className="w-[52px]"><span className="sr-only">{t('timetable.time')}</span></th>
                    {DAYS.map((d, i) => (
                      <th key={d} scope="col" aria-current={i + 1 === today ? 'date' : undefined}
                        className={`py-1.5 text-caption font-semibold ${i + 1 === today ? 'text-ink' : 'text-ink-600'}`}>
                        <abbr title={d} className="no-underline">{t(`timetable.short.${i + 1}` as 'timetable.short.1')}</abbr>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {times.map((tm) => (
                    <tr key={tm}>
                      <th scope="row" className="sh-mono whitespace-nowrap align-top pt-1.5 text-left text-footnote text-ink-600">{formatTime(tm)}</th>
                      {DAYS.map((d, i) => {
                        const here = at(i + 1, tm);
                        return (
                          <td key={d} className={`align-top ${i + 1 === today ? 'sh-week-today' : ''}`}>
                            {here.map((s) => (
                              <button key={s.class_subjects.class_id} type="button" onClick={() => setOpen(s)}
                                className={`sh-week-cell block min-h-12 w-full rounded-xl px-1.5 py-1 text-left ${isNow(s) ? 'sh-week-now' : ''}`}>
                                <span className="flex items-center gap-1 truncate text-footnote font-semibold leading-tight" title={subject(s)}>
                                  <span aria-hidden="true" className="sh-dot size-1.5 shrink-0 rounded-full" style={{ ['--hue' as string]: String(subjectHue(subject(s))) }} />
                                  {shortName(subject(s))}
                                </span>
                                {' '}<span className="block truncate text-footnote leading-tight text-ink-600">{showClass ? s.class_subjects.classes.name : s.room ?? ''}</span>
                                <span className="sr-only">{`, ${d}, ${formatTime(s.starts_at)}`}</span>
                              </button>
                            ))}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      <Dialog open={!!open} title={open ? subject(open) : ''} onClose={() => setOpen(null)}
        actions={<Button onClick={() => setOpen(null)}>{t('common.done')}</Button>}>
        {open && (
          <dl className="space-y-2">
            <div className="flex justify-between gap-4"><dt className="text-ink-600">{t('timetable.day')}</dt><dd className="font-semibold">{DAYS[open.weekday - 1]}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-ink-600">{t('timetable.time')}</dt><dd className="font-semibold tabular-nums">{t('timetable.range', { from: formatTime(open.starts_at), to: formatTime(open.ends_at) })}</dd></div>
            {showClass && <div className="flex justify-between gap-4"><dt className="text-ink-600">{t('timetable.class')}</dt><dd className="font-semibold">{open.class_subjects.classes.name}</dd></div>}
            {open.room && <div className="flex justify-between gap-4"><dt className="text-ink-600">{t('timetable.room')}</dt><dd className="font-semibold">{open.room}</dd></div>}
          </dl>
        )}
      </Dialog>
    </>
  );
}

/** The Monday to Friday dates ("YYYY-MM-DD") of this school week; at the weekend, the coming week. */
export function weekDates(today: string): string[] {
  const wd = isoWeekday(today);
  const base = new Date(`${today}T12:00:00Z`);
  const monday = new Date(base.getTime() + (wd > 5 ? 8 - wd : 1 - wd) * 86_400_000);
  return [0, 1, 2, 3, 4].map((i) => new Date(monday.getTime() + i * 86_400_000).toISOString().slice(0, 10));
}

/** A short name that fits a narrow cell; the full name is in the details. */
export function shortName(name: string): string {
  const known: Record<string, string> = {
    'Mathematics': 'Maths', 'English Language': 'English', 'English Literature': 'Lit.', 'Information Technology': 'IT',
    'Integrated Science': 'Science', 'Social Studies': 'Soc. St.', 'Physical Education': 'PE', 'Physics': 'Physics',
    'Chemistry': 'Chem.', 'Biology': 'Bio.', 'Geography': 'Geog.', 'History': 'History', 'Spanish': 'Spanish', 'French': 'French',
  };
  if (known[name]) return known[name];
  return name.length <= 8 ? name : `${name.split(' ')[0]!.slice(0, 6)}.`;
}
