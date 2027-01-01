import { describe, expect, it } from 'vitest';
import { examFor, groupTopics, ticked, type RevisionTopic } from './revision';

const row = (id: string, level: RevisionTopic['exam_level'], subject: string, topic: string, sort: number): RevisionTopic =>
  ({ id, exam_level: level, subject, topic, topic_key: `${level}-${id}`, sort, is_sample: true });

describe('revision checklist (Stage 2, Checkpoint 3; topics from the database since 1 January 2027)', () => {
  it('picks the exam from the grade', () => {
    expect(examFor(4)).toBe('pep');
    expect(examFor(6)).toBe('pep');
    expect(examFor(7)).toBe('csec');
    expect(examFor(11)).toBe('csec');
    expect(examFor(12)).toBe('cape');
    expect(examFor(13)).toBe('cape');
    expect(examFor(null)).toBe(null);
    expect(examFor(14)).toBe(null);
  });
  it('groups one exam\'s topics by subject in the school\'s order, with their database keys', () => {
    const rows = [
      row('a', 'csec', 'Mathematics', 'Algebra', 2), row('b', 'csec', 'English A', 'Summary writing', 3),
      row('c', 'csec', 'Mathematics', 'Number theory', 1), row('d', 'pep', 'Science', 'Materials', 1),
    ];
    const g = groupTopics(rows, 'csec');
    expect(g.map((s) => s.name)).toEqual(['Mathematics', 'English A']);
    expect(g[0]?.topics.map((x) => x.key)).toEqual(['csec-c', 'csec-a']);
    expect(groupTopics(rows, 'cape')).toEqual([]);
  });
  it('counts ticks', () => {
    expect(ticked(['a', 'b', 'c'], new Set(['a', 'c', 'z']))).toBe(2);
  });
});
