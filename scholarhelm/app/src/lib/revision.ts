// Stage 2, Checkpoint 3 (Friday 1 January 2027): the PEP / CSEC / CAPE revision checklist. The topics
// below are SAMPLE topics for the demo, not the official syllabus: the real lists are
// "[Owner to fill in: the official PEP, CSEC and CAPE syllabus topics for each subject]". Each topic has a
// short key; ticks are stored per student in public.revision_checks (only the family sees them).
export type ExamLevel = 'pep' | 'csec' | 'cape';

export interface RevisionSubject { key: string; name: string; topics: { key: string; name: string }[] }

/** Which exam a grade works towards: PEP up to Grade 6, CSEC Grades 7 to 11, CAPE Grades 12 and 13. */
export function examFor(grade: number | null | undefined): ExamLevel | null {
  if (!grade || grade < 1 || grade > 13) return null;
  if (grade <= 6) return 'pep';
  if (grade <= 11) return 'csec';
  return 'cape';
}

export const EXAM_NAME: Record<ExamLevel, string> = { pep: 'PEP', csec: 'CSEC', cape: 'CAPE' };

const subj = (level: ExamLevel, key: string, name: string, topics: string[]): RevisionSubject => ({
  key, name,
  topics: topics.map((t) => ({ key: `${level}-${key}-${t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`, name: t })),
});

export const SAMPLE_TOPICS: Record<ExamLevel, RevisionSubject[]> = {
  pep: [
    subj('pep', 'maths', 'Mathematics', ['Number and place value', 'Fractions and decimals', 'Measurement', 'Geometry', 'Data and graphs']),
    subj('pep', 'english', 'Language Arts', ['Reading for meaning', 'Grammar', 'Spelling and vocabulary', 'Writing a story']),
    subj('pep', 'science', 'Science', ['Living things', 'Materials', 'Energy and forces']),
    subj('pep', 'social', 'Social Studies', ['Jamaica and its parishes', 'Our government', 'Caribbean neighbours']),
  ],
  csec: [
    subj('csec', 'maths', 'Mathematics', ['Number theory', 'Algebra', 'Geometry and trigonometry', 'Statistics', 'Sets', 'Consumer arithmetic']),
    subj('csec', 'english', 'English A', ['Summary writing', 'Comprehension', 'Argumentative essay', 'Short story']),
    subj('csec', 'biology', 'Biology', ['Cells', 'Nutrition', 'Ecology', 'Reproduction']),
    subj('csec', 'history', 'Caribbean History', ['Indigenous peoples', 'Emancipation', 'Movements towards independence']),
  ],
  cape: [
    subj('cape', 'pure-maths', 'Pure Mathematics', ['Functions', 'Calculus', 'Series and sequences', 'Complex numbers']),
    subj('cape', 'comm', 'Communication Studies', ['Gathering and processing information', 'Language and community', 'Speaking and writing']),
    subj('cape', 'caribbean', 'Caribbean Studies', ['Caribbean society and culture', 'Issues in Caribbean development', 'Research project']),
  ],
};

/** How many of a list of topic keys are ticked. */
export function ticked(keys: string[], done: Set<string>): number {
  return keys.filter((k) => done.has(k)).length;
}
