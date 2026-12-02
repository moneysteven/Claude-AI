// Recharts implementations of the Reports charts (DASHBOARD-BRIEF §7: a free chart library).
// Loaded lazily through ./charts, never imported directly by a page.
//
// Rules kept from the design system:
// - Every chart draws in ONCE, left to right, via <ChartDrawIn> (reduced motion: 120ms fade); every
//   Recharts series and tooltip has its own animation turned off (isAnimationActive={false}).
// - Single series, one hue (sky) so colour never carries identity; labels and values use text inks
//   (CSS variables, so dark mode follows the theme).
// - Hover and keyboard (accessibilityLayer: focus the chart, then use the arrow keys) show a tooltip;
//   every chart is followed by a screen-reader table with the same figures.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis, type TooltipProps } from "recharts";
import { ChartDrawIn } from "@/components/ui/ChartDrawIn";
import type { BarListProps, ColumnChartProps, FunnelProps } from "./charts";

const SKY = "#26A8E0";
const SKY_INK = "#0E6F9C";
const INK = "var(--c-ink)";
const MUTED = "var(--c-muted)";
const LINE = "var(--c-line)";
const TRACK = "var(--c-surface-2)";
const FONT = '"DM Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

/* ---------------------------------------------------------------- shared bits */

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * p;
}

/** Measured width of the chart box; Recharts gets explicit pixel sizes (no ResponsiveContainer). */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setW(Math.round(e!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

let measureCtx: CanvasRenderingContext2D | null | undefined;
/** Shorten text with an ellipsis to fit `max` px (SVG text does not truncate itself). */
function fit(text: string, max: number, font: string): string {
  if (measureCtx === undefined) measureCtx = document.createElement("canvas").getContext("2d");
  if (!measureCtx || max <= 0) return text;
  measureCtx.font = font;
  if (measureCtx.measureText(text).width <= max) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (measureCtx.measureText(`${text.slice(0, mid).trimEnd()}…`).width <= max) lo = mid; else hi = mid - 1;
  }
  return `${text.slice(0, lo).trimEnd()}…`;
}
function textWidth(text: string, font: string): number {
  if (measureCtx === undefined) measureCtx = document.createElement("canvas").getContext("2d");
  if (!measureCtx) return text.length * 8;
  measureCtx.font = font;
  return measureCtx.measureText(text).width;
}

function TipCard({ title, lines }: { title: string; lines: Array<ReactNode | undefined> }) {
  return (
    <div className="pointer-events-none max-w-[260px] rounded-[10px] border border-line bg-surface px-3 py-2 text-[13px] shadow-pop">
      <div className="font-semibold text-ink">{title}</div>
      {lines.filter(Boolean).map((l, i) => <div key={i} className={i === 0 ? "tnum text-body" : "text-muted"}>{l}</div>)}
    </div>
  );
}

const keyboardHint = "Focus the chart and use the arrow keys to read each value; the values are also listed in the table that follows.";

/* ---------------------------------------------------------------- column chart (time series) */

export function RechartsColumnChart({ data, format, axisFormat, label, height = 240 }: ColumnChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const tableId = useId();
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const ax = axisFormat ?? format;
  const labelOf = new Map(data.map((d) => [d.key, d.label]));
  const W = Math.max(width, 280);
  const yWidth = 64;
  // Same label thinning as before: about one label per 64px of plot width.
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor((W - yWidth - 8) / 64))));

  const tip = ({ active, payload }: TooltipProps<number, string>) => {
    const d = active ? (payload?.[0]?.payload as (typeof data)[number] | undefined) : undefined;
    return d ? <TipCard title={d.tip} lines={[format(d.value)]} /> : null;
  };

  return (
    <div ref={ref} className="relative min-h-[1px]">
      <ChartDrawIn>
        {width > 0 ? (
          <BarChart width={W} height={height} data={data} margin={{ top: 12, right: 8, bottom: 0, left: 0 }} barCategoryGap="28%"
            accessibilityLayer aria-label={`${label}. ${keyboardHint}`} aria-describedby={tableId} style={{ fontFamily: FONT }}>
            <CartesianGrid vertical={false} stroke={LINE} strokeDasharray="2 4" />
            <XAxis dataKey="key" interval={every - 1} tickFormatter={(k: string) => labelOf.get(k) ?? k} tickLine={false}
              axisLine={{ stroke: LINE }} tick={{ fill: MUTED, fontSize: 11.5 }} tickMargin={8} height={28} />
            <YAxis width={yWidth} domain={[0, max]} ticks={ticks} tickFormatter={ax} axisLine={false} tickLine={false}
              tick={{ fill: MUTED, fontSize: 11.5, className: "tnum" }} tickMargin={8} />
            <Tooltip content={tip} cursor={{ fill: TRACK }} isAnimationActive={false} position={{ y: 0 }} />
            <Bar dataKey="value" fill={SKY} radius={[4, 4, 0, 0]} maxBarSize={36} minPointSize={0}
              activeBar={{ fill: SKY_INK }} isAnimationActive={false} />
          </BarChart>
        ) : <div style={{ height }} />}
      </ChartDrawIn>
      {/* The wrapper is what hides it: tables ignore width:1px/overflow, so a hidden <table> alone can widen the page. */}
      <div className="visually-hidden"><table id={tableId}>
        <caption>{label}</caption>
        <thead><tr><th scope="col">Period</th><th scope="col">Value</th></tr></thead>
        <tbody>{data.map((d) => <tr key={d.key}><td>{d.tip}</td><td>{format(d.value)}</td></tr>)}</tbody>
      </table></div>
    </div>
  );
}

/* ---------------------------------------------------------------- horizontal rows (bar list + funnel) */

interface Row {
  key: string; label: string; display: string; value: number;
  sub?: string; pre?: string; swatch?: string; opacity?: number; tipTitle: string; tipLines: string[];
}
interface RowLayout { preH: number; barH: number; subH: number; radius: number }

const LABEL_FONT = `500 14px ${FONT}`;
const VALUE_FONT = `600 14px ${FONT}`;
const SMALL_FONT = `400 12.5px ${FONT}`;
const GAP = 12;

const rowHeight = (l: RowLayout) => l.preH + 24 + l.barH + l.subH + GAP;

interface ShapeProps { x?: number; y?: number; index?: number; payload?: Row; background?: { x: number; y: number; width: number; height: number } }

function makeRowShape(layout: RowLayout, max: number, hovered: boolean) {
  return function RowShape(raw: unknown) {
    const { payload: r, background: bg } = raw as ShapeProps;
    if (!r || !bg) return <g />;
    const x0 = bg.x, w = bg.width;
    const labelY = bg.y + layout.preH, y = labelY + 24;
    const valueW = textWidth(r.display, VALUE_FONT);
    const swatchW = r.swatch ? 22 : 0;
    const barW = r.value > 0 ? Math.max(w * 0.02, (r.value / max) * w) : 0;
    const fill = hovered ? SKY_INK : SKY;
    return (
      <g>
        {r.pre ? <text x={x0 + 4} y={bg.y + layout.preH - 6} fontSize={12.5} fill={MUTED}>{fit(r.pre, w - 4, SMALL_FONT)}</text> : null}
        {r.swatch ? <rect x={x0 + 0.5} y={labelY + 3.5} width={14} height={14} rx={4} fill={r.swatch} stroke="var(--c-line-strong)" /> : null}
        <text x={x0 + swatchW} y={labelY + 16} fontSize={14} fontWeight={500} fill={INK}>{fit(r.label, w - swatchW - valueW - 12, LABEL_FONT)}</text>
        <text x={x0 + w} y={labelY + 16} fontSize={14} fontWeight={600} fill={INK} textAnchor="end" className="tnum">{r.display}</text>
        <rect x={x0} y={y} width={w} height={layout.barH} rx={layout.radius} fill={TRACK} />
        {barW > 0 ? <rect x={x0} y={y} width={barW} height={layout.barH} rx={Math.min(layout.radius, barW / 2)} fill={fill} fillOpacity={r.opacity ?? 1} /> : null}
        {r.sub ? <text x={x0} y={y + layout.barH + 17} fontSize={12.5} fill={MUTED}>{fit(r.sub, w, SMALL_FONT)}</text> : null}
      </g>
    );
  };
}

function RowChart({ rows, label, max: maxIn, layout, className, columns }: {
  rows: Row[]; label: string; max?: number; layout: RowLayout; className?: string; columns: [string, string, string?];
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const tableId = useId();
  const max = maxIn ?? Math.max(1, ...rows.map((r) => r.value));
  const height = Math.max(1, rows.length) * rowHeight(layout) - GAP;

  const tip = ({ active, payload }: TooltipProps<number, string>) => {
    const r = active ? (payload?.[0]?.payload as Row | undefined) : undefined;
    return r ? <TipCard title={r.tipTitle} lines={r.tipLines} /> : null;
  };

  return (
    <div ref={ref} className={className}>
      <ChartDrawIn>
        {width > 0 ? (
          <BarChart width={width} height={height} data={rows} layout="vertical" barCategoryGap={0}
            margin={{ top: 0, right: 0, bottom: 0, left: 0 }} accessibilityLayer
            aria-label={`${label}. ${keyboardHint}`} aria-describedby={tableId} style={{ fontFamily: FONT }}>
            <XAxis type="number" hide domain={[0, max]} />
            <YAxis type="category" dataKey="key" hide />
            <Tooltip content={tip} cursor={false} isAnimationActive={false} allowEscapeViewBox={{ x: false, y: true }} />
            <Bar dataKey="value" isAnimationActive={false} shape={makeRowShape(layout, max, false)} activeBar={makeRowShape(layout, max, true)} />
          </BarChart>
        ) : <div style={{ height }} />}
      </ChartDrawIn>
      <div className="visually-hidden"><table id={tableId}>
        <caption>{label}</caption>
        <thead><tr><th scope="col">{columns[0]}</th><th scope="col">{columns[1]}</th>{columns[2] ? <th scope="col">{columns[2]}</th> : null}</tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.key}><td>{r.tipTitle}</td><td>{r.display}</td>{columns[2] ? <td>{[r.pre, r.sub].filter(Boolean).join(" · ")}</td> : null}</tr>
        ))}</tbody>
      </table></div>
    </div>
  );
}

const BAR_LIST_LAYOUT = (sub: boolean): RowLayout => ({ preH: 0, barH: 10, subH: sub ? 22 : 0, radius: 5 });
const FUNNEL_LAYOUT: RowLayout = { preH: 18, barH: 28, subH: 22, radius: 6 };

export function RechartsBarList({ data, label, max, className }: BarListProps) {
  const hasSub = data.some((d) => d.sub);
  const rows: Row[] = data.map((d) => ({
    key: d.key, label: d.label, display: d.display, value: d.value, sub: d.sub, swatch: d.swatch,
    tipTitle: d.text, tipLines: [d.display, ...(d.sub ? [d.sub] : [])]
  }));
  return <RowChart rows={rows} label={label} max={max} layout={BAR_LIST_LAYOUT(hasSub)} className={className} columns={["Item", "Count", hasSub ? "Details" : undefined]} />;
}

/**
 * Step-to-step text. The steps come from different sources (browser sessions from site_events, quote rows,
 * accepted quotes), so a step can be LARGER than the one above it (several quotes from one visit, or quotes
 * sent without an "Add to quote" event). A conversion rate over 100% would be meaningless, so it is only
 * shown when the step is not larger than the one above.
 */
function funnelStepText(prev: { label: string; value: number }, value: number): { pre: string; tip: string } {
  if (prev.value <= 0) {
    return value > 0
      ? { pre: "Counted separately (none at the step above)", tip: `none at ${prev.label.toLowerCase()}` }
      : { pre: "No rate: none at the step above", tip: `none at ${prev.label.toLowerCase()}` };
  }
  if (value > prev.value) {
    return { pre: `More than the step above (counted separately)`, tip: `more than ${prev.label.toLowerCase()} (counted separately)` };
  }
  const pct = `${Math.round((value / prev.value) * 1000) / 10}%`;
  return { pre: `↓ ${pct} went on to this step`, tip: `${pct} of ${prev.label.toLowerCase()}` };
}

export function RechartsFunnel({ steps, label }: FunnelProps) {
  const rows: Row[] = steps.map((s, i) => {
    const prev = i > 0 ? steps[i - 1]! : null;
    const t = prev ? funnelStepText(prev, s.value) : null;
    const display = s.value.toLocaleString("en-JM");
    return {
      key: s.key, label: s.label, display, value: s.value, sub: s.note, pre: t?.pre, opacity: 1 - i * 0.12,
      tipTitle: s.label, tipLines: [display, ...(t ? [t.tip] : []), ...(s.note ? [s.note] : [])]
    };
  });
  return <RowChart rows={rows} label={label} layout={FUNNEL_LAYOUT} columns={["Step", "Count", "Notes"]} />;
}
