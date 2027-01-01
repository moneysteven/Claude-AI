// The PEP / CSEC / CAPE revision checklist. Since Friday 1 January 2027 the topics live in the database
// (public.revision_topics, one list per school, kept by the school admin in School setup). The demo school
// has SAMPLE topics, not the official syllabus: the real lists are
// "[Owner to fill in: the official PEP, CSEC and CAPE syllabus topics for each subject]", from the official
// MoEYI and CXC syllabuses. Each topic has a short key; ticks are stored per student in
// public.revision_checks against that key (only the family sees them).
export type ExamLevel = 'pep' | 'csec' | 'cape';

export const EXAM_LEVELS: ExamLevel[] = ['pep', 'csec', 'cape'];

/** One topic row as the database gives it. */
export interface RevisionTopic { id: string; exam_level: ExamLevel; subject: string; topic: string; topic_key: string; sort: number; is_sample: boolean }

export interface RevisionSubject { key: string; name: string; topics: { id: string; key: string; name: string; sample: boolean }[] }

/** Which exam a grade works towards: PEP up to Grade 6, CSEC Grades 7 to 11, CAPE Grades 12 and 13. */
export function examFor(grade: number | null | undefined): ExamLevel | null {
  if (!grade || grade < 1 || grade > 13) return null;
  if (grade <= 6) return 'pep';
  if (grade <= 11) return 'csec';
  return 'cape';
}

export const EXAM_NAME: Record<ExamLevel, string> = { pep: 'PEP', csec: 'CSEC', cape: 'CAPE' };

/** Topics of one exam, grouped by subject, in the school's order (a subject sits where its first topic is). */
export function groupTopics(rows: RevisionTopic[], level: ExamLevel): RevisionSubject[] {
  const out: RevisionSubject[] = [];
  const byName = new Map<string, RevisionSubject>();
  for (const r of rows.filter((x) => x.exam_level === level).sort((a, b) => a.sort - b.sort || a.topic.localeCompare(b.topic))) {
    let s = byName.get(r.subject);
    if (!s) {
      s = { key: r.subject.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), name: r.subject, topics: [] };
      byName.set(r.subject, s);
      out.push(s);
    }
    s.topics.push({ id: r.id, key: r.topic_key, name: r.topic, sample: r.is_sample });
  }
  return out;
}

/** How many of a list of topic keys are ticked. */
export function ticked(keys: string[], done: Set<string>): number {
  return keys.filter((k) => done.has(k)).length;
}
