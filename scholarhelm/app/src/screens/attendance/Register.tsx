// Teacher (and admin) register: everyone starts present; tap only the
// pupils who are absent or late, then save.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { Check, ClipboardCheck, Users } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, ListRow, PageHeader, Skeleton } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatTime, todayJm } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { AbsenceNotesReview } from './AbsenceNotes';
import { displayName, exceptionsFrom, MARK_LABEL, pupilsOfClass, type Mark, type Pupil } from './data';
import { t } from '../../lib/i18n';
import { registrationColour } from '../../lib/gradeColour';

interface ClassRow { id: string; name: string; register: { taken_at: string } | null }

/** /register: the classes this person takes the register for, and notes to review. */
export function RegisterHome() {
  const { active } = useAuth();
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
  return (
    <>
      <PageHeader title={t('sRegister.register')} subtitle={formatDay(todayJm())} />
      <div className="space-y-4">
        <Card title={isAdmin ? 'All classes' : 'Your form class'}>
          {teacher.error ? <ErrorState message={teacher.error} onRetry={teacher.reload} /> : !classes ? <Skeleton lines={2} /> : classes.length === 0 ? (
            <EmptyState icon={Users} title={t('sRegister.noFormClass')}>{t('sRegister.youAreNotA')}</EmptyState>
          ) : (
            <div className="divide-y divide-line">
              {classes.map((c) => (
                <ListRow key={c.id} to={`/register/${c.id}`} icon={ClipboardCheck} title={c.name}
                  detail={c.register ? `Taken at ${formatTime(c.register.taken_at)}` : 'Not taken yet'}
                  trailing={c.register ? <Badge kind="approved">{t('pill.done')}</Badge> : <Badge kind="warning">{t('sRegister.toDo')}</Badge>} />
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

/** /register/:classId */
export function TakeRegister() {
  const { classId = '' } = useParams();
  const today = todayJm();
  const [pupils, setPupils] = useState<Pupil[] | null>(null);
  const [className, setClassName] = useState('');
  const [existing, setExisting] = useState<Existing | null>(null);
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [eventId, setEventId] = useState(() => crypto.randomUUID());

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
      setPupils(ps);
      setClassName((cls.data as { name: string } | null)?.name ?? '');
      setExisting(ex);
      setMarks(start);
    } catch (e) {
      setLoadError(friendlyError(e));
    }
  }, [classId, today]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const c = { present: 0, absent: 0, late: 0, excused: 0 };
    Object.values(marks).forEach((m) => c[m]++);
    return c;
  }, [marks]);

  async function save() {
    setSaving(true);
    setSaveError(null);
    setSaved(null);
    const { data, error } = await supabase.rpc('submit_register', {
      p_class_id: classId,
      p_date: today,
      p_exceptions: exceptionsFrom(marks),
      p_session: 'day',
      p_expected_version: existing?.version ?? null,
      p_client_event_id: eventId,
    });
    setSaving(false);
    if (error) {
      setSaveError(friendlyError(error));
      return;
    }
    const r = data as { register_id: string; version: number; changed: number };
    setExisting({ id: r.register_id, version: r.version, taken_at: new Date().toISOString() });
    setEventId(crypto.randomUUID());
    setSaved(`Saved. ${counts.absent} absent, ${counts.late} late. Parents of absent and late pupils have been told.`);
  }

  if (loadError) return <><PageHeader title={t('sRegister.register')} /><ErrorState message={loadError} onRetry={load} /></>;
  if (!pupils) return <><PageHeader title={t('sRegister.register')} /><Skeleton lines={8} /></>;

  const choices: Mark[] = ['present', 'absent', 'late'];
  return (
    <>
      <PageHeader title={`Register ${className}`} subtitle={`${formatDay(today)}${existing ? ` · taken at ${formatTime(existing.taken_at)}` : ''}`} />
      <p className="mb-4 text-ink-600">{t('sRegister.everyoneStartsAsPresent')}</p>
      {pupils.length === 0 ? (
        <EmptyState icon={Users} title={t('sRegister.noPupilsInThis')} />
      ) : (
        <Card>
          <ul className="divide-y divide-line" aria-label={t('sRegister.pupils')}>
            {pupils.map((p) => {
              const m = marks[p.id] ?? 'present';
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-2 py-3 sm:flex-nowrap sm:gap-3">
                  {/* The full name on its own line on a phone, beside the choices on a wider screen. */}
                  <span className="min-w-0 basis-full font-semibold sm:flex-1 sm:basis-auto">{displayName(p)}</span>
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
                          className={`inline-flex min-h-11 min-w-20 items-center justify-center gap-1.5 rounded-chip border-2 px-3 font-semibold ${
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
      <div className="sh-card sticky bottom-24 z-20 mt-4 space-y-3 rounded-sheet border border-transparent bg-white p-4 shadow-dialog lg:bottom-4">
        <p aria-live="polite">
          <strong>{counts.present}</strong> {t('sRegister.present')} <strong>{counts.absent}</strong> {t('sRegister.absent')} <strong>{counts.late}</strong> {t('sRegister.late')}
          {counts.excused ? <> · <strong>{counts.excused}</strong> {t('sRegister.excused2')}</> : null}
        </p>
        {saveError && <Alert tone="error" title={t('study.notSaved')}>{saveError}{saveError.includes('Reload') && <Button variant="ghost" onClick={load}>{t('sRegister.reload')}</Button>}</Alert>}
        {saved && <Alert tone="success" title={t('sRegister.registerSaved')}>{saved}</Alert>}
        <Button full icon={Check} busy={saving} onClick={save} disabled={pupils.length === 0}>
          {existing ? 'Save changes' : 'Save register'}
        </Button>
      </div>
    </>
  );
}

