// School settings (school admin): class names, the grading scale and the list of
// incident types. Both belong to the school; every change is recorded in
// the audit log by the database.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useFreshCheck } from '../../auth/FreshCheck';
import { ArrowDown, ArrowUp, ImagePlus, MapPin, Plus, Save, Trash2 } from 'lucide-react';
import { Alert, Button, Card, ErrorState, ListRow, PageHeader, Skeleton, TextField, Toggle } from '../../design';
import { t } from '../../lib/i18n';
import { activeSchoolName } from '../../lib/schoolName';
import { useAuth } from '../../auth/AuthProvider';
import { DEFAULT_SCALE, scaleError, sortBands, type GradeBand } from '../../lib/grades';
import { friendlyError, storage, supabase } from '../../lib/supabase';
import { useSchoolKind } from '../../lib/schoolKind';
import { BAND_FILL, cutoffError, cutoffsFromRow, DEFAULT_CUTOFFS, legend, type SchoolCutoffs } from '../../lib/gradeColour';
import { fetchCutoffsRow, rememberCutoffs } from '../../lib/cutoffs';
import { whenScreenReady } from '../../lib/ready';
import { HelmSettingsCard } from '../../helm/HelmSettings';

interface BandDraft { min_percent: string; letter: string; label: string }
type Result = { tone: 'success' | 'error'; text: string } | null;

/** Saving school settings needs a fresh code first (docs/PHASES.md, step 3). */
const FreshContext = createContext<() => Promise<boolean>>(async () => true);

function GradingScale({ school }: { school: string }) {
  const ensureFresh = useContext(FreshContext);
  const [rows, setRows] = useState<BandDraft[] | null>(null);
  const [usingDefault, setUsingDefault] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);

  const load = useCallback(async () => {
    setError(null);
    const { data, error: e } = await supabase.from('grading_bands').select('min_percent, letter, label').eq('school_id', school);
    if (e) return setError(friendlyError(e));
    const own = (data as GradeBand[]) ?? [];
    setUsingDefault(own.length === 0);
    setRows(sortBands(own.length ? own : DEFAULT_SCALE).map((b) => ({ min_percent: String(Number(b.min_percent)), letter: b.letter, label: b.label ?? '' })));
  }, [school]);
  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <Card title={t('sSchoolSettings.gradingScale')}><ErrorState message={error} onRetry={load} /></Card>;
  if (!rows) return <Card title={t('sSchoolSettings.gradingScale')}><Skeleton lines={4} /></Card>;

  const problem = scaleError(rows);
  const set = (i: number, patch: Partial<BandDraft>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  async function save() {
    if (!(await ensureFresh())) return;
    setBusy(true);
    setResult(null);
    const bands = rows!.map((r) => ({ min_percent: Number(r.min_percent), letter: r.letter.trim().toUpperCase(), label: r.label.trim() || null }));
    const { data, error: e } = await supabase.rpc('set_grading_scale', { p_school: school, p_bands: bands });
    setBusy(false);
    if (e) return setResult({ tone: 'error', text: friendlyError(e) });
    await load();
    setResult({ tone: 'success', text: data === 0 ? 'Scale removed. Students and parents see percentages only.' : `Scale saved with ${data} grades.` });
  }

  return (
    <Card title={t('sSchoolSettings.gradingScale')}>
      <p className="mb-3 text-ink-600">
        {t('sSchoolSettings.studentsAndParentsSee')}
      </p>
      {usingDefault && (
        <Alert tone="info" title={t('sSchoolSettings.usingTheStandardScale')}>{t('sSchoolSettings.studentsAndParentsSee2')}</Alert>
      )}
      <p className="my-3 text-caption text-ink-600">{t('sSchoolSettings.ownerToFillIn')}</p>
      <ul className="space-y-4" aria-label={t('quick.grades')}>
        {rows.map((r, i) => (
          <li key={i} className="flex flex-wrap items-end gap-3 border-b border-line pb-4">
            <TextField className="w-20" label={t('sSchoolSettings.letter')} value={r.letter} maxLength={2} onChange={(e) => set(i, { letter: e.target.value })} />
            <TextField className="w-28" label={t('sSchoolSettings.from')} inputMode="decimal" value={r.min_percent} onChange={(e) => set(i, { min_percent: e.target.value })} />
            <TextField className="min-w-40 flex-1" label={t('sSchoolSettings.meaningOptional')} value={r.label} maxLength={40} onChange={(e) => set(i, { label: e.target.value })} />
            <Button variant="ghost" icon={Trash2} onClick={() => setRows(rows.filter((_, j) => j !== i))}>{t('mfa.removeButton')}</Button>
          </li>
        ))}
      </ul>
      <div className="mt-4 space-y-3">
        {rows.length < 15 && <Button variant="secondary" icon={Plus} onClick={() => setRows([...rows, { min_percent: '', letter: '', label: '' }])}>{t('sSchoolSettings.addAGrade')}</Button>}
        {problem && <Alert tone="warning" title={t('sSchoolSettings.checkTheScale')}>{problem}</Alert>}
        {result && <Alert tone={result.tone} title={result.tone === 'success' ? 'Saved' : 'Not saved'}>{result.text}</Alert>}
        <Button full icon={Save} busy={busy} disabled={Boolean(problem)} onClick={save}>{t('sSchoolSettings.saveGradingScale')}</Button>
      </div>
    </Card>
  );
}

interface CutoffDraft { gg: string; gw: string; ag: string; aw: string }
const draftOf = (c: SchoolCutoffs): CutoffDraft => ({ gg: String(c.grade.good), gw: String(c.grade.watch), ag: String(c.attendance.good), aw: String(c.attendance.watch) });

/** Checkpoint 2: where Good (green), Watch (orange) and Support (red) start, with separate cut-offs for attendance. */
function ColourCutoffs({ school }: { school: string }) {
  const ensureFresh = useContext(FreshContext);
  const [draft, setDraft] = useState<CutoffDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const load = useCallback(async () => {
    setError(null);
    const { data, error: e } = await fetchCutoffsRow(school);
    if (e) return setError(friendlyError(e));
    setDraft(draftOf(cutoffsFromRow(data as Parameters<typeof cutoffsFromRow>[0])));
  }, [school]);
  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <Card title={t('sSchoolSettings.colourCutoffs')}><ErrorState message={error} onRetry={load} /></Card>;
  if (!draft) return <Card title={t('sSchoolSettings.colourCutoffs')}><Skeleton lines={4} /></Card>;

  const problem = cutoffError(draft.gg, draft.gw, 'marks') ?? cutoffError(draft.ag, draft.aw, 'attendance');
  const set = (patch: Partial<CutoffDraft>) => { setDraft({ ...draft, ...patch }); setResult(null); };
  const cut: SchoolCutoffs | null = problem ? null : {
    grade: { good: Number(draft.gg), watch: Number(draft.gw) },
    attendance: { good: Number(draft.ag), watch: Number(draft.aw) },
  };

  async function save() {
    if (!cut || !(await ensureFresh())) return;
    setBusy(true);
    setResult(null);
    const { data, error: e } = await supabase.rpc('set_colour_cutoffs', {
      p_school: school, p_grade_good: cut.grade.good, p_grade_watch: cut.grade.watch,
      p_attendance_good: cut.attendance.good, p_attendance_watch: cut.attendance.watch,
    });
    setBusy(false);
    if (e) return setResult({ tone: 'error', text: friendlyError(e) });
    const saved = cutoffsFromRow(data as Parameters<typeof cutoffsFromRow>[0]);
    rememberCutoffs(school, saved);
    setDraft(draftOf(saved));
    setResult({ tone: 'success', text: t('sSchoolSettings.coloursSaved') });
  }

  const pair = (title: string, good: keyof CutoffDraft, watch: keyof CutoffDraft, kind: 'grade' | 'attendance') => (
    <fieldset className="space-y-3 border-b border-line pb-4">
      <legend className="sh-group-title mb-2">{title}</legend>
      <div className="grid grid-cols-2 items-end gap-3">
        <TextField label={t('sSchoolSettings.goodFrom')} inputMode="decimal" value={draft[good]} onChange={(e) => set({ [good]: e.target.value })} />
        <TextField label={t('sSchoolSettings.watchFrom')} inputMode="decimal" value={draft[watch]} onChange={(e) => set({ [watch]: e.target.value })} />
      </div>
      {cut && (
        <ul className="flex flex-wrap gap-2" aria-label={`${t('sSchoolSettings.colourPreview')}: ${title}`}>
          {legend(cut[kind]).map((l) => (
            <li key={l.band} data-band={l.band} className="sh-grade-pill sh-num inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-caption font-semibold">
              <span aria-hidden="true" className="size-2 rounded-full" style={{ background: BAND_FILL[l.band] }} />{l.text}
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );

  return (
    <Card title={t('sSchoolSettings.colourCutoffs')}>
      <div id="colour-cutoffs" className="space-y-4">
        <p className="text-ink-600">{t('sSchoolSettings.colourCutoffsBody')}</p>
        {pair(t('sSchoolSettings.colourMarks'), 'gg', 'gw', 'grade')}
        {pair(t('sSchoolSettings.colourAttendance'), 'ag', 'aw', 'attendance')}
        <p className="text-caption text-ink-600">{t('sSchoolSettings.colourDefaults')}</p>
        {problem && <Alert tone="warning" title={t('sSchoolSettings.checkCutoffs')}>{problem}</Alert>}
        {result && <Alert tone={result.tone} title={result.tone === 'success' ? 'Saved' : 'Not saved'}>{result.text}</Alert>}
        <Button variant="secondary" onClick={() => set(draftOf(DEFAULT_CUTOFFS))}>{t('sSchoolSettings.useStandard')}</Button>
        <Button full icon={Save} busy={busy} disabled={Boolean(problem)} onClick={save}>{t('sSchoolSettings.saveColours')}</Button>
      </div>
    </Card>
  );
}

function IncidentTypes({ school }: { school: string }) {
  const ensureFresh = useContext(FreshContext);
  const [names, setNames] = useState<string[] | null>(null);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);

  const load = useCallback(async () => {
    setError(null);
    const { data, error: e } = await supabase.from('incident_categories').select('name').eq('school_id', school).eq('active', true).order('sort');
    if (e) return setError(friendlyError(e));
    setNames(((data as { name: string }[]) ?? []).map((d) => d.name));
  }, [school]);
  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <Card title={t('sSchoolSettings.incidentTypes')}><ErrorState message={error} onRetry={load} /></Card>;
  if (!names) return <Card title={t('sSchoolSettings.incidentTypes')}><Skeleton lines={4} /></Card>;

  const clean = typed.trim().replace(/\s+/g, ' ');
  const dup = names.some((n) => n.toLowerCase() === clean.toLowerCase());
  const move = (i: number, d: -1 | 1) => {
    const next = [...names];
    const t = next[i]!;
    next[i] = next[i + d]!;
    next[i + d] = t;
    setNames(next);
  };

  async function save() {
    if (!(await ensureFresh())) return;
    setBusy(true);
    setResult(null);
    const { data, error: e } = await supabase.rpc('set_incident_categories', { p_school: school, p_names: names });
    setBusy(false);
    if (e) return setResult({ tone: 'error', text: friendlyError(e) });
    await load();
    setResult({ tone: 'success', text: `List saved with ${data} types.` });
  }

  return (
    <Card title={t('sSchoolSettings.incidentTypes')}>
      <p className="mb-3 text-ink-600">{t('sSchoolSettings.teachersChooseOneOf')}</p>
      <ul className="divide-y divide-line" aria-label={t('sSchoolSettings.incidentTypes')}>
        {names.map((n, i) => (
          <li key={n} className="flex items-center gap-2 py-2">
            <span className="min-w-0 flex-1">{n}</span>
            <Button variant="ghost" icon={ArrowUp} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${n} up`} />
            <Button variant="ghost" icon={ArrowDown} disabled={i === names.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${n} down`} />
            <Button variant="ghost" icon={Trash2} onClick={() => setNames(names.filter((x) => x !== n))} aria-label={`Remove ${n}`} />
          </li>
        ))}
      </ul>
      <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(e) => {
        e.preventDefault();
        if (clean.length >= 2 && !dup) {
          setNames([...names, clean]);
          setTyped('');
        }
      }}>
        <TextField className="min-w-48 flex-1" label={t('sSchoolSettings.newType')} value={typed} maxLength={40} onChange={(e) => setTyped(e.target.value)}
          error={dup ? 'That type is already on the list.' : undefined} />
        <Button type="submit" variant="secondary" icon={Plus} disabled={clean.length < 2 || dup || names.length >= 30}>{t('sSchoolSettings.add')}</Button>
      </form>
      <div className="mt-4 space-y-3">
        {names.length === 0 && <Alert tone="warning" title={t('sSchoolSettings.theListIsEmpty')}>{t('sSchoolSettings.keepAtLeastOne')}</Alert>}
        {result && <Alert tone={result.tone} title={result.tone === 'success' ? 'Saved' : 'Not saved'}>{result.text}</Alert>}
        <Button full icon={Save} busy={busy} disabled={names.length === 0} onClick={save}>{t('sSchoolSettings.saveIncidentTypes')}</Button>
      </div>
    </Card>
  );
}

/** Absence-note photos: off until the attorney signs off (recorded by the owner), then this school's admin decides. */
function AbsencePhotos({ school }: { school: string }) {
  const ensureFresh = useContext(FreshContext);
  const [status, setStatus] = useState<{ attorney_signed_off: boolean; on: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data, error: e } = await supabase.rpc('absence_photos_status', { p_school: school });
    if (e) return setError(friendlyError(e));
    setError(null);
    setStatus(data as { attorney_signed_off: boolean; on: boolean });
  }, [school]);
  useEffect(() => {
    void load();
  }, [load]);
  async function change(on: boolean) {
    if (!(await ensureFresh())) return;
    setBusy(true);
    const { error: e } = await supabase.rpc('set_absence_photos', { p_school: school, p_on: on });
    setBusy(false);
    if (e) return setError(friendlyError(e));
    await load();
  }
  return (
    <Card title={t('sSchoolSettings.absenceNotePhotos')}>
      {!status ? (error ? <ErrorState message={error} onRetry={load} /> : <Skeleton lines={1} />) : (
        <div className="space-y-3">
          <p className="text-ink-600">{t('sSchoolSettings.letsParentsAddA')}</p>
          {status.attorney_signed_off ? (
            <Toggle label={t('sSchoolSettings.allowPhotosWithAbsence')} help="Only the child's teachers and the school office can open them. Every change is recorded in the audit log."
              checked={status.on} onChange={(v) => { if (!busy) void change(v); }} />
          ) : (
            <Alert tone="info" title={t('sSchoolSettings.waitingForTheAttorney')}>{t('sSchoolSettings.photosStayOffFor')}</Alert>
          )}
          {error && <Alert tone="error" title={t('study.notSaved')}>{error}</Alert>}
        </div>
      )}
    </Card>
  );
}


interface ClassName { id: string; name: string; grade_level: number }

/** Class names: each school names its own classes (for example 1 Blue, 1 Yellow). */
function ClassNames({ school, primary }: { school: string; primary: boolean }) {
  const ensureFresh = useContext(FreshContext);
  const [rows, setRows] = useState<(ClassName & { draft: string })[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result>(null);
  const [newName, setNewName] = useState('');
  const [newGrade, setNewGrade] = useState('1');
  const maxGrade = primary ? 6 : 13;
  const load = useCallback(async () => {
    const { data, error: e } = await supabase.from('classes').select('id, name, grade_level').eq('school_id', school).is('deleted_at', null).order('grade_level').order('name');
    if (e) return setError(friendlyError(e));
    setRows(((data as ClassName[]) ?? []).map((c) => ({ ...c, draft: c.name })));
  }, [school]);
  useEffect(() => {
    void load();
  }, [load]);
  async function rename(c: ClassName & { draft: string }) {
    if (!(await ensureFresh())) return;
    setResult(null);
    const { error: e } = await supabase.rpc('rename_class', { p_class_id: c.id, p_name: c.draft });
    if (e) return setResult({ tone: 'error', text: friendlyError(e) });
    setResult({ tone: 'success', text: `Renamed to ${c.draft.trim()}. Teachers and parents see the new name now.` });
    await load();
  }
  async function add() {
    if (!(await ensureFresh())) return;
    setResult(null);
    const { error: e } = await supabase.rpc('add_class', { p_school: school, p_name: newName, p_grade_level: Number(newGrade) });
    if (e) return setResult({ tone: 'error', text: friendlyError(e) });
    setResult({ tone: 'success', text: `${newName.trim()} added.` });
    setNewName('');
    await load();
  }
  async function remove(c: ClassName) {
    if (!(await ensureFresh())) return;
    setResult(null);
    const { error: e } = await supabase.rpc('remove_class', { p_class_id: c.id });
    if (e) return setResult({ tone: 'error', text: friendlyError(e) });
    setResult({ tone: 'success', text: `${c.name} removed.` });
    await load();
  }
  if (error) return <Card title={t('overview.classNames')}><ErrorState message={error} onRetry={load} /></Card>;
  if (!rows) return <Card title={t('overview.classNames')}><Skeleton lines={4} /></Card>;
  return (
    <Card title={t('overview.classNames')}>
      <div id="classes" className="space-y-4">
        <p>{t('sSchoolSettings.useYourSchoolS')}{primary ? ' Primary school: grades 1 to 6.' : ''}</p>
        {result && <Alert tone={result.tone} title={result.tone === 'success' ? 'Saved' : 'Not saved'}>{result.text}</Alert>}
        <ul className="space-y-2" aria-label={t('quick.classes')}>
          {rows.map((c, i) => (
            <li key={c.id} className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <TextField label={`Grade ${c.grade_level} class`} value={c.draft} maxLength={20}
                  onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, draft: e.target.value } : r)))} />
              </div>
              <Button variant="secondary" icon={Save} onClick={() => void rename(c)} disabled={c.draft.trim() === c.name || !c.draft.trim()} aria-label={`Save ${c.draft}`}>{t('sSchoolSettings.save')}</Button>
              <Button variant="secondary" icon={Trash2} onClick={() => void remove(c)} aria-label={`Remove ${c.name}`} />
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-end gap-2 border-t border-line pt-4">
          <div className="min-w-0 flex-1"><TextField label={t('sSchoolSettings.newClass')} placeholder={t('sSchoolSettings.1Green')} value={newName} maxLength={20} onChange={(e) => setNewName(e.target.value)} /></div>
          <div>
            <label htmlFor="new-grade" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sSchoolSettings.grade')}</label>
            <select id="new-grade" value={newGrade} onChange={(e) => setNewGrade(e.target.value)} className="sh-control min-h-[52px] rounded-control border border-line bg-white px-3">
              {Array.from({ length: maxGrade }, (_, g) => g + 1).map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <Button icon={Plus} onClick={() => void add()} disabled={!newName.trim()}>{t('sSchoolSettings.addClass')}</Button>
        </div>
      </div>
    </Card>
  );
}

/**
 * The school crest (step 3): PNG or JPEG only. The file goes into the
 * private inbox; the `upload` function checks it, re-encodes it at most
 * 512 px and sets it on the school (set_school_brand). Needs a fresh code.
 */
function SchoolCrest({ school }: { school: string }) {
  const ensureFresh = useContext(FreshContext);
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<Result>(null);
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const show = useCallback(async (path: string | null) => {
    if (!path) return setPreview(null);
    try {
      setPreview(await storage.openUrl('crests', path));
    } catch {
      setPreview(null);
    }
  }, []);
  useEffect(() => {
    // The crest waits until the rest of the page is on screen: a browser opens only six
    // connections to one server at a time, and this request made the page's own data wait
    // for a second trip on a slow signal (open time, CI 28 December 2026).
    let live = true;
    void whenScreenReady().then(() => live ? supabase.from('schools').select('crest_path').eq('id', school).maybeSingle() : null)
      .then((r) => { if (live && r) void show((r.data as { crest_path: string | null } | null)?.crest_path ?? null); });
    return () => { live = false; };
  }, [school, show]);
  async function pick(file: File | undefined) {
    if (!file) return;
    setResult(null);
    if (!/^image\/(png|jpeg)$/.test(file.type)) return setResult({ tone: 'error', text: t('crest.onlyPngJpeg') });
    if (!(await ensureFresh())) return;
    setBusy(true);
    try {
      const path = await storage.checked('crest', school, null, file);
      await show(path);
      setResult({ tone: 'success', text: t('crest.saved') });
    } catch (e) {
      setResult({ tone: 'error', text: friendlyError(e) });
    }
    setBusy(false);
  }
  return (
    <Card title={t('crest.title')}>
      <div className="space-y-3">
        <p className="text-ink-600">{t('crest.body')}</p>
        {preview && <img src={preview} alt={t('crest.current')} width={96} height={96} className="size-24 rounded-control bg-page object-contain p-2" />}
        {result && <Alert tone={result.tone} title={result.tone === 'success' ? t('crest.savedTitle') : t('crest.notSaved')}>{result.text}</Alert>}
        {/* A visible button opens the hidden file picker, so keyboard focus is always on something you can see. */}
        <input ref={picker} type="file" accept="image/png,image/jpeg" hidden tabIndex={-1} aria-hidden="true"
          onChange={(e) => { void pick(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
        <Button variant="secondary" icon={ImagePlus} busy={busy} onClick={() => picker.current?.click()}>{t('crest.choose')}</Button>
      </div>
    </Card>
  );
}

export default function SchoolSettings() {
  const { active } = useAuth();
  const kind = useSchoolKind(active?.school?.id);
  const fresh = useFreshCheck();
  if (!active?.school) return null;
  return (
    <FreshContext.Provider value={fresh.ensure}>
      {fresh.dialog}
      <PageHeader title={t('sSchoolSettings.schoolSettings')} subtitle={activeSchoolName(active, '')} />
      <div className="space-y-4">
        {/* 30 December 2026: where families see the school on the map (its own screen; saving asks for a fresh code there). */}
        <Card flush><ListRow to="/school-settings/gate-pin" icon={MapPin} title={t('gp.row')} detail={t('gp.rowDetail')} /></Card>
        <ClassNames school={active.school.id} primary={kind === 'primary'} />
        <GradingScale school={active.school.id} />
        <ColourCutoffs school={active.school.id} />
        <IncidentTypes school={active.school.id} />
        <AbsencePhotos school={active.school.id} />
        <SchoolCrest school={active.school.id} />
        {/* 29 December 2026: @Helm, the school assistant (switches, daily limit, questions asked). */}
        <HelmSettingsCard school={active.school.id} />
      </div>
    </FreshContext.Provider>
  );
}
