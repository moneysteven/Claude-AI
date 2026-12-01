import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { CalendarCheck, Wallet } from "lucide-react";
import { AnimatedNumber, Badge, Card, CardBody, CardHeader, EmptyState, Field, Input, Money, OwnerFill, SampleDataLabel, Table, TableSkeleton, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatJMD, formatNumber, formatTime } from "@/lib/format";
import type { BranchRow, DayClose, InstallerRow, Profit } from "./api";
import { installerName, METHOD_LABEL } from "./export";
import { keyDay, minutesLabel, pct, pctLabel } from "./dates";

/** A KPI tile that matches StatTile but takes any number format (%, minutes, money). value null ⇒ "—". */
export function KpiTile({ label, value, format, icon: Icon, hint, loading, money }: {
  label: string; value: number | null; format: (n: number) => string; icon?: LucideIcon; hint?: ReactNode; loading?: boolean; money?: boolean;
}) {
  return (
    <div className="card relative flex h-full flex-col p-4 md:min-h-[136px]">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-semibold leading-5 text-muted md:text-[13.5px]">{label}</p>
        {Icon ? <span className="hidden size-9 shrink-0 place-items-center rounded-[10px] bg-accent-tint text-sky-ink md:grid dark:text-sky-hover"><Icon className="size-[18px]" aria-hidden /></span> : null}
      </div>
      <div className={cn("mt-auto flex h-10 items-center pt-2 text-ink num", money ? "text-[19px] md:text-[22px] xl:text-[24px]" : "text-[26px] md:text-[30px]")} aria-live="polite">
        {loading ? <span className="skeleton inline-block h-8 w-24 align-middle" /> : value === null ? <span className="text-muted">—</span> : <AnimatedNumber value={value} format={format} />}
      </div>
      {hint ? <div className="mt-1 text-[13px] text-muted">{hint}</div> : null}
    </div>
  );
}

export const moneyFmt = (n: number) => formatJMD(Math.round(n * 100) / 100) ?? "—";
export const compactMoney = (n: number) => (n >= 1_000_000 ? `$${formatNumber(n / 1_000_000, 1)}M` : n >= 1000 ? `$${formatNumber(n / 1000, n >= 10_000 ? 0 : 1)}k` : `$${formatNumber(n)}`);

export function Section({ id, title, eyebrow, actions, children, className }: { id: string; title: string; eyebrow?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card as="section" aria-labelledby={id} className={cn("h-full", className)}>
      <CardHeader id={id} title={title} eyebrow={eyebrow} actions={actions} />
      <CardBody>{children}</CardBody>
    </Card>
  );
}

/* ---------------------------------------------------------------- profit (owner / manager only) */

export function ProfitCard({ p }: { p: Profit }) {
  const jobs = p.jobs_revenue_costed !== null && p.jobs_cost !== null ? p.jobs_revenue_costed - p.jobs_cost : null;
  const gross = p.counter_gross_profit === null && jobs === null ? null : (p.counter_gross_profit ?? 0) + (jobs ?? 0);
  const rows: Array<[string, ReactNode, string?]> = [
    ["Counter sales (all)", <Money key="a" value={p.counter_revenue} empty="dash" />],
    ["…of which have a cost price", <Money key="b" value={p.counter_revenue_costed} empty="dash" />],
    ["Their cost", <Money key="c" value={p.counter_cost} empty="dash" />],
    ["Counter gross profit", <Money key="d" value={p.counter_gross_profit} empty="dash" strong />],
    ["Job gross profit (accepted quote lines with a cost price)", <Money key="e" value={jobs} empty="dash" strong />],
    ["Expenses", <Money key="f" value={p.expenses} empty="dash" />],
    ["Profit after expenses (where costs are known)", <Money key="g" value={gross === null ? null : gross - p.expenses} empty="dash" strong />, "total"]
  ];
  const missing = p.counter_lines_without_cost + p.jobs_lines_without_cost;
  return (
    <>
      <dl className="grid divide-y divide-line">
        {rows.map(([k, v, t]) => (
          <div key={k} className={cn("flex items-baseline justify-between gap-4 py-2.5 text-[14.5px]", t === "total" && "font-semibold")}>
            <dt className={t === "total" ? "text-ink" : "text-body"}>{k}</dt><dd className="tnum">{v}</dd>
          </div>
        ))}
      </dl>
      {missing ? (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-[13.5px] text-muted">
          {formatNumber(missing)} {missing === 1 ? "line has" : "lines have"} no cost price yet, so {missing === 1 ? "it is" : "they are"} left out of profit.
          <OwnerFill>cost prices</OwnerFill>
          <Link to="/catalogue" className="font-semibold text-sky-ink dark:text-sky-hover">Add costs in Catalogue & stock</Link>
        </p>
      ) : null}
    </>
  );
}

/* ---------------------------------------------------------------- per-branch table */

export function BranchesTable({ rows, loading }: { rows: BranchRow[] | undefined; loading: boolean }) {
  if (loading && !rows) return <TableSkeleton rows={5} cols={7} />;
  if (!rows?.length) return <EmptyState compact title="No branches to compare">Pick “All branches” at the top left to compare branches.</EmptyState>;
  const total = rows.reduce((a, r) => ({ quotes: a.quotes + r.quotes, accepted: a.accepted + r.accepted, deposits: a.deposits + r.deposits, counter: a.counter + r.counter_sales }), { quotes: 0, accepted: 0, deposits: 0, counter: 0 });
  return (
    <Table caption="Figures by branch for the chosen dates" className="relative -mx-5 !w-[calc(100%+40px)] max-w-none">
      <THead><Tr><Th>Branch</Th><Th numeric>Quotes</Th><Th numeric>Conversion</Th><Th numeric>Avg response</Th><Th numeric>Accepted value</Th><Th numeric>Deposits</Th><Th numeric>Counter sales</Th></Tr></THead>
      <TBody>
        {rows.map((r) => (
          <Tr key={r.branch_id}>
            <Td className="font-semibold text-ink whitespace-nowrap">{r.name}</Td>
            <Td numeric>{formatNumber(r.quotes)}</Td>
            <Td numeric>{pctLabel(pct(r.accepted, r.quotes))}</Td>
            <Td numeric>{minutesLabel(r.response_mins)}</Td>
            <Td numeric><Money value={r.accepted_value} empty="dash" /></Td>
            <Td numeric><Money value={r.deposits} /></Td>
            <Td numeric><Money value={r.counter_sales} /></Td>
          </Tr>
        ))}
        {rows.length > 1 ? (
          <Tr className="bg-surface-2 font-semibold">
            <Td className="text-ink">All shown</Td><Td numeric>{formatNumber(total.quotes)}</Td><Td numeric>{pctLabel(pct(total.accepted, total.quotes))}</Td><Td numeric /><Td numeric />
            <Td numeric><Money value={total.deposits} strong /></Td><Td numeric><Money value={total.counter} strong /></Td>
          </Tr>
        ) : null}
      </TBody>
    </Table>
  );
}

/* ---------------------------------------------------------------- installers */

export function InstallersTable({ rows, loading }: { rows: InstallerRow[] | undefined; loading: boolean }) {
  if (loading && !rows) return <TableSkeleton rows={3} cols={5} />;
  if (!rows?.length) {
    return (
      <EmptyState compact title="No installers yet">
        Give a person the Installer role in Settings → Staff & roles. Their visits and installs show here.
      </EmptyState>
    );
  }
  return (
    <Table caption="Installer productivity for the chosen dates" className="relative -mx-5 !w-[calc(100%+40px)] max-w-none">
      <THead><Tr><Th>Installer</Th><Th numeric>Visits done</Th><Th numeric>Openings measured</Th><Th numeric>Installs</Th><Th numeric>No-shows</Th><Th numeric>Snagging now</Th></Tr></THead>
      <TBody>
        {rows.map((r) => (
          <Tr key={r.staff_id}>
            <Td className="min-w-[180px] font-semibold text-ink">{r.name?.trim() ? installerName(r) : <span className="grid gap-1"><span>{r.email ?? "Installer"}</span><OwnerFill>staff name</OwnerFill></span>}</Td>
            <Td numeric>{formatNumber(r.visits_done)}</Td><Td numeric>{formatNumber(r.openings_measured)}</Td><Td numeric>{formatNumber(r.installs)}</Td>
            <Td numeric>{formatNumber(r.no_shows)}</Td><Td numeric>{r.snagging_now ? <Badge tone="warning">{r.snagging_now}</Badge> : "0"}</Td>
          </Tr>
        ))}
      </TBody>
    </Table>
  );
}

/* ---------------------------------------------------------------- end-of-day close */

export function DayCloseCard({ data, loading, error, day, onDay, maxDay, canClose }: {
  data: DayClose | undefined; loading: boolean; error: boolean; day: string; onDay: (d: string) => void; maxDay: string; canClose: boolean;
}) {
  return (
    <Section id="eod-h" title="End-of-day close" eyebrow={day ? keyDay(day) : "Per branch"}
      actions={canClose ? <Link to="/counter/close" className="inline-flex min-h-touch items-center gap-1.5 rounded-pill px-3 text-[14px] font-semibold text-sky-ink hover:bg-surface-2 dark:text-sky-hover"><Wallet className="size-4" aria-hidden />Close a drawer</Link> : null}>
      <div className="mb-4 max-w-[220px]">
        <Field label="Day"><Input type="date" value={day} max={maxDay} onChange={(e) => e.target.value && onDay(e.target.value)} /></Field>
      </div>
      {error ? <p role="alert" className="text-[14.5px] text-error">The day's close could not load. Check your connection and try again.</p>
        : loading && !data ? <TableSkeleton rows={4} cols={8} />
        : !data?.branches.length ? <EmptyState compact icon={CalendarCheck} title="No branch to show">Pick a branch at the top left.</EmptyState>
        : (
          <Table caption="End-of-day close per branch" className="relative -mx-5 !w-[calc(100%+40px)] max-w-none">
            <THead>
              <Tr><Th>Branch</Th><Th numeric>Sales</Th><Th numeric>Deposits</Th><Th numeric>Balances</Th><Th numeric>Refunds</Th>
                <Th>Money in by method</Th>
                <Th>Cash drawer</Th></Tr>
            </THead>
            <TBody>
              {data.branches.map((b) => {
                const dr = b.drawers.at(-1);
                return (
                  <Tr key={b.branch_id}>
                    <Td className="font-semibold text-ink whitespace-nowrap">{b.name.replace(/\s*\(.*\)\s*/, "")}</Td>
                    <Td numeric><Money value={b.sales_total} /><div className="text-[12.5px] text-muted">{b.sales_count} {b.sales_count === 1 ? "sale" : "sales"}{b.voided_sales ? ` · ${b.voided_sales} voided` : ""}</div></Td>
                    <Td numeric><Money value={b.deposits} /></Td>
                    <Td numeric><Money value={b.balances} /></Td>
                    <Td numeric>{b.refunds ? <span className="text-error dark:text-[#F2877E]"><Money value={-b.refunds} /></span> : <Money value={0} />}</Td>
                    <Td className="min-w-[180px] text-[13.5px]">
                      {Object.keys(b.by_method).length ? (
                        <ul className="grid gap-0.5">
                          {Object.entries(b.by_method).map(([k, val]) => <li key={k} className="flex justify-between gap-3"><span className="text-muted">{METHOD_LABEL[k] ?? k}</span><Money value={val} /></li>)}
                        </ul>
                      ) : <span className="text-muted">No payments</span>}
                    </Td>
                    <Td className="min-w-[200px]">
                      {!dr ? <span className="text-muted">Not opened</span>
                        : dr.closed_at ? (
                          <span className="grid gap-0.5 text-[13.5px]">
                            <span>Closed {formatTime(dr.closed_at)} {dr.is_sample ? <SampleDataLabel className="ml-1" /> : null}</span>
                            <span className="tnum text-muted">Expected <Money value={dr.expected_cash} empty="dash" /></span>
                            <span className="tnum text-muted">Counted <Money value={dr.counted_cash} empty="dash" /></span>
                            <span className={cn("tnum font-semibold", (dr.variance ?? 0) === 0 ? "text-success-ink dark:text-[#5BC48A]" : "text-warning dark:text-[#F0B44C]")}>
                              Variance <Money value={dr.variance} empty="dash" />
                            </span>
                          </span>
                        ) : <Badge tone="info" dot>Open since {formatTime(dr.opened_at)}</Badge>}
                    </Td>
                  </Tr>
                );
              })}
            </TBody>
          </Table>
        )}
    </Section>
  );
}
