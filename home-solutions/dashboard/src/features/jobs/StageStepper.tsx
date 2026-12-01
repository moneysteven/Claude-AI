import { motion } from "motion/react";
import { Check } from "lucide-react";
import { SPRING, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { STAGES, stageIndex, type JobStage } from "./api";

/**
 * The 7 pipeline stages as buttons. The current-stage highlight slides to the new stage with the spring
 * (shared layoutId). Read-only for roles that cannot manage jobs.
 */
export function StageStepper({ stage, onMove, editable }: { stage: JobStage; onMove: (to: JobStage) => void; editable: boolean }) {
  const reduced = useReducedMotion();
  const cur = stageIndex(stage);
  return (
    <nav aria-label="Job stage" className="card overflow-x-auto p-2 scroll-thin">
      <ol className="flex min-w-max gap-1">
        {STAGES.map((s, i) => {
          const isCur = i === cur;
          const done = i < cur;
          return (
            <li key={s.stage} className="relative">
              {isCur ? (
                <motion.span layoutId="job-stage-current" aria-hidden className="absolute inset-0 rounded-[10px] bg-accent-tint ring-1 ring-sky"
                  transition={reduced ? { duration: 0.12 } : SPRING} />
              ) : null}
              <button type="button" disabled={!editable || isCur} aria-current={isCur ? "step" : undefined}
                onClick={() => onMove(s.stage)}
                title={editable && !isCur ? `Move to ${s.label}` : undefined}
                className={cn("relative flex min-h-touch items-center gap-2 rounded-[10px] px-3 text-[14px] font-semibold transition-colors focus-visible:outline-2",
                  isCur ? "text-ink" : done ? "text-body" : "text-muted",
                  editable && !isCur && "hover:bg-surface-2 disabled:opacity-100", !editable && "cursor-default")}>
                <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-[12px] tnum",
                  isCur ? "bg-sky text-navy" : done ? "bg-success-bg text-success-ink dark:bg-[#1F8A4C]/25 dark:text-[#5BC48A]" : "border border-line-strong")}>
                  {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
                </span>
                <span className="whitespace-nowrap">{s.label}</span>
                {done ? <span className="sr-only">(done)</span> : null}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
