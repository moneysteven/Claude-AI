import { PenLine, FlaskConical } from "lucide-react";
import { cn } from "@/lib/cn";

/** Marks a placeholder the owner must supply: renders "[Owner to fill in: WhatsApp number]". Never replace with invented data. */
export function OwnerFill({ children, className }: { children: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-[8px] border border-dashed border-warning/60 bg-warning-bg px-2 py-0.5 text-[13px] font-medium text-warning dark:bg-[#9A5B00]/20 dark:text-[#F0B44C]", className)}>
      <PenLine className="size-3.5 shrink-0" aria-hidden />
      [Owner to fill in: {children}]
    </span>
  );
}

/** Label for anything showing sample data (only when the Settings sample-data switch is on). */
export function SampleDataLabel({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-pill bg-warning-bg px-2.5 py-0.5 text-[11.5px] font-bold uppercase tracking-[.08em] text-warning dark:bg-[#9A5B00]/25 dark:text-[#F0B44C]", className)}>
      <FlaskConical className="size-3.5" aria-hidden /> Sample data
    </span>
  );
}
