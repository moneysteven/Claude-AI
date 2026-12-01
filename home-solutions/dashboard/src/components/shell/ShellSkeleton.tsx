import { Skeleton, StatTileSkeleton } from "@/components/ui";

/** Layout-matching placeholder while the session/staff row loads (no full-screen spinner). */
export function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh bg-page" aria-busy="true" aria-label="Loading">
      <div className="hidden w-sidebar shrink-0 bg-navy md:block" />
      <div className="flex-1">
        <div className="h-16 border-b border-line bg-surface" />
        <div className="mx-auto max-w-content p-6">
          <Skeleton className="h-8 w-48" />
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => <StatTileSkeleton key={i} />)}
          </div>
        </div>
      </div>
    </div>
  );
}
