// Free, dependency-free SVG/HTML charts for Reports. Every chart draws in ONCE, left to right, via
// <ChartDrawIn> (reduced motion: 120ms fade) and has no animation of its own. Single-series, one hue
// (sky) so colour never carries identity; values and labels use text inks; every chart has a hover /
// focus tooltip and a screen-reader table.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { ChartDrawIn } from "@/components/ui/ChartDrawIn";
import { cn } from "@/lib/cn";

/* ---------------------------------------------------------------- column chart (time series) */

export interface ColumnDatum { key: string; label: string; tip: string; value: number }

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * p;
}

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

export function ColumnChart({ data, format, axisFormat, label, height = 240 }: {
  data: ColumnDatum[]; format: (n: number) => string; axisFormat?: (n: number) => string; label: string; height?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const tableId = useId();
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const padL = 64, padR = 8, padT = 12, padB = 28;
  const W = Math.max(width, 280), H = height;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const n = Math.max(data.length, 1);
  const slot = plotW / n;
  const barW = Math.max(2, Math.min(36, slot - Math.max(2, slot * 0.28)));
  const y = (v: number) => padT + plotH - (v / max) * plotH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plotW / 64))));
  const ax = axisFormat ?? format;
  const h = hover !== null ? data[hover] : undefined;

  return (
    <div ref={ref} className="relative">
      <ChartDrawIn label={`${label}. Values are listed in the table that follows.`}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block max-w-full" aria-hidden onMouseLeave={() => setHover(null)}>
          {ticks.map((t, i) => (
            <g key={i}>
              <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="var(--c-line)" strokeWidth={1} strokeDasharray={i === 0 ? undefined : "2 4"} />
              <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize={11.5} fill="var(--c-muted)" className="tnum">{ax(t)}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const x = padL + i * slot + (slot - barW) / 2;
            const top = y(d.value);
            const hgt = Math.max(0, padT + plotH - top);
            const r = Math.min(4, barW / 2, hgt);
            return (
              <g key={d.key} onMouseEnter={() => setHover(i)}>
                <rect x={padL + i * slot} y={padT} width={slot} height={plotH} fill="transparent" />
                {hgt > 0 ? (
                  <path d={`M${x},${padT + plotH} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${padT + plotH} Z`}
                    fill={hover === i ? "#0E6F9C" : "#26A8E0"} />
                ) : null}
                {i % every === 0 ? <text x={padL + i * slot + slot / 2} y={H - 8} textAnchor="middle" fontSize={11.5} fill="var(--c-muted)">{d.label}</text> : null}
              </g>
            );
          })}
        </svg>
      </ChartDrawIn>
      {h ? (
        <div role="status" className="pointer-events-none absolute top-1 z-10 rounded-[10px] border border-line bg-surface px-3 py-2 text-[13px] shadow-pop"
          style={{ left: Math.min(Math.max(padL + (hover ?? 0) * slot + slot / 2 - 80, 0), Math.max(0, W - 170)), width: 170 }}>
          <div className="font-semibold text-ink">{h.tip}</div>
          <div className="tnum text-body">{format(h.value)}</div>
        </div>
      ) : null}
      <table id={tableId} className="visually-hidden">
        <caption>{label}</caption>
        <thead><tr><th scope="col">Period</th><th scope="col">Value</th></tr></thead>
        <tbody>{data.map((d) => <tr key={d.key}><td>{d.tip}</td><td>{format(d.value)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

/* ---------------------------------------------------------------- horizontal bar list */

export interface BarDatum { key: string; label: ReactNode; text: string; value: number; display: ReactNode; sub?: ReactNode; swatch?: string }

export function BarList({ data, label, max: maxIn, className }: { data: BarDatum[]; label: string; max?: number; className?: string }) {
  const max = maxIn ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <ChartDrawIn className={className}>
      <ul aria-label={label} className="grid gap-2.5">
        {data.map((d) => (
          <li key={d.key} className="group grid gap-1" title={`${d.text}: ${typeof d.display === "string" ? d.display : d.value}`}>
            <div className="flex items-baseline justify-between gap-3 text-[14px]">
              <span className="flex min-w-0 items-center gap-2 text-ink">
                {d.swatch ? <span aria-hidden className="size-3.5 shrink-0 rounded-[4px] border border-line-strong" style={{ background: d.swatch }} /> : null}
                <span className="truncate font-medium">{d.label}</span>
              </span>
              <span className="shrink-0 tnum font-semibold text-ink">{d.display}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-pill bg-surface-2" aria-hidden>
              <div className="h-full rounded-pill bg-sky transition-colors group-hover:bg-sky-ink" style={{ width: `${d.value > 0 ? Math.max(2, (d.value / max) * 100) : 0}%` }} />
            </div>
            {d.sub ? <div className="text-[12.5px] text-muted">{d.sub}</div> : null}
          </li>
        ))}
      </ul>
    </ChartDrawIn>
  );
}

/* ---------------------------------------------------------------- funnel */

export interface FunnelStep { key: string; label: string; value: number; note?: string }

export function Funnel({ steps, label }: { steps: FunnelStep[]; label: string }) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  const rate = (a: number, b: number) => (a > 0 ? `${Math.round((b / a) * 1000) / 10}%` : "—");
  return (
    <ChartDrawIn>
      <ol aria-label={label} className="grid gap-1">
        {steps.map((s, i) => {
          const prev = i > 0 ? steps[i - 1]! : null;
          return (
            <li key={s.key} className="grid gap-1">
              {prev ? (
                <div className="flex items-center gap-2 pl-1 text-[12.5px] text-muted">
                  <span aria-hidden>↓</span> {rate(prev.value, s.value)} went on to this step
                </div>
              ) : null}
              <div className="flex items-baseline justify-between gap-3 text-[14px]">
                <span className="font-medium text-ink">{s.label}</span>
                <span className="tnum font-semibold text-ink">{s.value.toLocaleString("en-JM")}</span>
              </div>
              <div className="h-7 overflow-hidden rounded-[6px] bg-surface-2" aria-hidden>
                <div className="h-full rounded-[6px] bg-sky" style={{ width: `${s.value > 0 ? Math.max(1.5, (s.value / max) * 100) : 0}%`, opacity: 1 - i * 0.12 }} />
              </div>
              {s.note ? <div className="text-[12.5px] text-muted">{s.note}</div> : null}
            </li>
          );
        })}
      </ol>
    </ChartDrawIn>
  );
}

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
