// School settings (school admin): the crest, class names, the grading scale and
// the list of incident types. Both belong to the school; every change is recorded in
// the audit log by the database.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useFreshCheck } from '../../auth/FreshCheck';
import { ArrowDown, ArrowUp, ImageUp, Plus, Save, Trash2 } from 'lucide-react';
import { Alert, Button, buttonClass, Card, ErrorState, PageHeader, Skeleton, TextField, Toggle } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { DEFAULT_SCALE, scaleError, sortBands, type GradeBand } from '../../lib/grades';
import { friendlyError, storage, supabase } from '../../lib/supabase';
import { useSchoolKind } from '../../lib/schoolKind';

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

  if (error) return <Card title="Grading scale"><ErrorState message={error} onRetry={load} /></Card>;
  if (!rows) return <Card title="Grading scale"><Skeleton lines={4} /></Card>;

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
    <Card title="Grading scale">
      <p className="mb-3 text-ink-600">
        Students and parents see each mark as a percentage and a letter, for example “85% · A”. Each grade starts at the percentage you give and runs up to the next grade. The lowest grade must start at 0%.
      </p>
      {usingDefault && (
        <Alert tone="info" title="Using the standard scale">Students and parents see this standard scale until you save your school's own. Change it below, then save.</Alert>
      )}
      <p className="my-3 text-caption text-ink-600">[Owner to fill in: the grading scale each pilot school uses]</p>
      <ul className="space-y-4" aria-label="Grades">
        {rows.map((r, i) => (
          <li key={i} className="flex flex-wrap items-end gap-3 border-b border-line pb-4">
            <TextField className="w-20" label="Letter" value={r.letter} maxLength={2} onChange={(e) => set(i, { letter: e.target.value })} />
            <TextField className="w-28" label="From (%)" inputMode="decimal" value={r.min_percent} onChange={(e) => set(i, { min_percent: e.target.value })} />
            <TextField className="min-w-40 flex-1" label="Meaning (optional)" value={r.label} maxLength={40} onChange={(e) => set(i, { label: e.target.value })} />
            <Button variant="ghost" icon={Trash2} onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</Button>
          </li>
        ))}
      </ul>
      <div className="mt-4 space-y-3">
        {rows.length < 15 && <Button variant="secondary" icon={Plus} onClick={() => setRows([...rows, { min_percent: '', letter: '', label: '' }])}>Add a grade</Button>}
        {problem && <Alert tone="warning" title="Check the scale">{problem}</Alert>}
        {result && <Alert tone={result.tone} title={result.tone === 'success' ? 'Saved' : 'Not saved'}>{result.text}</Alert>}
        <Button full icon={Save} busy={busy} disabled={Boolean(problem)} onClick={save}>Save grading scale</Button>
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

  if (error) return <Card title="Incident types"><ErrorState message={error} onRetry={load} /></Card>;
  if (!names) return <Card title="Incident types"><Skeleton lines={4} /></Card>;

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
    <Card title="Incident types">
      <p className="mb-3 text-ink-600">Teachers choose one of these when they report an incident. Removing a type does not change incidents already reported.</p>
      <ul className="divide-y divide-line" aria-label="Incident types">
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
        <TextField className="min-w-48 flex-1" label="New type" value={typed} maxLength={40} onChange={(e) => setTyped(e.target.value)}
          error={dup ? 'That type is already on the list.' : undefined} />
        <Button type="submit" variant="secondary" icon={Plus} disabled={clean.length < 2 || dup || names.length >= 30}>Add</Button>
      </form>
      <div className="mt-4 space-y-3">
        {names.length === 0 && <Alert tone="warning" title="The list is empty">Keep at least one type.</Alert>}
        {result && <Alert tone={result.tone} title={result.tone === 'success' ? 'Saved' : 'Not saved'}>{result.text}</Alert>}
        <Button full icon={Save} busy={busy} disabled={names.length === 0} onClick={save}>Save incident types</Button>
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
    <Card title="Absence-note photos">
      {!status ? (error ? <ErrorState message={error} onRetry={load} /> : <Skeleton lines={1} />) : (
        <div className="space-y-3">
          <p className="text-ink-600">Lets parents add a photo of a doctor's or parent's note. A photo may hold health details, so it is off until the attorney has reviewed it.</p>
          {status.attorney_signed_off ? (
            <Toggle label="Allow photos with absence notes" help="Only the child's teachers and the school office can open them. Every change is recorded in the audit log."
              checked={status.on} onChange={(v) => { if (!busy) void change(v); }} />
          ) : (
            <Alert tone="info" title="Waiting for the attorney's review">Photos stay off for every school until the attorney signs off. Parents type the reason instead.</Alert>
          )}
          {error && <Alert tone="error" title="Not saved">{error}</Alert>}
        </div>
      )}
    </Card>
  );
}


/**
 * Sends a crest through the upload inbox (step 3): the `upload` Edge
 * Function checks the bytes (PNG or JPEG only, never SVG), re-encodes the
 * picture and sets it on the school (set_school_brand). Contract: docs/API.md.
 */
async function sendCrest(school: string, file: File): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session) throw new Error('not_signed_in');
  const inbox = `${school}/${session.user.id}/${crypto.randomUUID()}.bin`;
  await storage.upload('inbox', inbox, file);
  const base = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '') ?? 'http://127.0.0.1:54321';
  const res = await fetch(`${base}/functions/v1/upload`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ?? '',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ purpose: 'crest', school_id: school, inbox_path: inbox }),
  });
  const body = (await res.json().catch(() => ({}))) as { path?: string; error?: string; detail?: string };
  if (!res.ok || !body.path) throw Object.assign(new Error(body.error ?? 'error'), { code: body.error, details: body.detail });
  return body.path;
}

const CREST_ERRORS = {
  svg_refused: 'SVG files cannot be used. Choose a PNG or JPEG picture of the crest.',
  wrong_type: 'That is not a PNG or JPEG picture. Choose a PNG or JPEG.',
  too_large: 'That picture is too big. Use one under 2 MB and 2 megapixels.',
  unreadable: 'That picture could not be read. Save it again as PNG or JPEG.',
} as const;

/** The school crest: PNG or JPEG, checked and re-encoded by the server. */
function SchoolCrest({ school }: { school: string }) {
  const ensureFresh = useContext(FreshContext);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const load = useCallback(async () => {
    const { data } = await supabase.from('schools').select('crest_path').eq('id', school).maybeSingle();
    const path = (data as { crest_path: string | null } | null)?.crest_path;
    setPreview(path ? await storage.openUrl('crests', path).catch(() => null) : null);
  }, [school]);
  useEffect(() => {
    void load();
  }, [load]);

  async function choose(file: File | undefined) {
    if (!file) return;
    setResult(null);
    if (!/^image\/(png|jpeg)$/.test(file.type)) return setResult({ tone: 'error', text: CREST_ERRORS.wrong_type });
    if (file.size > 2 * 1024 * 1024) return setResult({ tone: 'error', text: CREST_ERRORS.too_large });
    if (!(await ensureFresh())) return;
    setBusy(true);
    try {
      await sendCrest(school, file);
      await load();
      setResult({ tone: 'success', text: 'Crest saved. Everyone at the school sees it the next time they open the app.' });
    } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      setResult({ tone: 'error', text: (CREST_ERRORS as Record<string, string | undefined>)[code] ?? friendlyError(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="School crest">
      <div className="flex flex-wrap items-center gap-4">
        {preview
          ? <img src={preview} alt="Your school crest" className="size-16 rounded-lg border border-line object-contain" />
          : <div aria-hidden="true" className="grid size-16 place-items-center rounded-lg border border-dashed border-line text-ink-600"><ImageUp className="size-6" /></div>}
        <div className="min-w-0 flex-1">
          <p className="text-ink-600">A PNG or JPEG picture, up to 2 MB. SVG files are not accepted. The server checks the file and makes a clean copy.</p>
          <label className={`mt-3 cursor-pointer ${buttonClass('secondary')} ${busy ? 'pointer-events-none opacity-60' : ''}`}>
            <ImageUp aria-hidden="true" className="size-5" />
            {busy ? 'Checking the picture…' : preview ? 'Change the crest' : 'Upload the crest'}
            <input type="file" accept="image/png,image/jpeg" className="sr-only" disabled={busy}
              onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; void choose(f); }} />
          </label>
        </div>
      </div>
      {result && <div className="mt-3"><Alert tone={result.tone} title={result.tone === 'success' ? 'Saved' : 'Not saved'}>{result.text}</Alert></div>}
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
  if (error) return <Card title="Class names"><ErrorState message={error} onRetry={load} /></Card>;
  if (!rows) return <Card title="Class names"><Skeleton lines={4} /></Card>;
  return (
    <Card title="Class names">
      <div id="classes" className="space-y-4">
        <p>Use your school's own names, for example 1 Blue, 1 Yellow, 1 Red.{primary ? ' Primary school: grades 1 to 6.' : ''}</p>
        {result && <Alert tone={result.tone} title={result.tone === 'success' ? 'Saved' : 'Not saved'}>{result.text}</Alert>}
        <ul className="space-y-2" aria-label="Classes">
          {rows.map((c, i) => (
            <li key={c.id} className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <TextField label={`Grade ${c.grade_level} class`} value={c.draft} maxLength={20}
                  onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, draft: e.target.value } : r)))} />
              </div>
              <Button variant="secondary" icon={Save} onClick={() => void rename(c)} disabled={c.draft.trim() === c.name || !c.draft.trim()} aria-label={`Save ${c.draft}`}>Save</Button>
              <Button variant="secondary" icon={Trash2} onClick={() => void remove(c)} aria-label={`Remove ${c.name}`} />
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-end gap-2 border-t border-line pt-4">
          <div className="min-w-0 flex-1"><TextField label="New class" placeholder="1 Green" value={newName} maxLength={20} onChange={(e) => setNewName(e.target.value)} /></div>
          <div>
            <label htmlFor="new-grade" className="mb-1 block px-1 text-caption font-semibold text-ink-600">Grade</label>
            <select id="new-grade" value={newGrade} onChange={(e) => setNewGrade(e.target.value)} className="sh-control min-h-[52px] rounded-control border border-line bg-white px-3">
              {Array.from({ length: maxGrade }, (_, g) => g + 1).map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <Button icon={Plus} onClick={() => void add()} disabled={!newName.trim()}>Add class</Button>
        </div>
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
      <PageHeader title="School settings" subtitle={active.school.name} />
      <div className="space-y-4">
        <SchoolCrest school={active.school.id} />
        <ClassNames school={active.school.id} primary={kind === 'primary'} />
        <GradingScale school={active.school.id} />
        <IncidentTypes school={active.school.id} />
        <AbsencePhotos school={active.school.id} />
      </div>
    </FreshContext.Provider>
  );
}
