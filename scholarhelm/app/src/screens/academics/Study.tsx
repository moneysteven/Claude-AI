// What to study. A teacher posts 1 to 12 topics before a test. Students
// tick each topic they have revised (a round tick button, step 2b);
// parents see how many are ticked, with a ring per test;
// the teacher sees how many students have revised them all.
import { useState } from 'react';
import { BookOpenCheck, Check, Plus, Trash2 } from 'lucide-react';
import { Alert, Button, Card, DateField, Dialog, EmptyState, Loadable, PageHeader, TextField } from '../../design';
import { EmptyIllustrated, Ring, StatusPill } from '../../design/bold';
import { useAuth } from '../../auth/AuthProvider';
import { t } from '../../lib/i18n';
import { duePill } from '../home/pills';
import { useRpc } from '../../lib/useRpc';
import { formatDay, todayJm } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { SelectField, kidTitle, revisedLine, topicsFrom, type TeachingSubject } from './shared';

interface Topic { id: string; seq: number; topic: string; done: boolean }
interface StudyList { id: string; subject: string; test_on: string; note: string | null; topics: Topic[] | null }
interface StudyKid { student_id: string; name: string; school: string; lists: StudyList[] }

export default function Study() {
  const { active } = useAuth();
  if (active?.role === 'teacher' || active?.role === 'school_admin') return <TeacherStudy schoolId={active.school?.id ?? ''} />;
  return <FamilyStudy student={active?.role === 'student'} />;
}

function FamilyStudy({ student }: { student: boolean }) {
  const state = useRpc<StudyKid[]>('study_family');
  const [ticks, setTicks] = useState<Map<string, boolean>>(new Map());
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(id: string, done: boolean) {
    setBusy(id);
    setError(null);
    const { error: e } = await supabase.rpc('tick_study_topic', { p_topic_id: id, p_done: done });
    setBusy(null);
    if (e) return setError(friendlyError(e));
    setTicks(new Map(ticks).set(id, done));
  }

  return (
    <>
      <PageHeader title={t('study.title')} subtitle={student ? t('study.subStudent') : t('study.subFamily')} />
      {error && <div className="mb-4"><Alert tone="error" title={t('study.notSaved')}>{error}</Alert></div>}
      <Loadable state={state} lines={3}>
        {(kids) => {
          const withLists = kids.filter((k) => k.lists.length > 0);
          if (withLists.length === 0) {
            return <EmptyIllustrated kind="no-homework" title={t('study.none')}>{t('study.noneBody')}</EmptyIllustrated>;
          }
          const today = todayJm();
          return (
            <div className="space-y-4">
              {withLists.map((kid) => kid.lists.map((l) => {
                const topics = (l.topics ?? []).map((tp) => ({ ...tp, done: ticks.get(tp.id) ?? tp.done }));
                const done = topics.filter((tp) => tp.done).length;
                const pct = topics.length ? (done / topics.length) * 100 : 0;
                const pill = duePill(l.test_on, today, false);
                return (
                  <section key={`${kid.student_id}:${l.id}`} aria-label={t('study.testTitle', { subject: l.subject })} className="sh-chunky px-4 pb-2 pt-4">
                    <div className="flex items-center gap-3.5">
                      <Ring pct={pct} size={60} tone="green">
                        <span className="sh-display text-row tabular-nums" aria-hidden="true">{`${done}/${topics.length}`}</span>
                      </Ring>
                      <div className="min-w-0 flex-1">
                        <h2 className="sh-display text-title-sm leading-tight">{t('study.testTitle', { subject: l.subject })}</h2>
                        <p className="text-meta text-ink-600">{kids.length > 1 ? `${kidTitle(kid, kids)} · ` : ''}{formatDay(l.test_on)}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <p className="font-semibold">{student ? revisedLine(done, topics.length) : t('study.kidRevised', { name: kid.name.split(' ')[0]!, done, n: topics.length })}</p>
                      <StatusPill tone={pill.tone}>{pill.text}</StatusPill>
                    </div>
                    {l.note && <p className="mt-1 text-ink-600">{l.note}</p>}
                    <ul className="mt-2">
                      {topics.map((tp, i) => (
                        <li key={tp.id} className={`flex min-h-[56px] items-center gap-3 py-1.5 ${i ? 'border-t border-line' : ''}`}>
                          <span className={`min-w-0 flex-1 ${tp.done ? 'text-ink-600' : ''}`}>{tp.topic}</span>
                          {student ? (
                            <button type="button" aria-pressed={tp.done} disabled={busy === tp.id}
                              aria-label={tp.done ? t('study.revisedTopic', { topic: tp.topic }) : t('study.tick', { topic: tp.topic })}
                              onClick={() => toggle(tp.id, !tp.done)}
                              className="sh-tick grid size-11 shrink-0 place-items-center rounded-full">
                              <Check aria-hidden="true" className="size-5" strokeWidth={3} />
                            </button>
                          ) : (
                            tp.done && <Check aria-label={t('study.revisedIcon')} className="size-5 text-good" />
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              }))}
            </div>
          );
        }}
      </Loadable>
    </>
  );
}

interface TeacherList { id: string; class: string; subject: string; test_on: string; note: string | null; topics: string[] | null; students: number; revised_all: number }
interface TeacherStudyData { subjects: TeachingSubject[]; lists: TeacherList[] }

function TeacherStudy({ schoolId }: { schoolId: string }) {
  const state = useRpc<TeacherStudyData>('study_teacher', { p_school: schoolId });
  const [adding, setAdding] = useState(false);
  const [posted, setPosted] = useState(false);
  const [deleted, setDeleted] = useState(false);
  return (
    <>
      <PageHeader title={t('study.title')} subtitle="Post topics before a test. Parents are told in the app." />
      <Loadable state={state} lines={3}>
        {(d) => (
          <div className="space-y-4">
            {deleted && <Alert tone="success" title={t('undo.studyDeletedTitle')}>{t('undo.studyDeleted')}</Alert>}
            {posted && <Alert tone="success" title={t('sStudy.topicsPosted')}>{t('sStudy.studentsCanTickThem')}</Alert>}
            {adding ? (
              <PostStudy subjects={d.subjects} onDone={(ok) => { setAdding(false); setPosted(ok); if (ok) state.reload(); }} />
            ) : (
              d.subjects.length > 0 && <Button variant="secondary" icon={Plus} onClick={() => { setAdding(true); setPosted(false); }}>{t('sStudy.postTopics')}</Button>
            )}
            {d.lists.length === 0 ? (
              <Card><EmptyState icon={BookOpenCheck} title={t('sStudy.nothingPostedYet')}>{t('sStudy.postTheTopicsFor')}</EmptyState></Card>
            ) : d.lists.map((l) => (
              <Card key={l.id} title={`${l.class} · ${l.subject}`}>
                <p className="text-ink-600">{t('sStudy.testOn')} {formatDay(l.test_on)}</p>
                <p className="mb-2 font-semibold">{l.revised_all} {t('sStudy.of')} {l.students} {t('sStudy.studentsRevisedAll')} {(l.topics ?? []).length} {t('sStudy.topics')}</p>
                <ol className="list-decimal space-y-1 pl-6">
                  {(l.topics ?? []).map((t, i) => <li key={i}>{t}</li>)}
                </ol>
                <div className="mt-3">
                  <DeleteStudyList list={l} onDone={() => { setDeleted(true); state.reload(); }} />
                </div>
              </Card>
            ))}
          </div>
        )}
      </Loadable>
    </>
  );
}

/** Deletes a list posted by mistake (written to the school log). */
function DeleteStudyList({ list, onDone }: { list: TeacherList; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function remove() {
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.rpc('delete_study_list', { p_list_id: list.id });
    setBusy(false);
    if (e) return setError(friendlyError(e));
    setOpen(false);
    onDone();
  }
  return (
    <>
      <Button variant="ghost" icon={Trash2} aria-label={t('undo.studyDeleteLabel', { subject: list.subject, day: formatDay(list.test_on) })}
        onClick={() => setOpen(true)}>{t('undo.studyDelete')}</Button>
      <Dialog open={open} title={t('undo.confirmTitle')} onClose={() => setOpen(false)}
        actions={<>
          <Button variant="secondary" onClick={() => setOpen(false)}>{t('undo.cancel')}</Button>
          <Button variant="danger" busy={busy} onClick={remove}>{t('undo.yes')}</Button>
        </>}>
        <p>{t('undo.confirmStudy')}</p>
        {error && <div className="mt-3"><Alert tone="error" title={t('undo.notDone')}>{error}</Alert></div>}
      </Dialog>
    </>
  );
}

function PostStudy({ subjects, onDone }: { subjects: TeachingSubject[]; onDone: (posted: boolean) => void }) {
  const today = todayJm();
  const [cs, setCs] = useState(subjects[0]?.class_subject_id ?? '');
  const [testOn, setTestOn] = useState(today);
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const topics = topicsFrom(text);
  const tooMany = topics.length > 12;

  async function post(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc('post_study_list', { p_class_subject_id: cs, p_test_on: testOn, p_topics: topics, p_note: note || null });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    onDone(true);
  }

  return (
    <Card title={t('sStudy.postTopics')}>
      <form onSubmit={post} className="space-y-4">
        <SelectField label={t('sStudy.classAndSubject')} required value={cs} onChange={setCs}>
          {subjects.map((s) => <option key={s.class_subject_id} value={s.class_subject_id}>{s.class} · {s.subject}</option>)}
        </SelectField>
        <DateField label={t('sStudy.testDate')} required min={today} value={testOn} onChange={(e) => setTestOn(e.target.value)} />
        <div>
          <label htmlFor="study-topics" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sStudy.topicsOneOnEach')}</label>
          <textarea id="study-topics" rows={6} value={text} onChange={(e) => setText(e.target.value)} aria-invalid={tooMany || undefined}
            className="w-full rounded-control border border-ink-500 bg-white p-3 focus:border-2 focus:border-helm" />
          <p className={`px-1 text-caption ${tooMany ? 'font-semibold text-danger' : 'text-ink-600'}`}>
            {topics.length} {t('sStudy.topic')}{topics.length === 1 ? '' : 's'}{tooMany ? ': 12 at most' : ''}
          </p>
        </div>
        <TextField label={t('sStudy.noteOptional')} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        {error && <Alert tone="error" title={t('sStudy.notPosted')}>{error}</Alert>}
        <div className="flex gap-2">
          <Button type="submit" busy={busy} disabled={topics.length === 0 || tooMany}>{t('sStudy.postTopics')}</Button>
          <Button variant="secondary" onClick={() => onDone(false)}>{t('messages.cancel')}</Button>
        </div>
      </form>
    </Card>
  );
}
