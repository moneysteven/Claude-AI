// Checkpoint 5 of the owner's final locked design prompt (Sunday 27 December
// 2026), SCREEN 3 "Progress": the small sums and words behind the Progress
// screen (screens/progress/Progress.tsx). The numbers themselves come from the
// database (public.family_progress), already as whole percentages, so the
// colour always matches the number shown. Every colour comes from the one
// shared function, src/lib/gradeColour.ts.
import { gradeColour, legend, type Band, type Cutoffs, type SchoolCutoffs } from './gradeColour';

export interface ProgressItem {
  title: string;
  kind: string;
  topic: string | null;
  score: number;
  max: number;
  percent: number;
  released_on: string;
  comment: string | null;
}
export interface ProgressTopic { topic: string | null; average: number; count: number }
export interface ProgressSubject { subject: string; average: number; count: number; items: ProgressItem[]; topics: ProgressTopic[] }
export interface FamilyProgress {
  student: { id: string; first_name: string; last_name: string; school: string };
  term: { id: string; no: number; name: string; starts_on: string; ends_on: string } | null;
  cutoffs: SchoolCutoffs;
  term_average: number | null;
  subject_count: number;
  trend: { points: number; early_average: number; since: string } | null;
  subjects: ProgressSubject[];
  attendance: { percent: number; days: number } | null;
  spotlight: { text: string; subject: string; teacher: string | null; at: string } | null;
}

/** "Term 1 · Kemar Demofamily", or only the name when the school has no terms yet. */
export function progressHeader(p: Pick<FamilyProgress, 'term' | 'student'>): string {
  const name = `${p.student.first_name} ${p.student.last_name}`.trim();
  return p.term ? `Term ${p.term.no} · ${name}` : name;
}

/** "Up 4% this term", "Down 3% this term", "Steady this term", or null when it cannot be worked out. */
export function trendText(trend: FamilyProgress['trend']): string | null {
  if (!trend || !Number.isFinite(trend.points)) return null;
  if (trend.points > 0) return `Up ${trend.points}% this term`;
  if (trend.points < 0) return `Down ${Math.abs(trend.points)}% this term`;
  return 'Steady this term';
}

/** The line under the legend: "Up 4% this term · 96% attendance". Parts that cannot be worked out are left out; null if none. */
export function summaryLine(p: Pick<FamilyProgress, 'trend' | 'attendance'>): string | null {
  const parts = [trendText(p.trend), p.attendance ? `${p.attendance.percent}% attendance` : null].filter((x): x is string => !!x);
  return parts.length ? parts.join(' · ') : null;
}

/** Stage 2, Checkpoint 2: the summary line split into two stat pills, "Attendance: 100%" and "Term trend: −3%"
 *  (a true minus sign; "+5%" when up, "Steady" when level). Pills that cannot be worked out are left out. */
export function statPills(p: Pick<FamilyProgress, 'trend' | 'attendance'>): { key: 'attendance' | 'trend'; label: string; value: string; pct?: number }[] {
  const out: { key: 'attendance' | 'trend'; label: string; value: string; pct?: number }[] = [];
  if (p.attendance) out.push({ key: 'attendance', label: 'Attendance', value: `${p.attendance.percent}%`, pct: p.attendance.percent });
  const tr = p.trend;
  if (tr && Number.isFinite(tr.points)) {
    out.push({ key: 'trend', label: 'Term trend', value: tr.points > 0 ? `+${tr.points}%` : tr.points < 0 ? `\u2212${Math.abs(tr.points)}%` : 'Steady' });
  }
  return out;
}

/** "Term average · 6 subjects" (one subject: "1 subject"). */
export function averageCaption(n: number): string {
  return `Term average · ${n} ${n === 1 ? 'subject' : 'subjects'}`;
}

/** The legend pill, built from the school's own mark cut-offs. */
export function legendItems(cut: Cutoffs): { band: Band; text: string }[] {
  return legend(cut);
}

/** The name shown for a topic; work with no topic is "Other work". */
export function topicName(topic: string | null): string {
  return topic && topic.trim() ? topic : 'Other work';
}

export interface FlaggedTopic extends ProgressTopic { band: Band; word: string }

/** Every topic with its band, weakest first; weak topics are the Watch and Support ones. */
export function flagTopics(topics: ProgressTopic[], cutoffs: SchoolCutoffs): FlaggedTopic[] {
  return [...topics]
    .map((tp) => { const g = gradeColour(tp.average, 'grade', cutoffs)!; return { ...tp, band: g.band, word: g.word }; })
    .sort((a, b) => a.average - b.average || topicName(a.topic).localeCompare(topicName(b.topic)));
}

export function weakTopics(topics: ProgressTopic[], cutoffs: SchoolCutoffs): FlaggedTopic[] {
  return flagTopics(topics, cutoffs).filter((tp) => tp.band !== 'good');
}

/** The ring: its length and the gap left for a percentage (0 to 100), on a circle of radius r. */
export function ringDash(percent: number, r: number): { length: number; offset: number } {
  const length = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  return { length, offset: length * (1 - v / 100) };
}

/** Two letters for the spotlight avatar ("Devon Sampleton" → "DS"). */
export function initials(name: string | null | undefined): string {
  return String(name ?? '').split(/\s+/).filter(Boolean).map((w) => w[0]!).join('').slice(0, 2).toUpperCase();
}

/** "15/20" with no trailing zeros. */
export function scoreText(score: number, max: number): string {
  const f = (n: number) => String(Number(n));
  return `${f(score)}/${f(max)}`;
}

/** The kinds of coursework and their words (shared by the teacher's screens and the subject sheet). */
export const KINDS = [
  ['classwork', 'Classwork'], ['homework', 'Homework'], ['test', 'Test'], ['exam', 'Exam'], ['project', 'Project'], ['sba', 'SBA'],
] as const;
