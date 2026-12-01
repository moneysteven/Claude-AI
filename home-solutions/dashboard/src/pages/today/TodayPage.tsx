import { useCallback, useMemo, useState } from "react";
import { motion } from "motion/react";
import { CalendarCheck, CalendarClock, ClipboardList, FileText, HandCoins, ShoppingCart, Truck, Wallet, WifiOff } from "lucide-react";
import { Card, CardBody, CardHeader, PageHeader, SampleDataLabel, StatTile, ButtonLink, Badge } from "@/components/ui";
import { riseIn, useReducedMotion } from "@/lib/motion";
import { entranceDelay } from "@/lib/entrance";
import { ALL_BRANCHES, scopeLabel, useBranch } from "@/lib/branches";
import { formatDay, formatNumber } from "@/lib/format";
import { useStaff } from "@/lib/session";
import { can, type Action } from "@/lib/permissions";
import { useTodayActivity, useTodaySummary, type ActivityRow, type TodayTiles } from "@/features/today/api";
import { useTodayLive, type LiveStatus } from "@/features/today/useTodayLive";
import { ActivityFeed } from "@/features/today/ActivityFeed";
import { BranchLeague } from "@/features/today/BranchLeague";
import { JamaicaMap, type MapBranch } from "@/features/today/JamaicaMap";
import { TONE } from "@/features/today/tone";
import { cn } from "@/lib/cn";

/**
 * TODAY (DASHBOARD-BRIEF §4 + §6). Live tiles, live activity feed, Jamaica map with branch pins and
 * the branch league. Everything is read through two SECURITY INVOKER RPCs (RLS scopes them to the
 * role), filtered by the branch switcher, and kept live by one Supabase Realtime channel.
 * No cost or profit is shown here, so a sales rep sees the same screen for their own branch.
 */
type TileKey = keyof TodayTiles;
const plural = (n: number, one: string, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`;
const TILES: Array<{
  key: TileKey; label: string; icon: typeof FileText; href: string; money?: boolean; hint: (t: TodayTiles) => string;
}> = [
  { key: "new_quotes", label: "New quote requests", icon: FileText, href: "/quotes", hint: (t) => (!t.new_quotes ? "None waiting" : t.new_quotes_today ? `${plural(t.new_quotes_today, "arrived", "arrived")} today` : "Not answered yet") },
  { key: "visit_requests", label: "Site visits requested", icon: CalendarClock, href: "/visits", hint: () => "Waiting to be confirmed" },
  { key: "visits_today", label: "Visits today", icon: CalendarCheck, href: "/visits", hint: () => "Booked for today" },
  { key: "awaiting_price", label: "Quotes waiting for a price", icon: ClipboardList, href: "/quotes", hint: () => "In the Pricing column" },
  { key: "sent_value_week", label: "Quote value sent this week", icon: Wallet, href: "/quotes", money: true,
    hint: (t) => (t.sent_count_week ? `${plural(t.sent_count_week, "quote")} since Monday${t.sent_unpriced_week ? ` · ${t.sent_unpriced_week} TBC` : ""}` : "Monday to today") },
  { key: "deposits_today", label: "Deposits taken today", icon: HandCoins, href: "/jobs", money: true, hint: (t) => (t.deposits_count_today ? plural(t.deposits_count_today, "deposit") : "All payment methods") },
  { key: "counter_sales_today", label: "Counter sales today", icon: ShoppingCart, href: "/counter", money: true, hint: (t) => (t.counter_count_today ? plural(t.counter_count_today, "sale") : "Walk-in sales") },
  { key: "installs_week", label: "Installs this week", icon: Truck, href: "/jobs", hint: () => "Scheduled Mon–Sat" }
];

const SCREEN_FOR: Array<[string, Action]> = [["/quotes", "screen.quotes"], ["/visits", "screen.visits"], ["/jobs", "screen.jobs"], ["/counter", "screen.counter"]];

function LivePill({ status }: { status: LiveStatus }) {
  const pill = "inline-flex min-h-9 items-center gap-2 rounded-pill border border-line bg-surface px-3 text-[13.5px] font-semibold";
  if (status === "live") {
    return (
      <span className={cn(pill, TONE.success)} role="status">
        <span aria-hidden className="size-2 rounded-full bg-success" style={{ animation: "hs-breathe 2.4s ease-in-out infinite" }} /> Live
      </span>
    );
  }
  if (status === "offline") {
    return (
      <span className={cn(pill, TONE.warning)} role="status" title="No internet connection. Today updates by itself once you are back online.">
        <WifiOff className="size-4" aria-hidden /> Offline
      </span>
    );
  }
  return (
    <span className={cn(pill, "text-muted")} role="status">
      <span aria-hidden className="size-2 rounded-full bg-grey" /> {status === "reconnecting" ? "Reconnecting…" : "Connecting…"}
    </span>
  );
}

export default function TodayPage() {
  const reduced = useReducedMotion();
  const v = riseIn(reduced, entranceDelay());
  const { scope, branches, setScope, locked, byId } = useBranch();
  const { role, status } = useStaff();
  const ready = status === "active";

  const summary = useTodaySummary(scope, ready);
  // The league and the map compare branches, so an owner/manager who picked one branch still sees
  // all of them there (the picked one highlighted). Branch-locked roles only ever get their own (RLS).
  const wide = !locked && scope !== ALL_BRANCHES;
  const allSummary = useTodaySummary(ALL_BRANCHES, ready && wide);
  const league = wide ? allSummary : summary;
  const activity = useTodayActivity(scope, ready);
  const live = useTodayLive(scope, ready);

  const [pulses, setPulses] = useState<Record<string, number>>({});
  const onFresh = useCallback((rows: ActivityRow[]) => {
    setPulses((p) => {
      const next = { ...p };
      for (const id of new Set(rows.map((r) => r.branch_id))) next[id] = (next[id] ?? 0) + 1;
      return next;
    });
  }, []);

  const tiles = summary.data?.tiles;
  const selected = scope !== ALL_BRANCHES ? scope : null;
  const mapBranches: MapBranch[] = useMemo(() => {
    const rows = league.data?.league ?? [];
    return branches
      .filter((b) => !locked || b.id === scope)
      .map((b) => {
        const r = rows.find((x) => x.branch_id === b.id);
        return { ...b, activityToday: r?.activity_today };
      });
  }, [branches, league.data, locked, scope]);

  const canOpen = useCallback((href: string) => {
    const hit = SCREEN_FOR.find(([prefix]) => href.startsWith(prefix));
    return hit ? can(role, hit[1]) : true;
  }, [role]);
  const branchName = useCallback((id: string) => byId(id)?.shortName ?? "Branch", [byId]);
  const shortName = useCallback((id: string, fallback: string) => byId(id)?.shortName ?? fallback.replace(/\s*\(.*\)\s*/, ""), [byId]);
  const pick = useCallback((id: string) => setScope(scope === id ? ALL_BRANCHES : id), [scope, setScope]);
  const hasSample = Boolean(summary.data?.has_sample || activity.data?.some((r) => r.is_sample));

  return (
    <>
      <PageHeader eyebrow={formatDay(new Date())} title="Today"
        description={<>Live view for <strong className="text-ink">{scopeLabel(scope, branches)}</strong>. New requests appear here within seconds, no refresh needed.{hasSample ? <> <SampleDataLabel className="ml-1 align-middle" /></> : null}</>}
        actions={<LivePill status={live} />}
        primary={can(role, "quote.create") ? <ButtonLink to="/quotes/new" variant="primary" icon={FileText}>New quote</ButtonLink> : null} />

      {summary.isError ? (
        <p role="alert" className={`mb-4 rounded-card border border-warning/40 bg-warning-bg px-4 py-3 text-[14.5px] ${TONE.warning}`}>
          Today's numbers could not load. Check your internet connection; they update by themselves once the connection is back.
        </p>
      ) : null}

      <section aria-label="Key numbers" className="grid grid-cols-tiles gap-4">
        {TILES.map((t, i) => (
          <motion.div key={t.key} className="col-span-6 xl:col-span-3" variants={v} initial="hidden" animate="show" custom={i}>
            <StatTile label={t.label} value={tiles ? tiles[t.key] : null} loading={summary.isPending && ready} icon={t.icon}
              href={canOpen(t.href) ? t.href : undefined} hint={tiles ? t.hint(tiles) : undefined} format={t.money ? "money" : "count"} />
          </motion.div>
        ))}
      </section>

      <div className="mt-6 grid grid-cols-tiles gap-4 md:gap-6">
        <motion.div className="col-span-12 xl:col-span-7" variants={v} initial="hidden" animate="show" custom={5}>
          <Card as="section" aria-labelledby="feed-h" className="h-full">
            <CardHeader id="feed-h" title="Live activity" eyebrow="As it happens · last 7 days" />
            <CardBody>
              <ActivityFeed rows={activity.data} loading={activity.isPending && ready} error={activity.isError}
                branchName={branchName} canOpen={canOpen} onFresh={onFresh} resetKey={scope} />
            </CardBody>
          </Card>
        </motion.div>
        <motion.div className="col-span-12 xl:col-span-5" variants={v} initial="hidden" animate="show" custom={5}>
          <Card as="section" aria-labelledby="map-h" className="h-full">
            <CardHeader id="map-h" title="Branches" eyebrow="Map of Jamaica"
              actions={!locked && selected ? <button type="button" onClick={() => setScope(ALL_BRANCHES)} className="min-h-touch rounded-pill px-3 text-[14px] font-semibold text-sky-ink hover:bg-surface-2 dark:text-sky-hover">Show all branches</button> : null} />
            <CardBody>
              <JamaicaMap branches={mapBranches} pulses={pulses} selected={selected} onPick={pick} canPick={!locked} />
            </CardBody>
          </Card>
        </motion.div>
        <motion.div className="col-span-12" variants={v} initial="hidden" animate="show" custom={5}>
          <Card as="section" aria-labelledby="league-h">
            <CardHeader id="league-h" title="Branch league table"
              eyebrow={locked ? "Your branch" : "All branches · ranked by sales this week"}
              actions={<span className="hidden md:block"><Badge tone="neutral">Sales = counter sales + deposits + balances</Badge></span>} />
            <CardBody className="md:px-0 md:pb-2">
              <BranchLeague rows={league.data?.league} loading={league.isPending && ready} error={league.isError} shortName={shortName} selected={selected} />
            </CardBody>
          </Card>
        </motion.div>
      </div>
    </>
  );
}
