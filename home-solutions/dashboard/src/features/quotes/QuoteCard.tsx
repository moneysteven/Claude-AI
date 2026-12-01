import { useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router-dom";
import { motion, type PanInfo } from "motion/react";
import { AlertTriangle, ArrowRightLeft, Check, Package } from "lucide-react";
import { Money, Popover, MenuItem, SampleDataLabel, IconButton, StatusPill, RelativeTime } from "@/components/ui";
import { DRAG_LIFT, SPRING, useReducedMotion, prefersReducedMotion } from "@/lib/motion";
import { vtName, supportsViewTransitions } from "@/lib/motion/viewTransition";
import { cn } from "@/lib/cn";
import { formatPhone } from "@/lib/format";
import { COLUMNS, SOURCE_LABEL, WAITING_ON_US, columnOf, type BoardQuote, type QuoteStatus } from "./api";
import { AgeChip } from "./AgeChip";
import type { Hours } from "./workingHours";

/**
 * One Kanban card. Desktop: drag it to another column (lifts scale 1.02 + shadow, settles with the spring).
 * Keyboard / touch alternative: the "Move" menu, or Alt+← / Alt+→ while the card is focused.
 * Click opens the editor with a View Transition shared-element morph (card → editor).
 */
export function QuoteCard({ q, branch, now, hours, canMove, draggable, onMove, onDragOver, onDropAt }: {
  q: BoardQuote; branch: string; now: Date; hours: Hours; canMove: boolean; draggable: boolean;
  onMove: (to: QuoteStatus) => void;
  onDragOver: (x: number, y: number) => void;
  onDropAt: (x: number, y: number) => void;
}) {
  const reduced = useReducedMotion();
  const [dragging, setDragging] = useState(false);
  const [morph, setMorph] = useState(false);
  const moved = useRef(false);
  const col = columnOf(q.status);
  const idx = COLUMNS.findIndex((c) => c.status === col);
  const name = q.customer?.name || q.customer_name || (q.customer_phone ? formatPhone(q.customer_phone) : "Customer");

  const onKey = (e: KeyboardEvent) => {
    if (!canMove || !e.altKey || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
    const next = COLUMNS[idx + (e.key === "ArrowRight" ? 1 : -1)];
    if (!next) return;
    e.preventDefault();
    onMove(next.status);
  };

  const end = (_: unknown, info: PanInfo) => {
    setDragging(false);
    onDropAt(info.point.x - window.scrollX, info.point.y - window.scrollY);
  };

  return (
    <motion.li layout layoutId={`qcard-${q.id}`} transition={reduced ? { duration: 0.12 } : SPRING} className="list-none">
      <motion.div
        drag={draggable && canMove}
        dragSnapToOrigin
        dragElastic={0.12}
        dragTransition={{ bounceStiffness: 300, bounceDamping: 30 }}
        whileDrag={reduced ? { opacity: 0.85 } : { ...DRAG_LIFT, zIndex: 40 }}
        onDragStart={() => { moved.current = true; setDragging(true); }}
        onPointerDownCapture={() => { moved.current = false; }}
        onDrag={(_, info) => onDragOver(info.point.x - window.scrollX, info.point.y - window.scrollY)}
        onDragEnd={end}
        className={cn("relative rounded-card border border-line bg-surface p-3.5 shadow-card transition-shadow duration-150",
          dragging ? "cursor-grabbing shadow-lift" : draggable && canMove ? "cursor-grab hover:border-line-strong" : "hover:border-line-strong")}
        style={morph ? vtName("quote", q.id) : undefined}
      >
        <div className="flex items-start justify-between gap-1">
          <Link to={`/quotes/${q.id}`} viewTransition={supportsViewTransitions() && !prefersReducedMotion()}
            draggable={false}
            onClick={(e) => { if (moved.current) { e.preventDefault(); return; } flushSync(() => setMorph(true)); }}
            onKeyDown={onKey}
            aria-keyshortcuts={canMove ? "Alt+ArrowLeft Alt+ArrowRight" : undefined}
            className="min-w-0 flex-1 rounded-[8px] pt-0.5 after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2">
            <span className="block whitespace-nowrap text-[12.5px] font-semibold tracking-wide text-sky-ink tnum dark:text-sky-hover">{q.number}</span>
            <span className="mt-0.5 line-clamp-2 text-[15px] font-bold leading-5 text-ink">{name}</span>
          </Link>
          {canMove ? (
            <div className="relative z-[1] -mr-2 -mt-2 shrink-0">
              <Popover label={`Move ${q.number}`} panelRole="menu" portal trigger={({ toggle, ref, open, id }) => (
                <IconButton ref={ref} icon={ArrowRightLeft} label={`Move ${q.number} to another column`} onClick={toggle} aria-expanded={open} aria-controls={open ? id : undefined} aria-haspopup="menu" className="text-muted" />
              )}>
                {(close) => COLUMNS.map((c) => (
                  <MenuItem key={c.status} icon={c.status === col ? Check : undefined} selected={c.status === col}
                    onClick={() => { close(); if (c.status !== col) onMove(c.status); }}>
                    {c.status === col ? `In ${c.label}` : `Move to ${c.label}`}
                  </MenuItem>
                ))}
              </Popover>
            </div>
          ) : null}
        </div>
        <p className="mt-1 truncate text-[13px] text-muted">{branch} · {SOURCE_LABEL[q.source]}</p>
        <p className="mt-2.5 flex items-center gap-1.5 text-[13px] text-body">
          <Package className="size-4 shrink-0 text-muted" aria-hidden />
          {q.item_count === 0 ? "No items yet" : `${q.item_count} item${q.item_count === 1 ? "" : "s"}`}
        </p>
        <Money value={q.total} empty="tbc" className="mt-0.5 block text-[15.5px] font-bold text-ink" />
        {WAITING_ON_US.includes(q.status) ? <div className="mt-2"><AgeChip since={q.created_at} now={now} hours={hours} className="relative z-[1]" /></div> : null}
        {q.status === "sent" && q.sent_at ? <p className="mt-2 text-[12.5px] text-muted">Sent <RelativeTime value={q.sent_at} /></p> : null}
        {q.status === "accepted" && q.accepted_at ? <p className="mt-2 text-[12.5px] text-success-ink dark:text-[#5BC48A]">Accepted <RelativeTime value={q.accepted_at} /></p> : null}
        {(q.status === "lost" || q.status === "expired") ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {q.status === "expired" ? <StatusPill status="expired" /> : null}
            {q.lost_reason ? <span className="truncate text-[12.5px] text-muted">{q.lost_reason}</span> : null}
          </div>
        ) : null}
        {q.is_sample || q.bulk_flagged ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {q.is_sample ? <SampleDataLabel /> : null}
            {q.bulk_flagged ? (
              <span className="inline-flex items-center gap-1 rounded-pill bg-warning-bg px-2 py-0.5 text-[12px] font-semibold text-warning dark:bg-[#9A5B00]/25 dark:text-[#F0B44C]" title="Arrived during an unusual burst of website traffic: check it before calling">
                <AlertTriangle className="size-3.5" aria-hidden /> Check first
              </span>
            ) : null}
          </div>
        ) : null}
      </motion.div>
    </motion.li>
  );
}
