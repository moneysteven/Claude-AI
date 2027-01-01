// The Term Calendar & Holiday Manager (Stage 1, Checkpoint 3, item 7; Friday 1 January 2027):
// one list of the school year's terms, mid-term breaks and holidays, Jamaican public holidays and
// exams. The admin sets each term's dates here (public.save_term); breaks and exams are added in
// the calendar below. Every Home screen already follows these (no-school days and the term).
import { useState, type FormEvent } from 'react';
import { Pencil } from 'lucide-react';
import { Alert, Button, Card, DateField, Loadable, TextField } from '../../design';
import { formatDay } from '../../lib/format';
import { t } from '../../lib/i18n';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';

interface Term { term_no: number; name: string; starts_on: string; ends_on: string }
interface Span { id: string; title: string; from: string; to: string; details?: string | null }
export interface TermCalendar {
  year: { label: string; starts_on: string; ends_on: string } | null;
  terms: Term[]; breaks: Span[]; public_holidays: { on: string; name: string; confirmed: boolean }[]; exams: Span[]; can_edit: boolean;
}

const range = (a: string, b: string) => (a === b ? formatDay(a) : t('terms.range', { from: formatDay(a), to: formatDay(b) }));

export function TermList({ schoolId }: { schoolId: string }) {
  const state = useRpc<TermCalendar>('term_calendar', { p_school: schoolId });
  const [editing, setEditing] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  return (
    <Card title={t('terms.title')}>
      <Loadable state={state} lines={4}>
        {(c) => !c.year ? <p className="text-ink-600">{t('terms.noYear')}</p> : (
          <div className="space-y-6" data-term-list="">
            <p className="text-ink-600">{t('terms.year', { label: c.year.label })} · {t('terms.sub')}</p>
            {saved && <Alert tone="success" title={t('terms.saved')} />}
            <section aria-labelledby="terms-h" className="space-y-2">
              <h3 id="terms-h" className="font-semibold">{t('terms.terms')}</h3>
              <ul className="divide-y divide-line">
                {[1, 2, 3].map((n) => {
                  const term = c.terms.find((x) => x.term_no === n);
                  return (
                    <li key={n} className="py-2" data-term={n}>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{term?.name ?? t('terms.editTitle', { n })}</span>
                          <span className="block text-caption text-ink-600">{term ? range(term.starts_on, term.ends_on) : t('terms.notSet')}</span>
                        </span>
                        {c.can_edit && editing !== n && (
                          <Button variant="ghost" icon={Pencil} onClick={() => { setEditing(n); setSaved(false); }} data-term-edit={n}>
                            {term ? t('terms.edit') : t('terms.add', { n })}
                          </Button>
                        )}
                      </div>
                      {editing === n && (
                        <TermForm schoolId={schoolId} n={n} term={term} year={c.year!}
                          onDone={(ok) => { setEditing(null); if (ok) { setSaved(true); state.reload(); } }} />
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
            <SpanList title={t('terms.breaks')} items={c.breaks.map((b) => ({ key: b.id, title: b.title, when: range(b.from, b.to) }))} />
            {c.can_edit && <p className="text-caption text-ink-600">{t('terms.addBreak')}</p>}
            <SpanList title={t('terms.public')} items={c.public_holidays.map((h) => ({ key: h.on, title: h.name, when: `${formatDay(h.on)}${h.confirmed ? '' : ` · ${t('terms.toConfirm')}`}` }))} />
            <SpanList title={t('terms.exams')} items={c.exams.map((e) => ({ key: e.id, title: e.title, when: range(e.from, e.to) }))} />
          </div>
        )}
      </Loadable>
    </Card>
  );
}

function SpanList({ title, items }: { title: string; items: { key: string; title: string; when: string }[] }) {
  return (
    <section className="space-y-2">
      <h3 className="font-semibold">{title}</h3>
      {items.length === 0 ? <p className="text-ink-600">{t('terms.none')}</p> : (
        <ul className="divide-y divide-line">
          {items.map((i) => (
            <li key={i.key} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
              <span className="font-semibold">{i.title}</span><span className="text-caption text-ink-600">{i.when}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TermForm({ schoolId, n, term, year, onDone }: { schoolId: string; n: number; term?: Term; year: { starts_on: string; ends_on: string }; onDone: (ok: boolean) => void }) {
  const [name, setName] = useState(term?.name ?? `Term ${n}`);
  const [from, setFrom] = useState(term?.starts_on ?? '');
  const [to, setTo] = useState(term?.ends_on ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc('save_term', { p_school: schoolId, p_term_no: n, p_name: name, p_starts_on: from, p_ends_on: to });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    onDone(true);
  }
  return (
    <form onSubmit={save} className="mt-2 space-y-4" data-term-form={n}>
      {error && <Alert tone="error" title={t('study.notSaved')}>{error}</Alert>}
      <TextField label={t('terms.name')} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <DateField label={t('terms.starts')} required value={from} min={year.starts_on} max={year.ends_on} onChange={(e) => setFrom(e.target.value)} />
        <DateField label={t('terms.ends')} required value={to} min={from || year.starts_on} max={year.ends_on} onChange={(e) => setTo(e.target.value)} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" busy={busy} data-term-save="">{t('terms.save')}</Button>
        <Button variant="secondary" onClick={() => onDone(false)}>{t('qr.cancel')}</Button>
      </div>
    </form>
  );
}
