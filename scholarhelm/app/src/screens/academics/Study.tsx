// What to study. A teacher posts 1 to 12 topics before a test. Students
// tick each topic they have revised; parents see how many are ticked;
// the teacher sees how many students have revised them all.
import { useState } from 'react';
import { BookOpenCheck, Check, Plus } from 'lucide-react';
import { Alert, Button, Card, DateField, EmptyState, Loadable, PageHeader, TextField } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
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
      <PageHeader title="What to study" subtitle={student ? 'Tick each topic when you have revised it.' : 'Topics to revise before each test.'} />
      {error && <div className="mb-4"><Alert tone="error" title="Not saved">{error}</Alert></div>}
      <Loadable state={state} lines={3}>
        {(kids) => {
          const withLists = kids.filter((k) => k.lists.length > 0);
          if (withLists.length === 0) {
            return <Card><EmptyState icon={BookOpenCheck} title="Nothing to study yet">When a teacher posts topics for a test, they show here.</EmptyState></Card>;
          }
          return (
            <div className="space-y-4">
              {withLists.map((kid) => kid.lists.map((l) => {
                const topics = (l.topics ?? []).map((t) => ({ ...t, done: ticks.get(t.id) ?? t.done }));
                const done = topics.filter((t) => t.done).length;
                const who = kids.length > 1 ? `${kidTitle(kid, kids)} · ` : '';
                return (
                  <Card key={`${kid.student_id}:${l.id}`} title={`${l.subject} test`}>
                    <p className="text-ink-600">{who}{formatDay(l.test_on)}</p>
                    <p className="mb-2 font-semibold">{student ? revisedLine(done, topics.length) : `${kid.name.split(' ')[0]} has revised ${done} of ${topics.length} topics`}</p>
                    {l.note && <p className="mb-2">{l.note}</p>}
                    <ul className="divide-y divide-line">
                      {topics.map((t) => (
                        <li key={t.id} className="flex items-center gap-3 py-2">
                          <span className="min-w-0 flex-1">{t.topic}</span>
                          {student ? (
                            <Button variant={t.done ? 'primary' : 'secondary'} icon={t.done ? Check : undefined} aria-pressed={t.done}
                              aria-label={`${t.done ? 'Revised' : 'Tick'}: ${t.topic}`} busy={busy === t.id}
                              onClick={() => toggle(t.id, !t.done)}>
                              {t.done ? 'Revised' : 'Tick'}
                            </Button>
                          ) : (
                            t.done && <Check aria-label="Revised" className="size-5 text-good" />
                          )}
                        </li>
                      ))}
                    </ul>
                  </Card>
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
  return (
    <>
      <PageHeader title="What to study" subtitle="Post topics before a test. Parents are told in the app." />
      <Loadable state={state} lines={3}>
        {(d) => (
          <div className="space-y-4">
            {posted && <Alert tone="success" title="Topics posted">Students can tick them off, and each parent in the class has been told.</Alert>}
            {adding ? (
              <PostStudy subjects={d.subjects} onDone={(ok) => { setAdding(false); setPosted(ok); if (ok) state.reload(); }} />
            ) : (
              d.subjects.length > 0 && <Button variant="secondary" icon={Plus} onClick={() => { setAdding(true); setPosted(false); }}>Post topics</Button>
            )}
            {d.lists.length === 0 ? (
              <Card><EmptyState icon={BookOpenCheck} title="Nothing posted yet">Post the topics for your next test.</EmptyState></Card>
            ) : d.lists.map((l) => (
              <Card key={l.id} title={`${l.class} · ${l.subject}`}>
                <p className="text-ink-600">Test on {formatDay(l.test_on)}</p>
                <p className="mb-2 font-semibold">{l.revised_all} of {l.students} students revised all {(l.topics ?? []).length} topics</p>
                <ol className="list-decimal space-y-1 pl-6">
                  {(l.topics ?? []).map((t, i) => <li key={i}>{t}</li>)}
                </ol>
              </Card>
            ))}
          </div>
        )}
      </Loadable>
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
    <Card title="Post topics">
      <form onSubmit={post} className="space-y-4">
        <SelectField label="Class and subject" required value={cs} onChange={setCs}>
          {subjects.map((s) => <option key={s.class_subject_id} value={s.class_subject_id}>{s.class} · {s.subject}</option>)}
        </SelectField>
        <DateField label="Test date" required min={today} value={testOn} onChange={(e) => setTestOn(e.target.value)} />
        <div>
          <label htmlFor="study-topics" className="mb-1 block px-1 text-caption font-semibold text-ink-600">Topics, one on each line (1 to 12)</label>
          <textarea id="study-topics" rows={6} value={text} onChange={(e) => setText(e.target.value)} aria-invalid={tooMany || undefined}
            className="w-full rounded-control border border-ink-500 bg-white p-3 focus:border-2 focus:border-helm" />
          <p className={`px-1 text-caption ${tooMany ? 'font-semibold text-danger' : 'text-ink-600'}`}>
            {topics.length} topic{topics.length === 1 ? '' : 's'}{tooMany ? ': 12 at most' : ''}
          </p>
        </div>
        <TextField label="Note (optional)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        {error && <Alert tone="error" title="Not posted">{error}</Alert>}
        <div className="flex gap-2">
          <Button type="submit" busy={busy} disabled={topics.length === 0 || tooMany}>Post topics</Button>
          <Button variant="secondary" onClick={() => onDone(false)}>Cancel</Button>
        </div>
      </form>
    </Card>
  );
}
