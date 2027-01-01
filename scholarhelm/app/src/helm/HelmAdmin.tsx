// Stage 3, Part 7 (Helm AI, Friday 1 January 2027): the Admin "Helm AI" screen. Questions today, the top
// questions this month (names and ids masked), how answers were made (saved answer, rules, small or big
// model), cost this month against the school's cap, thumbs-down answers to review, open safeguarding
// alerts (Part 5) and who is told, and the switches per role and for the school (the existing sheet).
// One read (helm_admin_overview, logged because it shows names); every change goes through a checked,
// logged function.
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { MessageCircleQuestion, ShieldAlert, ThumbsDown } from 'lucide-react';
import { Alert, Button, EmptyState, ErrorState, Group, HowItWorks, PageHeader, Skeleton, Stat, TextField } from '../design';
import { useAuth } from '../auth/AuthProvider';
import { formatDay, formatTime } from '../lib/format';
import { t, tn, type StringKey } from '../lib/i18n';
import { friendlyError, supabase } from '../lib/supabase';
import { HelmSettingsCard } from './HelmSettings';
import { StudentLocks } from './StudentLocks';

interface Overview {
  asked_today: number; asked_month: number; thumbs_up: number; thumbs_down: number; demo: boolean;
  top: { question: string; n: number }[];
  routes: Record<string, number>;
  review: { id: string; at: string; role: string; question: string; reason: string | null; route: string }[];
  alerts: { id: string; at: string; role: string; kind: string; question: string; asker: string }[];
  lead: string | null;
  admins: { id: string; name: string }[];
  budget: { state: 'ok' | 'warn' | 'capped'; cap: number | null; spent: number; percent: number | null };
}

const jmd = (n: number) => `J$${n.toLocaleString('en-JM', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** A whole or decimal J$ amount, or null for "no cap". undefined when it is not a number. */
export function capValue(text: string): number | null | undefined {
  const v = text.replace(/[J$,\s]/g, '');
  if (!v) return null;
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(v)) return undefined;
  return Number(v);
}

export default function HelmAdmin() {
  const { active } = useAuth();
  const school = active?.school?.id ?? null;
  const [o, setO] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [cap, setCap] = useState('');
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!school) return;
    let live = true;
    void supabase.rpc('helm_admin_overview', { p_school: school }).then(({ data, error: e }) => {
      if (!live) return;
      if (e) { setError(friendlyError(e)); return; }
      const v = data as Overview;
      setError(null); setO(v); setCap(v.budget.cap == null ? '' : String(v.budget.cap));
    });
    return () => { live = false; };
  }, [school, tick]);

  const run = useCallback(async (fn: string, args: Record<string, unknown>, done: string) => {
    setNote(null);
    const { error: e } = await supabase.rpc(fn, args);
    setNote(e ? { ok: false, text: friendlyError(e) } : { ok: true, text: done });
    setTick((n) => n + 1);
  }, []);

  function saveCap(e: FormEvent) {
    e.preventDefault();
    const v = capValue(cap);
    if (v === undefined) { setNote({ ok: false, text: t('s3.adm.capBad') }); return; }
    void run('helm_save_budget', { p_school: school, p_cap: v }, v == null ? t('s3.adm.capCleared') : t('s3.adm.capSaved', { amount: jmd(v) }));
  }

  const b = o?.budget;
  const band = !b || b.cap == null ? null : b.state === 'capped' ? 'support' : b.state === 'warn' ? 'watch' : 'good';
  return (
    <>
      <PageHeader title={t('s3.adm.title')} subtitle={t('s3.adm.subtitle')} />
      <div className="space-y-4">
        {error ? <ErrorState message={error} onRetry={() => setTick((n) => n + 1)} /> : !o || !b ? <Skeleton lines={8} /> : (
          <>
            <div className="grid grid-cols-2 gap-4" data-helm-admin-stats="">
              <Stat label={t('s3.adm.today')} value={o.asked_today} />
              <Stat label={t('s3.adm.month')} value={o.asked_month} detail={t('s3.adm.thumbs', { up: o.thumbs_up, down: o.thumbs_down })} />
            </div>

            <Group title={t('s3.adm.cost')} testid="helm-cost">
              <div className="space-y-3 py-3">
                <p className="text-headline font-semibold" data-helm-spent="">
                  {b.cap == null ? t('s3.adm.spentNoCap', { spent: jmd(b.spent) }) : t('s3.adm.spentOfCap', { spent: jmd(b.spent), cap: jmd(b.cap), percent: b.percent ?? 0 })}
                </p>
                {b.cap != null && (
                  <div className="sh-helm-cap" role="img" aria-label={t('s3.adm.capBar', { percent: b.percent ?? 0 })} data-band={band}>
                    <span style={{ width: `${Math.min(b.percent ?? 0, 100)}%` }} />
                  </div>
                )}
                {b.state !== 'ok' && <p className="text-subhead font-semibold" data-helm-cap-state={b.state}>{b.state === 'capped' ? t('s3.adm.capped') : t('s3.adm.warn')}</p>}
                {o.demo && <p className="text-caption text-ink-600">{t('s3.adm.demoCost')}</p>}
                <p className="text-caption text-ink-600">{t('s3.adm.routes', {
                  cache: o.routes.cache ?? 0, rules: (o.routes.rules ?? 0) + (o.routes.tool ?? 0) + (o.routes.guard ?? 0) + (o.routes.locked ?? 0),
                  small: o.routes.small ?? 0, big: o.routes.big ?? 0 })}</p>
                <form className="flex flex-wrap items-end gap-2" onSubmit={saveCap}>
                  <div className="min-w-0 flex-1"><TextField label={t('s3.adm.capLabel')} value={cap} inputMode="decimal" maxLength={14} help={t('s3.adm.capHelp')}
                    onChange={(e) => setCap(e.currentTarget.value)} /></div>
                  <Button type="submit" variant="secondary">{t('s3.adm.capSave')}</Button>
                </form>
              </div>
            </Group>

            <Group title={t('s3.adm.alerts')} count={o.alerts.length} testid="helm-alerts">
              {o.alerts.length === 0 ? <p className="py-3 text-subhead text-ink-600">{t('s3.adm.noAlerts')}</p> : (
                <ul className="sh-rows">
                  {o.alerts.map((a) => (
                    <li key={a.id} className="sh-row items-start" data-helm-alert={a.kind}>
                      <span className="sh-icon-badge" data-tone="danger" aria-hidden="true"><ShieldAlert className="size-[18px]" strokeWidth={1.9} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="sh-row-title block">{a.asker} ({t(`s3.adm.role.${a.role}` as StringKey)})</span>
                        <span className="block text-subhead">{a.question}</span>
                        <span className="sh-row-detail block text-meta text-ink-600">{t(`s3.adm.kind.${a.kind}` as StringKey)} · {formatDay(a.at.slice(0, 10))} {formatTime(a.at)}</span>
                      </span>
                      <Button variant="ghost" onClick={() => void run('helm_alert_handle', { p_alert: a.id }, t('s3.adm.handled'))}>{t('s3.adm.handle')}</Button>
                    </li>
                  ))}
                </ul>
              )}
              <label className="block py-3">
                <span className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('s3.adm.lead')}</span>
                <select className="min-h-11 w-full rounded-field border border-line bg-white px-3" value={o.lead ?? ''} data-helm-lead=""
                  onChange={(e) => void run('helm_set_safeguarding_lead', { p_school: school, p_user: e.currentTarget.value || null }, t('s3.adm.leadSaved'))}>
                  <option value="">{t('s3.adm.leadAll')}</option>
                  {o.admins.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </label>
            </Group>

            <Group title={t('s3.adm.top')} testid="helm-top">
              {o.top.length === 0 ? <EmptyState icon={MessageCircleQuestion} title={t('s3.adm.noTop')} /> : (
                <ol className="sh-rows">
                  {o.top.map((q) => (
                    <li key={q.question} className="sh-row flex items-baseline gap-3" data-helm-top="">
                      <span className="min-w-0 flex-1 sh-row-title">{q.question}</span>
                      <span className="sh-num text-subhead text-ink-600">{tn('s3.adm.times', q.n)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </Group>

            <Group title={t('s3.adm.review')} count={o.review.length} testid="helm-review">
              {o.review.length === 0 ? <p className="py-3 text-subhead text-ink-600">{t('s3.adm.noReview')}</p> : (
                <ul className="sh-rows">
                  {o.review.map((r) => (
                    <li key={r.id} className="sh-row items-start" data-helm-review="">
                      <span className="sh-icon-badge" data-tone="warn" aria-hidden="true"><ThumbsDown className="size-[18px]" strokeWidth={1.9} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="sh-row-title block">{r.question}</span>
                        {r.reason && <span className="block text-subhead">{t('s3.adm.reason', { reason: r.reason })}</span>}
                        <span className="sh-row-detail block text-meta text-ink-600">{t(`s3.adm.role.${r.role}` as StringKey)} · {formatDay(r.at.slice(0, 10))} {formatTime(r.at)}</span>
                      </span>
                      <Button variant="ghost" onClick={() => void run('helm_trace_review', { p_trace: r.id }, t('s3.adm.reviewed'))}>{t('s3.adm.markReviewed')}</Button>
                    </li>
                  ))}
                </ul>
              )}
            </Group>
          </>
        )}
        {note && <Alert tone={note.ok ? 'success' : 'error'} title={note.ok ? t('kids.done') : t('kids.notDone')}>{note.text}</Alert>}
        {school && <HelmSettingsCard school={school} onOverview />}
        {school && <StudentLocks school={school} />}
        <HowItWorks id="helm-admin-how"><p>{t('s3.adm.how')}</p></HowItWorks>
      </div>
    </>
  );
}
