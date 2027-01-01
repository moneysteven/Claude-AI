// Stage 2, Checkpoint 3 (Friday 1 January 2027): the PEP / CSEC / CAPE revision checklist. The exam
// follows the child's grade (PEP up to Grade 6, CSEC Grades 7 to 11, CAPE 12 and 13). Since Friday 1 January
// 2027 the topics come from the school's own list in the database (public.revision_topics), which the school
// admin keeps in School setup. Until the school adds them they are sample topics or none
// ([Owner to fill in: the official PEP, CSEC and CAPE syllabus topics for each subject]). Ticks are kept per
// student; only the family sees them.
import { useEffect, useState } from 'react';
import { BookOpenCheck } from 'lucide-react';
import { Alert, EmptyState, Group, HowItWorks, Loadable, PageHeader, StatPill } from '../../design';
import { EXAM_NAME, examFor, groupTopics, ticked, type RevisionTopic } from '../../lib/revision';
import { friendlyError, supabase } from '../../lib/supabase';
import { t } from '../../lib/i18n';
import { KidChips, kidName, useFamilyKids, useKid, type FamilyKid } from './familyKids';

export default function Revision() {
  const kids = useFamilyKids();
  const kid = useKid(kids.data);
  return (
    <>
      <PageHeader title={t('rev.title')} subtitle={t('rev.subtitle')} />
      <Loadable state={kids}>
        {(list) => list.length === 0 ? <EmptyState icon={BookOpenCheck} title={t('sup.noChildren')} /> : (
          <div className="space-y-4">
            <KidChips kids={list} selected={kid?.id ?? null} />
            {kid && <KidRevision key={kid.id} kid={kid} />}
          </div>
        )}
      </Loadable>
    </>
  );
}

function KidRevision({ kid }: { kid: FamilyKid }) {
  const level = examFor(kid.grade_level);
  const [done, setDone] = useState<Set<string> | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [topics, setTopics] = useState<RevisionTopic[] | null>(null);
  useEffect(() => {
    if (!level) return;
    let live = true;
    void supabase.from('revision_topics').select('id, exam_level, subject, topic, topic_key, sort, is_sample')
      .eq('school_id', kid.school_id).eq('exam_level', level).order('sort')
      .then(({ data, error }) => {
        if (!live) return;
        if (error) setProblem(friendlyError(error));
        setTopics((data as RevisionTopic[] | null) ?? []);
      });
    return () => { live = false; };
  }, [kid.school_id, level]);
  useEffect(() => {
    void supabase.from('revision_checks').select('topic_key').eq('student_id', kid.id)
      .then(({ data }) => setDone(new Set(((data ?? []) as { topic_key: string }[]).map((r) => r.topic_key))));
  }, [kid.id, tick]);
  if (!level) return <EmptyState icon={BookOpenCheck} title={t('sup.noClass', { name: kidName(kid) })} />;
  if (!done || !topics) return null;
  const subjects = groupTopics(topics, level);
  if (subjects.length === 0) {
    return <EmptyState icon={BookOpenCheck} title={t('schoolSetup.noTopics', { level: EXAM_NAME[level] })}><span data-sample-note="">{t('schoolSetup.topicsPlaceholder')}</span></EmptyState>;
  }
  const sample = topics.some((x) => x.is_sample);
  const all = subjects.flatMap((s) => s.topics.map((x) => x.key));
  async function toggle(key: string, on: boolean) {
    setProblem(null);
    setDone((d) => { const n = new Set(d); if (on) n.add(key); else n.delete(key); return n; });
    const { error } = await supabase.rpc('set_revision_check', { p_student: kid.id, p_topic: key, p_on: on });
    if (error) { setProblem(friendlyError(error)); setTick((n) => n + 1); }
  }
  return (
    <>
      <p className="sh-stat-pills" data-revision-summary="">
        <StatPill label={`${t('rev.exam')}:`} value={EXAM_NAME[level]} testid="revision-exam" />
        <StatPill label={`${t('rev.revised')}:`} value={t('sup.readyOf', { n: ticked(all, done), m: all.length })} testid="revision-count" />
      </p>
      {sample && <p className="sh-summary sh-readable text-caption text-ink-600" data-sample-note="">{t('rev.sample')}</p>}
      {subjects.map((s) => (
        <Group key={s.key} title={s.name} count={`${ticked(s.topics.map((x) => x.key), done)}/${s.topics.length}`} testid={`revision-${s.key}`}>
          <ul className="sh-rows">
            {s.topics.map((topic) => (
              <li key={topic.key}>
                <label className="sh-row sh-check-row" data-topic={topic.key}>
                  <span className="min-w-0 flex-1 sh-row-title">{topic.name}</span>
                  <input type="checkbox" checked={done.has(topic.key)} onChange={(e) => void toggle(topic.key, e.currentTarget.checked)} />
                </label>
              </li>
            ))}
          </ul>
        </Group>
      ))}
      {problem && <Alert tone="error" title={t('kids.notDone')}>{problem}</Alert>}
      <HowItWorks id="revision-how">
        <p>{t('rev.how1')}</p>
        <p className="mt-2">{t('rev.how2')}</p>
      </HowItWorks>
    </>
  );
}
