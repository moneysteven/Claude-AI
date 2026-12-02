import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { flushSync } from "react-dom";
import { Link } from "react-router-dom";
import { motion, useMotionValue, type PanInfo } from "motion/react";
import { AlertTriangle, ArrowRightLeft, Check, Package } from "lucide-react";
import { Money, Popover, MenuItem, SampleDataLabel, IconButton, StatusPill, RelativeTime } from "@/components/ui";
import { DRAG_LIFT, SPRING, useReducedMotion, prefersReducedMotion } from "@/lib/motion";
import { vtName, supportsViewTransitions } from "@/lib/motion/viewTransition";
import { cn } from "@/lib/cn";
import { formatPhone } from "@/lib/format";
import { COLUMNS, SOURCE_LABEL, WAITING_ON_US, columnOf, type BoardQuote, type QuoteStatus } from "./api";
import { AgeChip } from "./AgeChip";
import type { Hours } from "./workingHours";
import { canLeaveAccepted } from "./useMoveQuote";
import { useStaff } from "@/lib/session";
import { useQueryClient } from "@tanstack/react-query";
import { prefetchQuote } from "./api";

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
  const { role } = useStaff();
  const qc = useQueryClient();
  // Warm the editor's data on hover / focus / press so the card morphs into the loaded editor.
  const warm = () => { void prefetchQuote(qc, q.id).catch(() => undefined); };
  const [lift, setLift] = useState<DOMRect | null>(null);
  const [morph, setMorph] = useState(false);
  const moved = useRef(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const col = columnOf(q.status);
  const idx = COLUMNS.findIndex((c) => c.status === col);
  const name = q.customer?.name || q.customer_name || (q.customer_phone ? formatPhone(q.customer_phone) : "Customer");
  // Only the owner or a manager can reopen an accepted quote (DB rule), so nobody else gets a Move control on one.
  const movable = canMove && (q.status !== "accepted" || canLeaveAccepted(role));

  const onKey = (e: KeyboardEvent) => {
    if (!movable || !e.altKey || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
    const next = COLUMNS[idx + (e.key === "ArrowRight" ? 1 : -1)];
    if (!next) return;
    e.preventDefault();
    onMove(next.status);
  };

  const end = (_: unknown, info: PanInfo) => {
    setLift(null);
    onDropAt(info.point.x - window.scrollX, info.point.y - window.scrollY);
  };

  const content = (interactive: boolean) => (
    <CardContent q={q} branch={branch} now={now} hours={hours}>
      {interactive ? (
        <Link to={`/quotes/${q.id}`} viewTransition={supportsViewTransitions() && !prefersReducedMotion()}
          draggable={false}
          onPointerEnter={warm} onFocus={warm} onPointerDown={warm}
          onClick={(e) => { if (moved.current) { e.preventDefault(); return; } flushSync(() => setMorph(true)); }}
          onKeyDown={onKey}
          aria-keyshortcuts={movable ? "Alt+ArrowLeft Alt+ArrowRight" : undefined}
          className="block rounded-[8px] pt-0.5 after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2">
          <Title number={q.number} name={name} padRight={movable} />
        </Link>
      ) : <div className="pt-0.5"><Title number={q.number} name={name} padRight={movable} /></div>}
      {interactive && movable ? (
        <div className="absolute right-1 top-1 z-[1]">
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
      ) : !interactive && movable ? <ArrowRightLeft className="absolute right-3 top-3 size-5 text-muted" aria-hidden /> : null}
    </CardContent>
  );

  const cardClass = "rounded-card border border-line bg-surface p-3.5";

  return (
    <motion.li layout layoutId={`qcard-${q.id}`} transition={reduced ? { duration: 0.12 } : SPRING} className="list-none">
      <motion.div
        ref={cardRef}
        drag={draggable && movable}
        dragSnapToOrigin
        dragElastic={0.12}
        dragTransition={{ bounceStiffness: 300, bounceDamping: 30 }}
        onDragStart={() => { moved.current = true; setLift(cardRef.current?.getBoundingClientRect() ?? null); }}
        onPointerDownCapture={() => { moved.current = false; }}
        onDrag={(_, info) => onDragOver(info.point.x - window.scrollX, info.point.y - window.scrollY)}
        onDragEnd={end}
        className={cn(cardClass, "relative shadow-card transition-shadow duration-150",
          lift ? "cursor-grabbing" : draggable && movable ? "cursor-grab hover:border-line-strong" : "hover:border-line-strong")}
        // While lifted, the visible card is the portal copy below (so the board's scroll box cannot clip it);
        // this one keeps the drag offset so it settles back with the spring from where it was dropped.
        style={{ x, y, ...(lift ? { opacity: 0 } : {}), ...(morph ? vtName("quote", q.id) : {}) }}
      >
        {content(true)}
      </motion.div>
      {lift ? createPortal(
        <motion.div aria-hidden className={cn(cardClass, "pointer-events-none fixed z-[60] cursor-grabbing shadow-lift")}
          style={{ left: lift.left, top: lift.top, width: lift.width, x, y }}
          initial={{ scale: 1 }} animate={reduced ? { opacity: 0.9 } : DRAG_LIFT}
          transition={reduced ? { duration: 0.12 } : SPRING}>
          {content(false)}
        </motion.div>, document.body) : null}
    </motion.li>
  );
}

function Title({ number, name, padRight }: { number: string; name: string; padRight: boolean }) {
  return (
    <>
      <span className={cn("block truncate text-[12.5px] font-semibold tracking-wide text-sky-ink tnum dark:text-sky-hover", padRight && "pr-9")}>{number}</span>
      <span className="mt-0.5 line-clamp-2 break-words text-[15px] font-bold leading-5 text-ink">{name}</span>
    </>
  );
}

function CardContent({ q, branch, now, hours, children }: { q: BoardQuote; branch: string; now: Date; hours: Hours; children: ReactNode }) {
  return (
    <>
      {children}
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
    </>
  );
}
