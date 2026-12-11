/**
 * Charts (Part 2.9): hand-written SVG, no chart library.
 * Every chart has a one-line plain summary, a screen-reader label and a
 * "View as table" option. Charts only draw the data they are given.
 */
import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';
import { chart } from '../design/tokens';

export type Datum = { label: string; value: number };

/** A plain table of the chart's data: the "View as table" view and the screen-reader fallback. */
export function ChartTable({ caption, rows, unit = '%' }: { caption: string; rows: Datum[]; unit?: string }) {
  return (
    <table class="sh-table">
      <caption class="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Period</th>
          <th scope="col">Value</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr>
            <th scope="row" class="t-sub">
              {r.label}
            </th>
            <td>
              {Math.round(r.value * 10) / 10}
              {unit}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ------------------------------------------------------------------ */
/* Ring: accent on an accent-tint track, round caps                     */
/* ------------------------------------------------------------------ */

export function Ring({ value, size = chart.ringSize, label }: { value: number; size?: number; label: string }) {
  const stroke = chart.ringStroke;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <svg class="sh-chart" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--c-accent-tint)" stroke-width={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--c-accent)"
        stroke-width={stroke}
        stroke-linecap="round"
        stroke-dasharray={`${(v / 100) * c} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Line: 2.25 px accent line, fade 18% → 0% below, white end dot        */
/* ------------------------------------------------------------------ */

export function LineChart({
  data,
  width = chart.lineWidth,
  height = chart.lineHeight,
  label,
  domain,
}: {
  data: Datum[];
  width?: number;
  height?: number;
  label: string;
  /** y range; defaults to the data's range with a little air. A line chart need not start at zero. */
  domain?: [number, number];
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [hover, setHover] = useState<number | null>(null);
  if (data.length < 2) return null;
  const pad = chart.lineDot / 2; // room for the end dot and its ring
  const values = data.map((d) => d.value);
  const lo = domain ? domain[0] : Math.min(...values) - 2;
  const hi = domain ? domain[1] : Math.max(...values) + 1;
  const x = (i: number) => pad + (i / (data.length - 1)) * (width - pad * 2);
  const y = (v: number) => pad + (1 - (v - lo) / (hi - lo || 1)) * (height - pad * 2);
  const pts = data.map((d, i) => [x(i), y(d.value)] as const);
  // A smooth curve through the points (monotone-ish cubic).
  let line = `M${pts[0]![0]},${pts[0]![1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]!;
    const [x1, y1] = pts[i]!;
    const cx = (x0 + x1) / 2;
    line += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  const area = `${line} L${pts.at(-1)![0]},${height} L${pts[0]![0]},${height} Z`;
  const end = pts.at(-1)!;
  const onMove = (e: PointerEvent) => {
    const box = (e.currentTarget as SVGElement).getBoundingClientRect();
    const rel = ((e.clientX - box.left) / box.width) * width;
    let best = 0;
    pts.forEach(([px], i) => {
      if (Math.abs(px - rel) < Math.abs(pts[best]![0] - rel)) best = i;
    });
    setHover(best);
  };
  return (
    <div class="sh-chart sh-line">
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={label}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={`fade-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--c-accent)" stop-opacity={chart.fadeTop} />
            <stop offset="100%" stop-color="var(--c-accent)" stop-opacity={chart.fadeBottom} />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#fade-${id})`} />
        <path d={line} fill="none" stroke="var(--c-accent)" stroke-width={chart.lineStroke} stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
        {hover !== null && <line x1={pts[hover]![0]} x2={pts[hover]![0]} y1={0} y2={height} stroke="var(--c-line)" vector-effect="non-scaling-stroke" />}
      </svg>
      {/* The end dot is HTML so it stays round when the line stretches to fill its card. */}
      <span
        class="sh-line-dot"
        style={{ left: `${(end[0] / width) * 100}%`, top: `${end[1]}px` }}
        aria-hidden="true"
      />
      {hover !== null && (
        <span class="sh-chart__tooltip" style={{ left: `${(pts[hover]![0] / width) * 100}%`, top: `${pts[hover]![1]}px` }} aria-hidden="true">
          {data[hover]!.label}: {Math.round(data[hover]!.value)}%
        </span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Bars: rounded tops; today's bar accent, the others accent-tint        */
/* ------------------------------------------------------------------ */

export function BarChart({
  data,
  highlight,
  height = chart.barHeight,
  barWidth = chart.barWidth,
  gap = chart.barGap,
  label,
  max = 100,
}: {
  data: Datum[];
  highlight: number;
  height?: number;
  barWidth?: number;
  gap?: number;
  label: string;
  /** Bars always grow from zero; max is the top of the scale (100 for percentages). */
  max?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const width = data.length * barWidth + (data.length - 1) * gap;
  const r = chart.barRadius;
  return (
    <div class="sh-chart sh-bars" style={{ width: `${width}px` }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
        {data.map((d, i) => {
          const h = Math.max(r, (Math.max(0, d.value) / max) * height);
          const x0 = i * (barWidth + gap);
          const y0 = height - h;
          // Rounded top corners, square at the baseline.
          const path = `M${x0},${height} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + barWidth - r} Q${x0 + barWidth},${y0} ${x0 + barWidth},${y0 + r} V${height} Z`;
          return (
            <path
              d={path}
              fill={i === highlight ? 'var(--c-accent)' : 'var(--c-accent-tint)'}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
            />
          );
        })}
      </svg>
      <div class="sh-bars__labels" aria-hidden="true">
        {data.map((d, i) => (
          <span class={i === highlight ? 't-cap t-cap-strong c-ink' : 't-cap c-ink-2'}>{d.label}</span>
        ))}
      </div>
      {hover !== null && (
        <span
          class="sh-chart__tooltip"
          style={{ left: `${hover * (barWidth + gap) + barWidth / 2}px`, top: `${height - (Math.max(0, data[hover]!.value) / max) * height}px` }}
          aria-hidden="true"
        >
          {data[hover]!.label}: {Math.round(data[hover]!.value * 10) / 10}%
        </span>
      )}
    </div>
  );
}

/**
 * Wraps a chart so tapping it opens its table ("View as table"), without adding
 * a link to the mockup layout. Its accessible name is its visible text (WCAG
 * 2.5.3), plus the chart's own label and a hidden "View as table".
 */
export function ChartButton({ children, onOpen, hint = 'View as table' }: { children: ComponentChildren; onOpen: () => void; hint?: string }) {
  return (
    <button type="button" class="sh-chart-button" onClick={onOpen}>
      {children}
      <span class="sr-only">{hint}</span>
    </button>
  );
}
