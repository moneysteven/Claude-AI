import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { Activity, BadgeCheck, CalendarClock, FileText, HandCoins, Send, ShoppingCart, Truck, type LucideIcon } from "lucide-react";
import { Badge, EmptyState, ListSkeleton, Money, RelativeTime, SampleDataLabel } from "@/components/ui";
import { DUR, EASE, HIGHLIGHT_MS, feedItem, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/cn";
import type { ActivityRow } from "./api";
import { describe, hrefFor, sourceLabel } from "./feedText";

const ICON: Record<ActivityRow["kind"], LucideIcon> = {
  quote: FileText, quote_sent: Send, quote_accepted: BadgeCheck, visit_request: CalendarClock,
  payment: HandCoins, sale: ShoppingCart, installed: Truck
};

/**
 * Live activity feed. Rows that arrive after the first load slide in with the spring (300/30) and
 * keep a sky-tint highlight for 2s (an overlay whose opacity fades: transform/opacity only).
 * `onFresh` reports newly arrived rows so the map can ripple the matching branch pin.
 */
export function ActivityFeed({ rows, loading, error, branchName, canOpen, onFresh, resetKey }: {
  rows: ActivityRow[] | undefined; loading: boolean; error: boolean;
  branchName: (id: string) => string; canOpen: (href: string) => boolean;
  onFresh: (rows: ActivityRow[]) => void; resetKey: string;
}) {
  const reduced = useReducedMotion();
  const seen = useRef<Set<string> | null>(null);
  const seenFor = useRef(resetKey);
  const [lit, setLit] = useState<Record<string, number>>({});
  const timers = useRef<number[]>([]);
  const onFreshRef = useRef(onFresh);
  useEffect(() => { onFreshRef.current = onFresh; });

  useEffect(() => {
    if (!rows) return;
    // First load (or a branch-scope change) is history: nothing slides in, nothing ripples.
    if (seen.current === null || seenFor.current !== resetKey) {
      seen.current = new Set(rows.map((r) => r.id));
      seenFor.current = resetKey;
      setLit({});
      return;
    }
    const fresh = rows.filter((r) => !seen.current!.has(r.id));
    if (!fresh.length) return;
    fresh.forEach((r) => seen.current!.add(r.id));
    const now = Date.now();
    setLit((l) => ({ ...l, ...Object.fromEntries(fresh.map((r) => [r.id, now])) }));
    onFreshRef.current(fresh);
    // Not cleared when more rows arrive: each batch keeps its own full 2s highlight.
    timers.current.push(window.setTimeout(() => setLit((l) => Object.fromEntries(Object.entries(l).filter(([, at]) => Date.now() - at < HIGHLIGHT_MS))), HIGHLIGHT_MS + 20));
  }, [rows, resetKey]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  if (loading) return <ListSkeleton rows={5} />;
  if (error) {
    return (
      <EmptyState compact icon={Activity} title="The activity feed could not load">
        Check your internet connection, then reload the page. New requests are still saved and will show here once the connection is back.
      </EmptyState>
    );
  }
  if (!rows?.length) {
    return (
      <EmptyState compact icon={Activity} title="Nothing has come in during the last 7 days">
        Quote requests and visit bookings from the website, deposits and counter sales slide in here the moment they happen, no refresh needed.
      </EmptyState>
    );
  }

  return (
    <ul className="-mx-2 max-h-[560px] overflow-y-auto scroll-thin" aria-label="Latest activity, newest first">
      <AnimatePresence initial={false}>
        {rows.map((r) => {
          const Icon = ICON[r.kind] ?? Activity;
          const { title, detail } = describe(r);
          const href = hrefFor(r);
          const open = canOpen(href);
          const isLit = r.id in lit;
          const src = r.kind === "quote" || r.kind === "visit_request" ? sourceLabel(r.source) : null;
          const body = (
            <>
              <span aria-hidden className="relative mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-accent-tint text-sky-ink dark:text-sky-hover">
                <Icon className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold text-ink">{title}</span>
                  {src === "Website" ? <Badge tone="info" className="!text-[11.5px] !px-2 !py-0">Website</Badge> : null}
                  {r.detail?.bulk_flagged === true ? <Badge tone="warning" className="!text-[11.5px] !px-2 !py-0">Check before calling</Badge> : null}
                  {r.is_sample ? <SampleDataLabel /> : null}
                </span>
                <span className="mt-0.5 block text-[14px] text-muted">
                  {[branchName(r.branch_id), detail].filter(Boolean).join(" · ")} · <RelativeTime value={r.at} />
                </span>
              </span>
              {r.kind === "quote" ? (
                <span className="hidden shrink-0 text-right text-[14px] sm:block"><Money value={r.amount} empty="tbc" /></span>
              ) : null}
            </>
          );
          const cls = "relative z-[1] flex items-start gap-3 rounded-[10px] px-2 py-2.5 no-underline";
          return (
            <motion.li key={r.id} layout={reduced ? false : "position"} variants={feedItem(reduced)} initial="hidden" animate="show"
              exit={{ opacity: 0, transition: { duration: DUR.fast } }} className="relative" data-feed-id={r.id} data-fresh={isLit || undefined}>
              <motion.span aria-hidden className="pointer-events-none absolute inset-0 rounded-[10px] bg-accent-tint"
                initial={false} animate={{ opacity: isLit ? 1 : 0 }} transition={{ duration: reduced ? DUR.reduced : DUR.slow, ease: EASE }} />
              {open ? (
                <Link to={href} className={cn(cls, "transition-colors hover:bg-surface-2 focus-visible:bg-surface-2")}>{body}</Link>
              ) : (
                <div className={cls}>{body}</div>
              )}
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}
