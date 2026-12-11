/**
 * Ministry viewer (Part 3 and Part 6.1): a PROPOSAL shown on the Stage 0
 * design page for the owner's yes or no. It is built in Stage 5 only if
 * approved. [Owner to fill in: whether to include the Ministry viewer at launch]
 *
 * Rules kept here:
 *  - totals only: no names, IDs, phone numbers or free text;
 *  - any figure from fewer than 5 children shows "fewer than 5" (GUESS 5);
 *  - every screen is labelled "Demo figures" and uses invented schools only;
 *  - no claim that the Ministry uses or approves ScholarHelm.
 */
import { useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { Button, Chip, List, Progress, Row, Segmented } from '../components/ui';
import { MINISTRY_TABS, Screen, Sheet, TabBar } from '../components/layout';
import { BarChart, ChartButton, ChartTable, LineChart } from '../charts/charts';
import { ministryAttendance, ministryOverview, ministrySafety, ministryTransport } from '../lib/demo/ministry';
import { formatDateLong, formatDayMonth } from '../lib/format';
import { chart } from '../design/tokens';
import { demoClock, DEMO_TODAY } from '../lib/demo/data';
import { useUid } from '../lib/preview';
import { go, notify } from '../lib/notify';

const now = () => new Date(`${DEMO_TODAY}T${demoClock.adminToday}:00-05:00`);

function MinistryHeader({ title, sub }: { title: string; sub: string }) {
  return (
    <header>
      <div class="sh-header">
        <p class="t-eyebrow">{formatDayMonth(now()).toUpperCase()}</p>
        <Chip tone="neutral" small>
          Demo figures
        </Chip>
      </div>
      <h1 class="t-display sh-header__title">{title}</h1>
      <p class="t-sub sh-header__sub">{sub}</p>
    </header>
  );
}

function Tile({ eyebrow, value, caption, onOpen }: { eyebrow: string; value: string; caption: string; onOpen?: () => void }) {
  const body = (
    <>
      <span class="sh-stat__eyebrow t-eyebrow">{eyebrow}</span>
      <span class="t-title">{value}</span>
      <span class="sh-stat__caption">{caption}</span>
    </>
  );
  // A tile is a button only when tapping it opens something.
  return onOpen ? (
    <button type="button" class="sh-card sh-stat sh-tile" onClick={onOpen}>
      {body}
      <span class="sr-only">Open the list</span>
    </button>
  ) : (
    <div class="sh-card sh-stat sh-tile">{body}</div>
  );
}

function Shell({ tab, children }: { tab: string; children: ComponentChildren }) {
  return (
    <>
      <Screen>{children}</Screen>
      <TabBar tabs={MINISTRY_TABS} selected={tab} />
    </>
  );
}

/* ------------------------------------------------------------------ */

export function MinistryOverview() {
  const v = ministryOverview();
  const [table, setTable] = useState(false);
  const uid = useUid('min-overview');
  const todayIndex = v.attendance.week.findIndex((d) => d.today);
  return (
    <>
      <Shell tab="overview">
        <MinistryHeader title="Overview" sub={v.line} />
        <div class="sh-stack sh-section sh-admin__body">
          <ChartButton onOpen={() => setTable(true)} hint="View this week as a table">
            <div class="sh-card sh-attendance">
              <div class="sh-attendance__text">
                <p class="t-eyebrow">Attendance today</p>
                <p class="t-display sh-attendance__big">{v.attendance.percent}%</p>
                <p class="t-sub">{v.attendance.line}</p>
                <p class="t-cap c-ink-2 sh-attendance__registers">All demo schools</p>
              </div>
              <BarChart
                data={v.attendance.week.map((d) => ({ label: d.label, value: d.value }))}
                highlight={todayIndex}
                label={`Attendance this week: ${v.attendance.week.map((d) => `${d.label} ${d.value.toFixed(1)}%`).join(', ')}`}
              />
            </div>
          </ChartButton>

          <div class="sh-grid-2">
            <Tile eyebrow="Chronic absence" value={v.chronic.value} caption={v.chronic.caption} onOpen={() => go('#/s/ministry-attendance')} />
            <Tile eyebrow="Registers" value={v.registers.value} caption={v.registers.caption} onOpen={() => go('#/s/ministry-attendance')} />
          </div>
          <div class="sh-grid-2">
            <Tile eyebrow="Buses" value={v.buses.value} caption={v.buses.caption} onOpen={() => go('#/s/ministry-transport')} />
            <Tile eyebrow="Schools" value={String(v.parishes.reduce((n, p) => n + p.schools, 0))} caption={`in ${v.parishes.length} parishes`} />
          </div>

          <section aria-labelledby={`${uid}-parish`}>
            <h2 class="t-body t-strong sh-section-title" id={`${uid}-parish`}>
              Demo schools by parish
            </h2>
            <List label="Schools by parish">
              {v.parishes.map((p) => (
                <Row title={p.parish} sub={p.line} chevron onClick={() => go('#/s/ministry-attendance')} />
              ))}
            </List>
          </section>
        </div>
      </Shell>
      <Sheet open={table} onClose={() => setTable(false)} title="Attendance this week">
        <p class="t-sub">All demo schools. Late counts as present. Bars start at zero.</p>
        <ChartTable caption="Attendance this week, all demo schools" rows={v.attendance.week.map((d) => ({ label: `${d.label} (${d.present} of ${d.total})`, value: d.value }))} />
      </Sheet>
    </>
  );
}

/* ------------------------------------------------------------------ */

function PercentRows({ rows, label }: { rows: Array<{ label: string; value: number; shown: string; sub: string }>; label: string }) {
  return (
    <div class="sh-card sh-min-rows" role="list" aria-label={label}>
      {rows.map((r) => (
        <div class="sh-min-row" role="listitem">
          <div class="sh-min-row__head">
            <span class="sh-row__main">
              <span class="sh-row__title">{r.label}</span>
              <span class="sh-row__sub sh-row__sub--cap">{r.sub}</span>
            </span>
            <span class="t-body t-strong t-num">{r.shown}</span>
          </div>
          <Progress value={r.value} label={`${r.label}: ${r.shown}`} />
        </div>
      ))}
    </div>
  );
}

export function MinistryAttendance() {
  const v = ministryAttendance();
  const uid = useUid('min-att');
  return (
    <Shell tab="attendance">
      <MinistryHeader title="Attendance" sub="Today, and this week from Monday 7 December" />
      <div class="sh-stack sh-section sh-admin__body">
        <section aria-labelledby={`${uid}-parish`}>
          <h2 class="t-body t-strong sh-section-title" id={`${uid}-parish`}>
            By parish, today
          </h2>
          <PercentRows rows={v.byParish} label="Attendance by parish today" />
        </section>
        <section aria-labelledby={`${uid}-type`}>
          <h2 class="t-body t-strong sh-section-title" id={`${uid}-type`}>
            By school type, today
          </h2>
          <PercentRows rows={v.byType} label="Attendance by school type today" />
        </section>
        <section aria-labelledby={`${uid}-week`}>
          <h2 class="t-body t-strong sh-section-title" id={`${uid}-week`}>
            By week
          </h2>
          <div class="sh-card sh-min-week">
            <p class="t-sub">
              From {v.byWeek[0]!.value.toFixed(1)}% on Monday to {v.byWeek.at(-1)!.value.toFixed(1)}% today.
            </p>
            <LineChart data={v.byWeek} height={chart.barHeight} label={`Attendance by day this week: ${v.byWeek.map((d) => `${d.label} ${d.value.toFixed(1)}%`).join(', ')}`} />
            <details class="sh-details">
              <summary>View as table</summary>
              <ChartTable caption="Attendance by day this week" rows={v.byWeek} />
            </details>
          </div>
        </section>
        <section aria-labelledby={`${uid}-schools`}>
          <h2 class="t-body t-strong sh-section-title" id={`${uid}-schools`}>
            Schools (totals only)
          </h2>
          <List label="Attendance by school">
            {v.schools.map((s) => (
              <Row title={s.label} sub={`${s.parish} · ${s.sub}`} trail={<span class="t-sub c-ink-2 t-num">{s.shown}</span>} chevron onClick={() => notify(`${s.label}, ${s.parish}: ${s.shown} attendance this week. Totals only, never names.`)} />
            ))}
          </List>
        </section>
      </div>
    </Shell>
  );
}

/* ------------------------------------------------------------------ */

export function MinistryTransport() {
  const v = ministryTransport();
  const uid = useUid('min-tr');
  return (
    <Shell tab="transport">
      <MinistryHeader title="Transport safety" sub="This week, all demo schools" />
      <div class="sh-stack sh-section sh-admin__body">
        <div class="sh-grid-2">
          <Tile eyebrow="Runs" value={String(v.runs)} caption="completed this week" />
          <Tile eyebrow="Lateness" value={v.averageLate} caption="average per run" />
        </div>
        <section aria-labelledby={`${uid}-delays`}>
          <h2 class="t-body t-strong sh-section-title" id={`${uid}-delays`}>
            Delays reported, by reason
          </h2>
          <List label="Delays by reason">
            {v.delays.map((d) => (
              <Row title={d.label} trail={<span class="t-sub c-ink-2 t-num">{d.count}</span>} />
            ))}
          </List>
        </section>
        <List label="Rules and incidents">
          <Row title="Routes failing a rule" sub={v.failingLine} trail={<span class="t-sub c-ink-2 t-num">{v.failing}</span>} chevron onClick={() => notify(`${v.failingLine}. Parents on these routes see no bus until the route passes.`)} />
          <Row title="Incidents" sub={v.incidentsLine} trail={<span class="t-sub c-ink-2 t-num">{v.incidents}</span>} />
        </List>
      </div>
    </Shell>
  );
}

/* ------------------------------------------------------------------ */

export function MinistrySafety() {
  const v = ministrySafety();
  const uid = useUid('min-safe');
  return (
    <Shell tab="safety">
      <MinistryHeader title="Gate and safety" sub="This week, all demo schools" />
      <div class="sh-stack sh-section sh-admin__body">
        <div class="sh-grid-2">
          <Tile eyebrow="Visitors" value={String(v.visitors)} caption="signed in at the gate" />
          <Tile eyebrow="Refused" value={String(v.refused)} caption="visitors refused entry" />
        </div>
        <section aria-labelledby={`${uid}-pickups`}>
          <h2 class="t-body t-strong sh-section-title" id={`${uid}-pickups`}>
            Early pickups: {v.earlyPickups}
          </h2>
          <List label="Early pickups by school">
            {v.earlyBySchool.map((s) => (
              <Row title={s.name} trail={<span class="t-sub c-ink-2 t-num">{s.value}</span>} />
            ))}
          </List>
          <p class="t-cap c-ink-2 sh-min-note">A figure from fewer than 5 children is never shown.</p>
        </section>
        <List label="Drills">
          <Row title="Emergency drills held" sub="This term" trail={<span class="t-sub c-ink-2 t-num">{v.drills}</span>} />
        </List>
      </div>
    </Shell>
  );
}

/* ------------------------------------------------------------------ */

export function MinistryReports() {
  const [format, setFormat] = useState<'csv' | 'pdf'>('pdf');
  const uid = useUid('min-rep');
  const from = new Date('2026-12-07T12:00:00-05:00');
  return (
    <Shell tab="reports">
      <MinistryHeader title="Reports" sub="Totals only, no personal data" />
      <div class="sh-stack sh-section sh-admin__body">
        <section class="sh-card" aria-labelledby={`${uid}-export`}>
          <h2 class="t-body t-strong" id={`${uid}-export`}>
            Export totals
          </h2>
          <List label="Date range">
            <Row title="From" trail={<span class="t-sub c-ink-2">{formatDateLong(from)}</span>} />
            <Row title="To" trail={<span class="t-sub c-ink-2">{formatDateLong(now())}</span>} />
          </List>
          <div class="sh-min-format">
            <Segmented
              label="File type"
              value={format}
              onChange={setFormat}
              options={[
                { value: 'pdf', label: 'PDF' },
                { value: 'csv', label: 'CSV' },
              ]}
            />
          </div>
          <Button variant="primary" block inCard onClick={() => notify('Totals prepared. Downloads are switched off in the demo, so no file is made.')}>
            Export Totals
          </Button>
          <p class="t-cap c-ink-2 sh-min-note">The file says “Totals only, no personal data” with its date range. Every export is logged.</p>
        </section>
        <section class="sh-card" aria-labelledby={`${uid}-path`}>
          <h2 class="t-body t-strong" id={`${uid}-path`}>
            PATH attendance
          </h2>
          <p class="t-sub c-ink-2 sh-min-note">No counts are shown until the PATH attendance requirement is confirmed.</p>
        </section>
      </div>
    </Shell>
  );
}
