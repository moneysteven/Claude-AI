// Teacher (and admin) register: everyone starts present; tap only the
// pupils who are absent or late, then save.
import { QuickNoteButton } from '../academics/QuickNote';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { Check, ClipboardCheck, RefreshCw, Users } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, ListRow, PageHeader, Skeleton } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatTime, todayJm } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { AbsenceNotesReview } from './AbsenceNotes';
import { displayName, exceptionsFrom, MARK_LABEL, pupilsOfClass, type Mark, type Pupil } from './data';
import { t } from '../../lib/i18n';
import { registrationColour } from '../../lib/gradeColour';
import { isNoSchool, registerReminder } from '../../lib/termState';
import { useTermState } from '../../lib/useTermState';
import { NoSchoolNote } from '../home/NoSchool';
import {
  discardRegisterSave, keyFor, pendingFor, readPending, retryRegisterSave, saveRegister, startRegisterSaves,
  subscribeRegisterSaves, type SaveOutcome,
} from '../../lib/registerSave';

interface ClassRow { id: string; name: string; register: { taken_at: string } | null }

/** /register: the classes this person takes the register for, and notes to review. */
export function RegisterHome() {
  const { active, session } = useAuth();
  const uid = session?.user.id ?? null;
  // Saves kept on this phone (no signal at the time) are sent from here on.
  useEffect(() => startRegisterSaves(uid), [uid]);
  const [pending, setPending] = useState(() => new Set(readPending().filter((x) => x.user === uid).map((x) => x.args.p_class_id)));
  useEffect(() => subscribeRegisterSaves(() => setPending(new Set(readPending().filter((x) => x.user === uid).map((x) => x.args.p_class_id)))), [uid]);
  const school = active?.school?.id ?? null;
  const isAdmin = active?.role === 'school_admin';
  const teacher = useRpc<{ form_classes: ClassRow[] }>(!isAdmin && school ? 'home_teacher' : null, { p_school: school });
  const [all, setAll] = useState<ClassRow[] | null>(null);

  useEffect(() => {
    if (!isAdmin || !school) return;
    const today = todayJm();
    Promise.all([
      supabase.from('classes').select('id, name').eq('school_id', school).is('deleted_at', null).order('grade_level').order('name'),
      supabase.from('attendance_registers').select('class_id, taken_at').eq('school_id', school).eq('register_date', today).eq('session', 'day'),
    ]).then(([c, r]) => {
      const taken = new Map(((r.data as { class_id: string; taken_at: string }[]) ?? []).map((x) => [x.class_id, x.taken_at]));
      setAll(((c.data as { id: string; name: string }[]) ?? []).map((x) => ({ ...x, register: taken.has(x.id) ? { taken_at: taken.get(x.id)! } : null })));
    });
  }, [isAdmin, school]);

  const classes = isAdmin ? all : teacher.data?.form_classes ?? null;
  // The one shared term state: on a holiday or between terms, "No school today", no "To do" (31 Dec 2026).
  const term = useTermState(school);
  const off = isNoSchool(term.data);
  return (
    <>
      <PageHeader title={t('sRegister.register')} subtitle={formatDay(todayJm())} />
      <div className="space-y-4">
        <NoSchoolNote day={term.data} />
        <Card title={isAdmin ? 'All classes' : 'Your form class'}>
          {teacher.error ? <ErrorState message={teacher.error} onRetry={teacher.reload} /> : !classes ? <Skeleton lines={2} /> : classes.length === 0 ? (
            <EmptyState icon={Users} title={t('sRegister.noFormClass')}>{t('sRegister.youAreNotA')}</EmptyState>
          ) : (
            <div className="divide-y divide-line">
              {classes.map((c) => (
                <ListRow key={c.id} to={`/register/${c.id}`} icon={ClipboardCheck} title={c.name}
                  detail={c.register ? `Taken at ${formatTime(c.register.taken_at)}` : registerReminder(term.data, false)}
                  trailing={pending.has(c.id) ? <Badge kind="warning">{t('reg.pendingBadge')}</Badge>
                    : c.register ? <Badge kind="approved">{t('pill.done')}</Badge> : off ? undefined : <Badge kind="warning">{t('sRegister.toDo')}</Badge>} />
              ))}
            </div>
          )}
        </Card>
        {!isAdmin && <AbsenceNotesReview />}
      </div>
    </>
  );
}

interface Existing { id: string; version: number; taken_at: string }

type SaveView = { kind: 'idle' } | { kind: 'saving' } | SaveOutcome;

/** /register/:classId */
export function TakeRegister() {
  const { classId = '' } = useParams();
  const { session, active } = useAuth();
  const term = useTermState(active?.school?.id);
  const uid = session?.user.id ?? '';
  const today = todayJm();
  const saveKey = keyFor(uid, { p_class_id: classId, p_date: today, p_session: 'day' });
  const [pupils, setPupils] = useState<Pupil[] | null>(null);
  const [className, setClassName] = useState('');
  const [existing, setExisting] = useState<Existing | null>(null);
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [view, setView] = useState<SaveView>({ kind: 'idle' });
  const [saved, setSaved] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [ps, cls, reg] = await Promise.all([
        pupilsOfClass(classId),
        supabase.from('classes').select('name').eq('id', classId).maybeSingle(),
        // Today's register; its marks come through register_marks, which logs the opening (step 3).
        supabase.from('attendance_registers').select('id, version, taken_at')
          .eq('class_id', classId).eq('register_date', today).eq('session', 'day').maybeSingle(),
      ]);
      if (reg.error) throw reg.error;
      const start: Record<string, Mark> = Object.fromEntries(ps.map((p) => [p.id, 'present' as Mark]));
      const ex = reg.data as Existing | null;
      if (ex) {
        const { data, error } = await supabase.rpc('register_marks', { p_register: ex.id });
        if (error) throw error;
        for (const m of (data as { student_id: string; status: Mark }[]) ?? []) if (m.student_id in start) start[m.student_id] = m.status;
      }
      // A save still waiting on this phone: show those marks, not the server's older ones.
      const waiting = pendingFor(saveKey);
      if (waiting) {
        for (const id of Object.keys(start)) if (start[id] !== 'excused') start[id] = 'present';
        for (const x of waiting.args.p_exceptions) if (x.student_id in start) start[x.student_id] = x.status as Mark;
        setView(waiting.error ? { kind: 'failed', message: waiting.error, conflict: Boolean(waiting.conflict) }
          : { kind: 'waiting', offline: !navigator.onLine, nextAt: waiting.nextAt });
      }
      setPupils(ps);
      setClassName((cls.data as { name: string } | null)?.name ?? '');
      setExisting(ex);
      setMarks(start);
    } catch (e) {
      setLoadError(friendlyError(e));
    }
  }, [classId, today, saveKey]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => startRegisterSaves(uid || null), [uid]);

  const counts = useMemo(() => {
    const c = { present: 0, absent: 0, late: 0, excused: 0 };
    Object.values(marks).forEach((m) => c[m]++);
    return c;
  }, [marks]);

  // Every outcome of a save (now, or later from the phone's waiting list) comes here.
  const countsRef = useRef(counts);
  countsRef.current = counts;
  useEffect(() => subscribeRegisterSaves((key, outcome) => {
    if (key !== saveKey) return;
    if (!outcome) { setView({ kind: 'idle' }); return; }
    setView(outcome);
    if (outcome.kind === 'saved') {
      const r = outcome.result;
      setExisting({ id: r.register_id, version: r.version, taken_at: new Date().toISOString() });
      const c = countsRef.current;
      setSaved(`Saved. ${c.absent} absent, ${c.late} late. Parents of absent and late pupils have been told.`);
    }
  }), [saveKey]);

  /** One request for the whole class; kept on the phone and sent again if the signal is gone. */
  async function save() {
    if (view.kind === 'saving') return;
    setView({ kind: 'saving' });
    setSaved(null);
    await saveRegister(uid, {
      p_class_id: classId,
      p_date: today,
      p_exceptions: exceptionsFrom(marks),
      p_session: 'day',
      p_expected_version: existing?.version ?? null,
      // A new id for every tap of Save (a later change must never look like a repeat
      // of an earlier save); resends of this same save keep it, so it is counted once.
      p_client_event_id: crypto.randomUUID(),
    });
  }

  function retry() {
    setView({ kind: 'saving' });
    if (!retryRegisterSave(saveKey)) setView({ kind: 'idle' });
  }

  function reload() {
    discardRegisterSave(saveKey);
    void load();
  }

  if (loadError) return <><PageHeader title={t('sRegister.register')} /><ErrorState message={loadError} onRetry={load} /></>;
  if (!pupils) return <><PageHeader title={t('sRegister.register')} /><Skeleton lines={8} /></>;

  const choices: Mark[] = ['present', 'absent', 'late'];
  return (
    <>
      <PageHeader title={`Register ${className}`} subtitle={`${formatDay(today)}${existing ? ` · taken at ${formatTime(existing.taken_at)}` : ''}`} />
      {isNoSchool(term.data) && <div className="mb-4"><NoSchoolNote day={term.data} /></div>}
      <p className="mb-4 text-ink-600">{t('sRegister.everyoneStartsAsPresent')}</p>
      {pupils.length === 0 ? (
        <EmptyState icon={Users} title={t('sRegister.noPupilsInThis')} />
      ) : (
        <Card>
          <ul className="divide-y divide-line" aria-label={t('sRegister.pupils')}>
            {pupils.map((p) => {
              const m = marks[p.id] ?? 'present';
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-2 py-4 sm:flex-nowrap sm:gap-4">
                  {/* The full name on its own line on a phone, beside the choices on a wider screen. */}
                  <span className="flex min-w-0 basis-full items-center gap-1 sm:flex-1 sm:basis-auto">
                    <span className="min-w-0 flex-1 font-semibold">{displayName(p)}</span>
                    {/* Checkpoint 3: Spotlight, Merit or Concern in two taps. */}
                    <QuickNoteButton studentId={p.id} name={displayName(p)} />
                  </span>
                  {m === 'excused' ? (
                    <Badge kind="excused">{t('sRegister.excused')}</Badge>
                  ) : (
                    <div role="radiogroup" aria-label={`Mark for ${displayName(p)}`} className="grid w-full grid-cols-3 gap-1 rounded-control bg-fill p-1 sm:w-auto">
                      {choices.map((c) => (
                        <button key={c} type="button" role="radio" aria-checked={m === c}
                          onClick={() => setMarks({ ...marks, [p.id]: c })}
                          // Checkpoint 5: Present green, Late orange, Absent red, from the one shared function, with the word.
                          data-band={m === c ? registrationColour(c).band : undefined}
                          style={m === c ? { borderColor: registrationColour(c).colour, color: registrationColour(c).ink } : undefined}
                          className={`inline-flex min-h-11 min-w-20 items-center justify-center gap-2 rounded-chip border-2 px-4 font-semibold ${
                            m === c ? 'bg-white' : 'border-transparent bg-transparent text-ink'
                          }`}>
                          {m === c && <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: registrationColour(c).colour }} />}
                          {MARK_LABEL[c]}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <div className="sh-card sticky bottom-24 z-20 mt-4 space-y-4 rounded-sheet border border-transparent bg-white p-4 shadow-dialog lg:bottom-4">
        <p aria-live="polite">
          <strong>{counts.present}</strong> {t('sRegister.present')} <strong>{counts.absent}</strong> {t('sRegister.absent')} <strong>{counts.late}</strong> {t('sRegister.late')}
          {counts.excused ? <> · <strong>{counts.excused}</strong> {t('sRegister.excused2')}</> : null}
        </p>
        <p className="sr-only" aria-live="polite" data-save-state={view.kind}>
          {view.kind === 'saving' ? t('reg.saving') : view.kind === 'waiting' ? t('reg.waitingTitle') : view.kind === 'failed' ? t('study.notSaved') : ''}
        </p>
        {view.kind === 'waiting' && (
          <Alert tone="warning" title={t('reg.waitingTitle')}>
            {view.offline ? t('reg.waitingOffline') : t('reg.waitingSlow')}
            <Button variant="ghost" icon={RefreshCw} onClick={retry}>{t('reg.tryNow')}</Button>
          </Alert>
        )}
        {view.kind === 'failed' && (
          <Alert tone="error" title={t('study.notSaved')}>
            {view.message}
            <span className="mt-2 flex flex-wrap gap-2">
              {view.conflict
                ? <Button variant="ghost" onClick={reload}>{t('sRegister.reload')}</Button>
                : <Button variant="ghost" icon={RefreshCw} onClick={retry}>{t('reg.retry')}</Button>}
            </span>
          </Alert>
        )}
        {view.kind === 'saved' && saved && <Alert tone="success" title={t('sRegister.registerSaved')}>{saved}</Alert>}
        <Button full icon={Check} busy={view.kind === 'saving'} onClick={save} disabled={pupils.length === 0}>
          {existing ? 'Save changes' : 'Save register'}
        </Button>
      </div>
    </>
  );
}

