// Reports charts: public API + lazy loading. The Recharts implementations live in ./RechartsCharts
// and are code-split, so Recharts (and its d3 helpers) never reach the main bundle; they are fetched
// only when the Reports screen loads, in parallel with the report data. While the chunk loads, a
// skeleton the size of the finished chart holds the layout.
import { lazy, Suspense, useMemo, type ReactNode } from "react";
import { Skeleton } from "@/components/ui";
import { cn } from "@/lib/cn";

/* ---------------------------------------------------------------- shared types */

export interface ColumnDatum { key: string; label: string; tip: string; value: number }
/** One row of a horizontal bar list. Text fields are plain strings: they are drawn in SVG. */
export interface BarDatum { key: string; label: string; text: string; value: number; display: string; sub?: string; swatch?: string }
export interface FunnelStep { key: string; label: string; value: number; note?: string }

export interface ColumnChartProps { data: ColumnDatum[]; format: (n: number) => string; axisFormat?: (n: number) => string; label: string; height?: number }
export interface BarListProps { data: BarDatum[]; label: string; max?: number; className?: string }
export interface FunnelProps { steps: FunnelStep[]; label: string }

/* ---------------------------------------------------------------- lazy loading */

const load = () => import("./RechartsCharts");
// Start fetching as soon as the Reports screen's code runs, not when the first chart renders
// (that would wait for the report data first).
if (typeof window !== "undefined") void load().catch(() => undefined);

const LazyColumn = lazy(() => load().then((m) => ({ default: m.RechartsColumnChart })));
const LazyBarList = lazy(() => load().then((m) => ({ default: m.RechartsBarList })));
const LazyFunnel = lazy(() => load().then((m) => ({ default: m.RechartsFunnel })));

function ChartSkeleton({ height, className }: { height: number; className?: string }) {
  return <div className={className} style={{ height }}><Skeleton className="h-full w-full" /></div>;
}

/** Row heights mirror RechartsCharts' row layout so the skeleton matches the drawn chart. */
const listHeight = (rows: number, sub: boolean) => Math.max(1, rows) * (24 + 10 + (sub ? 22 : 0) + 12) - 12;

export function ColumnChart(props: ColumnChartProps) {
  return <Suspense fallback={<ChartSkeleton height={props.height ?? 240} />}><LazyColumn {...props} /></Suspense>;
}

export function BarList(props: BarListProps) {
  return (
    <Suspense fallback={<ChartSkeleton className={props.className} height={listHeight(props.data.length, props.data.some((d) => d.sub))} />}>
      <LazyBarList {...props} />
    </Suspense>
  );
}

export function Funnel(props: FunnelProps) {
  return <Suspense fallback={<ChartSkeleton height={Math.max(1, props.steps.length) * 104 - 12} />}><LazyFunnel {...props} /></Suspense>;
}

/* ---------------------------------------------------------------- helpers (no chart library) */

/** Bucket a daily series into weeks or months when the range is long, so bars stay readable. */
export function useBuckets<T extends { day: string }>(daily: T[], pick: (d: T) => number, labels: {
  day: (k: string) => string; tip: (k: string) => string;
}): ColumnDatum[] {
  return useMemo(() => {
    const n = daily.length;
    if (n <= 45) return daily.map((d) => ({ key: d.day, label: labels.day(d.day), tip: labels.tip(d.day), value: pick(d) }));
    const byMonth = n > 200;
    const out = new Map<string, ColumnDatum>();
    for (const d of daily) {
      let k: string;
      if (byMonth) k = d.day.slice(0, 7);
      else {
        const dt = new Date(`${d.day}T00:00:00Z`);
        dt.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7));
        k = dt.toISOString().slice(0, 10);
      }
      const cur = out.get(k);
      if (cur) cur.value += pick(d);
      else {
        const lab = byMonth
          ? new Intl.DateTimeFormat("en-JM", { timeZone: "UTC", month: "short", year: "2-digit" }).format(new Date(`${k}-01T00:00:00Z`))
          : labels.day(k);
        out.set(k, { key: k, label: lab, tip: byMonth ? lab : `Week of ${labels.tip(k)}`, value: pick(d) });
      }
    }
    return [...out.values()];
  }, [daily, pick, labels]);
}

export function Legendless({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-[13px] text-muted", className)}>{children}</p>;
}
