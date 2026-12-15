// Shared bits for the Academics screens (SBA stages, What to study,
// merit points, early warning): the shapes the server sends, plain-word
// helpers, a small stage bar and a select box in the house style.
import { useId, type ReactNode } from 'react';
import { formatDay } from '../../lib/format';
import { t, tn } from '../../lib/i18n';

export interface SbaStage { id: string; seq: number; title: string; due_on: string; done: boolean }
export interface FamilySba { id: string; title: string; subject: string; stages: SbaStage[] | null }
export interface TeachingSubject { class_subject_id: string; class: string; subject: string }

/** The stage a student is on now: the first one not ticked. Null when every stage is done. */
export function currentStage(stages: Pick<SbaStage, 'done'>[]): number | null {
  const i = stages.findIndex((s) => !s.done);
  return i === -1 ? null : i;
}

/** "Stage 2 of 4: Collect information, due Monday 11 January 2027", or "All 4 stages done". */
export function stageLine(stages: Pick<SbaStage, 'title' | 'due_on' | 'done'>[]): string {
  if (stages.length === 0) return t('sba.noStages');
  const i = currentStage(stages);
  if (i === null) return t('sba.allDone', { n: stages.length });
  const s = stages[i]!;
  return t('sba.stageLine', { n: i + 1, of: stages.length, title: s.title, due: formatDay(s.due_on) });
}

/** Done, now (late or not), or still to come, for each stage. */
export function stageStates(stages: Pick<SbaStage, 'due_on' | 'done'>[], today: string): ('done' | 'now' | 'late' | 'later')[] {
  const cur = currentStage(stages);
  return stages.map((s, i) => (s.done ? 'done' : i === cur ? (s.due_on < today ? 'late' : 'now') : 'later'));
}

/** A chunky step bar (step 2b): one rounded segment per stage. Green done, ink for now, red when now is overdue. */
export function StageBar({ stages, today }: { stages: Pick<SbaStage, 'due_on' | 'done' | 'title'>[]; today: string }) {
  const states = stageStates(stages, today);
  const cur = currentStage(stages);
  const label = cur === null ? t('sba.allDone', { n: stages.length }) : t('sba.stageOf', { n: cur + 1, of: stages.length });
  const cls = { done: 'bg-accent', now: 'bg-ink', late: 'bg-danger', later: 'bg-track' } as const;
  return (
    <div role="img" aria-label={label} className="flex gap-1.5" data-testid="stage-bar">
      {states.map((st, i) => (
        <span key={i} title={stages[i]!.title} className={`h-2.5 flex-1 rounded-full ${cls[st]}`} data-state={st} />
      ))}
    </div>
  );
}

/** "1 point", "3 points" */
export function pointsLabel(n: number): string {
  return tn('merits.points', n);
}

export const MERIT_REASONS = [
  { value: 'excellent_work', label: 'Excellent work' },
  { value: 'big_effort', label: 'Big effort' },
  { value: 'helping_others', label: 'Helping others' },
  { value: 'good_conduct', label: 'Good conduct' },
  { value: 'leadership', label: 'Leadership' },
  { value: 'most_improved', label: 'Most improved' },
] as const;
export type MeritReason = (typeof MERIT_REASONS)[number]['value'];

/** Topics typed one per line: trimmed, blank lines dropped. */
export function topicsFrom(text: string): string[] {
  return text.split('\n').map((t) => t.trim()).filter(Boolean);
}

/** "2 of 5 topics revised" */
export function revisedLine(done: number, total: number): string {
  if (total > 0 && done === total) return t('study.allRevised', { n: total });
  return tn('study.revised', total, { done });
}

/** The child's name, with the school when a parent has children in more than one. */
export function kidTitle(kid: { name: string; school: string }, kids: { school: string }[]): string {
  const schools = new Set(kids.map((k) => k.school));
  return schools.size > 1 ? `${kid.name} · ${kid.school}` : kid.name;
}

export const fieldClass = 'min-h-[52px] w-full rounded-control border border-ink-500 bg-white px-4 focus:border-2 focus:border-helm';

/** A labelled select box in the same style as the text fields. */
export function SelectField({ label, value, onChange, children, required }:
  { label: string; value: string; onChange: (v: string) => void; children: ReactNode; required?: boolean }) {
  const id = useId();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block px-1 text-caption font-semibold text-ink-600">{label}</label>
      <select id={id} required={required} value={value} onChange={(e) => onChange(e.target.value)} className={fieldClass}>
        {children}
      </select>
    </div>
  );
}
