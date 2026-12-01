import { motion } from "motion/react";
import { TONE } from "./tone";
import { Trophy } from "lucide-react";
import { EmptyState, Money, Table, TBody, Td, Th, THead, Tr, TableSkeleton } from "@/components/ui";
import { DUR, EASE, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/cn";
import type { LeagueRow } from "./api";

/** 18 -> "18 min", 200 -> "3 h 20 min", 3000 -> "2 d 2 h". */
export function formatMinutes(m: number | null): string {
  if (m === null) return "—";
  if (m < 60) return `${Math.max(0, Math.round(m))} min`;
  if (m < 60 * 24) { const h = Math.floor(m / 60), r = Math.round(m % 60); return r ? `${h} h ${r} min` : `${h} h`; }
  const d = Math.floor(m / 1440), h = Math.round((m % 1440) / 60);
  return h ? `${d} d ${h} h` : `${d} d`;
}

const pct = (r: LeagueRow) => (r.decided ? Math.round((r.won / r.decided) * 100) : null);

/**
 * Branch league: ranked by sales this week (counter sales + deposits and balances, net of refunds),
 * with quote conversion (accepted ÷ accepted + lost) and average first-response time over 30 days.
 * Sales bars draw in once left → right (transform scaleX only).
 */
export function BranchLeague({ rows, loading, error, shortName, selected }: {
  rows: LeagueRow[] | undefined; loading: boolean; error: boolean; shortName: (id: string, fallback: string) => string; selected: string | null;
}) {
  const reduced = useReducedMotion();
  if (loading) return <TableSkeleton rows={5} cols={4} />;
  if (error) {
    return <EmptyState compact icon={Trophy} title="The league table could not load">Check your internet connection, then reload the page.</EmptyState>;
  }
  const list = rows ?? [];
  const anything = list.some((r) => r.sales > 0 || r.decided > 0 || r.response_mins !== null);
  if (!list.length || !anything) {
    return (
      <EmptyState compact icon={Trophy} title="No sales or quotes recorded this week yet">
        Once counter sales are rung up, deposits taken and quotes answered, each branch is ranked here by sales, quote conversion and response time.
      </EmptyState>
    );
  }
  const max = Math.max(...list.map((r) => r.sales), 1);

  const bar = (r: LeagueRow) => (
    <span aria-hidden className="mt-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
      <motion.span className="block h-full origin-left rounded-full bg-sky" style={{ width: `${(r.sales / max) * 100}%` }}
        initial={reduced ? { opacity: 0 } : { scaleX: 0 }} animate={reduced ? { opacity: 1 } : { scaleX: 1 }}
        transition={{ duration: reduced ? DUR.reduced : DUR.hero, ease: EASE }} />
    </span>
  );
  const conv = (r: LeagueRow) => {
    const p = pct(r);
    return p === null ? <span className="text-muted">—</span> : <span className="tnum"><strong className="font-semibold text-ink">{p}%</strong> <span className="text-muted">({r.won} of {r.decided})</span></span>;
  };
  const resp = (r: LeagueRow) => (
    <span className="tnum">
      <span className={cn(r.response_mins === null ? "text-muted" : "font-semibold text-ink")}>{formatMinutes(r.response_mins)}</span>
      {r.awaiting_response ? <span className={`block text-[12.5px] ${TONE.warning}`}>{r.awaiting_response} not answered yet</span> : null}
    </span>
  );

  return (
    <>
      {/* phone: stacked rows */}
      <ol className="grid gap-2 md:hidden" aria-label="Branch league, ranked by sales this week">
        {list.map((r, i) => (
          <li key={r.branch_id} className={cn("rounded-[10px] border border-line p-3", selected === r.branch_id && "bg-accent-tint")}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold text-ink"><span className="tnum mr-2 text-muted">{i + 1}</span>{shortName(r.branch_id, r.name)}</span>
              <Money value={r.sales} strong />
            </div>
            {bar(r)}
            <dl className="mt-2 grid grid-cols-2 gap-2 text-[13.5px]">
              <div><dt className="text-muted">Quote conversion</dt><dd>{conv(r)}</dd></div>
              <div><dt className="text-muted">Avg response</dt><dd>{resp(r)}</dd></div>
            </dl>
          </li>
        ))}
      </ol>
      {/* tablet / desktop */}
      <div className="hidden md:block">
        <Table caption="Branch league, ranked by sales this week">
          <THead>
            <tr>
              <Th className="w-12">#</Th>
              <Th>Branch</Th>
              <Th numeric className="w-[34%]">Sales this week</Th>
              <Th>Quote conversion · 30 days</Th>
              <Th>Avg response · 30 days</Th>
            </tr>
          </THead>
          <TBody>
            {list.map((r, i) => (
              <Tr key={r.branch_id} className={cn(selected === r.branch_id && "bg-accent-tint")}>
                <Td className="tnum text-muted">{i === 0 && r.sales > 0 ? <Trophy className={`size-4 ${TONE.warning}`} aria-label="1st" /> : i + 1}</Td>
                <Td className="font-semibold text-ink">{shortName(r.branch_id, r.name)}</Td>
                <Td numeric><Money value={r.sales} strong />{bar(r)}</Td>
                <Td>{conv(r)}</Td>
                <Td>{resp(r)}</Td>
              </Tr>
            ))}
          </TBody>
        </Table>
      </div>
    </>
  );
}
