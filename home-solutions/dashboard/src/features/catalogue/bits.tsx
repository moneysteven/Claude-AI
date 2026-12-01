import { NavLink } from "react-router-dom";
import { Boxes, Globe2 } from "lucide-react";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/cn";
import { swatchOf, type LevelState } from "./api";

/** Two halves of the screen: the 36 website products and the counter stock. */
export function CatalogueNav() {
  const cls = ({ isActive }: { isActive: boolean }) =>
    cn("relative inline-flex min-h-touch items-center gap-2 whitespace-nowrap px-3.5 text-[14.5px] font-semibold no-underline transition-colors",
      isActive ? "text-ink after:absolute after:inset-x-2 after:-bottom-px after:h-[2px] after:rounded-pill after:bg-sky" : "text-muted hover:text-ink");
  return (
    <nav aria-label="Catalogue & stock" className="mb-5 flex gap-1 overflow-x-auto border-b border-line scroll-thin">
      <NavLink to="/catalogue" end className={cls}><Globe2 className="size-[18px]" aria-hidden />Website products</NavLink>
      <NavLink to="/catalogue/stock" className={cls}><Boxes className="size-[18px]" aria-hidden />Counter stock</NavLink>
    </nav>
  );
}

/** Accessible on/off switch, 44px touch target. */
export function Switch({ checked, onChange, label, disabled, showLabel }: {
  checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; showLabel?: boolean;
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={showLabel ? undefined : label} disabled={disabled}
      onClick={(e) => { e.stopPropagation(); onChange(!checked); }}
      className="inline-flex min-h-touch items-center gap-2.5 rounded-pill pr-1 disabled:cursor-not-allowed disabled:opacity-50">
      <span className={cn("relative inline-flex h-6 w-11 shrink-0 items-center rounded-pill border transition-colors duration-200 ease-out",
        checked ? "border-[#0E6F9C] bg-[#0E6F9C]" : "border-line-strong bg-surface-2")}>
        <span className={cn("inline-block size-[18px] rounded-full bg-white shadow-card transition-transform duration-200 ease-out",
          checked ? "translate-x-[22px]" : "translate-x-[2px]")} />
      </span>
      {showLabel ? <span className="text-[14.5px] font-medium text-ink">{label}</span> : null}
    </button>
  );
}

export function FinishSwatches({ finishes, max = 5 }: { finishes: string[]; max?: number }) {
  if (!finishes.length) return <span className="text-[13px] text-muted">—</span>;
  return (
    <span className="inline-flex items-center gap-1" title={finishes.join(", ")}>
      {finishes.slice(0, max).map((f) => (
        <span key={f} className="size-4 rounded-full border border-line-strong" style={{ background: swatchOf(f) }} aria-hidden />
      ))}
      <span className="visually-hidden">{finishes.join(", ")}</span>
    </span>
  );
}

export function LevelBadge({ state }: { state: LevelState }) {
  if (state === "negative") return <Badge tone="error" dot>Below zero</Badge>;
  if (state === "out") return <Badge tone="error" dot>Out of stock</Badge>;
  if (state === "low") return <Badge tone="warning" dot>Reorder</Badge>;
  if (state === "unset") return <Badge tone="neutral">No reorder level</Badge>;
  return <Badge tone="success" dot>In stock</Badge>;
}

/** Chip filter row (category etc). */
export function Chips<T extends string>({ items, value, onChange, label }: {
  items: { id: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void; label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {items.map((it) => {
        const on = it.id === value;
        return (
          <button key={it.id} type="button" role="radio" aria-checked={on} onClick={() => onChange(it.id)}
            className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-pill border px-3 text-[14px] font-semibold transition-colors [@media(pointer:coarse)]:min-h-touch",
              on ? "border-navy bg-navy text-white dark:border-sky dark:bg-accent-tint dark:text-ink" : "border-line bg-surface text-ink hover:border-line-strong")}>
            {it.label}
            {it.count !== undefined ? <span className={cn("tnum text-[12.5px]", on ? "text-[#C8D1DC] dark:text-muted" : "text-muted")}>{it.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
