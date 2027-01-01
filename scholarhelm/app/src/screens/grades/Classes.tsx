// Teacher gradebook: my subjects -> assessments -> enter marks.
import { QuickNoteButton } from '../academics/QuickNote';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { BookOpen, Check, ClipboardList, Plus, Send } from 'lucide-react';
import { Alert, Badge, Button, Card, Dialog, EmptyState, ErrorState, Group, ListRow, PageHeader, Skeleton, TextField, useWide, useWidePage } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, todayJm } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { displayName, type Pupil } from '../attendance/data';
import { RecentHomework, SetHomework } from '../learning/Homework';
import { t } from '../../lib/i18n';
import { BandWord, GradeValue } from '../../design/bold';

interface ClassSubject { id: string; teacher_id: string | null; classes: { id: string; name: string }; subjects: { name: string } }
interface Assessment { id: string; title: string; kind: string; max_score: number; due_on: string | null; created_at: string; released_at: string | null; terms: { name: string } | null }
interface MarkRow { id: string; student_id: string; score: number | null; comment: string | null; version: number }
interface Term { id: string; name: string; starts_on: string; ends_on: string }

import { KINDS } from '../../lib/progress';
export { KINDS };
const kindLabel = (k: string) => KINDS.find(([v]) => v === k)?.[1] ?? k;

/** A score as a percentage, rounded to a whole number, or null. */
export function percentOf(score: number | null, max: number): number | null {
  if (score == null || max <= 0) return null;
  return Math.round((score / max) * 100);
}

/** Checks one typed score. Returns an error message or null. */
export function scoreError(text: string, max: number): string | null {
  if (text.trim() === '') return null;
  const n = Number(text);
  if (!Number.isFinite(n)) return 'Numbers only';
  if (n < 0 || n > max) return `0 to ${max}`;
  if (Math.round(n * 100) !== n * 100) return 'At most 2 decimal places';
  return null;
}

function useMySubjects() {
  const { active } = useAuth();
  const [rows, setRows] = useState<ClassSubject[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!active) return;
    setError(null);
    let q = supabase.from('class_subjects').select('id, teacher_id, classes(id, name), subjects(name)');
    if (active.role === 'teacher') q = q.eq('teacher_id', active.membership_id);
    const { data, error: e } = await q;
    if (e) return setError(friendlyError(e));
    setRows(((data as unknown as ClassSubject[]) ?? []).sort((a, b) =>
      a.classes.name.localeCompare(b.classes.name, 'en', { numeric: true }) || a.subjects.name.localeCompare(b.subjects.name)));
  }, [active]);
  useEffect(() => {
    void load();
  }, [load]);
  return { rows, error, load };
}

/** /classes */
export function ClassesHome() {
  const { rows, error, load } = useMySubjects();
  return (
    <>
      <PageHeader title={t('quick.classes')} subtitle={t('cls2.subtitle')} />
      {/* Stage 2, Checkpoint 2: one grouped card under YOUR CLASSES, with the count on the right. */}
      <Group title={t('cls2.yours')} count={rows?.length ?? null} testid="classes">
        {error ? <ErrorState message={error} onRetry={load} /> : !rows ? <Skeleton lines={4} /> : rows.length === 0 ? (
          <EmptyState icon={BookOpen} title={t('sClasses.noSubjectsYet')}>{t('sClasses.theSchoolOfficeLinks')}</EmptyState>
        ) : (
          <div className="divide-y divide-line">
            {rows.map((r) => <ListRow key={r.id} to={`/classes/${r.id}`} icon={BookOpen} title={`${r.classes.name} · ${r.subjects.name}`} detail={t('cls2.rowDetail')} />)}
          </div>
        )}
      </Group>
    </>
  );
}

function NewAssessment({ classSubjectId, onCreated }: { classSubjectId: string; onCreated: () => void }) {
  const { active } = useAuth();
  const [open, setOpen] = useState(false);
  const [terms, setTerms] = useState<Term[]>([]);
  const [term, setTerm] = useState('');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState('test');
  const [max, setMax] = useState('100');
  const [topic, setTopic] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !active?.school) return;
    supabase.from('terms').select('id, name, starts_on, ends_on').eq('school_id', active.school.id).order('starts_on').then(({ data }) => {
      const list = (data as Term[]) ?? [];
      setTerms(list);
      const today = todayJm();
      // The term today is in, else the latest term that has started (as the server's current term), else the first.
      const started = list.filter((t) => t.starts_on <= today);
      setTerm((list.find((t) => t.starts_on <= today && t.ends_on >= today) ?? started[started.length - 1] ?? list[0])?.id ?? '');
    });
  }, [open, active]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { data: newId, error: err } = await supabase.rpc('create_assessment', {
      p_class_subject_id: classSubjectId, p_term_id: term, p_title: title, p_kind: kind, p_max_score: Number(max), p_weight_percent: null, p_due_on: null,
    });
    // Checkpoint 5: the topic this work covers, for the families' topic breakdown (optional).
    const topicErr = !err && topic.trim() ? (await supabase.rpc('set_assessment_topic', { p_assessment: newId, p_topic: topic })).error : null;
    setBusy(false);
    if (err || topicErr) return setError(friendlyError((err ?? topicErr)!));
    setOpen(false);
    setTitle('');
    setTopic('');
    onCreated();
  }

  if (!open) return <Button icon={Plus} onClick={() => setOpen(true)}>{t('sClasses.newAssessment')}</Button>;
  return (
    <Card title={t('sClasses.newAssessment')}>
      <form onSubmit={create} className="space-y-4">
        <TextField label={t('sClasses.title')} required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('sClasses.forExampleFractionsQuiz')} />
        <TextField label={t('ck5.topicField')} maxLength={80} value={topic} onChange={(e) => setTopic(e.target.value)} help={t('ck5.topicHint')} />
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="na-kind" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sClasses.type')}</label>
            <select id="na-kind" value={kind} onChange={(e) => setKind(e.target.value)} className="min-h-12 w-full rounded-control border border-ink-500 bg-white px-4 focus:border-2 focus:border-helm">
              {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <TextField label={t('sClasses.outOf')} type="number" inputMode="decimal" min={1} max={1000} required value={max} onChange={(e) => setMax(e.target.value)} />
          <div>
            <label htmlFor="na-term" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sClasses.term')}</label>
            <select id="na-term" value={term} onChange={(e) => setTerm(e.target.value)} className="min-h-12 w-full rounded-control border border-ink-500 bg-white px-4 focus:border-2 focus:border-helm">
              {terms.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
        </div>
        {error && <Alert tone="error" title={t('sClasses.notCreated')}>{error}</Alert>}
        <div className="flex gap-2">
          <Button type="submit" busy={busy}>{t('sClasses.create')}</Button>
          <Button variant="secondary" onClick={() => setOpen(false)}>{t('messages.cancel')}</Button>
        </div>
      </form>
    </Card>
  );
}

/** /classes/:csId */
export function SubjectAssessments() {
  const { csId = '' } = useParams();
  const [cs, setCs] = useState<ClassSubject | null>(null);
  const [list, setList] = useState<Assessment[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const [c, a] = await Promise.all([
      supabase.from('class_subjects').select('id, teacher_id, classes(id, name), subjects(name)').eq('id', csId).maybeSingle(),
      supabase.from('assessments').select('id, title, kind, max_score, due_on, created_at, released_at, terms(name)').eq('class_subject_id', csId).is('deleted_at', null).order('created_at', { ascending: false }).limit(200),
    ]);
    if (c.error || a.error) return setError(friendlyError(c.error ?? a.error));
    setCs(c.data as unknown as ClassSubject | null);
    setList((a.data as unknown as Assessment[]) ?? []);
  }, [csId]);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <PageHeader title={cs ? `${cs.classes.name} · ${cs.subjects.name}` : 'Class'} subtitle={<Link to="/classes" className="inline-flex min-h-11 items-center">{t('sClasses.allClasses')}</Link>} />
      <div className="space-y-4">
        <div className="flex flex-wrap items-start gap-4">
          <NewAssessment classSubjectId={csId} onCreated={load} />
          <SetHomework classSubjectId={csId} />
        </div>
        <RecentHomework classSubjectId={csId} />
        <Card title={t('sClasses.assessments')} action={list && list.length > 0 ? <span className="sh-section-count">{list.length}</span> : undefined}>
          {error ? <ErrorState message={error} onRetry={load} /> : !list ? <Skeleton lines={3} /> : list.length === 0 ? (
            <EmptyState icon={ClipboardList} title={t('sClasses.noAssessmentsYet')}>{t('sClasses.createOneThenEnter')}</EmptyState>
          ) : (
            <div className="divide-y divide-line">
              {list.map((a) => (
                <ListRow key={a.id} to={`/classes/${csId}/${a.id}`} icon={ClipboardList} title={a.title}
                  detail={`${kindLabel(a.kind)} · out of ${Number(a.max_score)}${a.terms ? ` · ${a.terms.name}` : ''} · ${formatDay(a.created_at)}`}
                  trailing={a.released_at ? <Badge kind="approved">{t('sClasses.released')}</Badge> : <Badge kind="pending">{t('sClasses.notReleased')}</Badge>} />
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

/** /classes/:csId/:assessmentId: enter or change marks. */
export function EnterMarks() {
  const { csId = '', assessmentId = '' } = useParams();
  const [a, setA] = useState<(Assessment & { class_subject_id: string }) | null>(null);
  const [pupils, setPupils] = useState<Pupil[] | null>(null);
  const [existing, setExisting] = useState<Map<string, MarkRow>>(new Map());
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: 'success' | 'warning' | 'error'; text: string } | null>(null);
  const wide = useWide();
  useWidePage(wide);

  const load = useCallback(async () => {
    setError(null);
    try {
      // The assessment comes with its class's pupils, and the marks are asked
      // for at the same time, so nothing waits for anything else.
      const [as, ms, pl] = await Promise.all([
        supabase.from('assessments')
          .select('id, title, kind, max_score, due_on, created_at, released_at, class_subject_id, terms(name), class_subjects(class_id)')
          .eq('id', assessmentId).maybeSingle(),
        supabase.rpc('assessment_marks', { p_assessment: assessmentId }),
        // Names come only through the server's counted, logged list.
        supabase.rpc('pupil_list', { p_assessment: assessmentId }),
      ]);
      const { data: ad, error: ae } = as;
      if (ae) throw ae;
      if (!ad) throw new Error('not_found');
      if (pl.error) throw pl.error;
      const ps: Pupil[] = ((pl.data as (Pupil & { class_id?: string; class_name?: string })[]) ?? [])
        .map(({ class_id: _c, class_name: _n, ...p }) => p);
      if (ms.error) throw ms.error;
      const map = new Map(((ms.data as MarkRow[]) ?? []).map((m) => [m.student_id, m]));
      setA(ad as unknown as Assessment & { class_subject_id: string });
      setPupils(ps);
      setExisting(map);
      setTyped(Object.fromEntries(ps.map((p) => [p.id, map.get(p.id)?.score != null ? String(Number(map.get(p.id)!.score)) : ''])));
    } catch (e) {
      setError(friendlyError(e));
    }
  }, [assessmentId]);
  useEffect(() => {
    void load();
  }, [load]);

  const max = Number(a?.max_score ?? 0);
  const errors = useMemo(() => Object.fromEntries(Object.entries(typed).map(([k, v]) => [k, scoreError(v, max)])), [typed, max]);
  const changed = (pupils ?? []).filter((p) => {
    const before = existing.get(p.id)?.score;
    const now = typed[p.id] ?? '';
    return (before == null ? '' : String(Number(before))) !== now.trim();
  });
  const hasErrors = Object.values(errors).some(Boolean);
  const [confirmRelease, setConfirmRelease] = useState(false);

  async function release() {
    setConfirmRelease(false);
    setBusy(true);
    setResult(null);
    const { data, error: e } = await supabase.rpc('release_marks', { p_assessment_id: assessmentId });
    setBusy(false);
    if (e) return setResult({ tone: 'error', text: friendlyError(e) });
    const n = (data as { released: number }).released;
    await load();
    setResult({ tone: 'success', text: `${n} mark${n === 1 ? '' : 's'} released. Students and parents have been told.` });
  }

  async function save() {
    setBusy(true);
    setResult(null);
    const payload = changed.map((p) => ({
      student_id: p.id,
      score: (typed[p.id] ?? '').trim() === '' ? null : Number(typed[p.id]),
      expected_version: existing.get(p.id)?.version ?? null,
    }));
    const { data, error: e } = await supabase.rpc('upsert_marks', { p_assessment_id: assessmentId, p_marks: payload });
    setBusy(false);
    if (e) return setResult({ tone: 'error', text: friendlyError(e) });
    const r = data as { saved: number; conflicts: { student_id: string }[] };
    await load();
    if (r.conflicts.length) {
      setResult({ tone: 'warning', text: `${r.saved} saved. ${r.conflicts.length} mark(s) were changed by someone else meanwhile; the newest values are now shown. Check them and save again.` });
    } else {
      setResult({ tone: 'success', text: `${r.saved} mark${r.saved === 1 ? '' : 's'} saved.` });
    }
  }

  if (error) return <><PageHeader title={t('quick.marks')} /><ErrorState message={error} onRetry={load} /></>;
  if (!a || !pupils) return <><PageHeader title={t('quick.marks')} /><Skeleton lines={8} /></>;

  const entered = pupils.filter((p) => (typed[p.id] ?? '').trim() !== '' && !errors[p.id]);
  const avg = entered.length ? entered.reduce((s, p) => s + Number(typed[p.id]), 0) / entered.length : null;

  return (
    <>
      <PageHeader title={a.title} subtitle={<><span data-page-back-wrap=""><Link to={`/classes/${csId}`} data-page-back="">{t('sClasses.back')}</Link> · </span>{kindLabel(a.kind)} {t('sClasses.outOf2')} {max}</>} />
      {wide ? (
        <Card>
          <table className="sh-table w-full border-collapse text-left" data-wide-table="">
            <caption className="sr-only">{t('marks.tableCaption', { title: a.title })}</caption>
            <thead>
              <tr className="text-caption font-semibold uppercase tracking-wide text-ink-600">
                <th scope="col" className="px-4 py-2">{t('marks.colStudent')}</th>
                <th scope="col" className="px-4 py-2">{t('marks.colNumber')}</th>
                <th scope="col" className="px-4 py-2 text-right">{t('marks.colMark', { max })}</th>
                <th scope="col" className="px-4 py-2 text-right">{t('marks.colPercent')}</th>
                <th scope="col" className="px-4 py-2">{t('marks.colSaved')}</th>
              </tr>
            </thead>
            <tbody>
              {pupils.map((p) => {
                const err = errors[p.id];
                const pc = err ? null : percentOf((typed[p.id] ?? '').trim() === '' ? null : Number(typed[p.id]), max);
                const id = `mark-${p.id}`;
                const before = existing.get(p.id)?.score;
                const dirty = (before == null ? '' : String(Number(before))) !== (typed[p.id] ?? '').trim();
                return (
                  <tr key={p.id} className="border-t border-line">
                    <th scope="row" className="px-4 py-2 font-semibold"><span className="flex items-center gap-1"><label htmlFor={id} className="flex-1">{displayName(p)}</label><QuickNoteButton studentId={p.id} name={displayName(p)} /></span></th>
                    <td className="px-4 py-2 text-ink-600">{p.student_number}</td>
                    <td className="px-4 py-2 text-right">
                      <input id={id} inputMode="decimal" value={typed[p.id] ?? ''} aria-invalid={Boolean(err)} aria-describedby={err ? `${id}-err` : undefined}
                        onChange={(e) => setTyped({ ...typed, [p.id]: e.target.value })}
                        className={`min-h-12 w-24 rounded-control border bg-white px-4 text-right tabular-nums ${err ? 'border-danger' : 'border-ink-500'}`} />
                      {err && <p id={`${id}-err`} className="text-caption text-danger">{err}</p>}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">{pc != null ? <GradeValue pct={pc}>{`${pc}%`}</GradeValue> : ''}</td>
                    <td className="px-4 py-2">{dirty ? <Badge kind="pending">{t('marks.notSaved')}</Badge> : before != null ? <Badge kind="approved">{t('marks.saved')}</Badge> : ''}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      ) : (
      <Card>
        <ul className="divide-y divide-line" aria-label={t('quick.marks')}>
          {pupils.map((p) => {
            const err = errors[p.id];
            const pc = err ? null : percentOf((typed[p.id] ?? '').trim() === '' ? null : Number(typed[p.id]), max);
            const id = `mark-${p.id}`;
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-4 py-4">
                <label htmlFor={id} className="min-w-0 flex-1 font-semibold">{displayName(p)}</label>
                {/* Checkpoint 3: Spotlight, Merit or Concern in two taps, without leaving the marks. */}
                <QuickNoteButton studentId={p.id} name={displayName(p)} />
                <div className="flex items-center gap-2">
                  <input id={id} inputMode="decimal" value={typed[p.id] ?? ''} aria-invalid={Boolean(err)} aria-describedby={err ? `${id}-err` : undefined}
                    onChange={(e) => setTyped({ ...typed, [p.id]: e.target.value })}
                    className={`min-h-12 w-24 rounded-control border bg-white px-4 text-right tabular-nums ${err ? 'border-danger' : 'border-ink-500'}`} />
                  <span className="min-w-12" data-mark-pct="">{pc != null ? <GradeValue pct={pc}>{`${pc}%`}</GradeValue> : ''}</span>
                </div>
                {err && <p id={`${id}-err`} className="w-full text-right text-caption text-danger">{err}</p>}
              </li>
            );
          })}
        </ul>
      </Card>
      )}
      <div className="sticky bottom-20 z-20 mt-4 space-y-4 rounded-card border border-line bg-white p-4 shadow-dialog lg:bottom-4">
        <p aria-live="polite">
          {entered.length} {t('sClasses.of')} {pupils.length} {t('sClasses.entered')}{avg != null ? ` · class average ${avg.toFixed(1)} (${percentOf(avg, max)}%)` : ''}{avg != null && <> <BandWord pct={percentOf(avg, max)} className="text-caption" /></>}
          {changed.length ? <> · <Badge kind="pending">{changed.length} {t('sClasses.notSaved')}</Badge></> : null}
        </p>
        {result && <Alert tone={result.tone} title={result.tone === 'success' ? 'Saved' : result.tone === 'warning' ? 'Check these' : 'Not saved'}>{result.text}</Alert>}
        <Button full icon={Check} busy={busy} disabled={hasErrors || changed.length === 0} onClick={save}>{t('sClasses.saveMarks')}</Button>
        {a.released_at ? (
          <p className="text-caption text-ink-600"><Badge kind="approved">{t('sClasses.released')}</Badge> {t('sClasses.studentsAndParentsCan')} {formatDay(a.released_at)}.</p>
        ) : (
          <>
            <p className="text-caption text-ink-600"><Badge kind="pending">{t('sClasses.notReleased')}</Badge> {t('sClasses.studentsAndParentsCannot')}</p>
            <Button full variant="secondary" icon={Send} disabled={busy || changed.length > 0 || existing.size === 0} onClick={() => setConfirmRelease(true)}>{t('sClasses.releaseMarks')}</Button>
          </>
        )}
      </div>
      <Dialog open={confirmRelease} title={t('sClasses.releaseTheseMarks')} onClose={() => setConfirmRelease(false)}
        actions={<><Button variant="secondary" onClick={() => setConfirmRelease(false)}>{t('messages.cancel')}</Button><Button onClick={release}>{t('sClasses.releaseMarks')}</Button></>}>
        <p>{t('sClasses.studentsAndTheirParents')}{a.title}{t('sClasses.andGetANotice')}</p>
      </Dialog>
    </>
  );
}
