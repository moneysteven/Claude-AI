// Registers the global-search data function (also wired app-wide in App.tsx; see features/customers/search.ts).
import "@/features/customers/search";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { CalendarDays, FilePlus2, HandCoins, Mail, MessageCircle, Pencil, Phone, Trash2, UserRound, Wallet, FileText, Hammer } from "lucide-react";
import {
  Avatar, Button, ButtonLink, Card, ConfirmDialog, EmptyState, PageHeader, SampleDataLabel, Skeleton, StatTile, StatTileSkeleton, Tabs, useToast, type TabItem
} from "@/components/ui";
import { useBranch } from "@/lib/branches";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { formatDate } from "@/lib/format";
import { useRegisterCommands } from "@/lib/commands";
import { riseIn, useReducedMotion } from "@/lib/motion";
import { vtName } from "@/lib/motion/viewTransition";
import { customerKeys, deleteCustomer, errText, isUuid, totalsOf, useCustomerDetail, useCustomerLive, type SaleLite } from "@/features/customers/api";
import { HistoryPanel, historyCounts, type HistoryTab } from "@/features/customers/History";
import { EditCustomerDrawer, NotesCard, PropertiesCard, ReceiptDrawer } from "@/features/customers/SideCards";
import { displayPhone, telLink, waLink } from "@/features/customers/phone";
import { TextTile } from "@/features/customers/TextTile";

/** Contact shortcuts: quiet chips (one-tap Call / WhatsApp), so the screen keeps ONE primary button. */
const chip = "inline-flex min-h-touch items-center gap-2 rounded-pill border border-line bg-surface px-3.5 text-[14.5px] font-semibold text-ink no-underline transition-colors hover:bg-surface-2";

const TABS: { id: HistoryTab; label: string }[] = [
  { id: "activity", label: "All activity" }, { id: "quotes", label: "Quotes" }, { id: "visits", label: "Site visits" },
  { id: "jobs", label: "Jobs" }, { id: "payments", label: "Payments" }, { id: "receipts", label: "Receipts" }
];

/** Customer profile (DASHBOARD-BRIEF §4): properties, every visit, quote, job, payment and receipt; total spent; notes. */
export default function CustomerDetailPage() {
  const { customerId = "" } = useParams();
  const id = decodeURIComponent(customerId);
  const q = useCustomerDetail(id);
  useCustomerLive(id, q.data?.customer.phone);
  const { byId, locked } = useBranch();
  const { role, staff } = useStaff();
  const reduced = useReducedMotion();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<HistoryTab>("activity");
  const [sale, setSale] = useState<SaleLite | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const d = q.data;

  const allBranch = can(role, "branch.viewAll");
  const canEdit = !!d && can(role, "customer.manage") && (allBranch || (!!staff?.branch_id && d.customer.branch_id === staff.branch_id));
  const isOwner = role === "owner";
  const quoteHref = d && can(role, "quote.create")
    ? `/quotes/new?customer=${d.customer.id}&phone=${encodeURIComponent(d.customer.phone)}&name=${encodeURIComponent(d.customer.name)}` : undefined;
  const visitHref = d && can(role, "visit.manage")
    ? `/visits/new?customer=${d.customer.id}&phone=${encodeURIComponent(d.customer.phone)}&name=${encodeURIComponent(d.customer.name)}` : undefined;

  useRegisterCommands(() => {
    if (!d) return [];
    const c = d.customer;
    const wa = waLink(c.phone);
    return [
      { id: "customer.call", label: `Call ${c.name}`, group: "This customer", icon: Phone, keywords: ["phone", "ring"], perform: () => { window.location.href = telLink(c.phone); } },
      ...(wa ? [{ id: "customer.wa", label: `WhatsApp ${c.name}`, group: "This customer", icon: MessageCircle, keywords: ["message", "chat"], perform: () => { window.open(wa, "_blank", "noopener"); } }] : []),
      ...(quoteHref ? [{ id: "customer.quote", label: `New quote for ${c.name}`, group: "This customer", icon: FilePlus2, keywords: ["quote", "price"], perform: ({ navigate: nav }: { navigate: (to: string) => void }) => nav(quoteHref) }] : []),
      ...(canEdit ? [{ id: "customer.edit", label: `Edit ${c.name}`, group: "This customer", icon: Pencil, keywords: ["change", "phone", "email", "parish"], perform: () => setEditing(true) }] : [])
    ];
  }, [d?.customer.id, d?.customer.name, d?.customer.phone, quoteHref, canEdit]);

  if (q.isPending && isUuid(id)) {
    return (
      <div aria-busy="true" aria-label="Loading customer">
        <div className="flex items-center gap-4"><Skeleton className="size-14 rounded-full" /><div className="grid gap-2"><Skeleton className="h-4 w-28" /><Skeleton className="h-8 w-64 max-w-full" /></div></div>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <StatTileSkeleton key={i} />)}</div>
        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Skeleton className="h-[420px] rounded-card" />
          <div className="grid content-start gap-4"><Skeleton className="h-40 rounded-card" /><Skeleton className="h-48 rounded-card" /></div>
        </div>
      </div>
    );
  }
  if (q.isError || !d) {
    return (
      <>
        <PageHeader eyebrow="Customers" title={q.isError ? "This customer could not load" : "Customer not found"} />
        <Card>
          <EmptyState icon={UserRound} title={q.isError ? errText(q.error) : "There is no customer here you can open"}
            action={<ButtonLink to="/customers" variant="secondary">Back to Customers</ButtonLink>}>
            {q.isError ? "Check your connection, then reload the page." : "Search for them by name, phone or quote number on the Customers screen. If they belong to another branch, ask the owner or a manager."}
          </EmptyState>
        </Card>
      </>
    );
  }

  const c = d.customer;
  const t = totalsOf(d);
  const counts = historyCounts(d);
  const branch = byId(c.branch_id);
  const wa = waLink(c.phone);
  const tabs: TabItem[] = TABS.map((x) => ({ id: x.id, label: x.label, count: counts[x.id] }));
  const scopeHint = locked ? `At ${byId(staff?.branch_id)?.shortName ?? "your branch"}` : undefined;
  const lastActivity = [...d.quotes.map((x) => x.created_at), ...d.payments.map((x) => x.received_at), ...d.sales.map((x) => x.sold_at), ...d.requests.map((x) => x.created_at)]
    .sort().at(-1);

  const doDelete = async () => {
    setDeleting(true);
    try {
      await deleteCustomer(c.id);
      await qc.invalidateQueries({ queryKey: customerKeys.all });
      toast.show({ title: `${c.name} deleted`, description: "Their quotes, jobs and payments are kept, without the customer link." });
      navigate("/customers", { replace: true });
    } catch (e) {
      toast.show({ title: "Customer was not deleted", description: errText(e), tone: "error" });
      setDeleting(false); setConfirmDelete(false);
    }
  };

  const live = ["new", "measuring", "pricing", "sent"];
  const openQuotes = d.quotes.filter((x) => live.includes(x.status));
  const openPriced = openQuotes.filter((x) => x.total !== null).length;
  const openTbc = openQuotes.length - openPriced;
  const tiles: { label: string; value: number | null; text?: string; format: "money" | "count"; icon: typeof Wallet; hint: string }[] = [
    { label: "Total spent", value: t.spent, format: "money", icon: Wallet, hint: scopeHint ?? "Payments received, minus refunds" },
    { label: "Balance owing", value: t.owing, format: "money", icon: HandCoins, hint: t.owing === null ? "No invoice yet" : "On open invoices" },
    { label: "Open quote value", value: openPriced ? t.quoteValueOpen : null, text: openQuotes.length && !openPriced ? "TBC" : undefined, format: "money", icon: FileText,
      hint: !openQuotes.length ? "No open quotes" : openTbc ? `${openTbc} ${openTbc === 1 ? "quote" : "quotes"} still TBC` : "New, measuring, pricing or sent" },
    { label: "Quotes", value: d.quotes.length, format: "count", icon: Hammer, hint: `${d.jobs.length} ${d.jobs.length === 1 ? "job" : "jobs"} · ${d.visits.length + d.requests.length} site ${d.visits.length + d.requests.length === 1 ? "visit" : "visits"}` }
  ];

  return (
    <>
      <PageHeader
        eyebrow={<span className="inline-flex items-center gap-2">Customer{c.is_sample ? <SampleDataLabel /> : null}</span>}
        title={c.name}
        description={
          <>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="tnum font-semibold text-ink">{displayPhone(c.phone)}</span>
              <span>{[branch?.name ?? "No branch", c.parish].filter(Boolean).join(" · ")}</span>
              <span>Customer since {formatDate(c.created_at)}</span>
            </span>
            <span className="mt-3 flex flex-wrap gap-2">
              <a href={telLink(c.phone)} className={chip}><Phone className="size-[18px]" aria-hidden />Call</a>
              {wa ? <a href={wa} target="_blank" rel="noreferrer" className={chip}><MessageCircle className="size-[18px]" aria-hidden />WhatsApp</a> : null}
              {c.email ? <a href={`mailto:${c.email}`} className={chip}><Mail className="size-[18px]" aria-hidden /><span className="max-w-[220px] truncate">{c.email}</span></a> : null}
              {visitHref ? <Link to={visitHref} className={chip}><CalendarDays className="size-[18px]" aria-hidden />Book a visit</Link> : null}
            </span>
          </>
        }
        actions={canEdit ? <Button icon={Pencil} onClick={() => setEditing(true)}>Edit</Button> : undefined}
        primary={quoteHref ? <ButtonLink to={quoteHref} variant="primary" icon={FilePlus2}>New quote</ButtonLink> : undefined} />

      {lastActivity ? (
        <div className="-mt-2 mb-4 flex items-center gap-3 md:hidden">
          <span style={vtName("customer", c.id)} aria-hidden><Avatar name={c.name} size={32} /></span>
          <span className="text-[13.5px] text-muted">Last activity {formatDate(lastActivity)}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-4">
        {tiles.map((x, i) => (
          <motion.div key={x.label} variants={riseIn(reduced)} initial="hidden" animate="show" custom={i}>
            {x.text ? <TextTile label={x.label} text={x.text} icon={x.icon} hint={x.hint} />
              : <StatTile label={x.label} value={x.value} format={x.format} icon={x.icon} hint={x.hint} />}
          </motion.div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <motion.div variants={riseIn(reduced)} initial="hidden" animate="show" custom={4} className="min-w-0">
          <Card as="section" aria-label="History" className="overflow-hidden">
            <div className="hidden items-center gap-3 px-5 pt-4 md:flex">
              <span style={vtName("customer", c.id)}><Avatar name={c.name} size={40} /></span>
              <div>
                <h2 className="text-[17px] font-bold">Everything with {c.name}</h2>
                <p className="text-[13.5px] text-muted">{lastActivity ? `Last activity ${formatDate(lastActivity)}` : "No activity yet"}{locked ? ` · showing ${byId(staff?.branch_id)?.shortName ?? "your branch"} only` : ""}</p>
              </div>
            </div>
            <Tabs items={tabs} value={tab} onChange={(x) => setTab(x as HistoryTab)} label="Customer history" className="mt-2 px-3 md:px-4" />
            <div role="tabpanel" aria-label={TABS.find((x) => x.id === tab)?.label}>
              <HistoryPanel tab={tab} d={d} onOpenSale={setSale} newQuoteHref={quoteHref} newVisitHref={visitHref} />
            </div>
          </Card>
        </motion.div>

        <div className="grid content-start gap-4">
          <motion.div variants={riseIn(reduced)} initial="hidden" animate="show" custom={5}><NotesCard customer={c} canEdit={canEdit} /></motion.div>
          <motion.div variants={riseIn(reduced)} initial="hidden" animate="show" custom={5}>
            <PropertiesCard customer={c} properties={d.properties} canEdit={canEdit} canDelete={isOwner} />
          </motion.div>
          {isOwner ? (
            <div className="flex justify-end">
              <button type="button" onClick={() => setConfirmDelete(true)}
                className="inline-flex min-h-touch items-center gap-2 rounded-pill px-3 text-[14px] font-semibold text-error hover:bg-error-bg dark:text-[#F2877E]">
                <Trash2 className="size-4" aria-hidden />Delete customer
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <ReceiptDrawer sale={sale} payments={d.payments} onClose={() => setSale(null)} />
      {canEdit ? <EditCustomerDrawer open={editing} onClose={() => setEditing(false)} customer={c} canMoveBranch={allBranch} /> : null}
      <ConfirmDialog open={confirmDelete} onCancel={() => setConfirmDelete(false)} onConfirm={() => void doDelete()} busy={deleting}
        title={`Delete ${c.name}?`} confirmLabel="Delete customer"
        description="Their addresses are deleted. Quotes, visits, jobs, payments and receipts stay on file without the customer link. This cannot be undone." />
    </>
  );
}
