// Marks for a student (their own) or a parent (each child), by subject.
import { useEffect, useState } from 'react';
import { BookOpen, ChevronRight, TrendingDown, TrendingUp } from 'lucide-react';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay } from '../../lib/format';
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

/** A small ring that fills to the percent (Apple Activity style). */
function Ring({ pc }: { pc: number | null }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 64 64" className="size-16 shrink-0 -rotate-90" aria-hidden="true">
      <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" className="stroke-line" />
      <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" strokeLinecap="round" className="sh-ring stroke-helm"
        strokeDasharray={c} style={{ ['--dash' as string]: String(c), strokeDashoffset: c * (1 - (pc ?? 0) / 100) }} />
    </svg>
  );
}

function KidMarks({ kid, rows, scales }: { kid: Kid; rows: MarkRow[]; scales: Scales }) {
  const mine = rows.filter((r) => r.student_id === kid.id);
  const groups = bySubject(mine);
  const [open, setOpen] = useState<string | null>(null);
  const avg = averageOf(mine);
  const bands = scales.get(mine[0]?.school_id ?? '');
  if (groups.length === 0) return <EmptyState icon={BookOpen} title="No marks yet" />;
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 px-1">
        <Ring pc={avg} />
        <div>
          <p className="text-caption font-semibold uppercase tracking-wide text-ink-600">Average so far</p>
          <p className="text-[34px] font-bold leading-tight tabular-nums">{avg == null ? '–' : `${avg}%`}</p>
          {avg != null && <p className="text-caption text-ink-600">{gradeText(avg, bands).split(' · ')[1] ?? ''} across {groups.length} {groups.length === 1 ? 'subject' : 'subjects'}</p>}
        </div>
      </div>

      <ul className="sh-card overflow-hidden rounded-card border border-transparent bg-white shadow-card" aria-label="Subjects">
        {groups.map(([subject, list], gi) => {
          const latest = list.find((m) => m.score != null);
          const prev = list.filter((m) => m.score != null)[1];
          const lpc = latest ? percentOf(latest.score, Number(latest.assessments!.max_score)) : null;
          const ppc = prev ? percentOf(prev.score, Number(prev.assessments!.max_score)) : null;
          const trend = lpc != null && ppc != null ? (lpc > ppc ? 'up' : lpc < ppc ? 'down' : 'same') : null;
          const isOpen = open === subject;
          const panel = `sub-${kid.id}-${gi}`;
          return (
            <li key={subject} className={gi ? 'border-t border-line' : ''}>
              <button type="button" aria-expanded={isOpen} aria-controls={panel} onClick={() => setOpen(isOpen ? null : subject)}
                className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left">
                <span className="min-w-0 flex-1 truncate text-body font-semibold">{subject}</span>
                {trend === 'up' && <TrendingUp aria-label="Going up" className="size-4 text-good" />}
                {trend === 'down' && <TrendingDown aria-label="Going down" className="size-4 text-danger" />}
                <span className="tabular-nums text-ink-600">{lpc == null ? 'Not marked' : gradeText(lpc, scales.get(latest!.school_id))}</span>
                <ChevronRight aria-hidden="true" className={`size-5 text-ink-600 transition-transform duration-300 ${isOpen ? 'rotate-90' : ''}`} />
              </button>
              <div id={panel} className="sh-expand" data-open={isOpen ? '' : undefined}>
                <div className="overflow-hidden">
                  <ul className="mx-4 mb-3 rounded-control bg-page/70" hidden={!isOpen}>
                    {list.map((m, i) => {
                      const a = m.assessments!;
                      const pc = percentOf(m.score, Number(a.max_score));
                      return (
                        <li key={i} className={`flex items-center gap-3 px-3 py-2.5 ${i ? 'border-t border-line/70' : ''}`}>
                          <span className="min-w-0 flex-1">
                            <span className="block text-subhead">{a.title}</span>
                            <span className="block text-caption text-ink-600">{formatDay(a.created_at)}{m.comment ? ` · ${m.comment}` : ''}</span>
                          </span>
                          <span className="text-right tabular-nums">
                            {m.score == null ? <span className="text-caption text-ink-600">Not marked</span> : (
                              <><span className="font-semibold">{Number(m.score)}</span><span className="text-ink-600"> / {Number(a.max_score)}</span>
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
    </div>
  );
}

export default function Marks() {
  const { active, session } = useAuth();
  const [kids, setKids] = useState<Kid[] | null>(null);
  const [rows, setRows] = useState<MarkRow[]>([]);
  const [scales, setScales] = useState<Scales>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [kidIx, setKidIx] = useState(0);

  useEffect(() => {
    if (!active || !session) return;
    (async () => {
      let list: Kid[];
      if (active.role === 'student') {
        const { data, error: e } = await supabase.from('students').select('id, first_name, last_name').eq('user_id', session.user.id);
        if (e) return setError(friendlyError(e));
        list = (data as Kid[]) ?? [];
      } else {
        const { data, error: e } = await supabase.rpc('home_family');
        if (e) return setError(friendlyError(e));
        list = ((data as { children: Kid[] }).children ?? []);
      }
      const { data: m, error: me } = await supabase.from('marks')
        .select('student_id, school_id, score, comment, assessments(title, kind, max_score, created_at, class_subjects(subjects(name)))')
        .in('student_id', list.map((k) => k.id).concat('00000000-0000-0000-0000-000000000000'));
      if (me) return setError(friendlyError(me));
      // The school's grading scale. Without one, only percentages are shown.
      const { data: g } = await supabase.from('grading_bands').select('school_id, min_percent, letter, label');
      const map: Scales = new Map();
      for (const b of (g as (GradeBand & { school_id: string })[] | null) ?? []) map.set(b.school_id, [...(map.get(b.school_id) ?? []), b]);
      setScales(map);
      setRows((m as unknown as MarkRow[]) ?? []);
      setKids(list);
    })();
  }, [active, session]);

  return (
    <>
      <PageHeader title="Marks" />
      {error ? <ErrorState message={error} /> : !kids ? <Skeleton lines={5} /> : kids.length === 0 ? <EmptyState icon={BookOpen} title="No marks yet" /> : (
        <>
          {kids.length > 1 && (
            <div role="tablist" aria-label="Child" className="sh-seg mb-5">
              {kids.map((k, i) => (
                <button key={k.id} role="tab" type="button" aria-selected={kidIx === i} onClick={() => setKidIx(i)}>{k.first_name}</button>
              ))}
            </div>
          )}
          {kids[kidIx] && <KidMarks key={kids[kidIx]!.id} kid={kids[kidIx]!} rows={rows} scales={scales} />}
        </>
      )}
      <p className="mt-6 px-1 text-caption text-ink-600">Tap a subject to see each piece of work. Only released marks are shown.</p>
    </>
  );
}
