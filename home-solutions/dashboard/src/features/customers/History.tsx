// The customer's history: every visit, quote, job, payment and receipt (DASHBOARD-BRIEF §4 Customers).
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { CalendarDays, ChevronRight, FileText, Hammer, HandCoins, Receipt, type LucideIcon } from "lucide-react";
import { Badge, EmptyState, Money, SampleDataLabel, StatusPill, ButtonLink } from "@/components/ui";
import { useBranch } from "@/lib/branches";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { riseIn, useReducedMotion } from "@/lib/motion";
import type { CustomerDetail, JobLite, PaymentFull, QuoteLite, RequestLite, SaleLite, VisitLite } from "./api";

export const SOURCE_LABEL: Record<string, string> = { website: "Website", phone: "Phone", walk_in: "Walk-in", whatsapp: "WhatsApp", email: "Email" };
export const METHOD_LABEL: Record<string, string> = { cash: "Cash", card_terminal: "Card terminal", bank_transfer: "Bank transfer", lynk: "Lynk", cheque: "Cheque" };
export const KIND_LABEL: Record<string, string> = { deposit: "Deposit", balance: "Balance", counter: "Counter sale" };
const NEED_LABEL: Record<string, string> = { windows: "Windows", doors: "Doors", showers: "Showers & glass", railings: "Railings", blinds: "Blinds", commercial: "Commercial" };
const SLOT: Record<string, string> = { morning: "Morning", afternoon: "Afternoon" };
/** A date-only column ("2026-12-07") shown in Jamaica time without shifting the day. */
const dateOnly = (d: string) => formatDate(`${d}T12:00:00-05:00`);

/* ------------------------------------------------------------------ one row */

export function HistoryRow({ icon: Icon, title, meta, right, href, onClick, badges, index = 0, muted }: {
  icon: LucideIcon; title: ReactNode; meta?: ReactNode; right?: ReactNode; href?: string; onClick?: () => void; badges?: ReactNode; index?: number; muted?: boolean;
}) {
  const reduced = useReducedMotion();
  const inner = (
    <>
      <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-accent-tint text-sky-ink dark:text-sky-hover"><Icon className="size-[18px]" aria-hidden /></span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-ink", muted && "text-muted line-through decoration-1")}>{title}</span>
        {meta ? <span className="text-[13.5px] text-muted">{meta}</span> : null}
        {right ? <span className="text-[14.5px] md:hidden">{right}</span> : null}
        {badges ? <span className="mt-0.5 flex flex-wrap items-center gap-1.5">{badges}</span> : null}
      </span>
      {right ? <span className="hidden shrink-0 text-right text-[14.5px] md:block">{right}</span> : null}
      {href || onClick ? <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden /> : null}
    </>
  );
  const cls = "flex min-h-[64px] w-full items-center gap-3 px-4 py-3 text-left no-underline transition-colors hover:bg-surface-2 md:px-5";
  return (
    <motion.li variants={riseIn(reduced)} initial="hidden" animate="show" custom={index}>
      {href ? <Link to={href} className={cls}>{inner}</Link>
        : onClick ? <button type="button" onClick={onClick} className={cls}>{inner}</button>
        : <div className={cn(cls, "hover:bg-transparent")}>{inner}</div>}
    </motion.li>
  );
}

const List = ({ label, children }: { label: string; children: ReactNode }) => <ul className="divide-y divide-line" aria-label={label}>{children}</ul>;
const Unlinked = () => <Badge tone="warning">Not linked · same phone</Badge>;

/* ------------------------------------------------------------------ per kind */

function QuoteRow({ q, index }: { q: QuoteLite; index?: number }) {
  const { byId } = useBranch();
  const items = q.quote_lines?.[0]?.count ?? 0;
  return (
    <HistoryRow icon={FileText} index={index} href={`/quotes/${encodeURIComponent(q.number)}`}
      title={<>{q.number} <StatusPill status={q.status} /></>}
      meta={<>{[byId(q.branch_id)?.shortName, SOURCE_LABEL[q.source], `${items} ${items === 1 ? "item" : "items"}`, formatDate(q.created_at)].filter(Boolean).join(" · ")}{q.status === "lost" && q.lost_reason ? ` · Lost: ${q.lost_reason}` : ""}</>}
      right={<Money value={q.total} empty="tbc" strong />}
      badges={q.is_sample || !q.customer_id ? <>{q.is_sample ? <SampleDataLabel /> : null}{!q.customer_id ? <Unlinked /> : null}</> : undefined} />
  );
}

function RequestRow({ r, index }: { r: RequestLite; index?: number }) {
  const { byId } = useBranch();
  return (
    <HistoryRow icon={CalendarDays} index={index} href={`/visits?date=${r.preferred_date}`}
      title={<>Visit request · {dateOnly(r.preferred_date)} {SLOT[r.slot]} <StatusPill status={r.status} /></>}
      meta={[byId(r.branch_id)?.shortName, r.needs.length ? r.needs.map((n) => NEED_LABEL[n] ?? n).join(", ") : null, `Asked ${formatDate(r.created_at)}`].filter(Boolean).join(" · ")}
      badges={r.is_sample || !r.customer_id ? <>{r.is_sample ? <SampleDataLabel /> : null}{!r.customer_id ? <Unlinked /> : null}</> : undefined} />
  );
}

function VisitRow({ v, quotes, index }: { v: VisitLite; quotes: Map<string, string>; index?: number }) {
  const { byId } = useBranch();
  return (
    <HistoryRow icon={CalendarDays} index={index} href={`/visits/${v.id}`}
      title={<>Site visit · {dateOnly(v.scheduled_date)} {SLOT[v.slot]} <StatusPill status={v.status} /></>}
      meta={[byId(v.branch_id)?.shortName, v.address, v.quote_id && quotes.get(v.quote_id) ? `For ${quotes.get(v.quote_id)}` : null].filter(Boolean).join(" · ")}
      badges={v.is_sample ? <SampleDataLabel /> : undefined} />
  );
}

function JobRow({ j, quotes, index }: { j: JobLite; quotes: Map<string, string>; index?: number }) {
  const { byId } = useBranch();
  return (
    <HistoryRow icon={Hammer} index={index} href={`/jobs/${encodeURIComponent(j.number)}`}
      title={<>{j.number} <StatusPill status={j.stage} /></>}
      meta={[byId(j.branch_id)?.shortName, j.quote_id && quotes.get(j.quote_id) ? `From ${quotes.get(j.quote_id)}` : null,
        j.installed_at ? `Installed ${formatDate(j.installed_at)}` : j.install_date ? `Install ${dateOnly(j.install_date)}` : `Started ${formatDate(j.created_at)}`].filter(Boolean).join(" · ")}
      right={<Money value={j.contract_total} empty="tbc" strong />}
      badges={j.is_sample ? <SampleDataLabel /> : undefined} />
  );
}

function PaymentRow({ p, refs, index }: { p: PaymentFull; refs: { quotes: Map<string, string>; jobs: Map<string, string>; sales: Map<string, number> }; index?: number }) {
  const { byId } = useBranch();
  const target = p.job_id && refs.jobs.get(p.job_id) ? refs.jobs.get(p.job_id)
    : p.sale_id && refs.sales.get(p.sale_id) !== undefined ? `Receipt #${refs.sales.get(p.sale_id)}`
    : p.quote_id && refs.quotes.get(p.quote_id) ? refs.quotes.get(p.quote_id) : null;
  const href = p.job_id && refs.jobs.get(p.job_id) ? `/jobs/${encodeURIComponent(refs.jobs.get(p.job_id)!)}`
    : p.quote_id && refs.quotes.get(p.quote_id) ? `/quotes/${encodeURIComponent(refs.quotes.get(p.quote_id)!)}` : undefined;
  const amount = Number(p.amount) * (p.is_refund ? -1 : 1);
  return (
    <HistoryRow icon={HandCoins} index={index} href={href} muted={!!p.voided_at}
      title={<>{p.is_refund ? "Refund" : KIND_LABEL[p.kind] ?? p.kind} · {METHOD_LABEL[p.method] ?? p.method}</>}
      meta={[formatDateTime(p.received_at), byId(p.branch_id)?.shortName, target, p.reference ? `Ref ${p.reference}` : null].filter(Boolean).join(" · ")}
      right={<Money value={amount} strong={!p.voided_at} className={p.is_refund ? "text-error dark:text-[#F2877E]" : undefined} />}
      badges={p.voided_at || p.is_sample ? <>{p.voided_at ? <Badge tone="error">Voided{p.void_reason ? `: ${p.void_reason}` : ""}</Badge> : null}{p.is_sample ? <SampleDataLabel /> : null}</> : undefined} />
  );
}

function SaleRow({ s, onOpen, index }: { s: SaleLite; onOpen: (s: SaleLite) => void; index?: number }) {
  const { byId } = useBranch();
  const n = s.sale_items?.length ?? 0;
  return (
    <HistoryRow icon={Receipt} index={index} onClick={() => onOpen(s)} muted={s.status === "voided"}
      title={<>Receipt #{s.receipt_no} · {byId(s.branch_id)?.shortName ?? "Counter"}</>}
      meta={[formatDateTime(s.sold_at), `${n} ${n === 1 ? "item" : "items"}`].join(" · ")}
      right={<Money value={s.total} strong={s.status !== "voided"} />}
      badges={s.status === "voided" || s.is_sample || !s.customer_id ? <>
        {s.status === "voided" ? <Badge tone="error">Voided</Badge> : null}{s.is_sample ? <SampleDataLabel /> : null}{!s.customer_id ? <Unlinked /> : null}
      </> : undefined} />
  );
}

/* ------------------------------------------------------------------ tab panels */

export type HistoryTab = "activity" | "quotes" | "visits" | "jobs" | "payments" | "receipts";

export function historyCounts(d: CustomerDetail): Record<HistoryTab, number> {
  return {
    activity: d.quotes.length + d.requests.length + d.visits.length + d.jobs.length + d.payments.length + d.sales.length,
    quotes: d.quotes.length, visits: d.requests.length + d.visits.length, jobs: d.jobs.length, payments: d.payments.length, receipts: d.sales.length
  };
}

export function HistoryPanel({ tab, d, onOpenSale, newQuoteHref, newVisitHref }: {
  tab: HistoryTab; d: CustomerDetail; onOpenSale: (s: SaleLite) => void; newQuoteHref?: string; newVisitHref?: string;
}) {
  const quotes = new Map(d.quotes.map((q) => [q.id, q.number]));
  const refs = { quotes, jobs: new Map(d.jobs.map((j) => [j.id, j.number])), sales: new Map(d.sales.map((s) => [s.id, s.receipt_no])) };
  const name = d.customer.name;

  if (tab === "quotes") {
    return d.quotes.length ? <List label="Quotes">{d.quotes.map((q, i) => <QuoteRow key={q.id} q={q} index={i} />)}</List>
      : <EmptyState compact icon={FileText} title="No quotes yet" action={newQuoteHref ? <ButtonLink to={newQuoteHref} variant="secondary">Start a quote</ButtonLink> : undefined}>
          Quotes from the website appear here by themselves. If {name} called or walked in, start a quote for them.
        </EmptyState>;
  }
  if (tab === "visits") {
    const items = [
      ...d.visits.map((v) => ({ at: v.scheduled_date, el: (i: number) => <VisitRow key={v.id} v={v} quotes={quotes} index={i} /> })),
      ...d.requests.map((r) => ({ at: r.preferred_date, el: (i: number) => <RequestRow key={r.id} r={r} index={i} /> }))
    ].sort((a, b) => b.at.localeCompare(a.at));
    return items.length ? <List label="Site visits">{items.map((x, i) => x.el(i))}</List>
      : <EmptyState compact icon={CalendarDays} title="No site visits yet" action={newVisitHref ? <ButtonLink to={newVisitHref} variant="secondary">Book a site visit</ButtonLink> : undefined}>
          Bookings from the website appear here. To measure up, book a site visit for {name}.
        </EmptyState>;
  }
  if (tab === "jobs") {
    return d.jobs.length ? <List label="Jobs">{d.jobs.map((j, i) => <JobRow key={j.id} j={j} quotes={quotes} index={i} />)}</List>
      : <EmptyState compact icon={Hammer} title="No jobs yet">A job starts when one of {name}'s quotes is accepted and converted to a job on the Quotes board.</EmptyState>;
  }
  if (tab === "payments") {
    return d.payments.length ? <List label="Payments">{d.payments.map((p, i) => <PaymentRow key={p.id} p={p} refs={refs} index={i} />)}</List>
      : <EmptyState compact icon={HandCoins} title="No payments yet">Deposits and balances are taken on the job (Jobs) or at the Counter; they appear here straight away.</EmptyState>;
  }
  if (tab === "receipts") {
    return d.sales.length ? <List label="Counter receipts">{d.sales.map((s, i) => <SaleRow key={s.id} s={s} onOpen={onOpenSale} index={i} />)}</List>
      : <EmptyState compact icon={Receipt} title="No counter receipts yet">When {name} buys at the Counter, enter their phone number on the sale and the receipt appears here.</EmptyState>;
  }

  // activity: everything, newest first
  const all: { at: string; key: string; el: (i: number) => ReactNode }[] = [
    ...d.quotes.map((q) => ({ at: q.created_at, key: `q${q.id}`, el: (i: number) => <QuoteRow key={`q${q.id}`} q={q} index={i} /> })),
    ...d.requests.map((r) => ({ at: r.created_at, key: `r${r.id}`, el: (i: number) => <RequestRow key={`r${r.id}`} r={r} index={i} /> })),
    ...d.visits.map((v) => ({ at: v.created_at, key: `v${v.id}`, el: (i: number) => <VisitRow key={`v${v.id}`} v={v} quotes={quotes} index={i} /> })),
    ...d.jobs.map((j) => ({ at: j.created_at, key: `j${j.id}`, el: (i: number) => <JobRow key={`j${j.id}`} j={j} quotes={quotes} index={i} /> })),
    ...d.payments.map((p) => ({ at: p.received_at, key: `p${p.id}`, el: (i: number) => <PaymentRow key={`p${p.id}`} p={p} refs={refs} index={i} /> })),
    ...d.sales.map((s) => ({ at: s.sold_at, key: `s${s.id}`, el: (i: number) => <SaleRow key={`s${s.id}`} s={s} onOpen={onOpenSale} index={i} /> }))
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  return all.length ? <List label="All activity">{all.map((x, i) => x.el(i))}</List>
    : <EmptyState compact icon={FileText} title={`Nothing for ${name} yet`} action={newQuoteHref ? <ButtonLink to={newQuoteHref} variant="secondary">Start a quote</ButtonLink> : undefined}>
        Their quotes, site visits, jobs, payments and counter receipts will all appear here as they happen.
      </EmptyState>;
}
