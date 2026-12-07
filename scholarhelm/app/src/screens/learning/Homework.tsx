// Student homework: what's due, tick it done. Teachers set homework
// from a subject page (SetHomework below).
import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Check, Plus } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, PageHeader, Skeleton, TextField } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, todayJm } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { daysBefore } from '../attendance/data';

interface HomeworkRow {
  id: string;
  title: string;
  details: string | null;
  set_on: string;
  due_on: string;
  class_subjects: { subjects: { name: string } };
}

export function dueLabel(due: string, today: string): string {
  if (due < today) return 'Overdue';
  if (due === today) return 'Due today';
  const tomorrow = new Date(`${today}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  if (due === tomorrow.toISOString().slice(0, 10)) return 'Due tomorrow';
  return `Due ${formatDay(due)}`;
}

export default function Homework() {
  const { session } = useAuth();
  const today = todayJm();
  const [rows, setRows] = useState<HomeworkRow[] | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const [h, c] = await Promise.all([
      supabase.from('homework').select('id, title, details, set_on, due_on, class_subjects(subjects(name))')
        .gte('due_on', daysBefore(today, 14)).order('due_on'),
      supabase.from('homework_completions').select('homework_id'),
    ]);
    if (h.error || c.error) return setError(friendlyError(h.error ?? c.error));
    setRows((h.data as unknown as HomeworkRow[]) ?? []);
    setDone(new Set(((c.data as { homework_id: string }[]) ?? []).map((x) => x.homework_id)));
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

  const upcoming = (rows ?? []).filter((r) => r.due_on >= today);
  const past = (rows ?? []).filter((r) => r.due_on < today);

  const list = (items: HomeworkRow[]) => (
    <ul className="divide-y divide-line">
      {items.map((h) => {
        const isDone = done.has(h.id);
        const late = !isDone && h.due_on < today;
        return (
          <li key={h.id} className="flex items-start gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{h.title}</p>
              <p className="text-caption text-ink-600">{h.class_subjects.subjects.name} · {dueLabel(h.due_on, today)}</p>
              {h.details && <p className="mt-1 whitespace-pre-line">{h.details}</p>}
            </div>
            {late && <Badge kind="overdue">Overdue</Badge>}
            <Button variant={isDone ? 'primary' : 'secondary'} icon={isDone ? Check : undefined} busy={busy === h.id}
              aria-pressed={isDone} onClick={() => toggle(h.id)}>
              {isDone ? 'Done' : 'Mark done'}
            </Button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <PageHeader title="Homework" />
      {error && <div className="mb-4"><ErrorState message={error} onRetry={load} /></div>}
      {!rows ? <Skeleton lines={5} /> : (
        <div className="space-y-4">
          <Card title="Coming up">
            {upcoming.length === 0 ? <EmptyState icon={BookOpen} title="Nothing due">No homework set for the coming days.</EmptyState> : list(upcoming)}
          </Card>
          {past.length > 0 && <Card title="Last two weeks">{list(past.reverse())}</Card>}
        </div>
      )}
    </>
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
        {sent && <Alert tone="success" title="Homework set">Students in this class will see it in Homework.</Alert>}
        <Button variant="secondary" icon={Plus} onClick={() => { setOpen(true); setSent(false); }}>Set homework</Button>
      </div>
    );
  }
  return (
    <Card title="Set homework">
      <form onSubmit={post} className="space-y-4">
        <TextField label="Title" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
        <div>
          <label htmlFor="hw-details" className="mb-1 block font-semibold">Details (optional)</label>
          <textarea id="hw-details" rows={3} maxLength={4000} value={details} onChange={(e) => setDetails(e.target.value)}
            className="w-full rounded-control border border-ink-500 bg-white p-3" />
        </div>
        <TextField label="Due" type="date" required min={today} value={due} onChange={(e) => setDue(e.target.value)} />
        {error && <Alert tone="error" title="Not set">{error}</Alert>}
        <div className="flex gap-2">
          <Button type="submit" busy={busy}>Set homework</Button>
          <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
        </div>
      </form>
    </Card>
  );
}
