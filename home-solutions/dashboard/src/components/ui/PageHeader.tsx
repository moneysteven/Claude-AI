import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Every screen starts with this. The ONE primary sky button goes in `primary` (always top-right,
 * so it is always in the same place); secondary actions go in `actions`, left of it.
 */
export function PageHeader({ title, eyebrow, description, primary, actions, className }: {
  title: string; eyebrow?: ReactNode; description?: ReactNode; primary?: ReactNode; actions?: ReactNode; className?: string;
}) {
  return (
    <header className={cn("mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4", className)}>
      <div className="min-w-0 max-w-3xl">
        {eyebrow ? <div className="eyebrow mb-1.5">{eyebrow}</div> : null}
        <h1 className="text-[26px] font-extrabold leading-tight md:text-[30px]">{title}</h1>
        {description ? <div className="mt-1.5 text-[15px] text-muted">{description}</div> : null}
      </div>
      {primary || actions ? <div className="flex flex-wrap items-center gap-2">{actions}{primary}</div> : null}
    </header>
  );
}
