import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";
import { EASE, DUR, useReducedMotion } from "@/lib/motion";

export interface TabItem { id: string; label: ReactNode; count?: number }

/**
 * Accessible tabs (arrow keys, Home/End). Controlled: render the panel yourself with <TabPanel>.
 * Pass the same `id` to <Tabs id> and <TabPanel tabsId> to link them with aria-controls / aria-labelledby;
 * without it the tabs carry no aria-controls (pointing it at a panel that doesn't exist is invalid ARIA).
 */
export function Tabs({ items, value, onChange, label, className, id }: { items: TabItem[]; value: string; onChange: (id: string) => void; label: string; className?: string; id?: string }) {
  const auto = useId();
  const base = id ?? auto;
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const reduced = useReducedMotion();
  const onKey = (e: KeyboardEvent, i: number) => {
    const n = items.length;
    const next = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    refs.current[next]?.focus();
    onChange(items[next]!.id);
  };
  return (
    <div role="tablist" aria-label={label} className={cn("flex gap-1 overflow-x-auto border-b border-line scroll-thin", className)}>
      {items.map((t, i) => {
        const selected = t.id === value;
        return (
          <button key={t.id} ref={(el) => { refs.current[i] = el; }} role="tab" type="button" id={`${base}-${t.id}`}
            aria-selected={selected} aria-controls={id && selected ? `${base}-${t.id}-panel` : undefined} tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t.id)} onKeyDown={(e) => onKey(e, i)}
            className={cn("relative min-h-touch whitespace-nowrap px-3.5 text-[14.5px] font-semibold transition-colors", selected ? "text-ink" : "text-muted hover:text-ink")}>
            {t.label}
            {t.count !== undefined ? <span className="ml-1.5 rounded-pill bg-surface-2 px-1.5 text-[12px] tnum text-muted">{t.count}</span> : null}
            {selected ? (
              <motion.span layoutId={reduced ? undefined : `${base}-ind`} className="absolute inset-x-2 -bottom-px h-[2px] rounded-pill bg-sky"
                transition={reduced ? { duration: 0 } : { duration: DUR.ui, ease: EASE }} />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ tabsId, id, children, className }: { tabsId?: string; id: string; children: ReactNode; className?: string }) {
  return <div role="tabpanel" id={tabsId ? `${tabsId}-${id}-panel` : undefined} aria-labelledby={tabsId ? `${tabsId}-${id}` : undefined} tabIndex={0} className={cn("outline-none", className)}>{children}</div>;
}
