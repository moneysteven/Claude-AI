// Registers the global-search data function (also wired app-wide in App.tsx; see features/customers/search.ts).
import "@/features/customers/search";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "motion/react";
import { ChevronRight, FileText, Search, UserPlus, Users, X } from "lucide-react";
import {
  Avatar, Button, ButtonLink, Card, EmptyState, IconButton, Money, PageHeader, SampleDataLabel, Select, Table, TableSkeleton, TBody, Td, Th, THead
} from "@/components/ui";
import { ALL_BRANCHES, scopeLabel, useBranch } from "@/lib/branches";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { formatDate, formatNumber } from "@/lib/format";
import { riseIn, useReducedMotion } from "@/lib/motion";
import { useTransitionNavigate, vtName } from "@/lib/motion/viewTransition";
import { errText, searchIntent, useCustomerList, useCustomersLive, type ListSort } from "@/features/customers/api";
import { displayPhone } from "@/features/customers/phone";

const PAGE = 50;

/** Customers (DASHBOARD-BRIEF §4): search by name, phone or quote number; every row opens the full profile. */
export default function CustomersPage() {
  const [params, setParams] = useSearchParams();
  const urlQ = params.get("q") ?? "";
  const sort: ListSort = params.get("sort") === "name" ? "name" : "recent";
  const [text, setText] = useState(urlQ);
  const [limit, setLimit] = useState(PAGE);
  const { scope, branches, byId, locked } = useBranch();
  const { role } = useStaff();
  const reduced = useReducedMotion();
  const go = useTransitionNavigate();
  const input = useRef<HTMLInputElement>(null);
  useCustomersLive();

  // keep the box in step with ?q= (global search / "find Marsha" land here)
  useEffect(() => { setText(urlQ); }, [urlQ]);
  // debounce typing into the URL (shareable, back button works)
  useEffect(() => {
    if (text === urlQ) return;
    const t = window.setTimeout(() => {
      setParams((p) => { const n = new URLSearchParams(p); if (text.trim()) n.set("q", text.trim()); else n.delete("q"); return n; }, { replace: true });
      setLimit(PAGE);
    }, 250);
    return () => window.clearTimeout(t);
  }, [text, urlQ, setParams]);

  const list = useCustomerList(scope, urlQ, sort, limit);
  const data = list.data;
  const rows = data?.rows ?? [];
  const intent = searchIntent(urlQ);
  const where = scopeLabel(scope, branches);
  const canAdd = can(role, "customer.manage");
  const hasQuery = intent.kind !== "none";
  // placeholderData keeps the previous results on screen while the new search runs. Never label them as
  // matching the new query: "stale" = the rows on screen were fetched for a different search or sort.
  const offline = list.fetchStatus === "paused";
  const stale = !!data && list.isPlaceholderData && (data.forQ !== urlQ.trim() || data.forSort !== sort);
  const busyRows = stale || (list.isPlaceholderData && offline);
  const otherBranchHint = locked ? " If it belongs to another branch, ask the owner or a manager." : scope !== ALL_BRANCHES ? " Or switch to All branches if it belongs to another branch." : "";

  const intentHint = intent.kind === "quote" ? `quote ${intent.number}` : intent.kind === "phone" ? `phone numbers containing ${intent.digits}` : intent.kind === "text" ? `“${intent.text}”` : "";
  const newHref = intent.kind === "phone" ? `/customers/new?phone=${encodeURIComponent(urlQ)}` : intent.kind === "text" ? `/customers/new?name=${encodeURIComponent(urlQ)}` : "/customers/new";

  return (
    <>
      <PageHeader eyebrow="Directory" title="Customers"
        description="Everyone who has asked for a quote, booked a visit or bought at the counter. Open a customer to see every visit, quote, job, payment and receipt."
        primary={canAdd ? <ButtonLink to="/customers/new" variant="primary" icon={UserPlus}>New customer</ButtonLink> : undefined} />

      <Card className="mb-4 p-3 md:p-4">
        <form role="search" onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-3 md:flex-row md:items-center">
          <label htmlFor="cust-q" className="visually-hidden">Search customers by name, phone or quote number</label>
          <div className="flex min-h-touch flex-1 items-center gap-2 rounded-[10px] border border-line-strong bg-surface px-3.5 focus-within:border-sky focus-within:shadow-[0_0_0_4px_var(--c-accent-tint)]">
            <Search className="size-[18px] shrink-0 text-muted" aria-hidden />
            <input id="cust-q" ref={input} value={text} onChange={(e) => setText(e.target.value)} type="search" autoComplete="off" enterKeyHint="search"
              placeholder="Name, phone (957-9360) or quote number (HS-Q-0012)" className="min-w-0 flex-1 bg-transparent py-2 text-[15px] text-ink outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden" />
            {text ? <IconButton icon={X} label="Clear search" className="-mr-2" onClick={() => { setText(""); input.current?.focus(); }} /> : null}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="cust-sort" className="whitespace-nowrap text-[14px] font-semibold text-ink">Sort</label>
            <Select id="cust-sort" value={sort} className="md:w-[200px]"
              onChange={(e) => setParams((p) => { const n = new URLSearchParams(p); if (e.target.value === "name") n.set("sort", "name"); else n.delete("sort"); return n; }, { replace: true })}>
              <option value="recent">Newest first</option>
              <option value="name">Name A–Z</option>
            </Select>
          </div>
        </form>
        <p className="mt-2.5 text-[13.5px] text-muted" aria-live="polite">
          {offline && (stale || list.isPending || list.isPlaceholderData) ? "No connection. Showing the last results; search will run when you're back online."
            : list.isPending ? "Loading customers…" : stale ? "Searching…" : data ? (
            <>{formatNumber(data.total)} {data.total === 1 ? "customer" : "customers"}{hasQuery ? <> matching {intentHint}</> : null} · {where}</>
          ) : null}
        </p>
      </Card>

      {data?.unlinkedQuotes.length && !stale ? (
        <Card className="mb-4 flex flex-wrap items-center gap-3 border-sky/40 bg-accent-tint p-4">
          <FileText className="size-5 text-sky-ink dark:text-sky-hover" aria-hidden />
          <p className="min-w-0 flex-1 text-[14.5px] text-ink">
            {data.unlinkedQuotes.map((q) => <span key={q.id}><strong>{q.number}</strong> from {q.customer_name ?? "someone"} is not linked to a customer profile yet. </span>)}
          </p>
          {data.unlinkedQuotes.map((q) => <ButtonLink key={q.id} to={`/quotes/${encodeURIComponent(q.number)}`} size="sm" variant="secondary">Open {q.number}</ButtonLink>)}
        </Card>
      ) : null}

      <Card className={busyRows ? "overflow-hidden opacity-60 transition-opacity" : "overflow-hidden transition-opacity"} aria-busy={busyRows || undefined}>
        {list.isPending || (stale && !rows.length) ? (
          offline ? (
            <EmptyState icon={Search} title="No connection">Search will run when you're back online.</EmptyState>
          ) :
          <div aria-busy="true" aria-label="Loading customers"><TableSkeleton rows={8} cols={6} /></div>
        ) : list.isError ? (
          <EmptyState icon={Users} title="Customers could not load" action={<Button onClick={() => void list.refetch()}>Try again</Button>}>
            {errText(list.error)}
          </EmptyState>
        ) : !rows.length ? (
          hasQuery ? (
            <EmptyState icon={Search} title={`No customer matches ${intentHint}`}
              action={<>
                <Button variant="secondary" onClick={() => setText("")}>Clear search</Button>
                {canAdd && intent.kind !== "quote" ? <ButtonLink to={newHref} variant="secondary" icon={UserPlus}>Add as a new customer</ButtonLink> : null}
              </>}>
              {intent.kind === "quote" ? `Check the number on the quote (HS-Q-0012).${otherBranchHint}` : `Check the spelling or try their phone number. You are looking in ${where}.`}
            </EmptyState>
          ) : (
            <EmptyState icon={Users} title={`No customers in ${where} yet`}>
              Customers are added automatically from website quotes, visit bookings and counter sales (matched by phone).
              {canAdd ? " To add someone who called or walked in, press New customer." : ""}
            </EmptyState>
          )
        ) : (
          <>
            {/* phone / small tablet: cards */}
            <ul className="divide-y divide-line md:hidden" aria-label="Customers">
              {rows.map((c, i) => (
                <motion.li key={c.id} variants={riseIn(reduced)} initial="hidden" animate="show" custom={i}>
                  <Link to={`/customers/${c.id}`} viewTransition className="flex min-h-[72px] items-center gap-3 px-4 py-3 no-underline hover:bg-surface-2">
                    <span style={vtName("customer", c.id)}><Avatar name={c.name} size={40} /></span>
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span className="truncate font-semibold text-ink">{c.name}</span>
                      <span className="truncate text-[13.5px] text-muted tnum">{displayPhone(c.phone)}{byId(c.branch_id) ? ` · ${byId(c.branch_id)!.shortName}` : ""}</span>
                      <span className="flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
                        <span className="tnum">{c.quoteCount} {c.quoteCount === 1 ? "quote" : "quotes"}</span>
                        <span aria-hidden>·</span>
                        <Money value={c.spent} className="text-ink" />
                        {c.is_sample ? <SampleDataLabel /> : null}
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                  </Link>
                </motion.li>
              ))}
            </ul>
            {/* desktop: table */}
            <div className="hidden md:block">
              <Table caption={`Customers · ${where}`}>
                <THead>
                  <tr><Th>Customer</Th><Th>Phone</Th><Th>Branch</Th><Th className="hidden xl:table-cell">Parish</Th><Th numeric>Quotes</Th><Th numeric className="hidden lg:table-cell">Jobs</Th><Th numeric>Total spent</Th><Th className="hidden lg:table-cell">Customer since</Th></tr>
                </THead>
                <TBody>
                  {rows.map((c, i) => (
                    <motion.tr key={c.id} variants={riseIn(reduced)} initial="hidden" animate="show" custom={i}
                      className="cursor-pointer transition-colors hover:bg-surface-2" onClick={() => go(`/customers/${c.id}`)}>
                      <Td>
                        <div className="flex items-center gap-3">
                          <span style={vtName("customer", c.id)}><Avatar name={c.name} size={36} /></span>
                          <div className="min-w-0">
                            <Link to={`/customers/${c.id}`} viewTransition onClick={(e) => e.stopPropagation()} className="font-semibold text-ink no-underline hover:underline">{c.name}</Link>
                            {c.email ? <div className="max-w-[260px] truncate text-[13px] text-muted">{c.email}</div> : null}
                          </div>
                          {c.is_sample ? <SampleDataLabel /> : null}
                        </div>
                      </Td>
                      <Td className="whitespace-nowrap tnum">{displayPhone(c.phone)}</Td>
                      <Td className="whitespace-nowrap">{byId(c.branch_id)?.shortName ?? <span className="text-muted">—</span>}</Td>
                      <Td className="hidden whitespace-nowrap xl:table-cell">{c.parish ?? <span className="text-muted">—</span>}</Td>
                      <Td numeric>{c.quoteCount}</Td>
                      <Td numeric className="hidden lg:table-cell">{c.jobCount}</Td>
                      <Td numeric><Money value={c.spent} /></Td>
                      <Td className="hidden whitespace-nowrap text-muted lg:table-cell">{formatDate(c.created_at)}</Td>
                    </motion.tr>
                  ))}
                </TBody>
              </Table>
            </div>
            {data && data.total > rows.length ? (
              <div className="flex justify-center border-t border-line p-3">
                <Button variant="secondary" loading={list.isFetching} onClick={() => setLimit((n) => n + PAGE)}>
                  Show more ({formatNumber(data.total - rows.length)} left)
                </Button>
              </div>
            ) : null}
          </>
        )}
      </Card>
      <p className="mt-3 text-[13px] text-muted">Total spent is money received (deposits, balances and counter sales) minus refunds; voided payments are left out.</p>
    </>
  );
}
