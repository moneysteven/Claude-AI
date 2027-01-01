// Stage 2, Checkpoint 3 (Friday 1 January 2027): the report-card comment bank. Short comments shared by
// the staff of one school (public.comment_bank). Tap one to add it to the report comment; "{name}" becomes
// the pupil's first name. Each teacher adds their own; the author (or the office) can delete one.
import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Alert, Button, Group, Segmented, TextField } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { friendlyError, supabase } from '../../lib/supabase';
import { t } from '../../lib/i18n';

type Category = 'strength' | 'effort' | 'next_step' | 'general';
interface Comment { id: string; category: Category; body: string; created_by: string }
const CATS: Category[] = ['strength', 'effort', 'next_step', 'general'];

/** "{name}" becomes the pupil's first name. */
export function fillName(body: string, fullName: string): string {
  const first = fullName.trim().split(/\s+/)[0] ?? '';
  return body.replace(/\{name\}/g, first);
}

export function CommentBank({ pupilName, onPick }: { pupilName: string; onPick: (text: string) => void }) {
  const { active, session } = useAuth();
  const school = active?.school?.id;
  const admin = active?.role === 'school_admin';
  const [rows, setRows] = useState<Comment[] | null>(null);
  const [cat, setCat] = useState<Category>('strength');
  const [draft, setDraft] = useState('');
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!school) return;
    void supabase.from('comment_bank').select('id, category, body, created_by').eq('school_id', school).order('created_at')
      .then(({ data, error }) => {
        if (error) setNote({ ok: false, text: friendlyError(error) });
        else setRows((data as Comment[]) ?? []);
      });
  }, [school, tick]);
  async function add(e: FormEvent) {
    e.preventDefault();
    if (!school || draft.trim().length < 5) { setNote({ ok: false, text: t('cb.tooShort') }); return; }
    const { error } = await supabase.from('comment_bank').insert({ school_id: school, category: cat, body: draft.trim(), created_by: session?.user.id });
    if (error) setNote({ ok: false, text: friendlyError(error) });
    else { setNote({ ok: true, text: t('cb.added') }); setDraft(''); setAdding(false); setTick((n) => n + 1); }
  }
  async function remove(c: Comment) {
    const { error } = await supabase.from('comment_bank').delete().eq('id', c.id);
    setNote(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: t('cb.removed') });
    setTick((n) => n + 1);
  }
  const shown = (rows ?? []).filter((c) => c.category === cat);
  return (
    <Group title={t('cb.title')} count={rows?.length ?? null} flush={false} testid="comment-bank">
      <div className="space-y-3">
        <Segmented label={t('cb.kind')} name="cb-kind" value={cat} onChange={setCat} options={CATS.map((c) => ({ value: c, text: t(`cb.cat.${c}`) }))} />
        {rows && shown.length === 0 && <p className="text-meta text-ink-600">{t('cb.none')}</p>}
        <ul className="space-y-2" data-comment-list="">
          {shown.map((c) => (
            <li key={c.id} className="flex items-start gap-2">
              <button type="button" onClick={() => onPick(fillName(c.body, pupilName))} className="sh-cb-chip" data-bank-comment=""
                aria-label={t('cb.useLabel', { text: fillName(c.body, pupilName) })}>
                <Plus aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
                <span>{fillName(c.body, pupilName)}</span>
              </button>
              {(c.created_by === session?.user.id || admin) && (
                <button type="button" className="sh-cb-remove" onClick={() => void remove(c)} aria-label={t('cb.removeLabel', { text: c.body })}>
                  <Trash2 aria-hidden="true" className="size-[18px]" strokeWidth={1.9} />
                </button>
              )}
            </li>
          ))}
        </ul>
        {adding ? (
          <form className="space-y-3" onSubmit={(e) => void add(e)}>
            <TextField label={t('cb.new', { kind: t(`cb.cat.${cat}`) })} help={t('cb.newHelp')} value={draft} maxLength={300} onChange={(e) => setDraft(e.currentTarget.value)} />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" icon={Plus}>{t('cb.save')}</Button>
              <Button variant="secondary" onClick={() => setAdding(false)}>{t('messages.cancel')}</Button>
            </div>
          </form>
        ) : <Button variant="secondary" icon={Plus} onClick={() => setAdding(true)} data-cb-add="">{t('cb.addOne')}</Button>}
        {note && <Alert tone={note.ok ? 'success' : 'error'} title={note.ok ? t('rep.doneTitle') : t('rep.notDone')}>{note.text}</Alert>}
      </div>
    </Group>
  );
}
