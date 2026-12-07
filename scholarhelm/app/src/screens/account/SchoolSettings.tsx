// School settings (school admin): the grading scale and the list of
// incident types. Both belong to the school; every change is recorded in
// the audit log by the database.
import { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import { Alert, Button, Card, ErrorState, PageHeader, Skeleton, TextField } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { scaleError, sortBands, type GradeBand } from '../../lib/grades';
import { friendlyError, supabase } from '../../lib/supabase';

interface BandDraft { min_percent: string; letter: string; label: string }
type Result = { tone: 'success' | 'error'; text: string } | null;

function GradingScale({ school }: { school: string }) {
  const [rows, setRows] = useState<BandDraft[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);

  const load = useCallback(async () => {
    setError(null);
    const { data, error: e } = await supabase.from('grading_bands').select('min_percent, letter, label').eq('school_id', school);
    if (e) return setError(friendlyError(e));
    setRows(sortBands((data as GradeBand[]) ?? []).map((b) => ({ min_percent: String(Number(b.min_percent)), letter: b.letter, label: b.label ?? '' })));
  }, [school]);
  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <Card title="Grading scale"><ErrorState message={error} onRetry={load} /></Card>;
  if (!rows) return <Card title="Grading scale"><Skeleton lines={4} /></Card>;

  const problem = scaleError(rows);
  const set = (i: number, patch: Partial<BandDraft>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  async function save() {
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
      <p className="mb-3 text-caption text-ink-600">[Owner to fill in: the grading scale each pilot school uses]</p>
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

export default function SchoolSettings() {
  const { active } = useAuth();
  if (!active?.school) return null;
  return (
    <>
      <PageHeader title="School settings" subtitle={active.school.name} />
      <div className="space-y-4">
        <GradingScale school={active.school.id} />
        <IncidentTypes school={active.school.id} />
      </div>
    </>
  );
}
