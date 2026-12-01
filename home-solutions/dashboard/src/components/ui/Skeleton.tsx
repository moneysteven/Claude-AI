import { cn } from "@/lib/cn";

/** Placeholder block; size it to match the final content (no full-screen spinners). */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("skeleton block", className)} />;
}

/** Matches StatTile layout. */
export function StatTileSkeleton() {
  return (
    <div className="card min-h-[128px] p-4" aria-hidden>
      <div className="flex justify-between"><Skeleton className="h-4 w-32" /><Skeleton className="size-9 rounded-[10px]" /></div>
      <Skeleton className="mt-3 h-8 w-24" />
      <Skeleton className="mt-2 h-3.5 w-40" />
    </div>
  );
}

/** Matches Table rows. */
export function TableSkeleton({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="divide-y divide-line" aria-hidden>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="grid gap-4 px-4 py-3.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
          {Array.from({ length: cols }, (_, c) => <Skeleton key={c} className={cn("h-4", c === 0 ? "w-3/4" : "w-1/2")} />)}
        </div>
      ))}
    </div>
  );
}

/** Matches a list of feed/activity rows. */
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <ul className="grid gap-3" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex items-center gap-3"><Skeleton className="size-9 rounded-full" /><div className="grid flex-1 gap-1.5"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div></li>
      ))}
    </ul>
  );
}
