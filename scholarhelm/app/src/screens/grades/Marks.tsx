// Marks for a student (their own) or a parent (each child), by subject.
// Step 2b "B and C mixed" (docs/design/STEP2-MIX-BC.md): the hero card (B)
// holds the average so far as the one big number, its grade and a bar; each
// subject is a chunky card (C) with its icon, latest grade and trend, and
// opens to show every piece of work. Parents with more than one child pick
// the child with tabs, which share the child chosen on Home.
import { useEffect, useState } from 'react';
import { ChevronDown, TrendingDown, TrendingUp } from 'lucide-react';
import { ErrorState, PageHeader, Skeleton } from '../../design';
import { CountUp, EmptyIllustrated, Hero, HeroBar, HeroNumber, Section } from '../../design/bold';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay } from '../../lib/format';
import { setSelectedChild, useSelectedChild } from '../../lib/child';
import { t, tn } from '../../lib/i18n';
import { subjectIcon } from '../../lib/subjects';
import { readCache, writeCache } from '../../lib/offlineCache';
import { friendlyError, supabase } from '../../lib/supabase';
import { percentOf } from './Classes';
import { DEFAULT_SCALE, letterFor, type GradeBand } from '../../lib/grades';

interface MarkRow {
  student_id: string;
  school_id: string;
  score: number | null;
  comment: string | null;
  assessments: { title: string; kind: string; max_score: number; created_at: string; class_subjects: { subjects: { name: string } } } | null;
}
interface Kid { id: string; first_name: string; last_name: string }

/** Groups marks by subject, newest first inside each subject. */
export function bySubject(rows: MarkRow[]): [string, MarkRow[]][] {
  const map = new Map<string, MarkRow[]>();
  for (const r of rows) {
    if (!r.assessments) continue;
    const k = r.assessments.class_subjects.subjects.name;
    map.set(k, [...(map.get(k) ?? []), r]);
  }
  for (const list of map.values()) list.sort((a, b) => b.assessments!.created_at.localeCompare(a.assessments!.created_at));
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

type Scales = Map<string, GradeBand[]>;

/** "85% · A", using the school's own scale, or the default scale until it sets one. */
export function gradeText(pc: number | null, bands: GradeBand[] | undefined): string {
  if (pc == null) return '';
  const g = letterFor(pc, bands?.length ? bands : DEFAULT_SCALE);
  return g ? `${pc}% · ${g.letter}` : `${pc}%`;
}

/** Average of the marked work in a list, as a whole percent. */
function averageOf(list: MarkRow[]): number | null {
  const pcs = list.map((m) => percentOf(m.score, Number(m.assessments!.max_score))).filter((x): x is number => x != null);
  return pcs.length ? Math.round(pcs.reduce((a, b) => a + b, 0) / pcs.length) : null;
}

function KidMarks({ kid, rows, scales, named }: { kid: Kid; rows: MarkRow[]; scales: Scales; named: boolean }) {
  const mine = rows.filter((r) => r.student_id === kid.id);
  const groups = bySubject(mine);
  const [open, setOpen] = useState<string | null>(null);
  const avg = averageOf(mine);
  const bands = scales.get(mine[0]?.school_id ?? '');
  if (groups.length === 0) {
    return <EmptyIllustrated kind="no-homework" title={t('marks.none')}>{t('marks.noneBody')}</EmptyIllustrated>;
  }
  const letter = avg == null ? null : gradeText(avg, bands).split(' · ')[1] ?? null;
  return (
    <div className="space-y-8">
      <Hero title={t('marks.heroTitle')} label={named ? t('marks.averageNamed', { name: kid.first_name }) : t('marks.average')}>
        <HeroNumber value={avg} unit="%" />
        <p className="sh-hero-sub text-subhead">
          {letter ? t('marks.gradeAcross', { grade: letter, subjects: tn('marks.subjects', groups.length) }) : tn('marks.subjects', groups.length)}
        </p>
        <HeroBar pct={avg ?? 0} tone={avg != null && avg < 50 ? 'red' : 'green'} label={t('marks.average')} />
      </Hero>

      <Section title={t('marks.subjectsTitle')} count={groups.length}>
        <ul className="space-y-3" aria-label={t('marks.subjectsTitle')}>
          {groups.map(([subject, list], gi) => {
            const marked = list.filter((m) => m.score != null);
            const latest = marked[0];
            const prev = marked[1];
            const lpc = latest ? percentOf(latest.score, Number(latest.assessments!.max_score)) : null;
            const ppc = prev ? percentOf(prev.score, Number(prev.assessments!.max_score)) : null;
            const trend = lpc != null && ppc != null ? (lpc > ppc ? 'up' : lpc < ppc ? 'down' : 'same') : null;
            const isOpen = open === subject;
            const panel = `sub-${kid.id}-${gi}`;
            const Icon = subjectIcon(subject);
            return (
              <li key={subject} className="sh-chunky overflow-hidden">
                <button type="button" aria-expanded={isOpen} aria-controls={panel} onClick={() => setOpen(isOpen ? null : subject)}
                  className="sh-row flex min-h-[72px] w-full items-center gap-3.5 px-4 py-3 text-left">
                  <span aria-hidden="true" className="sh-area-chip grid size-11 shrink-0 place-items-center rounded-[14px]"><Icon className="size-[22px]" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="sh-display block text-row leading-snug">{subject}</span>
                    <span className="flex items-center gap-1.5 text-meta text-ink-600">
                      {trend === 'up' && <TrendingUp aria-label={t('marks.up')} className="size-4 shrink-0 text-good" />}
                      {trend === 'down' && <TrendingDown aria-label={t('marks.down')} className="size-4 shrink-0 text-danger" />}
                      <span className="truncate">{tn('marks.pieces', list.length)}</span>
                    </span>
                  </span>
                  {lpc == null ? <span className="shrink-0 text-meta text-ink-600">{t('marks.notMarked')}</span> : (
                    <span className="shrink-0 text-right tabular-nums">
                      <span className="sh-display sh-area-num block text-title-sm leading-tight"><CountUp value={lpc} unit="%" /></span>
                      {gradeText(lpc, scales.get(latest!.school_id)).includes(' · ') && (
                        <span className="block text-caption text-ink-600">{t('marks.grade', { grade: gradeText(lpc, scales.get(latest!.school_id)).split(' · ')[1]! })}</span>
                      )}
                    </span>
                  )}
                  <ChevronDown aria-hidden="true" className={`size-5 shrink-0 text-ink-600 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                <div id={panel} className="sh-expand" data-open={isOpen ? '' : undefined}>
                  <div className="overflow-hidden">
                    <ul className="mx-3 mb-3 rounded-2xl bg-fill" hidden={!isOpen}>
                      {list.map((m, i) => {
                        const a = m.assessments!;
                        const pc = percentOf(m.score, Number(a.max_score));
                        return (
                          <li key={i} className={`flex items-center gap-3 px-3.5 py-3 ${i ? 'border-t border-line' : ''}`}>
                            <span className="min-w-0 flex-1">
                              <span className="block text-subhead font-semibold">{a.title}</span>
                              <span className="block text-caption text-ink-600">{formatDay(a.created_at)}{m.comment ? ` · ${m.comment}` : ''}</span>
                            </span>
                            <span className="text-right tabular-nums">
                              {m.score == null ? <span className="text-caption text-ink-600">{t('marks.notMarked')}</span> : (
                                <><span className="font-semibold">{Number(m.score)}</span><span className="text-ink-600">{` / ${Number(a.max_score)}`}</span>
                                  <span className="block text-caption text-ink-600">{gradeText(pc, scales.get(m.school_id))}</span></>
                              )}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </Section>
    </div>
  );
}

export default function Marks() {
  const { active, session } = useAuth();
  const [kids, setKids] = useState<Kid[] | null>(null);
  const [rows, setRows] = useState<MarkRow[]>([]);
  const [scales, setScales] = useState<Scales>(new Map());
  const [error, setError] = useState<string | null>(null);
  const selectedId = useSelectedChild(kids?.map((k) => k.id) ?? []);
  const kid = kids?.find((k) => k.id === selectedId) ?? null;

  useEffect(() => {
    if (!active || !session) return;
    (async () => {
      // The school's grading scale, fetched alongside the rest. Without one, only percentages are shown.
      const bands = supabase.from('grading_bands').select('school_id, min_percent, letter, label').then((r) => r);
      // The children (or the student) saved from last time: their marks are
      // asked for at once, alongside the fresh list, so nothing waits for it.
      const open = (id: string) => supabase.rpc('open_student_record', { p_student: id, p_parts: ['marks'] }).then((r) => r);
      const saved = (await readCache<string[]>('marks_kids', session.user.id))?.data ?? [];
      const early = new Map(saved.map((id) => [id, open(id)]));
      const fresh = active.role === 'student'
        ? supabase.from('students').select('id, first_name, last_name').eq('user_id', session.user.id).then((r) => ({ error: r.error, list: (r.data as Kid[] | null) ?? [] }))
        : supabase.rpc('home_family').then((r) => ({ error: r.error, list: ((r.data as { children?: Kid[] } | null)?.children ?? []) }));
      const { error: e, list } = await fresh;
      if (e) return setError(friendlyError(e));
      void writeCache('marks_kids', session.user.id, list.map((k) => k.id));
      // Each child's marks come through open_student_record, which logs the opening (step 3).
      const opened = await Promise.all(list.map((k) => early.get(k.id) ?? open(k.id)));
      const me = opened.find((r) => r.error)?.error;
      if (me) return setError(friendlyError(me));
      const m = opened.flatMap((r) => ((r.data as { marks?: MarkRow[] } | null)?.marks ?? []));
      const { data: g } = await bands;
      const map: Scales = new Map();
      for (const b of (g as (GradeBand & { school_id: string })[] | null) ?? []) map.set(b.school_id, [...(map.get(b.school_id) ?? []), b]);
      setScales(map);
      const mine = new Set(list.map((k) => k.id));
      setRows(((m as unknown as MarkRow[]) ?? []).filter((r) => mine.has(r.student_id)));
      setKids(list);
    })();
  }, [active, session]);

  return (
    <>
      <PageHeader title={t('marks.title')} />
      {error ? <ErrorState message={error} /> : !kids ? <Skeleton lines={5} /> : !kid ? (
        <EmptyIllustrated kind="no-homework" title={t('marks.none')}>{t('marks.noneBody')}</EmptyIllustrated>
      ) : (
        <>
          {kids.length > 1 && (
            <div role="tablist" aria-label={t('marks.child')} className="sh-seg mb-6">
              {kids.map((k) => (
                <button key={k.id} role="tab" type="button" aria-selected={k.id === kid.id} onClick={() => setSelectedChild(k.id)}>{k.first_name}</button>
              ))}
            </div>
          )}
          <KidMarks key={kid.id} kid={kid} rows={rows} scales={scales} named={kids.length > 1} />
        </>
      )}
      <p className="mt-6 px-1 text-caption text-ink-600">{t('marks.footnote')}</p>
    </>
  );
}
