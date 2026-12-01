import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { EASE, DUR, useReducedMotion } from "@/lib/motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Click-to-open panel anchored to its trigger (menus, notifications, branch switcher).
 * Closes on outside click and Escape and returns focus to the trigger. panelRole "menu"/"listbox" panels get
 * ArrowUp/ArrowDown/Home/End roving focus over their [role=menuitem*] / [role=option] items.
 */
export function Popover({ trigger, children, align = "end", side = "bottom", className, label, panelRole = "dialog", portal }: {
  trigger: (p: { open: boolean; toggle: () => void; id: string; ref: (el: HTMLButtonElement | null) => void }) => ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: "start" | "end"; side?: "bottom" | "top"; className?: string; label: string; panelRole?: "dialog" | "menu" | "listbox";
  /** Render in <body> with fixed position (use inside overflow-hidden containers such as the sidebar). */
  portal?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [pos, setPos] = useState<CSSProperties>({});
  const close = () => { setOpen(false); btn.current?.focus({ preventScroll: true }); };
  useLayoutEffect(() => {
    if (!open || !portal || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    setPos({ position: "fixed", top: side === "bottom" ? r.bottom + 8 : undefined, bottom: side === "top" ? window.innerHeight - r.top + 8 : undefined,
      left: align === "start" ? r.left : undefined, right: align === "end" ? window.innerWidth - r.right : undefined });
  }, [open, portal, side, align]);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { const t = e.target as Node; if (!wrap.current?.contains(t) && !panel.current?.contains(t)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); btn.current?.focus({ preventScroll: true }); return; }
      // menu / listbox panels: ArrowUp/ArrowDown/Home/End move focus over the items (WAI-ARIA menu & listbox patterns).
      if (panelRole === "dialog" || !panel.current || !panel.current.contains(document.activeElement)) return;
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
      const items = Array.from(panel.current.querySelectorAll<HTMLElement>("[role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option]"))
        .filter((el) => !el.hasAttribute("disabled") && el.getAttribute("aria-disabled") !== "true");
      if (!items.length) return;
      e.preventDefault();
      const i = items.indexOf(document.activeElement as HTMLElement);
      const next = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1
        : e.key === "ArrowDown" ? (i + 1) % items.length : (i <= 0 ? items.length - 1 : i - 1);
      items[next]?.focus({ preventScroll: false });
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open, panelRole]);
  useEffect(() => {
    if (open) requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>("[role=menuitem], [role=menuitemcheckbox], [role=option], button, a")?.focus({ preventScroll: true }));
  }, [open, id]);
  const body = () => (
    <motion.div ref={panel} id={id} role={panelRole} aria-label={label} style={portal ? pos : undefined}
      className={cn("card z-[65] min-w-[240px] p-1.5 shadow-pop", !portal && "absolute", !portal && (align === "end" ? "right-0" : "left-0"),
        !portal && (side === "bottom" ? "top-[calc(100%+8px)]" : "bottom-[calc(100%+8px)]"), className)}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: side === "bottom" ? -4 : 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
      transition={{ duration: reduced ? DUR.reduced : DUR.fast, ease: EASE }}>
      {typeof children === "function" ? children(close) : children}
    </motion.div>
  );
  return (
    <div ref={wrap} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o), id, ref: (el) => { btn.current = el; } })}
      {portal && typeof document !== "undefined" ? createPortal(<AnimatePresence>{open ? body() : null}</AnimatePresence>, document.body) : <AnimatePresence>{open ? body() : null}</AnimatePresence>}
    </div>
  );
}

export function MenuItem({ icon: Icon, children, onClick, selected, role = "menuitem", tone = "default", right }: {
  icon?: LucideIcon; children: ReactNode; onClick?: () => void; selected?: boolean;
  role?: "menuitem" | "option" | "menuitemcheckbox"; tone?: "default" | "danger"; right?: ReactNode;
}) {
  return (
    <button type="button" role={role} aria-selected={role === "option" ? selected : undefined} aria-checked={role === "menuitemcheckbox" ? selected : undefined}
      onClick={onClick}
      className={cn("flex min-h-touch w-full items-center gap-3 rounded-[10px] px-3 text-left text-[15px] hover:bg-surface-2 focus-visible:bg-surface-2",
        tone === "danger" ? "text-error dark:text-[#F2877E]" : "text-ink", selected && role === "option" && "bg-accent-tint font-semibold")}>
      {Icon ? <Icon className="size-[18px] shrink-0 text-muted" aria-hidden /> : null}
      <span className="flex-1 truncate">{children}</span>
      {right}
    </button>
  );
}
