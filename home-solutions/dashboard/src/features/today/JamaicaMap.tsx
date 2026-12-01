import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { motion } from "motion/react";
import { OwnerFill } from "@/components/ui";
import { DUR, EASE, HIGHLIGHT_MS, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/cn";
import type { Branch } from "@/lib/branches";
import { JAMAICA_PATH, MAP_H, MAP_W, project } from "./jamaicaShape";

/**
 * SVG map of Jamaica (the website's coastline, projected locally: no tile server) with one pin per
 * branch from the database (lat/lng). Approximate pins (location_approximate) get a dashed ring.
 * `pulses[branchId]` increments when activity arrives for that branch: its pin ripples ONCE
 * (scale + opacity, 600ms; opacity-only 120ms under reduced motion) and its chip below lights up for 2s.
 */

// Label placement in map units (so labels never collide at any width). Unknown branches: right of the pin.
type Place = { dx: number; dy: number; anchor: "start" | "middle" | "end" };
// Keyed by the branch's short name, squashed ("Savanna-la-Mar" -> "savannalamar").
const PLACE: Record<string, Place> = {
  negril: { dx: -37, dy: 46, anchor: "start" },
  savannalamar: { dx: 28, dy: 10, anchor: "start" },
  greenisland: { dx: 28, dy: 10, anchor: "start" },
  lucea: { dx: -4, dy: -34, anchor: "middle" },
  montegobay: { dx: 4, dy: -70, anchor: "middle" },
  falmouth: { dx: 26, dy: 10, anchor: "start" },
  ochorios: { dx: 0, dy: 48, anchor: "middle" },
  mandeville: { dx: 28, dy: 10, anchor: "start" },
  santacruz: { dx: -28, dy: 10, anchor: "end" }
};
const squash = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
const DEFAULT_PLACE: Place = { dx: 28, dy: 10, anchor: "start" };
const TOP = 84; // room above the north coast for labels (Montego Bay sits a row above Lucea)

export interface MapBranch extends Branch { activityToday?: number }

export function JamaicaMap({ branches, pulses, selected, onPick, canPick }: {
  branches: MapBranch[]; pulses: Record<string, number>; selected: string | null;
  onPick: (id: string) => void; canPick: boolean;
}) {
  const reduced = useReducedMotion();
  const pins = branches.filter((b) => Number.isFinite(b.lat) && Number.isFinite(b.lng) && b.lat !== 0 && b.lng !== 0);
  const approxCount = pins.filter((b) => b.approxPin).length;
  const lit = useLit(pulses);

  return (
    <div>
      <svg viewBox={`0 ${-TOP} ${MAP_W} ${MAP_H + TOP}`} className="block h-auto w-full rounded-[10px] bg-accent-tint" role="group"
        aria-label={`Map of Jamaica with ${pins.length} branch pins`}>
        <path d={JAMAICA_PATH} fill="var(--c-surface)" stroke="var(--c-line-strong)" strokeWidth={2} strokeLinejoin="round" />
        {pins.map((b) => {
          const { x, y } = project(b.lat, b.lng);
          const p = PLACE[squash(b.shortName)] ?? DEFAULT_PLACE;
          const isSel = selected === b.id;
          const dim = selected !== null && !isSel;
          const n = pulses[b.id] ?? 0;
          const label = `${b.name}${b.approxPin ? " (approximate pin)" : ""}${b.activityToday ? `, ${b.activityToday} new today` : ""}${canPick ? (isSel ? ", selected" : ", press to show this branch") : ""}`;
          return (
            <g key={b.id} className={cn("group outline-none", canPick && "cursor-pointer", dim && "opacity-50")}
              {...(canPick ? { role: "button", tabIndex: 0, onClick: () => onPick(b.id),
                onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(b.id); } } } : { role: "img" })}
              aria-label={label} data-branch-pin={squash(b.shortName)}>
              <title>{label}</title>
              {/* generous invisible hit area (≥44px at desktop widths) */}
              <circle cx={x} cy={y} r={40} fill="transparent" />
              {n > 0 ? (
                <motion.circle key={n} cx={x} cy={y} r={20} fill="none" stroke="var(--sky)" strokeWidth={4}
                  style={{ transformBox: "fill-box", transformOrigin: "center" }}
                  initial={reduced ? { opacity: 0.9 } : { opacity: 0.9, scale: 1 }}
                  animate={reduced ? { opacity: 0 } : { opacity: 0, scale: 3 }}
                  transition={{ duration: reduced ? DUR.reduced : DUR.hero, ease: EASE }} data-ripple />
              ) : null}
              {b.approxPin ? <circle cx={x} cy={y} r={25} fill="none" stroke="var(--c-muted)" strokeWidth={3} strokeDasharray="7 6" /> : null}
              <circle cx={x} cy={y} r={14} fill={isSel || lit[b.id] ? "var(--sky)" : "var(--c-ink)"} stroke="var(--c-surface)" strokeWidth={4} />
              <text x={x + p.dx} y={y + p.dy} textAnchor={p.anchor} className="hidden md:inline"
                style={{ font: "600 30px 'DM Sans', system-ui, sans-serif", paintOrder: "stroke" }}
                fill="var(--c-ink)" stroke="var(--c-surface)" strokeWidth={8} strokeLinejoin="round">{b.shortName}</text>
              <circle className="opacity-0 group-focus-visible:opacity-100" cx={x} cy={y} r={33} fill="none" stroke="var(--c-focus)" strokeWidth={4} />
            </g>
          );
        })}
      </svg>

      <ul className="mt-3 grid grid-cols-2 gap-1.5 md:grid-cols-3 xl:grid-cols-2" aria-label="Branches">
        {pins.map((b) => {
          const isSel = selected === b.id;
          const inner = (
            <>
              <motion.span aria-hidden className="pointer-events-none absolute inset-0 rounded-[8px] bg-accent-tint"
                initial={false} animate={{ opacity: lit[b.id] || isSel ? 1 : 0 }} transition={{ duration: reduced ? DUR.reduced : DUR.slow, ease: EASE }} />
              <span aria-hidden className={cn("relative size-2.5 shrink-0 rounded-full", b.approxPin ? "border-2 border-dashed border-muted" : "bg-ink")} />
              <span className="relative min-w-0 flex-1 truncate">{b.shortName}</span>
              <span className="relative tnum text-[12.5px] text-muted">{b.activityToday ? `${b.activityToday} today` : ""}</span>
            </>
          );
          const cls = "relative flex w-full items-center gap-2 rounded-[8px] px-2 text-left text-[13.5px] text-body";
          return (
            <li key={b.id}>
              {canPick ? (
                <button type="button" className={cn(cls, "min-h-touch hover:bg-surface-2 lg:min-h-[36px]")} onClick={() => onPick(b.id)} aria-pressed={isSel}
                  title={isSel ? "Showing this branch. Press again for all branches." : `Show ${b.name} only`}>{inner}</button>
              ) : <div className={cn(cls, "min-h-[36px]")}>{inner}</div>}
            </li>
          );
        })}
      </ul>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3 text-[13px] text-muted">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-ink" /> Exact pin</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-full border-2 border-dashed border-muted" /> Approximate pin</span>
        {approxCount > 0 ? <OwnerFill>{`exact map pins for ${approxCount} branch${approxCount === 1 ? "" : "es"} (Settings → Branches)`}</OwnerFill> : null}
      </div>
    </div>
  );
}

/** Branch ids whose pulse counter changed in the last 2s (for the pin colour and the chip tint). */
function useLit(pulses: Record<string, number>): Record<string, boolean> {
  const prev = useRef<Record<string, number>>(pulses);
  const timers = useRef<Record<string, number>>({});
  const [lit, setLit] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const changed = Object.keys(pulses).filter((k) => (pulses[k] ?? 0) !== (prev.current[k] ?? 0));
    prev.current = pulses;
    if (!changed.length) return;
    setLit((l) => ({ ...l, ...Object.fromEntries(changed.map((k) => [k, true])) }));
    for (const k of changed) {
      window.clearTimeout(timers.current[k]);
      timers.current[k] = window.setTimeout(() => setLit((l) => {
        const next = { ...l };
        delete next[k];
        return next;
      }), HIGHLIGHT_MS);
    }
  }, [pulses]);
  useEffect(() => () => Object.values(timers.current).forEach((t) => window.clearTimeout(t)), []);
  return lit;
}
