import { motion } from "motion/react";
import { Activity, CalendarCheck, CalendarClock, ClipboardList, FileText, HandCoins, MapPin, ShoppingCart, Trophy, Truck, Wallet } from "lucide-react";
import { Card, CardBody, CardHeader, EmptyState, PageHeader, StatTile, ButtonLink } from "@/components/ui";
import { riseIn, useReducedMotion } from "@/lib/motion";
import { entranceDelay } from "@/lib/entrance";
import { scopeLabel, useBranch } from "@/lib/branches";
import { formatDay } from "@/lib/format";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";

/**
 * TODAY (DASHBOARD-BRIEF §4). Foundation version: the layout, tiles and cards are final;
 * values are null ("—") until the Today builder wires the queries + useRealtime().
 * TODO(today): live counts per tile, branch league table, live activity feed (feedItem spring +
 * 2s sky highlight), Jamaica map with 9 pulsing pins (dashed ring for the 8 approximate ones).
 */
const TILES = [
  { key: "newQuotes", label: "New quote requests", icon: FileText, href: "/quotes", hint: "From the website and phone" },
  { key: "visitRequests", label: "Site visits requested", icon: CalendarClock, href: "/visits", hint: "Waiting to be confirmed" },
  { key: "visitsToday", label: "Visits today", icon: CalendarCheck, href: "/visits", hint: "Confirmed for today" },
  { key: "awaitingPrice", label: "Quotes waiting for a price", icon: ClipboardList, href: "/quotes", hint: "Measured, not priced yet" },
  { key: "sentValue", label: "Quote value sent this week", icon: Wallet, href: "/quotes", money: true, hint: "Monday to today" },
  { key: "deposits", label: "Deposits taken today", icon: HandCoins, href: "/jobs", money: true, hint: "All payment methods" },
  { key: "counterSales", label: "Counter sales today", icon: ShoppingCart, href: "/counter", money: true, hint: "Walk-in sales" },
  { key: "installs", label: "Installs this week", icon: Truck, href: "/jobs", hint: "Scheduled Mon–Sat" }
] as const;

export default function TodayPage() {
  const reduced = useReducedMotion();
  const base = entranceDelay();
  const v = riseIn(reduced, base);
  const { scope, branches } = useBranch();
  const { role } = useStaff();
  return (
    <>
      <PageHeader eyebrow={formatDay(new Date())} title="Today" description={<>Live view for <strong className="text-ink">{scopeLabel(scope, branches)}</strong>. New requests appear here within seconds, no refresh needed.</>}
        primary={can(role, "quote.create") ? <ButtonLink to="/quotes/new" variant="primary" icon={FileText}>New quote</ButtonLink> : null} />

      <section aria-label="Key numbers" className="grid grid-cols-tiles gap-4">
        {TILES.map((t, i) => (
          <motion.div key={t.key} className="col-span-12 sm:col-span-6 xl:col-span-3" variants={v} initial="hidden" animate="show" custom={i}>
            {/* value null = not connected yet; never show invented numbers */}
            <StatTile label={t.label} value={null} icon={t.icon} href={t.href} hint={t.hint} format={"money" in t ? "money" : "count"} />
          </motion.div>
        ))}
      </section>

      <div className="mt-6 grid grid-cols-tiles gap-4 md:gap-6">
        <motion.div className="col-span-12 xl:col-span-7" variants={v} initial="hidden" animate="show" custom={5}>
          <Card as="section" aria-labelledby="feed-h" className="h-full">
            <CardHeader id="feed-h" title="Live activity" eyebrow="As it happens" />
            <CardBody>
              <EmptyState compact icon={Activity} title="Nothing has come in yet today">
                Quote requests, visit bookings, deposits and counter sales slide in here as they happen, e.g. “Quote from … · Montego Bay · 2× uPVC Friction Casement 36″ × 48″ White · 1 min ago”.
              </EmptyState>
            </CardBody>
          </Card>
        </motion.div>
        <motion.div className="col-span-12 xl:col-span-5" variants={v} initial="hidden" animate="show" custom={5}>
          <Card as="section" aria-labelledby="map-h" className="h-full">
            <CardHeader id="map-h" title="Branches" eyebrow="Map of Jamaica" />
            <CardBody>
              <EmptyState compact icon={MapPin} title="Branch map arrives with live data">
                All 9 branches will pulse when activity arrives. 8 pins are approximate until the owner confirms exact locations in Settings → Branches.
              </EmptyState>
            </CardBody>
          </Card>
        </motion.div>
        <motion.div className="col-span-12" variants={v} initial="hidden" animate="show" custom={5}>
          <Card as="section" aria-labelledby="league-h">
            <CardHeader id="league-h" title="Branch league table" eyebrow="This week" />
            <CardBody>
              <EmptyState compact icon={Trophy} title="No sales or quotes recorded this week yet">
                Once quotes are sent and counter sales are rung up, each branch is ranked by sales, quote conversion and response time.
              </EmptyState>
            </CardBody>
          </Card>
        </motion.div>
      </div>
    </>
  );
}
