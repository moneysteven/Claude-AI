// Marks for a student (their own) or a parent (each child), by subject.
import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { Card, EmptyState, ErrorState, PageHeader, Skeleton } from '../../design';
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

function KidMarks({ kid, rows, showName, scales }: { kid: Kid; rows: MarkRow[]; showName: boolean; scales: Scales }) {
  const groups = bySubject(rows.filter((r) => r.student_id === kid.id));
  return (
    <section aria-labelledby={`m-${kid.id}`} className="space-y-4">
      {showName && <h2 id={`m-${kid.id}`} className="text-title-sm font-semibold">{kid.first_name} {kid.last_name}</h2>}
      {groups.length === 0 ? <EmptyState icon={BookOpen} title="No marks yet" /> : groups.map(([subject, list]) => (
        <Card key={subject} title={subject}>
          <ul className="divide-y divide-line">
            {list.map((m, i) => {
              const a = m.assessments!;
              const pc = percentOf(m.score, Number(a.max_score));
              return (
                <li key={i} className="flex items-center gap-3 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block">{a.title}</span>
                    <span className="block text-caption text-ink-600">{formatDay(a.created_at)}{m.comment ? ` · ${m.comment}` : ''}</span>
                  </span>
                  <span className="text-right tabular-nums">
                    {m.score == null ? <span className="text-ink-600">Not marked</span> : (
                      <><span className="font-bold">{Number(m.score)}</span><span className="text-ink-600"> / {Number(a.max_score)}</span>
                        <span className="block text-caption text-ink-600">{gradeText(pc, scales.get(m.school_id))}</span></>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </section>
  );
}

export default function Marks() {
  const { active, session } = useAuth();
  const [kids, setKids] = useState<Kid[] | null>(null);
  const [rows, setRows] = useState<MarkRow[]>([]);
  const [scales, setScales] = useState<Scales>(new Map());
  const [error, setError] = useState<string | null>(null);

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
        <div className="space-y-8">{kids.map((k) => <KidMarks key={k.id} kid={k} rows={rows} scales={scales} showName={kids.length > 1} />)}</div>
      )}
      <p className="mt-4 text-caption text-ink-600">Only marks your teachers have released are shown. Letter grades follow your school's grading scale (a standard scale until your school sets its own).</p>
    </>
  );
}
