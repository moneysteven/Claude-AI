// Marks helpers kept from the old Marks screen. Checkpoint 5 of the owner's
// final locked design prompt (Sunday 27 December 2026) replaced the screen at
// /marks with the Progress screen (screens/progress/Progress.tsx); these two
// helpers are still used by tests and by other screens' wording.
import { DEFAULT_SCALE, letterFor, type GradeBand } from '../../lib/grades';

interface MarkRow {
  student_id: string;
  school_id: string;
  score: number | null;
  comment: string | null;
  assessments: { title: string; kind: string; max_score: number; created_at: string; class_subjects: { subjects: { name: string } } } | null;
}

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

/** "85% · A", using the school's own scale, or the default scale until it sets one. */
export function gradeText(pc: number | null, bands: GradeBand[] | undefined): string {
  if (pc == null) return '';
  const g = letterFor(pc, bands?.length ? bands : DEFAULT_SCALE);
  return g ? `${pc}% · ${g.letter}` : `${pc}%`;
}
