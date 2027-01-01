// The Board Pack (owner, Thursday 31 December 2026, Part 1: "Rebuild ONLY the Board Pack sheet as a
// premium, magazine-style executive report"). School admin only.
//
// - A cover: the school building in an emerald glass tile, "Board Pack" (34 px, inside its own
//   sheet), the school, the term and the day it was prepared in small tracked capitals, and a thin
//   champagne divider.
// - Four glass key numbers in a 2 x 2 grid that count up (src/lib/countUp.ts).
// - One rounded glass card per section, numbered, with an icon, a title and one plain line at the
//   top. Academic results are bars per subject, high to low, in the locked grade colours, with a
//   faint Good line; tap a subject for each class. Discipline is chips per type and one big number.
// - A quiet confidential note (lock), "Downloads are turned off for launch" (decisions 236, 247 and
//   351: staff downloads stay off) and a glass "Copy summary" button.
// Every number comes from the school's own records (school_overview, home_admin, admin_alerts,
// early_warning, fee_overview). A section with no data is left out, and a key number with no data
// says so. Nothing is made up: no staff attendance is kept in the app yet, so that number says
// "Not recorded yet" and there is no Staffing section; there is no last-term figure, so there are no
// trend arrows.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  CalendarCheck, ChevronDown, Copy, GraduationCap, Lock, ShieldAlert, TriangleAlert, UsersRound, Wallet, type LucideIcon,
} from 'lucide-react';
import { Loadable } from '../../design';
import { SchoolGlyph } from '../../design/SchoolBadge';
import { CountUp, useCountUp } from '../../design/bold';
import { useAuth } from '../../auth/AuthProvider';
import { useCutoffs } from '../../lib/cutoffs';
import { gradeColour } from '../../lib/gradeColour';
import { formatCount } from '../../lib/countUp';
import { formatDay, formatTime, todayJm } from '../../lib/format';
import { t } from '../../lib/i18n';
import { prefersReducedMotion } from '../../lib/prefs';
import { useRpc } from '../../lib/useRpc';
import { activeSchoolName } from '../../lib/schoolName';
import type { WarningStudent } from '../academics/EarlyWarning';

interface Subj { name: string; percent: number | null }
interface Kid { id: string; attendance_percent: number | null; average_mark: number | null; subjects: Subj[] | null }
interface ClassInfo { id: string; name: string; grade_level: number; children: number; attendance_percent: number | null; average_mark: number | null; students: Kid[] }
interface Overview { classes: ClassInfo[] }
interface AdminToday { students: number; incidents_open: number }
interface Alerts { incidents: { id: string; category: string }[] }
interface Warning { term: { name: string } | null; threshold: number; students: WarningStudent[] }
interface FeeTotals { totals: { charged: number; paid: number; owing_students: number } }

/** The 85% attendance PATH families must keep (Programme of Advancement Through Health and Education). */
export const PATH_PERCENT = 85;

const mean = (xs: (number | null | undefined)[]): number | null => {
  const v = xs.filter((x): x is number => x != null && Number.isFinite(Number(x))).map(Number);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
const one = (n: number | null) => (n == null ? null : Math.round(n * 10) / 10);

export interface SubjectFigure { name: string; pct: number; classes: { name: string; pct: number }[] }

/** The figures of the pack, worked out from the school's own records only. */
export function boardFigures(o: Overview) {
  const kids = o.classes.flatMap((c) => c.students ?? []);
  const attendance = one(mean(kids.map((k) => k.attendance_percent)));
  const average = one(mean(kids.map((k) => k.average_mark)));
  const bySubject = new Map<string, { all: number[]; byClass: Map<string, number[]> }>();
  for (const c of o.classes) {
    for (const k of c.students ?? []) {
      for (const s of k.subjects ?? []) {
        if (s.percent == null) continue;
        const e = bySubject.get(s.name) ?? { all: [] as number[], byClass: new Map<string, number[]>() };
        e.all.push(Number(s.percent));
        e.byClass.set(c.name, [...(e.byClass.get(c.name) ?? []), Number(s.percent)]);
        bySubject.set(s.name, e);
      }
    }
  }
  const subjects: SubjectFigure[] = [...bySubject.entries()].map(([name, e]) => ({
    name, pct: Math.round(mean(e.all)!),
    classes: [...e.byClass.entries()].map(([cn, xs]) => ({ name: cn, pct: Math.round(mean(xs)!) })).sort((a, b) => b.pct - a.pct),
  })).sort((a, b) => b.pct - a.pct || a.name.localeCompare(b.name));
  const classes = o.classes.filter((c) => c.attendance_percent != null).map((c) => ({ name: c.name, pct: Math.round(Number(c.attendance_percent)) }));
  return { students: kids.length, attendance, average, subjects, classes };
}

/** Sections fade and rise in as they come on screen (opacity and transform only). Reduce Motion: there at once. */
function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion() || typeof IntersectionObserver !== 'function') { el.dataset.in = ''; return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { el.dataset.in = ''; io.disconnect(); } }, { threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

function Kpi({ icon: Icon, label, value, format, note }: { icon: LucideIcon; label: string; value: number | null; format: 'percent' | 'int'; note?: string }) {
  return (
    <li className="sh-bp-kpi sh-bp-glass" data-bp-kpi="">
      <span className="sh-bp-kpi-icon" aria-hidden="true"><Icon className="size-[22px]" strokeWidth={1.75} /></span>
      <span className="sh-bp-kpi-label">{label}</span>
      <span className="sh-bp-kpi-num" data-kpi-value={value ?? ''}>
        {value == null ? <span className="sh-bp-kpi-none">–</span> : <CountUp value={value} format={format} />}
      </span>
      <span className="sh-bp-kpi-note">{value == null ? note : null}</span>
    </li>
  );
}

function Card({ n, icon: Icon, title, summary, children, id }: { n: number; icon: LucideIcon; title: string; summary: string; children?: ReactNode; id: string }) {
  const ref = useReveal<HTMLElement>();
  return (
    <section ref={ref} className="sh-bp-card sh-bp-glass" aria-labelledby={`${id}-h`} data-bp-section={id}>
      <header className="sh-bp-card-head">
        <span className="sh-bp-badge" aria-hidden="true">{n}</span>
        <span className="sh-bp-card-icon" aria-hidden="true"><Icon className="size-[22px]" strokeWidth={1.75} /></span>
        <h2 id={`${id}-h`} className="sh-bp-card-title">{title}</h2>
      </header>
      <p className="sh-bp-summary" data-bp-summary="">{summary}</p>
      {children}
    </section>
  );
}

/** One subject: a bar in its band's colour, the % on the right; tap for each class. */
function SubjectBar({ s, good }: { s: SubjectFigure; good: number }) {
  const cut = useCutoffs();
  const g = gradeColour(s.pct, 'grade', cut)!;
  const c = useCountUp(s.pct, 'percent');
  const [open, setOpen] = useState(false);
  const p = c.progress;
  return (
    <li ref={c.ref} className="sh-bp-subj" data-bp-subject={s.name} data-band={g.band}>
      <button type="button" className="sh-bp-subj-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        aria-label={t('bp.acad.openSubject', { subject: s.name, pct: `${s.pct}%`, word: g.word })}>
        <span className="sh-bp-subj-name">{s.name}</span>
        <span className="sh-bp-subj-track" aria-hidden="true">
          <i className="sh-bp-subj-fill" data-bar-pct={s.pct} style={{ width: `${s.pct}%`, background: g.colour, transform: p >= 1 ? undefined : `translateX(${-(1 - p) * 100}%)` }} />
          <b className="sh-bp-guide" style={{ left: `${good}%` }} />
        </span>
        <span className="sh-bp-subj-pct" aria-hidden="true" style={{ color: g.ink }} data-count={s.pct}>{c.done ? s.pct : (c.shown ?? 0)}%</span>
        <ChevronDown aria-hidden="true" className="sh-bp-subj-chev size-4" />
      </button>
      {open && (
        <div className="sh-bp-classes" role="group" aria-label={t('bp.acad.classes', { subject: s.name })}>
          {s.classes.length === 0 ? <p className="sh-bp-small">{t('bp.acad.noClass')}</p> : (
            <ul>
              {s.classes.map((k) => {
                const kg = gradeColour(k.pct, 'grade', cut)!;
                return (
                  <li key={k.name} data-band={kg.band}>
                    <span>{k.name}</span>
                    <span className="sh-bp-mini" aria-hidden="true"><i style={{ width: `${k.pct}%`, background: kg.colour }} /></span>
                    <b style={{ color: kg.ink }}>{k.pct}%</b>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

export default function BoardPack() {
  const { active, ctx } = useAuth();
  const school = active?.school?.id ?? null;
  const overview = useRpc<Overview>(school ? 'school_overview' : null, { p_school: school });
  const today = useRpc<AdminToday>(school ? 'home_admin' : null, { p_school: school });
  const alerts = useRpc<Alerts>(school ? 'admin_alerts' : null, { p_school: school });
  const warn = useRpc<Warning>(school ? 'early_warning' : null, { p_school: school ?? '' });
  const fees = useRpc<FeeTotals>(school ? 'fee_overview' : null, { p_school: school });
  const name = activeSchoolName(active, '');
  return (
    <article className="sh-bp" data-board-pack="" aria-label={t('bp.region', { school: name })}>
      <Loadable state={overview} lines={8}>
        {(o) => <Pack o={o} name={name} viewer={ctx?.profile ? `${ctx.profile.first_name} ${ctx.profile.last_name}` : ''}
          today={today.data} alerts={alerts.data} warn={warn.data} fees={fees.data} />}
      </Loadable>
    </article>
  );
}

function Pack({ o, name, viewer, today, alerts, warn, fees }:
  { o: Overview; name: string; viewer: string; today: AdminToday | null; alerts: Alerts | null; warn: Warning | null; fees: FeeTotals | null }) {
  const cut = useCutoffs();
  const f = useMemo(() => boardFigures(o), [o]);
  const [now] = useState(() => new Date());
  const [copied, setCopied] = useState<string | null>(null);
  const term = warn?.term?.name ?? t('bp.termUnknown');
  const prepared = t('bp.prepared', { date: formatDay(todayJm(now)) });
  const incidents = alerts?.incidents ?? null;
  const byType = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of incidents ?? []) m.set(i.category, (m.get(i.category) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [incidents]);
  const openIncidents = incidents ? incidents.length : today?.incidents_open ?? null;
  const roll = today?.students ?? f.students;
  const feeTotals = fees?.totals && Number(fees.totals.charged) > 0 ? fees.totals : null;

  // The sections, numbered in order; a section with no data is left out.
  const sections: { id: string; icon: LucideIcon; title: string; summary: string; body?: ReactNode }[] = [];
  sections.push({
    id: 'attendance', icon: CalendarCheck, title: t('bp.sec.attendance'),
    summary: f.attendance == null ? t('bp.att.none') : f.attendance >= PATH_PERCENT ? t('bp.att.above') : t('bp.att.below'),
    body: f.attendance == null ? undefined : (
      <>
        <p className="sh-bp-small">{t('bp.att.detail', { pct: formatCount(f.attendance, 'percent'), n: roll })}</p>
        {f.classes.length > 0 && (
          <ul className="sh-bp-chips" aria-label={t('bp.att.classes')}>
            {f.classes.map((c) => {
              const g = gradeColour(c.pct, 'attendance', cut)!;
              return <li key={c.name} className="sh-bp-chip" data-band={g.band}><i aria-hidden="true" style={{ background: g.colour }} />{c.name}<b>{c.pct}%</b></li>;
            })}
          </ul>
        )}
      </>
    ),
  });
  if (f.subjects.length > 0) {
    const top = f.subjects[0]!, low = f.subjects[f.subjects.length - 1]!;
    sections.push({
      id: 'academic', icon: GraduationCap, title: t('bp.sec.academic'),
      summary: f.subjects.length > 1 ? t('bp.acad.summary', { top: top.name, low: low.name }) : t('bp.acad.summaryOne', { top: top.name }),
      body: (
        <>
          <ul className="sh-bp-bars" data-bp-bars="">{f.subjects.map((s) => <SubjectBar key={s.name} s={s} good={cut.grade.good} />)}</ul>
          <p className="sh-bp-guide-key"><i aria-hidden="true" />{t('bp.acad.guideLabel', { pct: `${cut.grade.good}%` })}</p>
        </>
      ),
    });
  }
  if (incidents) {
    sections.push({
      id: 'discipline', icon: ShieldAlert, title: t('bp.sec.discipline'),
      summary: incidents.length === 0 ? t('bp.disc.none') : incidents.length === 1 ? t('bp.disc.summaryOne') : t('bp.disc.summary', { n: incidents.length }),
      body: (
        <div className="sh-bp-disc">
          <p className="sh-bp-bigstat" data-bp-bigstat=""><CountUp value={incidents.length} /><span>{t('bp.disc.openStat')}</span></p>
          {byType.length > 0 && (
            <ul className="sh-bp-chips">
              {byType.map(([type, n]) => <li key={type} className="sh-bp-chip" data-bp-chip=""><ShieldAlert aria-hidden="true" className="size-4" strokeWidth={1.75} />{type}<b>{n}</b></li>)}
            </ul>
          )}
        </div>
      ),
    });
  }
  if (feeTotals) {
    sections.push({
      id: 'fees', icon: Wallet, title: t('bp.sec.fees'),
      summary: t('bp.fees.summary', { paid: formatCount(Number(feeTotals.paid), 'jmd'), charged: formatCount(Number(feeTotals.charged), 'jmd') }),
      body: (
        <dl className="sh-bp-pairs">
          <div><dt>{t('bp.fees.collected')}</dt><dd><CountUp value={Number(feeTotals.paid)} format="jmd" /></dd></div>
          <div><dt>{t('bp.fees.charged')}</dt><dd><CountUp value={Number(feeTotals.charged)} format="jmd" /></dd></div>
          <div><dt>{t('bp.fees.owing')}</dt><dd><CountUp value={Number(feeTotals.owing_students)} /></dd></div>
        </dl>
      ),
    });
  }
  if (warn) {
    const n = warn.students.length;
    sections.push({
      id: 'warning', icon: TriangleAlert, title: t('bp.sec.warning'),
      summary: n === 0 ? t('bp.warn.none') : n === 1 ? t('bp.warn.summaryOne') : t('bp.warn.summary', { n }),
      body: <p className="sh-bp-small">{t('bp.warn.detail', { pct: `${warn.threshold}%` })}</p>,
    });
  }

  const summaryText = () => [
    `${t('bp.title')}: ${name}`, `${t('bp.board')} · ${term} · ${prepared}`, '',
    `${t('bp.kpi.attendance')}: ${f.attendance == null ? t('bp.kpi.noData') : formatCount(f.attendance, 'percent')}`,
    `${t('bp.kpi.average')}: ${f.average == null ? t('bp.kpi.noData') : formatCount(f.average, 'percent')}`,
    `${t('bp.kpi.incidents')}: ${openIncidents ?? t('bp.kpi.noData')}`,
    `${t('bp.kpi.staff')}: ${t('bp.kpi.notRecorded')}`, '',
    ...sections.map((s, i) => `${i + 1}. ${s.title}: ${s.summary}`),
    ...(f.subjects.length ? ['', ...f.subjects.map((s) => `${s.name}: ${s.pct}%`)] : []),
    '', `${t('bp.confidential')} · ${t('bp.dpa')}`,
  ].join('\n');
  async function copy() {
    try { await navigator.clipboard.writeText(summaryText()); setCopied(t('bp.copied')); } catch { setCopied(t('bp.copyFailed')); }
  }
  const viewedAt = `${formatDay(todayJm(now))}, ${formatTime(now)}`;

  return (
    <>
      <header className="sh-bp-cover" data-bp-cover="">
        <span className="sh-bp-crest" aria-hidden="true"><SchoolGlyph size={30} /></span>
        <h1 id="page-title" tabIndex={-1} className="sh-bp-title">{t('bp.title')}</h1>
        <p className="sh-bp-school">{name}</p>
        <p className="sh-bp-meta"><span>{t('bp.board')}</span><span>{term}</span><span>{prepared}</span></p>
        <hr className="sh-bp-rule" />
      </header>

      <h2 className="sr-only">{t('bp.keyNumbers')}</h2>
      <ul className="sh-bp-kpis" data-bp-kpis="">
        <Kpi icon={CalendarCheck} label={t('bp.kpi.attendance')} value={f.attendance} format="percent" note={t('bp.kpi.noData')} />
        <Kpi icon={GraduationCap} label={t('bp.kpi.average')} value={f.average} format="percent" note={t('bp.kpi.noData')} />
        <Kpi icon={ShieldAlert} label={t('bp.kpi.incidents')} value={openIncidents} format="int" note={t('bp.kpi.noData')} />
        <Kpi icon={UsersRound} label={t('bp.kpi.staff')} value={null} format="int" note={t('bp.kpi.notRecorded')} />
      </ul>

      <h2 className="sr-only">{t('bp.sections')}</h2>
      <div className="sh-bp-sections">
        {sections.map((s, i) => <Card key={s.id} id={`bp-${s.id}`} n={i + 1} icon={s.icon} title={s.title} summary={s.summary}>{s.body}</Card>)}
      </div>

      <footer className="sh-bp-foot sh-bp-glass" data-bp-foot="">
        <Lock aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
        <p><b>{t('bp.confidential')}</b><span aria-hidden="true"> · </span>{t('bp.dpa')}<span aria-hidden="true"> · </span>{viewer ? t('bp.viewedBy', { name: viewer, when: viewedAt }) : null}</p>
      </footer>

      <div className="sh-bp-bar" data-bp-bar="">
        <span className="sh-bp-off" role="note" data-downloads-off=""><Lock aria-hidden="true" className="size-4" strokeWidth={1.75} />{t('bp.downloadsOff')}</span>
        <button type="button" className="sh-bp-copy sh-bp-glass" data-bp-copy="" onClick={() => void copy()}><Copy aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />{t('bp.copy')}</button>
      </div>
      <p className="sh-bp-status" role="status">{copied}</p>
    </>
  );
}
