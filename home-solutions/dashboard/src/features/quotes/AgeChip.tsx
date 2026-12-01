import { Clock } from "lucide-react";
import { cn } from "@/lib/cn";
import { ageTone, formatWorkingAge, workingMinutesBetween, type Hours } from "./workingHours";

const TONE = {
  ok: "bg-surface-2 text-muted border border-line",
  amber: "bg-warning-bg text-warning dark:bg-[#9A5B00]/25 dark:text-[#F0B44C]",
  red: "bg-error-bg text-error dark:bg-[#B42318]/25 dark:text-[#F2877E]"
} as const;

/** Working-time age of a quote: amber after 4 working hours, red after 1 working day (settings.hours, America/Jamaica). */
export function AgeChip({ since, now, hours, className }: { since: string; now: Date; hours: Hours; className?: string }) {
  const mins = workingMinutesBetween(new Date(since), now, hours);
  const tone = ageTone(mins, hours);
  const label = formatWorkingAge(mins, hours);
  const words = tone === "red" ? "over a working day" : tone === "amber" ? "over 4 working hours" : "within 4 working hours";
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-pill px-2 py-0.5 text-[12px] font-semibold tnum whitespace-nowrap", TONE[tone], className)}
      title={`Waiting ${label} in working hours (${words})`} aria-label={`Waiting ${label} in working hours, ${words}`}>
      <Clock className="size-3.5" aria-hidden /> {label}
    </span>
  );
}
