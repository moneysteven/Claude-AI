// The admin's overview of the whole school (owner, 10 December 2026):
// every class, its teacher, how many children, attendance and marks; the
// children who need attention; tap a class to see each child.
// Step 2b: the hero holds the school's attendance this term; children who
// need attention and each class are chunky cards with attendance rings.
import { useEffect, useState } from 'react';
import { ChevronDown, Pencil } from 'lucide-react';
import { ButtonLink, ErrorState, PageHeader, SchoolBadge, Skeleton } from '../../design';
import { activeSchoolName } from '../../lib/schoolName';
import { BandWord, EmptyIllustrated, GradeNum, Hero, HeroBar, HeroNumber, HeroRate, Ring, Section } from '../../design/bold';
import { t, tn } from '../../lib/i18n';
import { useAuth } from '../../auth/AuthProvider';
import { friendlyError, supabase } from '../../lib/supabase';

interface Subj { name: string; percent: number | null; comment: string | null }
interface Kid { id: string; name: string; attendance_percent: number | null; average_mark: number | null; subjects: Subj[] }
interface ClassInfo { id: string; name: string; grade_level: number; teacher: string | null; children: number; attendance_percent: number | null; average_mark: number | null; students: Kid[] }
interface Data { classes: ClassInfo[]; needs_attention: { id: string; name: string; class: string; attendance_percent: number | null; average_mark: number | null }[] }

const pc = (n: number | null | undefined) => (n == null ? '–' : `${Math.round(Number(n))}%`);

export default function Overview() {
  const { active } = useAuth();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openClass, setOpenClass] = useState<string | null>(null);
  const [openKid, setOpenKid] = useState<string | null>(null);
  useEffect(() => {
    if (!active?.school) return;
    void supabase.rpc('school_overview', { p_school: active.school.id }).then(({ data: d, error: e }) => {
      if (e) return setError(friendlyError(e));
      setData(d as Data);
    });
  }, [active]);

  const all = data?.classes.flatMap((c) => c.students) ?? [];
  const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null).map(Number); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const here = avg(all.map((k) => k.attendance_percent));
  const marks = avg(all.map((k) => k.average_mark));

  return (
    <>
      <PageHeader title={t('overview.title')} subtitle={active?.school ? activeSchoolName(active, '') : undefined}
        action={<ButtonLink to="/school-settings" variant="secondary" icon={Pencil}>{t('overview.classNames')}</ButtonLink>} />
      {error ? <ErrorState message={error} /> : !data ? <Skeleton lines={6} /> : data.classes.length === 0 ? (
        <EmptyIllustrated kind="caught-up" title={t('overview.noClasses')}>{t('overview.noClassesBody')}</EmptyIllustrated>
      ) : (
        <div className="space-y-8">
          <Hero title={t('overview.heroTitle')} label={t('overview.heroLabel')} aside={<>{active?.school && <SchoolBadge size={18} />}{tn('overview.children', all.length)}</>}>
            {here == null ? (
              <>
                <HeroNumber value={null} unit="%" />
                <p className="sh-hero-sub text-subhead">{t('overview.heroLine', { classes: tn('overview.classes', data.classes.length), marks: pc(marks) })}</p>
                <HeroBar pct={0} kind="attendance" label={t('overview.heroLabel')} />
              </>
            ) : (
              <HeroRate value={Math.round(here * 10) / 10} kind="attendance" label={t('overview.heroLabel')}>
                <p className="sh-hero-sub text-subhead">{t('overview.heroLine', { classes: tn('overview.classes', data.classes.length), marks: pc(marks) })}</p>
              </HeroRate>
            )}
          </Hero>

          {data.needs_attention.length > 0 && (
            <Section title={t('overview.attention')} count={data.needs_attention.length}>
              <ul className="space-y-4">
                {data.needs_attention.map((k) => (
                  <li key={k.id} className="sh-chunky flex min-h-[72px] items-center gap-4 px-4 py-4">
                    <Ring pct={k.attendance_percent} size={48} kind="attendance">
                      <span aria-hidden="true" className="sh-display text-subhead">{k.name.slice(0, 1)}</span>
                    </Ring>
                    <span className="min-w-0 flex-1">
                      <span className="sh-display block text-row">{k.name}</span>
                      <span className="block text-meta text-ink-600">{k.class}</span>
                    </span>
                    <span className="shrink-0 text-right text-subhead tabular-nums">
                      <span className="block">{t('overview.atSchool', { pc: pc(k.attendance_percent) })} <BandWord pct={k.attendance_percent} kind="attendance" className="text-caption" /></span>
                      <span className="block">{t('overview.marks', { pc: pc(k.average_mark) })} <BandWord pct={k.average_mark} className="text-caption" /></span>
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Section title={t('overview.classesTitle')} count={data.classes.length}>
            <ul className="space-y-4">
              {data.classes.map((c) => {
                const isOpen = openClass === c.id;
                return (
                  <li key={c.id} className="sh-chunky overflow-hidden">
                    <button type="button" aria-expanded={isOpen} onClick={() => { setOpenClass(isOpen ? null : c.id); setOpenKid(null); }}
                      className="sh-row flex min-h-20 w-full items-center gap-4 px-4 py-4 text-left">
                      <Ring pct={c.attendance_percent} size={52} kind="attendance">
                        <span aria-hidden="true" className="text-caption font-semibold tabular-nums">{pc(c.attendance_percent)}</span>
                      </Ring>
                      <span className="min-w-0 flex-1">
                        <span className="sh-display block text-row">{c.name}</span>
                        <span className="block text-meta text-ink-600">{`${c.teacher ?? t('overview.noTeacher')} · ${tn('overview.children', c.children)}`}</span>
                      </span>
                      <span className="shrink-0 text-right text-subhead tabular-nums text-ink-600">
                        <GradeNum pct={c.attendance_percent} kind="attendance" className="!flex">{t('overview.atSchool', { pc: pc(c.attendance_percent) })}</GradeNum>
                        <GradeNum pct={c.average_mark} className="!flex">{t('overview.marks', { pc: pc(c.average_mark) })}</GradeNum>
                      </span>
                      <ChevronDown aria-hidden="true" className={`size-5 shrink-0 text-ink-600 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    <div className="sh-expand" data-open={isOpen ? '' : undefined}>
                      <div className="overflow-hidden">
                        <ul className="mx-4 mb-4 rounded-2xl bg-fill" hidden={!isOpen} aria-label={t('overview.childrenIn', { name: c.name })}>
                          {c.students.length === 0 && <li className="px-4 py-4 text-ink-600">{t('overview.noChildren')}</li>}
                          {c.students.map((k, j) => (
                            <li key={k.id} className={j ? 'border-t border-line' : ''}>
                              <button type="button" aria-expanded={openKid === k.id} onClick={() => setOpenKid(openKid === k.id ? null : k.id)}
                                className="sh-row flex min-h-12 w-full items-center gap-4 px-4 py-2 text-left">
                                <span className="flex-1">{k.name}</span>
                                <GradeNum pct={k.attendance_percent} kind="attendance" className="text-subhead">{pc(k.attendance_percent)}</GradeNum>
                                <GradeNum pct={k.average_mark} className="w-16 text-subhead">{pc(k.average_mark)}</GradeNum>
                              </button>
                              {openKid === k.id && (
                                <ul className="px-4 pb-4 text-subhead">
                                  {k.subjects.length === 0 && <li className="text-ink-600">{t('overview.noMarks')}</li>}
                                  {k.subjects.map((s) => (
                                    <li key={s.name} className="py-1">
                                      <span className="flex justify-between gap-4"><span>{s.name}</span><GradeNum pct={s.percent}>{pc(s.percent)}</GradeNum></span>
                                      {s.comment && <span className="block text-caption text-ink-600">{t('overview.quote', { text: s.comment })}</span>}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 px-1 text-caption text-ink-600">{t('overview.footnote')}</p>
          </Section>
        </div>
      )}
    </>
  );
}
