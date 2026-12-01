import { useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router-dom";
import { motion, type PanInfo } from "motion/react";
import { ArrowRight, ArrowRightLeft, CalendarDays, Check, ListChecks, PenLine, UserRound } from "lucide-react";
import { IconButton, MenuItem, Money, Popover, SampleDataLabel } from "@/components/ui";
import { DRAG_LIFT, SPRING, prefersReducedMotion, useReducedMotion } from "@/lib/motion";
import { supportsViewTransitions, vtName } from "@/lib/motion/viewTransition";
import { cn } from "@/lib/cn";
import { formatPhone } from "@/lib/format";
import { STAGES, nextStage, stageIndex, stageLabel, type BoardJob, type JobStage } from "./api";
import { isPast, relDay } from "./dates";

/**
 * One pipeline card. Desktop: drag it to another column (lifts scale 1.02 + shadow, settles with the spring).
 * Buttons for everyone else: "Move to <next>" on the card, the Move menu (any stage) and Alt+← / Alt+→ on the
 * focused card. Clicking opens the job with a View Transition shared-element morph (card → job page).
 */
export function JobCard({ job, branch, canMove, draggable, morph: morphIn, onMove, onDragOver, onDropAt }: {
  job: BoardJob; branch: string; canMove: boolean; draggable: boolean; morph: boolean;
  onMove: (to: JobStage) => void;
  onDragOver: (x: number, y: number) => void;
  onDropAt: (x: number, y: number) => void;
}) {
  const reduced = useReducedMotion();
  const [dragging, setDragging] = useState(false);
  const [morph, setMorph] = useState(false);
  const moved = useRef(false);
  const idx = stageIndex(job.stage);
  const next = nextStage(job.stage);
  const name = job.customer?.name || (job.customer?.phone ? formatPhone(job.customer.phone) : "Customer");
  const installer = job.installer?.name || (job.installer?.email ?? "").split("@")[0] || null;
  const lateInstall = job.install_date && isPast(job.install_date) && idx < stageIndex("installed");

  const onKey = (e: KeyboardEvent) => {
    if (!canMove || !e.altKey || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
    const to = STAGES[idx + (e.key === "ArrowRight" ? 1 : -1)];
    if (!to) return;
    e.preventDefault();
    onMove(to.stage);
  };
  const end = (_: unknown, info: PanInfo) => {
    setDragging(false);
    onDropAt(info.point.x - window.scrollX, info.point.y - window.scrollY);
  };

  return (
    <motion.li layout layoutId={`jcard-${job.id}`} transition={reduced ? { duration: 0.12 } : SPRING} className="list-none" data-job={job.id}>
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
        className={cn("relative rounded-card border bg-surface p-3.5 shadow-card transition-shadow duration-150",
          morphIn ? "border-sky" : "border-line",
          dragging ? "cursor-grabbing shadow-lift" : draggable && canMove ? "cursor-grab hover:border-line-strong" : "hover:border-line-strong")}
        style={morph || morphIn ? vtName("job", job.id) : undefined}
      >
        <div className="flex items-start justify-between gap-1">
          <Link to={`/jobs/${job.id}`} viewTransition={supportsViewTransitions() && !prefersReducedMotion()} draggable={false}
            onClick={(e) => { if (moved.current) { e.preventDefault(); return; } flushSync(() => setMorph(true)); }}
            onKeyDown={onKey}
            aria-keyshortcuts={canMove ? "Alt+ArrowLeft Alt+ArrowRight" : undefined}
            className="min-w-0 flex-1 rounded-[8px] pt-0.5 after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2">
            <span className="block whitespace-nowrap text-[12.5px] font-semibold tracking-wide text-sky-ink tnum dark:text-sky-hover">{job.number}</span>
            <span className="mt-0.5 line-clamp-2 text-[15px] font-bold leading-5 text-ink">{name}</span>
          </Link>
          {canMove ? (
            <div className="relative z-[1] -mr-2 -mt-2 shrink-0">
              <Popover label={`Move ${job.number}`} panelRole="menu" portal trigger={({ toggle, ref, open, id }) => (
                <IconButton ref={ref} icon={ArrowRightLeft} label={`Move ${job.number} to another stage`} onClick={toggle} aria-expanded={open} aria-controls={open ? id : undefined} aria-haspopup="menu" className="text-muted" />
              )}>
                {(close) => STAGES.map((c) => (
                  <MenuItem key={c.stage} icon={c.stage === job.stage ? Check : undefined} selected={c.stage === job.stage}
                    onClick={() => { close(); if (c.stage !== job.stage) onMove(c.stage); }}>
                    {c.stage === job.stage ? `In ${c.label}` : `Move to ${c.label}`}
                  </MenuItem>
                ))}
              </Popover>
            </div>
          ) : null}
        </div>
        <p className="mt-1 truncate text-[13px] text-muted">{branch}{job.quote_number ? ` · ${job.quote_number}` : ""}</p>

        <div className="mt-2.5 grid gap-1 text-[13px] text-body">
          {job.install_date ? (
            <p className={cn("flex items-center gap-1.5", lateInstall && "font-semibold text-error dark:text-[#F2877E]")}>
              <CalendarDays className="size-4 shrink-0 text-muted" aria-hidden />
              Install {relDay(job.install_date, true)}
            </p>
          ) : idx <= stageIndex("install_scheduled") ? (
            <p className="flex items-center gap-1.5 text-muted"><CalendarDays className="size-4 shrink-0" aria-hidden />No install date yet</p>
          ) : null}
          {installer ? <p className="flex items-center gap-1.5 truncate"><UserRound className="size-4 shrink-0 text-muted" aria-hidden />{installer}</p> : null}
          {job.tasksTotal ? (
            <p className="flex items-center gap-1.5"><ListChecks className="size-4 shrink-0 text-muted" aria-hidden />
              <span className="tnum">{job.tasksDone}/{job.tasksTotal}</span> tasks done</p>
          ) : null}
          {job.signed_at ? <p className="flex items-center gap-1.5 text-success-ink dark:text-[#5BC48A]"><PenLine className="size-4 shrink-0" aria-hidden />Customer signed</p> : null}
        </div>

        <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 border-t border-line pt-2.5">
          {job.balance === null ? (
            <span className="text-[13px] text-muted">Balance <Money value={null} empty="tbc" /></span>
          ) : job.balance <= 0 ? (
            <span className="text-[13.5px] font-semibold text-success-ink dark:text-[#5BC48A]">Paid in full</span>
          ) : (
            <span className="grid">
              <span className="text-[12px] text-muted">Balance due</span>
              <Money value={job.balance} className="text-[15.5px] font-bold text-ink" />
            </span>
          )}
          {job.stage === "deposit" ? (
            job.depositPaid > 0
              ? <span className="whitespace-nowrap rounded-pill bg-success-bg px-2 py-0.5 text-[12px] font-semibold text-success-ink dark:bg-[#1F8A4C]/20 dark:text-[#5BC48A]">Deposit taken</span>
              : <span className="whitespace-nowrap rounded-pill bg-warning-bg px-2 py-0.5 text-[12px] font-semibold text-warning dark:bg-[#9A5B00]/25 dark:text-[#F0B44C]">No deposit yet</span>
          ) : null}
        </div>

        {job.is_sample ? <div className="mt-2"><SampleDataLabel /></div> : null}

        {canMove && next ? (
          <button type="button" onClick={() => onMove(next)}
            className="relative z-[1] -mx-1.5 -mb-1.5 mt-2 inline-flex min-h-9 items-center gap-1 rounded-[8px] px-1.5 text-[13px] font-semibold text-sky-ink hover:bg-accent-tint focus-visible:outline-2 dark:text-sky-hover [@media(pointer:coarse)]:min-h-touch">
            Move to {stageLabel(next)} <ArrowRight className="size-3.5" aria-hidden />
          </button>
        ) : null}
      </motion.div>
    </motion.li>
  );
}
