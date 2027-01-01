// Student homework: what's due, tick it done, and (step 4b) hand in a
// photo or PDF of the work through the upload checks. Teachers set
// homework from a subject page (SetHomework below) and see who has
// handed in (HandIns below).
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { BookOpen, Check, Paperclip, Plus, Users } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, PageHeader, Skeleton, TextField, DateField } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { dueLabel, dueTone, todayJm } from '../../lib/format';
import { subjectHue, subjectIcon } from '../../lib/subjects';
import { friendlyError, storage, supabase } from '../../lib/supabase';
import { useRpc, type RpcState } from '../../lib/useRpc';
import { formatDay } from '../../lib/format';
import { daysBefore } from '../attendance/data';
import { t, tn } from '../../lib/i18n';
import { daysUntil, trackStatus, upcomingMilestones, type Milestone, type TrackStatus } from '../../lib/tracker';
import type { FamilySba } from '../academics/shared';

interface HomeworkRow {
  id: string;
  title: string;
  details: string | null;
  set_on: string;
  due_on: string;
  class_subjects: { subjects: { name: string } };
}

export { dueLabel } from '../../lib/format';

/** A visible button opens a hidden file picker, so keyboard focus is always on something you can see. */
function HandInPicker({ title, onPick }: { title: string; onPick: (file: File | undefined) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={picker} type="file" accept="image/png,image/jpeg,application/pdf" hidden tabIndex={-1} aria-hidden="true" data-handin-file=""
        onChange={(e) => { onPick(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
      <Button variant="ghost" icon={Paperclip} aria-label={t('handin.addLabel', { title })} onClick={() => picker.current?.click()}>
        {t('handin.add')}
      </Button>
    </>
  );
}

/** A titled group whose items are their own cards (the group title is the same as a Card's). */
function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="sh-hw-group">
      <div className="mb-2 flex min-h-6 items-end px-1"><h2 id={id} className="sh-group-title min-w-0">{title}</h2></div>
      {children}
    </section>
  );
}

export default function Homework() {
  const { session, active } = useAuth();
  const [files, setFiles] = useState<Map<string, string>>(new Map());
  const [handed, setHanded] = useState<string | null>(null);
  const today = todayJm();
  const [rows, setRows] = useState<HomeworkRow[] | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  // Checkpoint 3: a teacher's grade and feedback on handed-in work (the row rules show only the student's own).
  const [feedback, setFeedback] = useState<Map<string, { grade: string | null; feedback: string | null }>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const h = await supabase.from('homework').select('id, title, details, set_on, due_on, class_subjects(subjects(name))')
      .gte('due_on', daysBefore(today, 14)).order('due_on').limit(200);
    if (h.error) return setError(friendlyError(h.error));
    // Only the ticks for the homework shown, not every tick ever made (scale audit).
    const ids = ((h.data as { id: string }[] | null) ?? []).map((x) => x.id);
    // The ticks and the teacher's feedback are asked for together, not one after the other (open time).
    const [c, f] = ids.length
      ? await Promise.all([
        supabase.from('homework_completions').select('homework_id, file_path').in('homework_id', ids),
        supabase.from('homework_feedback').select('homework_id, grade, feedback').in('homework_id', ids),
      ])
      : [{ data: [], error: null }, { data: [], error: null }];
    if (c.error) return setError(friendlyError(c.error));
    setFeedback(new Map(((f.data as { homework_id: string; grade: string | null; feedback: string | null }[] | null) ?? [])
      .map((x) => [x.homework_id, { grade: x.grade, feedback: x.feedback }])));
    setRows((h.data as unknown as HomeworkRow[]) ?? []);
    const comp = (c.data as { homework_id: string; file_path: string | null }[]) ?? [];
    setDone(new Set(comp.map((x) => x.homework_id)));
    setFiles(new Map(comp.filter((x) => x.file_path).map((x) => [x.homework_id, x.file_path!])));
  }, [today]);

  useEffect(() => {
    void load();
  }, [load, session]);

  async function toggle(id: string) {
    const next = !done.has(id);
    setBusy(id);
    const { error: e } = await supabase.rpc('mark_homework_done', { p_homework_id: id, p_done: next });
    setBusy(null);
    if (e) return setError(friendlyError(e));
    const s = new Set(done);
    if (next) s.add(id);
    else s.delete(id);
    setDone(s);
  }

  async function handIn(id: string, file: File | undefined) {
    if (!file || !active?.school) return;
    setBusy(id);
    setHanded(null);
    try {
      await storage.checked('handin', active.school.id, id, file);
      setHanded(t('handin.done'));
      await load();
    } catch (e) {
      setError(friendlyError(e));
    }
    setBusy(null);
  }
  async function openFile(path: string) {
    try { window.open(await storage.openUrl('homework', path), '_blank', 'noopener'); } catch (e) { setError(friendlyError(e)); }
  }
  const student = active?.role === 'student';
  // Checkpoint 3 countdowns: asked for as the screen opens, alongside the homework, not after it.
  const schoolId = active?.school?.id ?? '';
  const cal = useRpc<TermExams>(student && schoolId ? 'term_calendar' : null, { p_school: schoolId });
  const sba = useRpc<{ student_id: string; sbas: FamilySba[] }[]>(student ? 'sba_family' : null);

  const upcoming = (rows ?? []).filter((r) => r.due_on >= today);
  const past = (rows ?? []).filter((r) => r.due_on < today);

  // 28 December 2026 (owner: "it looks a bit clustered and flat ... it should have space so it can
  // breathe"): each piece of homework is its own glass card in the group, with its subject's icon on a
  // tinted tile, the subject over the title, and the due date as a pill: solid orange when it is due
  // today or tomorrow, red when it is late, green when it is done. Same words, same buttons, same order.
  const list = (items: HomeworkRow[]) => (
    <ul className="sh-hw-list" data-hw-list="">
      {items.map((h, i) => {
        const isDone = done.has(h.id);
        const fb = feedback.get(h.id);
        const status = trackStatus(h.due_on, today, isDone, !!fb);
        const subject = h.class_subjects.subjects.name;
        const Icon = subjectIcon(subject);
        return (
          <li key={h.id} className="sh-hw-item" data-due={dueTone(h.due_on, today, isDone)} data-hue={subjectHue(subject)}
            style={{ '--hw-i': Math.min(i, 8) } as CSSProperties}>
            <div className="sh-hw-head">
              <span className="sh-hw-icon" aria-hidden="true"><Icon className="size-5" strokeWidth={2} /></span>
              <div className="min-w-0 flex-1">
                <p className="sh-hw-title">{h.title}</p>
                <p className="sh-hw-meta"><span className="sh-hw-subject">{subject}</span><span aria-hidden="true"> · </span><span className="sh-hw-due"><i aria-hidden="true" />{dueLabel(h.due_on, today)}</span></p>
              </div>
              <span data-track={status}><Badge kind={TRACK_BADGE[status]}>{status === 'overdue' ? t('pill.overdue') : t(`track.${status}`)}</Badge></span>
            </div>
            {h.details && <p className="sh-hw-details whitespace-pre-line">{h.details}</p>}
            {fb && (
              <div className="sh-hw-feedback" data-hw-feedback="">
                <p className="text-caption font-semibold text-ink-600">{t('track.feedback')}{fb.grade ? ` · ${t('track.grade', { grade: fb.grade })}` : ''}</p>
                {fb.feedback && <p>{fb.feedback}</p>}
              </div>
            )}
            <div className="sh-hw-actions">
              <Button variant={isDone ? 'primary' : 'secondary'} icon={isDone ? Check : undefined} busy={busy === h.id}
                aria-pressed={isDone} onClick={() => toggle(h.id)}>
                {isDone ? t('handin.markedDone') : t('handin.markDone')}
              </Button>
              {student && (files.has(h.id) ? (
                <button type="button" onClick={() => void openFile(files.get(h.id)!)} className="inline-flex min-h-11 items-center gap-1 font-semibold" data-handed-in="">
                  <Paperclip aria-hidden="true" className="size-4" />{t('handin.attached')}
                </button>
              ) : (
                <HandInPicker title={h.title} onPick={(f) => void handIn(h.id, f)} />
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <PageHeader title={t('quick.homework')} />
      {error && <div className="mb-4"><ErrorState message={error} onRetry={load} /></div>}
      {handed && <div className="mb-4"><Alert tone="success" title={t('handin.doneTitle')}>{handed}</Alert></div>}
      {!rows ? <Skeleton lines={5} /> : (
        <div className="space-y-8">
          {student && <Milestones cal={cal} sba={sba} today={today} />}
          {upcoming.length === 0 ? (
            <Card title={t('sHomework.comingUp')}><EmptyState icon={BookOpen} title={t('sHomework.nothingDue')}>{t('sHomework.noHomeworkSetFor')}</EmptyState></Card>
          ) : <Group title={t('sHomework.comingUp')}>{list(upcoming)}</Group>}
          {past.length > 0 && <Group title={t('sHomework.lastTwoWeeks')}>{list(past.reverse())}</Group>}
        </div>
      )}
    </>
  );
}

const TRACK_BADGE: Record<TrackStatus, 'neutral' | 'warning' | 'pending' | 'approved' | 'overdue'> = {
  assigned: 'neutral', dueSoon: 'warning', submitted: 'pending', graded: 'approved', overdue: 'overdue',
};

/** Checkpoint 3: countdowns to the school's exams (the Term Calendar) and the student's next SBA stages. */
type TermExams = { exams: { id: string; title: string; details: string | null; from: string }[] };
function Milestones({ cal, sba, today }: { cal: RpcState<TermExams>; sba: RpcState<{ student_id: string; sbas: FamilySba[] }[]>; today: string }) {
  if (!cal.data && !sba.data) return cal.error && sba.error ? null : <Skeleton lines={2} />;
  const items: Milestone[] = [
    ...(cal.data?.exams ?? []).map((e) => ({ key: `e-${e.id}`, kind: 'exam' as const, title: e.title, detail: e.details, on: e.from })),
    ...(sba.data ?? []).flatMap((k) => k.sbas.flatMap((s) => (s.stages ?? []).filter((st) => !st.done)
      .map((st) => ({ key: `s-${st.id}`, kind: 'sba' as const, title: `${s.subject}: ${st.title}`, detail: s.title, on: st.due_on })))),
  ];
  const list = upcomingMilestones(items, today);
  return (
    <Card title={t('track.milestones')}>
      {list.length === 0 ? <p className="text-ink-600">{t('track.milestonesEmpty')}</p> : (
        <ul className="divide-y divide-line" data-milestones="">
          {list.map((m) => {
            const n = daysUntil(m.on, today);
            return (
              <li key={m.key} className="flex items-center gap-4 py-2" data-milestone={m.kind}>
                <span className="sh-count" aria-hidden="true"><b className="sh-num">{n}</b></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{m.title}</span>
                  <span className="block text-caption text-ink-600">{m.kind === 'exam' ? t('track.exam') : t('track.sba')} · {formatDay(m.on)}{m.detail ? ` · ${m.detail}` : ''}</span>
                </span>
                <span className="text-caption font-semibold">{n === 0 ? t('track.today') : tn('track.daysLeft', n)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/** Used on the teacher's subject page. */
export function SetHomework({ classSubjectId }: { classSubjectId: string }) {
  const today = todayJm();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [due, setDue] = useState(today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function post(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc('post_homework', { p_class_subject_id: classSubjectId, p_title: title, p_details: details || null, p_due_on: due });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setSent(true);
    setOpen(false);
    setTitle('');
    setDetails('');
  }

  if (!open) {
    return (
      <div className="space-y-2">
        {sent && <Alert tone="success" title={t('sHomework.homeworkSet')}>{t('sHomework.studentsInThisClass')}</Alert>}
        <Button variant="secondary" icon={Plus} onClick={() => { setOpen(true); setSent(false); }}>{t('sHomework.setHomework')}</Button>
      </div>
    );
  }
  return (
    <Card title={t('sHomework.setHomework')}>
      <form onSubmit={post} className="space-y-4">
        <TextField label={t('sHomework.title')} required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
        <div>
          <label htmlFor="hw-details" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sHomework.detailsOptional')}</label>
          <textarea id="hw-details" rows={3} maxLength={4000} value={details} onChange={(e) => setDetails(e.target.value)}
            className="w-full rounded-control border border-ink-500 bg-white p-4 focus:border-2 focus:border-helm" />
        </div>
        <DateField label={t('sHomework.due')} required min={today} value={due} onChange={(e) => setDue(e.target.value)} />
        {error && <Alert tone="error" title={t('sHomework.notSet')}>{error}</Alert>}
        <div className="flex gap-2">
          <Button type="submit" busy={busy}>{t('sHomework.setHomework')}</Button>
          <Button variant="secondary" onClick={() => setOpen(false)}>{t('messages.cancel')}</Button>
        </div>
      </form>
    </Card>
  );
}

interface HandIn { student_id: string; name: string; done_at: string | null; file_path: string | null }

/** Checkpoint 3: a short grade and feedback for one student's handed-in homework. */
function FeedbackForm({ homeworkId, studentId, name, onDone }: { homeworkId: string; studentId: string; name: string; onDone: () => void }) {
  const [grade, setGrade] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc('grade_homework', { p_homework: homeworkId, p_student: studentId, p_grade: grade, p_feedback: text });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setSaved(true);
  }
  if (saved) return <div className="w-full"><Alert tone="success" title={t('track.feedbackSaved', { name })} action={<Button variant="ghost" onClick={onDone}>{t('sheet.done')}</Button>} /></div>;
  return (
    <form onSubmit={save} className="w-full space-y-2 pb-2" data-feedback-form="">
      {error && <Alert tone="error" title={t('study.notSaved')}>{error}</Alert>}
      <TextField label={t('track.gradeLabel')} value={grade} maxLength={12} help={t('track.gradeHelp')} onChange={(e) => setGrade(e.target.value)} />
      <TextField label={t('track.feedbackLabel')} value={text} maxLength={500} onChange={(e) => setText(e.target.value)} />
      <Button type="submit" busy={busy} disabled={!grade.trim() && text.trim().length < 2}>{t('track.saveFeedback')}</Button>
    </form>
  );
}

/** Step 4b: for the subject teacher, who has handed in one homework, with their files. */
export function HandIns({ homeworkId, title }: { homeworkId: string; title: string }) {
  const state = useRpc<HandIn[]>('homework_handins', { p_homework: homeworkId });
  const [error, setError] = useState<string | null>(null);
  const [grading, setGrading] = useState<string | null>(null);
  async function open(path: string) {
    try { window.open(await storage.openUrl('homework', path), '_blank', 'noopener'); } catch (e) { setError(friendlyError(e)); }
  }
  if (!state.data) return state.error ? <ErrorState message={state.error} onRetry={state.reload} /> : <Skeleton lines={3} />;
  const inn = state.data.filter((r) => r.done_at);
  const out = state.data.filter((r) => !r.done_at);
  return (
    <section aria-label={t('handin.whoFor', { title })} data-handins="">
      {error && <Alert tone="error" title={t('handin.notOpened')}>{error}</Alert>}
      <h4 className="font-semibold">{t('handin.in', { n: inn.length, total: state.data.length })}</h4>
      <ul className="divide-y divide-line">
        {inn.map((r) => (
          <li key={r.student_id} className="flex min-h-11 flex-wrap items-center gap-2">
            <span className="flex-1">{r.name}</span>
            <Button variant="ghost" onClick={() => setGrading(grading === r.student_id ? null : r.student_id)} aria-expanded={grading === r.student_id}
              aria-label={t('track.feedbackFor', { name: r.name })} data-give-feedback="">{t('track.giveFeedback')}</Button>
            <span className="text-caption text-ink-600">{formatDay(r.done_at!)}</span>
            {r.file_path && (
              <Button variant="ghost" icon={Paperclip} onClick={() => void open(r.file_path!)} aria-label={t('handin.openFor', { name: r.name })}>
                <span className="sr-only">{t('handin.open')}</span>
              </Button>
            )}
            {grading === r.student_id && <FeedbackForm homeworkId={homeworkId} studentId={r.student_id} name={r.name} onDone={() => setGrading(null)} />}
          </li>
        ))}
      </ul>
      {out.length > 0 && (
        <>
          <h4 className="mt-4 font-semibold">{t('handin.notYet', { n: out.length })}</h4>
          <p className="text-ink-600">{out.map((r) => r.name).join(', ')}</p>
        </>
      )}
    </section>
  );
}

/** Step 4b: the subject's recent homework, each with a "Who handed in" view. */
export function RecentHomework({ classSubjectId }: { classSubjectId: string }) {
  const [rows, setRows] = useState<{ id: string; title: string; due_on: string }[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    void supabase.from('homework').select('id, title, due_on').eq('class_subject_id', classSubjectId).is('deleted_at', null)
      .order('due_on', { ascending: false }).limit(8).then(({ data }) => setRows((data as { id: string; title: string; due_on: string }[]) ?? []));
  }, [classSubjectId]);
  if (!rows || rows.length === 0) return null;
  return (
    <Card title={t('handin.recent')}>
      <ul className="divide-y divide-line">
        {rows.map((h) => (
          <li key={h.id} className="py-2">
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{h.title}</span>
                <span className="block text-caption text-ink-600">{t('handin.dueOn', { date: formatDay(h.due_on) })}</span>
              </span>
              <Button variant="secondary" icon={Users} aria-expanded={open === h.id} onClick={() => setOpen(open === h.id ? null : h.id)}>
                {t('handin.who')}
              </Button>
            </div>
            {open === h.id && <div className="mt-2"><HandIns homeworkId={h.id} title={h.title} /></div>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
