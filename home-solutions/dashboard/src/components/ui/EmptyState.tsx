import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Says exactly what to do next. `title` = what's missing, `children` = the next step in plain words,
 * `action` = (secondary) button for that step. The screen's single primary stays in the PageHeader.
 */
export function EmptyState({ icon: Icon, title, children, action, className, compact }: {
  icon?: LucideIcon; title: string; children?: ReactNode; action?: ReactNode; className?: string; compact?: boolean;
}) {
  return (
    <div className={cn("mx-auto grid max-w-md justify-items-center text-center", compact ? "gap-2 py-6" : "gap-3 py-12", className)}>
      {Icon ? (
        <span className={cn("grid place-items-center rounded-full bg-accent-tint text-sky-ink dark:text-sky-hover", compact ? "size-10" : "size-14")}>
          <Icon className={compact ? "size-5" : "size-6"} aria-hidden />
        </span>
      ) : null}
      <h3 className={cn("font-bold", compact ? "text-[15.5px]" : "text-[18px]")}>{title}</h3>
      {children ? <div className="text-[14.5px] text-muted">{children}</div> : null}
      {action ? <div className="mt-1 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}
