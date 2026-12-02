import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { CornerDownLeft, Search, type LucideIcon } from "lucide-react";
import { scoreCommand, useCommands, usePaletteOpen, type Command } from "@/lib/commands";
import { can } from "@/lib/permissions";
import { useBranch } from "@/lib/branches";
import { useStaff } from "@/lib/session";
import { SEARCH_KIND_LABEL } from "@/lib/search";
import { EASE, DUR, useReducedMotion } from "@/lib/motion";
import { useFocusTrap } from "./useFocusTrap";
import { useGlobalSearch } from "./useSearch";
import { Kbd } from "./Kbd";
import { cn } from "@/lib/cn";

interface Row { key: string; group: string; label: string; icon?: LucideIcon; hint?: string[]; run: () => void }

/**
 * Ctrl/Cmd+K. Lists registered commands (src/lib/commands.ts) the user's role allows,
 * parametric commands ("find Marsha", "visits today Mandeville") and global-search hits.
 */
export function CommandPalette() {
  const [open, setOpen] = usePaletteOpen();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const { role } = useStaff();
  const { setScope, scope } = useBranch();
  const commands = useCommands();
  const reduced = useReducedMotion();
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = "cmdk-list";
  const close = () => setOpen(false);
  useFocusTrap(panel, open, close, input);

  // Global shortcut
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(!open); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  // Start every opening with an empty query: reset on close AND on open (a palette command that navigates
  // closes the palette in the same tick as the route change, so relying on one edge alone left the old query behind).
  useEffect(() => { setQ(""); setActive(0); }, [open]);

  // "find Marsha" searches for "Marsha": the hits show right here, above the "Find…" command.
  const { results } = useGlobalSearch(open ? q.replace(/^\s*(?:find|search)\s+/i, "") : "", scope);

  const rows = useMemo<Row[]>(() => {
    const ctx = (arg?: string) => ({ navigate, role, setScope, arg });
    const allowed = commands.filter((c) => !c.requires || can(role, c.requires));
    const run = (c: Command, arg?: string) => () => { close(); setQ(""); void c.perform(ctx(arg)); };
    const param: Row[] = [];
    for (const c of allowed) {
      if (!c.match) continue;
      const m = c.match(q);
      if (m) param.push({ key: `${c.id}:${m.arg}`, group: c.group, label: m.label, icon: c.icon, run: run(c, m.arg) });
    }
    const plain = allowed.filter((c) => !c.match)
      .map((c) => ({ c, s: scoreCommand(c, q) })).filter((x) => x.s > 0)
      .sort((a, b) => (q ? b.s - a.s : 0))
      .slice(0, q ? 12 : 40)
      .map(({ c }) => ({ key: c.id, group: c.group, label: c.label, icon: c.icon, hint: c.shortcut, run: run(c) }));
    const hits: Row[] = results.map((r) => ({ key: `${r.kind}:${r.id}`, group: SEARCH_KIND_LABEL[r.kind], label: r.subtitle ? `${r.title} · ${r.subtitle}` : r.title, run: () => { close(); setQ(""); navigate(r.href); } }));
    // "find Marsha": the "Find…" row (all matches) first, then each hit to open directly.
    return param.length ? [...param, ...hits, ...plain] : [...hits, ...plain];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commands, q, role, results, navigate, setScope]);

  useEffect(() => { setActive((a) => Math.min(a, Math.max(rows.length - 1, 0))); }, [rows.length]);
  // Keep the active option visible by scrolling the list only (scrollIntoView could move the page behind).
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>(`#cmdk-${active}`);
    if (!open || !list || !el) return;
    if (el.offsetTop < list.scrollTop) list.scrollTop = el.offsetTop - 8;
    else if (el.offsetTop + el.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = el.offsetTop + el.offsetHeight - list.clientHeight + 8;
  }, [active, open]);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % Math.max(rows.length, 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + rows.length) % Math.max(rows.length, 1)); }
    else if (e.key === "Enter") { e.preventDefault(); rows[active]?.run(); }
  };

  let lastGroup = "";
  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[85] flex items-start justify-center px-3 pt-[10vh]">
          <motion.div className="absolute inset-0 bg-navy/50" aria-hidden onClick={close}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? DUR.reduced : DUR.fast }} />
          <motion.div ref={panel} role="dialog" aria-modal="true" aria-label="Command palette"
            className="card relative flex max-h-[70dvh] w-full max-w-[640px] flex-col overflow-hidden p-0 shadow-pop"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }} transition={{ duration: reduced ? DUR.reduced : DUR.ui, ease: EASE }}>
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="size-5 shrink-0 text-muted" aria-hidden />
              <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} onKeyDown={onKey}
                role="combobox" aria-expanded="true" aria-controls={listId} aria-activedescendant={rows.length ? `cmdk-${active}` : undefined}
                aria-label="Type a command or search" placeholder='Try "new quote", "visits today Mandeville", "find Marsha"'
                className="min-h-[56px] w-full bg-transparent text-[16px] text-ink outline-none placeholder:text-muted" />
              <Kbd>Esc</Kbd>
            </div>
            <ul ref={listRef} id={listId} role="listbox" aria-label="Commands" className="relative flex-1 overflow-auto p-2 scroll-thin">
              {rows.length === 0 ? (
                <li className="px-3 py-8 text-center text-[14.5px] text-muted">No matches. Try a screen name, a branch, or "find" and a customer name.</li>
              ) : rows.map((r, i) => {
                const header = r.group !== lastGroup ? r.group : null;
                lastGroup = r.group;
                const Icon = r.icon;
                return (
                  <li key={r.key} role="presentation">
                    {header ? <div className="px-3 pb-1 pt-3 text-[11.5px] font-semibold uppercase tracking-[.12em] text-muted" role="presentation">{header}</div> : null}
                    <div id={`cmdk-${i}`} role="option" aria-selected={i === active} onMouseMove={() => setActive(i)} onClick={r.run}
                      className={cn("flex min-h-touch cursor-pointer items-center gap-3 rounded-[10px] px-3 text-[15px]", i === active ? "bg-accent-tint text-ink" : "text-body")}>
                      {Icon ? <Icon className={cn("size-[18px] shrink-0", i === active ? "text-sky-ink dark:text-sky-hover" : "text-muted")} aria-hidden /> : <span className="w-[18px]" />}
                      <span className="flex-1 truncate">{r.label}</span>
                      {r.hint ? <span className="flex gap-1">{r.hint.map((k) => <Kbd key={k}>{k}</Kbd>)}</span> : null}
                      {i === active ? <CornerDownLeft className="size-4 text-muted" aria-hidden /> : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
