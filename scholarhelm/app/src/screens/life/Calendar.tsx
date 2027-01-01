// The school calendar (step 4b): an iPhone-style month view with a small
// green dot (step 4c) on days that have something. Tapping a day opens its events below
// the month, sliding open (not when "reduce motion" is on). Term dates,
// national holidays, exams and events; the school admin adds and removes
// events. Everyone at the school sees their own school's calendar.
import { TermList } from './TermList';
import { useMemo, useState, type FormEvent } from 'react';
import { CalendarPlus, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { Alert, Button, Card, DateField, PageHeader, Skeleton, TextField } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { t, type StringKey } from '../../lib/i18n';
import { formatDay, todayJm } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { SelectField } from '../academics/shared';

export interface CalItem { id: string | null; from: string; to: string; kind: string; title: string; details: string | null }

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/** The weeks of a month, Monday first; null for the days of other months. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const first = new Date(Date.UTC(year, month, 1)).getUTCDay(); // 0 Sunday
  const lead = (first + 6) % 7;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => iso(year, month, i + 1))];
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** The events on one day. */
export function onDay(items: CalItem[], day: string): CalItem[] {
  return items.filter((e) => e.from <= day && e.to >= day);
}

const WEEKDAYS = Array.from({ length: 7 }, (_, i) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 11, 7 + i))));

export default function CalendarPage() {
  const { active } = useAuth();
  const school = active?.school;
  const today = todayJm();
  const [ym, setYm] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const [day, setDay] = useState<string | null>(today);
  const from = iso(ym.y, ym.m, 1);
  const to = iso(ym.y, ym.m, new Date(Date.UTC(ym.y, ym.m + 1, 0)).getUTCDate());
  const state = useRpc<CalItem[]>(school ? 'school_calendar' : null, { p_school: school?.id, p_from: from, p_to: to });
  const items = state.data ?? [];
  const weeks = useMemo(() => monthGrid(ym.y, ym.m), [ym]);
  const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(ym.y, ym.m, 15)));
  const letters = t('cal.week').split(',');
  const admin = active?.role === 'school_admin';
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [version, setVersion] = useState(0);

  function move(by: number) {
    const d = new Date(Date.UTC(ym.y, ym.m + by, 1));
    setYm({ y: d.getUTCFullYear(), m: d.getUTCMonth() });
    setDay(null);
  }

  async function remove(e: CalItem) {
    if (!e.id) return;
    const { error } = await supabase.rpc('remove_calendar_event', { p_event: e.id });
    setMsg(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: t('cal.removed') });
    state.reload();
  }

  const dayItems = day ? onDay(items, day) : [];
  return (
    <>
      <PageHeader title={t('cal.title')} subtitle={school?.name} />
      <div className="space-y-4">
        {msg && <Alert tone={msg.ok ? 'success' : 'error'} title={msg.ok ? t('cal.doneTitle') : t('cal.notDone')}>{msg.text}</Alert>}
        <Card>
          <div className="mb-4 flex items-center justify-between gap-2">
            <Button variant="ghost" icon={ChevronLeft} onClick={() => move(-1)} aria-label={t('cal.prev')}><span className="sr-only">{t('cal.prev')}</span></Button>
            <h2 className="text-title-sm font-bold" aria-live="polite">{monthName}</h2>
            <Button variant="ghost" icon={ChevronRight} onClick={() => move(1)} aria-label={t('cal.next')}><span className="sr-only">{t('cal.next')}</span></Button>
          </div>
          <table className="w-full table-fixed border-collapse text-center" aria-label={t('cal.month', { month: monthName })} data-calendar="">
            <thead>
              <tr>
                {letters.map((l, i) => (
                  <th key={i} scope="col" className="pb-1 text-caption font-semibold text-ink-600">
                    <span aria-hidden="true">{l}</span><span className="sr-only">{WEEKDAYS[i]}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((w, wi) => (
                <tr key={wi}>
                  {w.map((d, di) => {
                    if (!d) return <td key={di} />;
                    const n = onDay(items, d).length;
                    const selected = d === day;
                    const label = n === 0 ? formatDay(d) : n === 1 ? t('cal.dayHasOne', { day: formatDay(d) }) : t('cal.dayHas', { day: formatDay(d), n });
                    return (
                      <td key={di} className="p-0.5">
                        <button type="button" onClick={() => setDay(selected ? null : d)} aria-pressed={selected} aria-label={label}
                          data-flip="" data-day={d} data-has-events={n > 0 ? '' : undefined}
                          className={`relative mx-auto flex size-11 flex-col items-center justify-center rounded-full text-body focus-visible:outline-2 focus-visible:outline-offset-2 ${
                            selected ? 'sh-area-selected font-bold' : d === today ? 'font-bold text-helm' : ''}`}>
                          <span aria-hidden="true">{Number(d.slice(8))}</span>
                          {/* The little green dot the owner asked for: the brand green (6.9:1 by Day, 10:1 by Night on the card). */}
                          {n > 0 && <span aria-hidden="true" data-dot="" className={`absolute bottom-1 size-1.5 rounded-full ${selected ? '' : 'bg-accent'}`} />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {state.loading && !state.data && <Skeleton lines={2} />}
          {/* The chosen day opens: it fades and rises in, and what is below slides down to make room (src/lib/motion.ts). */}
          <div className={`sh-expand grid ${day ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`} data-open={day ? '' : undefined}>
            <div className="overflow-hidden">
              {day && (
                <section className="mt-4 border-t border-line pt-4" aria-label={formatDay(day)} data-day-panel="">
                  <h3 className="font-semibold">{formatDay(day)}</h3>
                  {dayItems.length === 0 ? <p className="text-ink-600">{t('cal.nothing')}</p> : (
                    <ul className="mt-1 space-y-2">
                      {dayItems.map((e, i) => <EventRow key={`${e.id ?? e.title}-${i}`} e={e} onRemove={admin && e.id ? () => void remove(e) : undefined} />)}
                    </ul>
                  )}
                </section>
              )}
            </div>
          </div>
        </Card>
        <Card title={t('cal.thisMonth')}>
          {items.length === 0 ? <p className="text-ink-600">{state.loading ? '' : t('cal.nothingMonth')}</p> : (
            <ul className="divide-y divide-line">
              {items.map((e, i) => <EventRow key={`${e.id ?? e.title}-${i}`} e={e} withDate />)}
            </ul>
          )}
        </Card>
        {/* Checkpoint 3: the one list of terms, breaks, public holidays and exams. */}
        {school && <TermList key={version} schoolId={school.id} />}
        {admin && school && <AddEvent school={school.id} onAdded={() => { setMsg({ ok: true, text: t('cal.added') }); setVersion((v) => v + 1); state.reload(); }} />}
      </div>
    </>
  );
}

function EventRow({ e, withDate = false, onRemove }: { e: CalItem; withDate?: boolean; onRemove?: () => void }) {
  return (
    <li className="flex min-h-12 items-center gap-4 py-1">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{e.title}</span>
        <span className="block text-caption text-ink-600">
          {[t(`cal.kind.${e.kind}` as StringKey), withDate ? formatDay(e.from) : null, e.to !== e.from ? t('cal.until', { date: formatDay(e.to) }) : null, e.details]
            .filter(Boolean).join(' · ')}
        </span>
      </span>
      {onRemove && (
        <Button variant="ghost" icon={Trash2} onClick={onRemove} aria-label={t('cal.removeLabel', { title: e.title })}>
          <span className="sr-only">{t('cal.remove')}</span>
        </Button>
      )}
    </li>
  );
}

function AddEvent({ school, onAdded }: { school: string; onAdded: () => void }) {
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState('event');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [details, setDetails] = useState('');
  const [who, setWho] = useState('everyone');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error: err } = await supabase.rpc('add_calendar_event', {
      p_school: school, p_title: title, p_starts_on: from || null, p_ends_on: to || null, p_kind: kind, p_details: details || null, p_audience: who,
    });
    setBusy(false);
    if (err) { setError(friendlyError(err)); return; }
    setError(null); setTitle(''); setFrom(''); setTo(''); setDetails('');
    onAdded();
  }
  return (
    <Card title={t('cal.add')}>
      <form onSubmit={save} className="space-y-4">
        <TextField label={t('cal.addTitle')} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} required />
        <SelectField label={t('cal.addKind')} value={kind} onChange={setKind}>
          {['event', 'exam', 'holiday', 'sports', 'meeting'].map((k) => <option key={k} value={k}>{t(`cal.kind.${k}` as StringKey)}</option>)}
        </SelectField>
        <DateField label={t('cal.addFrom')} value={from} onChange={(e) => setFrom(e.target.value)} required />
        <DateField label={t('cal.addTo')} value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        <TextField label={t('cal.addDetails')} value={details} maxLength={500} onChange={(e) => setDetails(e.target.value)} />
        <SelectField label={t('cal.addWho')} value={who} onChange={setWho}>
          {['everyone', 'parents', 'students', 'staff'].map((k) => <option key={k} value={k}>{t(`cal.who.${k}` as StringKey)}</option>)}
        </SelectField>
        {error && <Alert tone="error" title={t('cal.notDone')}>{error}</Alert>}
        <Button type="submit" icon={CalendarPlus} busy={busy}>{t('cal.addSave')}</Button>
      </form>
    </Card>
  );
}
