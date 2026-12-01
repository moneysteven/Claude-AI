import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LayoutGroup } from "motion/react";
import { AnimatedNumber, Money } from "@/components/ui";
import { useBranch } from "@/lib/branches";
import { cn } from "@/lib/cn";
import { COLUMNS, columnOf, type BoardQuote, type QuoteStatus } from "./api";
import { QuoteCard } from "./QuoteCard";
import { useNow, type Hours } from "./workingHours";
import { useMoveQuote } from "./useMoveQuote";

const finePointer = () => typeof window !== "undefined" && window.matchMedia?.("(pointer: fine)").matches;

/** Kanban New → Measuring → Pricing → Sent → Accepted / Lost. Columns scroll sideways on narrow screens. */
export function QuoteBoard({ quotes, hours, canMove }: { quotes: BoardQuote[]; hours: Hours; canMove: boolean }) {
  const { byId } = useBranch();
  const now = useNow();
  const { move, drawer } = useMoveQuote();
  const [over, setOver] = useState<QuoteStatus | null>(null);
  const [draggable, setDraggable] = useState(finePointer);
  useEffect(() => {
    const mq = window.matchMedia?.("(pointer: fine)");
    const f = () => setDraggable(Boolean(mq?.matches));
    mq?.addEventListener?.("change", f);
    return () => mq?.removeEventListener?.("change", f);
  }, []);

  const byCol = useMemo(() => {
    const m = new Map<QuoteStatus, BoardQuote[]>(COLUMNS.map((c) => [c.status, []]));
    for (const q of quotes) m.get(columnOf(q.status))?.push(q);
    // oldest waiting first in the working columns (most urgent on top); newest first once closed
    for (const [s, list] of m) list.sort((a, b) => (["new", "measuring", "pricing"].includes(s) ? a.created_at.localeCompare(b.created_at) : b.updated_at.localeCompare(a.updated_at)));
    return m;
  }, [quotes]);

  const colAt = useCallback((x: number, y: number): QuoteStatus | null => {
    for (const el of document.elementsFromPoint(x, y)) {
      const s = (el as HTMLElement).dataset?.column;
      if (s) return s as QuoteStatus;
    }
    // Below a short column still counts as that column, so a drop is never lost under the board.
    for (const el of document.querySelectorAll<HTMLElement>("section[data-column]")) {
      const r = el.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top) return el.dataset.column as QuoteStatus;
    }
    return null;
  }, []);
  const raf = useRef(0);

  return (
    <>
      <LayoutGroup>
        <div className="-mx-4 overflow-x-auto px-4 pb-2 md:-mx-0 md:px-0 snap-x snap-mandatory md:snap-none" role="region" aria-label="Quotes board" tabIndex={0}>
          <div className="grid auto-cols-[minmax(272px,86vw)] grid-flow-col gap-3 sm:auto-cols-[300px] 2xl:auto-cols-auto 2xl:grid-flow-row 2xl:grid-cols-6">
            {COLUMNS.map((c) => {
              const list = byCol.get(c.status) ?? [];
              const priced = list.filter((q) => q.total !== null);
              const value = priced.reduce((a, q) => a + Number(q.total), 0);
              const headingId = `qcol-${c.status}`;
              return (
                <section key={c.status} data-column={c.status} aria-labelledby={headingId}
                  className={cn("flex min-h-[320px] snap-start flex-col rounded-card border bg-surface-2 transition-colors duration-150",
                    over === c.status ? "border-sky bg-accent-tint" : "border-line")}>
                  <header className="sticky top-0 px-3 pt-3 pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <h2 id={headingId} className="text-[15px] font-bold text-ink">{c.label}</h2>
                      <span className="grid min-w-7 place-items-center rounded-pill bg-surface px-2 py-0.5 text-[13px] font-bold text-ink border border-line" aria-label={`${list.length} quotes`}>
                        <AnimatedNumber value={list.length} format={(n) => String(Math.round(n))} className="tnum" />
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[12.5px] text-muted">{c.hint}</p>
                    <p className="text-[12.5px] text-muted">{priced.length ? <Money value={value} className="text-[12.5px] font-semibold text-body" /> : <span aria-hidden>&nbsp;</span>}</p>
                  </header>
                  <ul className="flex flex-1 flex-col gap-2.5 px-2.5 pb-3" aria-label={`${c.label} quotes`}>
                    {list.map((q) => (
                      <QuoteCard key={q.id} q={q} branch={byId(q.branch_id)?.shortName ?? "Branch"} now={now} hours={hours}
                        canMove={canMove} draggable={draggable}
                        onMove={(to) => move({ id: q.id, number: q.number, from: q.status, to })}
                        onDragOver={(x, y) => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(() => setOver(colAt(x, y))); }}
                        onDropAt={(x, y) => {
                          cancelAnimationFrame(raf.current); setOver(null);
                          const to = colAt(x, y);
                          if (to && to !== columnOf(q.status)) move({ id: q.id, number: q.number, from: q.status, to });
                        }} />
                    ))}
                    {list.length === 0 ? (
                      <li className="grid flex-1 place-items-center rounded-[10px] border border-dashed border-line px-3 py-6 text-center text-[13px] text-muted">
                        {canMove && draggable ? "Drag a quote here" : "No quotes here"}
                      </li>
                    ) : null}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      </LayoutGroup>
      {drawer}
    </>
  );
}
