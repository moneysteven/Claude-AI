import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LayoutGroup } from "motion/react";
import { AnimatedNumber, Money, useToast } from "@/components/ui";
import { useBranch } from "@/lib/branches";
import { cn } from "@/lib/cn";
import { STAGES, type BoardJob, type JobStage } from "./api";
import { JobCard } from "./JobCard";
import { useNavigate } from "react-router-dom";
import { useMoveJob } from "./useMoveJob";

const finePointer = () => typeof window !== "undefined" && Boolean(window.matchMedia?.("(pointer: fine)").matches);

/** Pipeline Deposit → Production/ordering → Ready → Install scheduled → Installed → Snagging → Closed. Columns scroll sideways. */
export function JobBoard({ jobs, canMove, focusId }: { jobs: BoardJob[]; canMove: boolean; focusId: string | null }) {
  const { byId } = useBranch();
  const navigate = useNavigate();
  const toast = useToast();
  // Installed needs the customer's signature: open the job's sign-off card instead of moving silently.
  const move = useMoveJob({
    onNeedsSignature: (t) => {
      toast.show({ title: `Take the customer's signature to mark ${t.number} installed`, description: "Hand the screen to the customer, or mark it installed without one from the sign-off card.", tone: "info" });
      navigate(`/jobs/${t.id}#sign-off`);
    }
  });
  const [over, setOver] = useState<JobStage | null>(null);
  const [draggable, setDraggable] = useState(finePointer);
  useEffect(() => {
    const mq = window.matchMedia?.("(pointer: fine)");
    const f = () => setDraggable(Boolean(mq?.matches));
    mq?.addEventListener?.("change", f);
    return () => mq?.removeEventListener?.("change", f);
  }, []);

  // "Convert to job" lands here with ?job=<id>: that card carries the shared-element name for the morph,
  // is scrolled into view and keeps a sky border for a moment.
  const [morphId, setMorphId] = useState(focusId);
  useEffect(() => {
    setMorphId(focusId);
    if (!focusId) return;
    const el = document.querySelector(`[data-job="${CSS.escape(focusId)}"]`);
    el?.scrollIntoView({ block: "nearest", inline: "center", behavior: "auto" });
    const t = window.setTimeout(() => setMorphId(null), 2000);
    return () => window.clearTimeout(t);
  }, [focusId, jobs.length]);

  const byCol = useMemo(() => {
    const m = new Map<JobStage, BoardJob[]>(STAGES.map((c) => [c.stage, []]));
    for (const j of jobs) m.get(j.stage)?.push(j);
    for (const [s, list] of m) {
      list.sort((a, b) => s === "closed" ? (b.closed_at ?? b.updated_at).localeCompare(a.closed_at ?? a.updated_at)
        : (a.install_date ?? "9999").localeCompare(b.install_date ?? "9999") || a.created_at.localeCompare(b.created_at));
    }
    return m;
  }, [jobs]);

  const colAt = useCallback((x: number, y: number): JobStage | null => {
    for (const el of document.elementsFromPoint(x, y)) {
      const s = (el as HTMLElement).dataset?.stage;
      if (s) return s as JobStage;
    }
    return null;
  }, []);
  const raf = useRef(0);

  const go = (j: BoardJob, to: JobStage) => void move({ id: j.id, number: j.number, from: j.stage, to, stamps: { ready_at: j.ready_at, installed_at: j.installed_at, closed_at: j.closed_at }, signed: Boolean(j.signed_at) });

  return (
    <LayoutGroup>
      <div className="-mx-4 overflow-x-auto px-4 pb-2 snap-x snap-mandatory md:-mx-0 md:px-0 md:snap-none scroll-thin" role="region" aria-label="Jobs pipeline" tabIndex={0}>
        <div className="grid auto-cols-[minmax(264px,84vw)] grid-flow-col gap-3 md:auto-cols-[272px]">
          {STAGES.map((c) => {
            const list = byCol.get(c.stage) ?? [];
            const owing = list.reduce((a, j) => a + (j.balance !== null && j.balance > 0 ? j.balance : 0), 0);
            const headingId = `jcol-${c.stage}`;
            return (
              <section key={c.stage} data-stage={c.stage} aria-labelledby={headingId}
                className={cn("flex min-h-[340px] snap-start flex-col rounded-card border bg-surface-2 transition-colors duration-150",
                  over === c.stage ? "border-sky bg-accent-tint" : "border-line")}>
                <header className="px-3 pt-3 pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <h2 id={headingId} className="truncate text-[15px] font-bold text-ink">{c.label}</h2>
                    <span className="grid min-w-7 place-items-center rounded-pill border border-line bg-surface px-2 py-0.5 text-[13px] font-bold text-ink" aria-label={`${list.length} jobs`}>
                      <AnimatedNumber value={list.length} format={(n) => String(Math.round(n))} className="tnum" />
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[12.5px] text-muted">{c.hint}</p>
                  <p className="text-[12.5px] text-muted">{owing > 0 ? <>Owing <Money value={owing} className="text-[12.5px] font-semibold text-body" /></> : <span aria-hidden>&nbsp;</span>}</p>
                </header>
                <ul className="flex flex-1 flex-col gap-2.5 px-2.5 pb-3" aria-label={`${c.label} jobs`}>
                  {list.map((j) => (
                    <JobCard key={j.id} job={j} branch={byId(j.branch_id)?.shortName ?? "Branch"} canMove={canMove} draggable={draggable} morph={morphId === j.id}
                      onMove={(to) => go(j, to)}
                      onDragOver={(x, y) => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(() => setOver(colAt(x, y))); }}
                      onDropAt={(x, y) => {
                        cancelAnimationFrame(raf.current); setOver(null);
                        const to = colAt(x, y);
                        if (to && to !== j.stage) go(j, to);
                      }} />
                  ))}
                  {list.length === 0 ? (
                    <li className="grid flex-1 place-items-center rounded-[10px] border border-dashed border-line px-3 py-6 text-center text-[13px] text-muted">
                      {canMove && draggable ? "Drag a job here" : "No jobs here"}
                    </li>
                  ) : null}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </LayoutGroup>
  );
}
