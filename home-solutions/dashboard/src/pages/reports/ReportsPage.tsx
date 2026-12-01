import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "motion/react";
import { BarChart3, Clock, FileDown, FileSpreadsheet, HandCoins, PiggyBank, ShoppingCart, Target, TrendingUp, Wallet } from "lucide-react";
import { BUSINESS } from "@website/config";
import { Button, EmptyState, Field, Input, PageHeader, SampleDataLabel, Select, Skeleton, Tabs, useToast } from "@/components/ui";
import { riseIn, useReducedMotion } from "@/lib/motion";
import { entranceDelay } from "@/lib/entrance";
import { ALL_BRANCHES, scopeLabel, useBranch } from "@/lib/branches";
import { formatNumber, jamaicaDateKey } from "@/lib/format";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { useRegisterCommands } from "@/lib/commands";
import { useDayClose, useReportSummary, useSampleMode, type DailyRow } from "@/features/reports/api";
import { BarList, ColumnChart, Funnel, useBuckets } from "@/features/reports/charts";
import { daysBetween, isDateKey, keyDay, keyShort, minutesLabel, pct, pctLabel, PRESETS, presetRange, rangeLabel, type PresetId } from "@/features/reports/dates";
import { download, reportCsv, reportPdf } from "@/features/reports/export";
import { BranchesTable, compactMoney, DayCloseCard, InstallersTable, KpiTile, moneyFmt, ProfitCard, Section } from "@/features/reports/parts";

/**
 * REPORTS (DASHBOARD-BRIEF §4): by branch (the switcher at the top left, or the picker here) and
 * date range. Every figure comes from one SECURITY INVOKER RPC (report_summary), so Row Level
 * Security decides what each role counts; profit is returned only to the owner and managers.
 * Charts draw in once, left to right (ChartDrawIn). Export PDF (primary) and CSV are built in the browser.
 */
type Metric = "counter_sales" | "deposits" | "accepted_value" | "quotes";
const METRICS: Array<{ id: Metric; label: string; money: boolean }> = [
  { id: "counter_sales", label: "Counter sales", money: true },
  { id: "deposits", label: "Deposits", money: true },
  { id: "accepted_value", label: "Accepted value", money: true },
  { id: "quotes", label: "Quotes created", money: false }
];
const STATUS_LABEL: Record<string, string> = { new: "New", measuring: "Measuring", pricing: "Pricing", sent: "Sent" };
const SWATCH = BUSINESS.finishes.swatches as Record<string, string>;
const DEFAULT_PRESET: Exclude<PresetId, "custom"> = "30d";

export default function ReportsPage() {
  const reduced = useReducedMotion();
  const v = riseIn(reduced, entranceDelay());
  const toast = useToast();
  const { scope, branches, setScope, locked } = useBranch();
  const { role, status } = useStaff();
  const ready = status === "active";
  const today = jamaicaDateKey();

  // Range lives in the URL (?range=30d or ?from=…&to=…) so a report can be bookmarked or shared.
  const [params, setParams] = useSearchParams();
  const rawPreset = params.get("range") as PresetId | null;
  const customFrom = params.get("from"), customTo = params.get("to");
  const custom = customFrom && customTo && isDateKey(customFrom) && isDateKey(customTo);
  const preset: PresetId = custom ? "custom" : rawPreset && PRESETS.some((p) => p.id === rawPreset) ? rawPreset : DEFAULT_PRESET;
  const { from, to } = custom ? { from: customFrom!, to: customTo! } : presetRange(preset as Exclude<PresetId, "custom">, today);
  const rangeError = from > to ? "The start date must be on or before the end date." : daysBetween(from, to) > 731 ? "Choose a range of up to two years." : null;

  const setPreset = (id: Exclude<PresetId, "custom">) => setParams((p) => { p.delete("from"); p.delete("to"); if (id === DEFAULT_PRESET) p.delete("range"); else p.set("range", id); return p; }, { replace: true });
  const setCustom = (f: string, t: string) => setParams((p) => { p.delete("range"); p.set("from", f); p.set("to", t); return p; }, { replace: true });

  const summary = useReportSummary(scope, from, to, ready && !rangeError);
  const [closeDay, setCloseDay] = useState(today);
  const dayClose = useDayClose(scope, closeDay, ready);
  const sampleMode = useSampleMode();
  const s = summary.data;
  const loading = summary.isPending && ready && !rangeError;
  const scopeName = scopeLabel(scope, branches);
  const sample = Boolean(sampleMode.data && s && s.sampleRows > 0);

  const [metric, setMetric] = useState<Metric>("counter_sales");
  const m = METRICS.find((x) => x.id === metric)!;
  const pick = useCallback((d: DailyRow) => d[metric], [metric]);
  const labels = useMemo(() => ({ day: keyShort, tip: keyDay }), []);
  const columns = useBuckets(s?.daily ?? [], pick, labels);

  const pipelineValue = s ? s.pipeline.reduce<number | null>((a, p) => (p.value === null ? a : (a ?? 0) + p.value), null) : null;
  const pipelineCount = s ? s.pipeline.reduce((a, p) => a + p.count, 0) : 0;
  const pipelineTbc = s ? s.pipeline.reduce((a, p) => a + p.unpriced, 0) : 0;
  const conversion = s ? pct(s.quotes.accepted, s.quotes.created) : null;

  const exportCsv = useCallback(() => {
    if (!s) return;
    const blob = new Blob([reportCsv({ summary: s, dayClose: dayClose.data, scopeName, sample })], { type: "text/csv;charset=utf-8" });
    download(`home-solutions-report-${from}-to-${to}.csv`, blob);
    toast.show({ title: "CSV downloaded", description: "Open it in Excel, Google Sheets or Numbers." });
  }, [s, dayClose.data, scopeName, sample, from, to, toast]);
  const exportPdf = useCallback(() => {
    if (!s) return;
    download(`home-solutions-report-${from}-to-${to}.pdf`, reportPdf({ summary: s, dayClose: dayClose.data, scopeName, sample }));
    toast.show({ title: "PDF downloaded", description: `${scopeName} · ${rangeLabel(from, to)}` });
  }, [s, dayClose.data, scopeName, sample, from, to, toast]);

  useRegisterCommands(() => [
    { id: "reports.export.pdf", label: "Export this report as PDF", group: "Actions", icon: FileDown, keywords: ["download", "print", "report"], requires: "reports.export", perform: exportPdf },
    { id: "reports.export.csv", label: "Export this report as CSV", group: "Actions", icon: FileSpreadsheet, keywords: ["download", "excel", "spreadsheet"], requires: "reports.export", perform: exportCsv },
    ...PRESETS.map((p) => ({ id: `reports.range.${p.id}`, label: `Report: ${p.label.toLowerCase()}`, group: "Actions", icon: BarChart3, keywords: ["reports", "range"], perform: () => setPreset(p.id) }))
  ], [exportPdf, exportCsv]);

  const canExport = can(role, "reports.export");
  const tiles = [
    { key: "conv", label: "Quote conversion", value: conversion, format: (n: number) => pctLabel(n), icon: Target,
      hint: s ? `${formatNumber(s.quotes.accepted)} accepted of ${formatNumber(s.quotes.created)} quotes created` : undefined },
    { key: "resp", label: "Average response time", value: s?.quotes.avg_response_mins ?? null, format: (n: number) => minutesLabel(n), icon: Clock,
      hint: s ? (s.quotes.responded ? `First reply · median ${minutesLabel(s.quotes.median_response_mins)}` : s.quotes.awaiting_response ? `${s.quotes.awaiting_response} waiting for a first reply` : "No replies in this range") : undefined },
    { key: "pipe", label: "Open quote pipeline", value: pipelineValue, format: moneyFmt, icon: TrendingUp, money: true,
      hint: s ? `${formatNumber(pipelineCount)} open quotes${pipelineTbc ? ` · ${pipelineTbc} TBC` : ""} (right now)` : undefined },
    { key: "acc", label: "Accepted value", value: s?.acceptedInRange.value ?? null, format: moneyFmt, icon: HandCoins, money: true,
      hint: s ? `${formatNumber(s.acceptedInRange.count)} accepted in range${s.acceptedInRange.unpriced ? ` · ${s.acceptedInRange.unpriced} TBC` : ""}` : undefined },
    { key: "dep", label: "Deposits", value: s?.money.deposits ?? null, format: moneyFmt, icon: Wallet, money: true,
      hint: s ? `${formatNumber(s.money.deposits_count)} deposits · balances ${moneyFmt(s.money.balances)}` : undefined },
    { key: "ctr", label: "Counter sales", value: s?.money.counter_sales ?? null, format: moneyFmt, icon: ShoppingCart, money: true,
      hint: s ? `${formatNumber(s.money.counter_count)} sales` : undefined }
  ];

  const funnelSteps = s ? [
    { key: "v", label: "Website visits", value: s.funnel.visits, note: `${formatNumber(s.funnel.page_views)} page views · counted per browser session, all branches` },
    { key: "a", label: "Added to quote", value: s.funnel.add_to_quote, note: "Sessions that pressed Add to quote (all branches)" },
    { key: "q", label: "Quote sent", value: s.funnel.quote_sent, note: scope === ALL_BRANCHES ? "Website quote requests received" : `Website quote requests for ${scopeName}` },
    { key: "w", label: "Accepted", value: s.funnel.accepted, note: "Of those website quotes, accepted so far" }
  ] : [];

  return (
    <>
      <PageHeader eyebrow="By branch and date range" title="Reports"
        description={<>Showing <strong className="text-ink">{scopeName}</strong> · {rangeLabel(from, to)}. Times are Jamaica time, money in JMD.{sample ? <> <SampleDataLabel className="ml-1 align-middle" /></> : null}</>}
        actions={canExport ? <Button icon={FileSpreadsheet} onClick={exportCsv} disabled={!s}>Export CSV</Button> : null}
        primary={canExport ? <Button variant="primary" icon={FileDown} onClick={exportPdf} disabled={!s}>Export PDF</Button> : null} />

      {/* Filters: one row above the charts */}
      <div className="card mb-6 grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="grid gap-1.5">
          <span className="text-[14px] font-semibold text-ink" id="range-l">Date range</span>
          <div role="group" aria-labelledby="range-l" className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button key={p.id} type="button" aria-pressed={preset === p.id} onClick={() => setPreset(p.id)}
                className={"min-h-touch rounded-pill border px-3.5 text-[14px] font-semibold transition-colors " +
                  (preset === p.id ? "border-navy bg-navy text-white dark:border-sky dark:bg-sky dark:text-navy" : "border-line bg-surface text-ink hover:bg-surface-2")}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end">
          <Field label="From" className="sm:w-[160px]"><Input type="date" value={from} max={today} onChange={(e) => e.target.value && setCustom(e.target.value, to)} /></Field>
          <Field label="To" className="sm:w-[160px]"><Input type="date" value={to} max={today} onChange={(e) => e.target.value && setCustom(from, e.target.value)} /></Field>
          {!locked ? (
            <Field label="Branch" className="col-span-2 sm:w-[210px]">
              <Select value={scope} onChange={(e) => setScope(e.target.value)}>
                <option value={ALL_BRANCHES}>All branches</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            </Field>
          ) : null}
        </div>
        {rangeError ? <p role="alert" className="text-[14px] font-medium text-error lg:col-span-2">{rangeError}</p> : null}
      </div>

      {summary.isError ? (
        <p role="alert" className="mb-4 rounded-card border border-warning bg-warning-bg px-4 py-3 text-[14.5px] text-warning dark:text-[#F0B44C]">
          The report could not load: {(summary.error as Error).message} Check your connection and try again.
        </p>
      ) : null}

      <section aria-label="Key figures" className="grid grid-cols-tiles gap-4">
        {tiles.map((t, i) => (
          <motion.div key={t.key} className="col-span-12 sm:col-span-6 xl:col-span-4" variants={v} initial="hidden" animate="show" custom={i}>
            <KpiTile label={t.label} value={t.value} format={t.format} icon={t.icon} hint={t.hint} loading={loading} money={t.money} />
          </motion.div>
        ))}
      </section>

      <div className="mt-6 grid grid-cols-tiles gap-4 md:gap-6">
        <motion.div className="col-span-12 xl:col-span-8" variants={v} initial="hidden" animate="show" custom={5}>
          <Section id="trend-h" title={m.label} eyebrow={columns.length && s && s.daily.length > 45 ? (s.daily.length > 200 ? "By month" : "By week") : "By day"}>
            <Tabs label="Measure to chart" items={METRICS.map((x) => ({ id: x.id, label: x.label }))} value={metric} onChange={(id) => setMetric(id as Metric)} className="mb-4" />
            {loading ? <Skeleton className="h-[240px] w-full" />
              : !s || columns.every((c) => c.value === 0) ? (
                <EmptyState compact icon={BarChart3} title={`No ${m.label.toLowerCase()} in this range`}>
                  Pick a longer date range above, or another branch. {m.id === "counter_sales" ? "Counter sales are recorded on the Counter screen." : m.id === "deposits" ? "Deposits are taken on a job or at the Counter." : "Quotes arrive from the website or are added on the Quotes screen."}
                </EmptyState>
              ) : (
                <ColumnChart key={`${metric}-${from}-${to}-${scope}`} data={columns} label={`${m.label}, ${rangeLabel(from, to)}`}
                  format={m.money ? moneyFmt : (n) => formatNumber(n)} axisFormat={m.money ? compactMoney : (n) => formatNumber(n, n % 1 ? 1 : 0)} />
              )}
          </Section>
        </motion.div>
        <motion.div className="col-span-12 xl:col-span-4" variants={v} initial="hidden" animate="show" custom={5}>
          <Section id="pipe-h" title="Quote pipeline" eyebrow="Open quotes right now">
            {loading ? <Skeleton className="h-[200px] w-full" /> : !pipelineCount ? (
              <EmptyState compact icon={TrendingUp} title="No open quotes">New website requests land in “New”. Add a phone or walk-in quote from the Quotes screen.</EmptyState>
            ) : (
              <BarList label="Open quotes by status" data={(s?.pipeline ?? []).map((p) => ({
                key: p.status, label: STATUS_LABEL[p.status] ?? p.status, text: STATUS_LABEL[p.status] ?? p.status, value: p.count,
                display: `${p.count} ${p.count === 1 ? "quote" : "quotes"}`,
                sub: p.count ? <>{p.value === null ? "Value TBC" : moneyFmt(p.value)}{p.unpriced && p.value !== null ? ` · ${p.unpriced} TBC` : ""}</> : undefined
              }))} />
            )}
          </Section>
        </motion.div>

        {s?.profit ? (
          <motion.div className="col-span-12 xl:col-span-5" variants={v} initial="hidden" animate="show" custom={5}>
            <Section id="profit-h" title="Profit" eyebrow="Owner and managers only" actions={<PiggyBank className="size-5 text-muted" aria-hidden />}>
              <ProfitCard p={s.profit} />
            </Section>
          </motion.div>
        ) : null}

        <motion.div className={"col-span-12 " + (s?.profit ? "xl:col-span-7" : "xl:col-span-6")} variants={v} initial="hidden" animate="show" custom={5}>
          <Section id="funnel-h" title="Website funnel" eyebrow="Visits → Add to quote → Quote sent → Accepted">
            {loading ? <Skeleton className="h-[260px] w-full" /> : !s || funnelSteps.every((x) => x.value === 0) ? (
              <EmptyState compact title="No website activity in this range">Website visits are counted once the live website is connected. Try a longer date range.</EmptyState>
            ) : (
              <>
                <Funnel steps={funnelSteps} label="Website funnel" />
                <p className="mt-4 text-[13px] text-muted">
                  Also from the website: {formatNumber(s.funnel.visit_booked)} site visits booked · {formatNumber(s.funnel.calls)} call taps · {formatNumber(s.funnel.whatsapp)} WhatsApp taps · {formatNumber(s.funnel.directions)} directions taps.
                </p>
              </>
            )}
          </Section>
        </motion.div>

        <motion.div className="col-span-12 md:col-span-6" variants={v} initial="hidden" animate="show" custom={5}>
          <Section id="prod-h" title="Top products requested on the website" eyebrow="Quantity in website quotes · Add to quote taps">
            {loading ? <Skeleton className="h-[240px] w-full" /> : !s?.topProducts.length ? (
              <EmptyState compact title="No website requests in this range">When customers add products to a quote on the website, the most requested show here.</EmptyState>
            ) : (
              <BarList label="Top products" data={s.topProducts.map((p) => ({ p, total: p.quoted_qty + p.add_to_quote })).sort((a, b) => b.total - a.total || b.p.quoted_qty - a.p.quoted_qty).map(({ p, total }) => ({
                key: p.slug || p.name, label: p.name, text: p.name, value: total,
                display: `${formatNumber(total)} ${total === 1 ? "request" : "requests"}`, sub: `${formatNumber(p.quoted_qty)} in website quotes (${formatNumber(p.quoted_lines)} ${p.quoted_lines === 1 ? "line" : "lines"}) · ${formatNumber(p.add_to_quote)} Add to quote ${p.add_to_quote === 1 ? "tap" : "taps"}`
              }))} />
            )}
          </Section>
        </motion.div>

        <motion.div className="col-span-12 md:col-span-6" variants={v} initial="hidden" animate="show" custom={5}>
          <Section id="fin-h" title="Top finishes" eyebrow="Requested in website quotes · picked on the site">
            {loading ? <Skeleton className="h-[200px] w-full" /> : !s?.topFinishes.length ? (
              <EmptyState compact title="No finishes picked yet">Finishes customers pick in the website estimator and finish picker show here.</EmptyState>
            ) : (
              <BarList label="Top finishes" data={s.topFinishes.map((f) => ({ f, total: f.quoted_qty + f.picked })).sort((a, b) => b.total - a.total || b.f.quoted_qty - a.f.quoted_qty).map(({ f, total }) => ({
                key: f.finish, label: f.finish, text: f.finish, value: total, swatch: SWATCH[f.finish],
                display: `${formatNumber(total)} ${total === 1 ? "request" : "requests"}`, sub: `${formatNumber(f.quoted_qty)} in website quotes · ${formatNumber(f.picked)} ${f.picked === 1 ? "pick" : "picks"} on the website`
              }))} />
            )}
          </Section>
        </motion.div>

        <motion.div className="col-span-12" variants={v} initial="hidden" animate="show" custom={5}>
          <Section id="lost-h" title="Why quotes were lost" eyebrow="Lost in this range">
            {loading ? <Skeleton className="h-[200px] w-full" /> : !s?.lostReasons.length ? (
              <EmptyState compact title="No lost quotes in this range">When a quote is marked Lost, the reason given is counted here.</EmptyState>
            ) : (
              <BarList label="Lost reasons" data={s.lostReasons.map((l) => ({
                key: l.reason, label: l.reason, text: l.reason, value: l.count, display: `${l.count} ${l.count === 1 ? "quote" : "quotes"}`
              }))} />
            )}
          </Section>
        </motion.div>

        <motion.div className="col-span-12" variants={v} initial="hidden" animate="show" custom={5}>
          <Section id="inst-h" title="Installer productivity" eyebrow="Visits done, openings measured, installs">
            <InstallersTable rows={s?.installers} loading={loading} />
          </Section>
        </motion.div>

        <motion.div className="col-span-12" variants={v} initial="hidden" animate="show" custom={5}>
          <Section id="br-h" title="By branch" eyebrow={rangeLabel(from, to)}>
            <BranchesTable rows={s?.branches} loading={loading} />
          </Section>
        </motion.div>

        <motion.div className="col-span-12" variants={v} initial="hidden" animate="show" custom={5}>
          <DayCloseCard data={dayClose.data} loading={dayClose.isPending && ready} error={dayClose.isError} day={closeDay} onDay={setCloseDay}
            maxDay={today} canClose={can(role, "counter.closeDay")} />
        </motion.div>
      </div>
    </>
  );
}
