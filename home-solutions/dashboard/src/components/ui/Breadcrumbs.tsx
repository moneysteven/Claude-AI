import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export interface Crumb { label: string; to?: string }

export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  if (!items.length) return null;
  return (
    <nav aria-label="Breadcrumb" className={cn("min-w-0", className)}>
      <ol className="flex min-w-0 items-center gap-1 text-[14px]">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${c.label}-${i}`} className={cn("flex min-w-0 items-center gap-1", !last && "hidden lg:flex")}>
              {c.to && !last
                ? <Link to={c.to} className="truncate rounded px-1 font-medium text-muted no-underline hover:text-ink">{c.label}</Link>
                : <span aria-current={last ? "page" : undefined} className="truncate px-1 font-semibold text-ink">{c.label}</span>}
              {!last ? <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden /> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
