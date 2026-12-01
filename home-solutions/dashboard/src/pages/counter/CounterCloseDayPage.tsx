import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { ArrowLeft, Lock, Printer, RefreshCw, Wallet, WifiOff } from "lucide-react";
import { Badge, Button, ButtonLink, Card, CardBody, CardHeader, CheckmarkDraw, EmptyState, Field, Money, PageHeader, SampleDataLabel,
  Skeleton, StatTile, StatTileSkeleton, Table, TBody, Td, Textarea, Th, THead, Tr, useToast } from "@/components/ui";
import { BranchGate } from "@/components/counter/BranchGate";
import { MoneyInput, parseMoney } from "@/components/counter/PaymentFields";
import { PrintOnly } from "@/components/counter/Receipt";
import { supabase } from "@/lib/supabase";
import { useBranch, type Branch } from "@/lib/branches";
import { useStaff } from "@/lib/session";
import { formatDateTime, formatDay, formatJMD, formatTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { riseIn, useReducedMotion } from "@/lib/motion";
import { startAutoSync, useOnline, useOpenDrawer, useQueue, useReceiptSettings, type DrawerSession } from "@/features/counter/data";
import { useDaySummary, useDrawerHistory, type DaySummary } from "@/features/counter/dayClose";
import { METHOD_LABEL } from "@/features/counter/types";

const FORM_ID = "close-drawer-form";

/** End-of-day close per branch: the day's takings by method, then count the drawer and close it (close_cash_drawer). */
export default function CounterCloseDayPage() {
  const { current } = useBranch();
  const online = useOnline();
  const [canSubmit, setCanSubmit] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { startAutoSync(); }, []);
  return (
    <>
      <PageHeader eyebrow={<>Counter{current ? ` · ${current.shortName}` : ""}</>} title="End-of-day close"
        description={<>Check today's takings, count the cash drawer and close it. {formatDay(new Date())}.</>}
        actions={<ButtonLink to="/counter" variant="secondary" icon={ArrowLeft}>Back to Counter</ButtonLink>}
        primary={<Button type="submit" form={FORM_ID} variant="primary" icon={Lock} disabled={!canSubmit || !online} loading={busy} data-testid="close-drawer">Close drawer</Button>} />
      <BranchGate what="closing">
        {(b) => <CloseBody key={b.id} branch={b} onReady={setCanSubmit} busy={busy} setBusy={setBusy} />}
      </BranchGate>
    </>
  );
}

function CloseBody({ branch, onReady, busy, setBusy }: { branch: Branch; onReady: (v: boolean) => void; busy: boolean; setBusy: (v: boolean) => void }) {
  const { data: drawer, isLoading: dLoading, error: dErr } = useOpenDrawer(branch.id);
  const sum = useDaySummary(branch.id, dLoading ? undefined : drawer ?? null);
  const history = useDrawerHistory(branch.id);
  const settings = useReceiptSettings();
  const online = useOnline();
  const { list, syncing, syncNow } = useQueue();
  const waiting = list.filter((q) => q.branch_id === branch.id);
  const qc = useQueryClient();
  const toast = useToast();
  const reduced = useReducedMotion();
  const { staff } = useStaff();
  const [counted, setCounted] = useState("");
  const [notes, setNotes] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [closed, setClosed] = useState<DrawerSession | null>(null);

  useEffect(() => { onReady(Boolean(drawer) && !closed); return () => onReady(false); }, [drawer, closed, onReady]);

  const c = parseMoney(counted);
  const expected = sum.data?.expectedCash ?? null;
  const variance = c !== null && expected !== null ? Math.round((c - expected) * 100) / 100 : null;

  const close = async () => {
    if (!drawer) return;
    if (c === null) { setErr("Count the cash in the drawer and enter the total."); return; }
    setErr(null); setBusy(true);
    const { data, error } = await supabase.rpc("close_cash_drawer", { p_session_id: drawer.id, p_counted_cash: c, p_notes: notes.trim() || undefined });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    setClosed(data as DrawerSession);
    toast.show({ title: `Drawer closed at ${branch.shortName}` });
    void qc.invalidateQueries({ queryKey: ["cash-drawer"] });
  };

  return (
    <div className="grid gap-5">
      {waiting.length ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-[#E8C77A] bg-warning-bg px-4 py-3 text-warning dark:bg-[#9A5B00]/25 dark:text-[#F0B44C]" role="status">
          <p className="font-semibold">{waiting.length} {waiting.length === 1 ? "sale" : "sales"} on this device {waiting.length === 1 ? "hasn't" : "haven't"} synced yet. {waiting.length === 1 ? "Its" : "Their"} cash isn't in the expected figure until {waiting.length === 1 ? "it does" : "they do"}.</p>
          <Button size="sm" variant="secondary" icon={RefreshCw} loading={syncing} disabled={!online} onClick={() => void syncNow()}>Sync now</Button>
        </div>
      ) : null}
      {!online ? <div className="card"><EmptyState icon={WifiOff} title="Closing the day needs the internet" compact>The database works out the expected cash. Sales made offline sync first, by themselves, once you're back online.</EmptyState></div> : null}

      <Totals sum={sum.data} loading={sum.isLoading} />

      <div className="grid gap-4 lg:grid-cols-12 lg:gap-6">
        <Card as="section" aria-labelledby="count-h" className="lg:col-span-7">
          <CardHeader id="count-h" eyebrow="Cash drawer" title={closed ? "Drawer closed" : drawer ? "Count the drawer" : "Drawer"}
            actions={drawer && !closed ? <Badge tone="success" dot>Open since {formatTime(drawer.opened_at)}</Badge> : null} />
          <CardBody>
            {dLoading ? <Skeleton className="h-40 w-full" />
              : dErr ? <p className="text-muted">{(dErr as Error).message}</p>
              : closed ? (
                <div className="grid gap-4">
                  <div className="grid justify-items-center gap-2 text-center">
                    <CheckmarkDraw size={64} label="Drawer closed" />
                    <p className="text-[18px] font-bold text-ink">Closed at {formatTime(closed.closed_at!)}</p>
                  </div>
                  <motion.dl variants={riseIn(reduced, 0.4)} initial="hidden" animate="show" custom={0} className="grid grid-cols-3 gap-3 rounded-card bg-surface-2 p-4">
                    <Fig label="Expected" value={<Money value={closed.expected_cash} className="font-bold text-ink" />} />
                    <Fig label="Counted" value={<Money value={closed.counted_cash} className="font-bold text-ink" />} />
                    <Fig label="Over / short" value={<VarianceText v={closed.variance === null ? null : Number(closed.variance)} />} />
                  </motion.dl>
                  <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print day summary (80mm)</Button>
                  <PrintOnly><DaySlip branch={branch} sum={sum.data} session={closed} business={settings.data?.legal_name || settings.data?.business_name || null} by={staff?.name ?? null} /></PrintOnly>
                </div>
              ) : !drawer ? (
                <EmptyState icon={Wallet} title="The drawer isn't open" compact action={<ButtonLink to="/counter" variant="secondary">Open it on the Counter</ButtonLink>}>
                  Open the drawer with its float on the Counter screen at the start of the day. There is nothing to close now.
                </EmptyState>
              ) : (
                <form id={FORM_ID} className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (!busy) void close(); }}>
                  <dl className="grid grid-cols-2 gap-3 rounded-card bg-surface-2 p-4">
                    <Fig label="Opening float" value={<Money value={drawer.opening_float} className="font-bold text-ink" />} />
                    <Fig label="Expected cash now" value={expected === null ? <Skeleton className="h-6 w-28" /> : <Money value={expected} className="font-bold text-ink" />} />
                  </dl>
                  <MoneyInput label="Cash counted in the drawer" value={counted} onChange={setCounted} error={err}
                    hint="Count every note and coin, including the float." />
                  <div className="flex items-baseline justify-between rounded-card border border-line px-4 py-3" aria-live="polite">
                    <span className="font-semibold text-muted">Over / short</span>
                    <VarianceText v={variance} big />
                  </div>
                  <Field label="Notes" optional hint="Explain any difference, e.g. change given from a sale made offline.">
                    <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
                  </Field>
                  <p className="text-[13.5px] text-muted">Closing records the counted cash and the difference. A closed drawer can't be reopened; open a new one tomorrow.</p>
                </form>
              )}
          </CardBody>
        </Card>
        <Card as="section" aria-labelledby="check-h" className="lg:col-span-5">
          <CardHeader id="check-h" eyebrow="Check against" title="Card, transfer and Lynk" />
          <CardBody className="grid gap-2 text-[14.5px]">
            {(["card_terminal", "bank_transfer", "lynk"] as const).map((m) => (
              <div key={m} className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-0">
                <span>{METHOD_LABEL[m]} <span className="block text-[13px] text-muted">{m === "card_terminal" ? "Match the terminal's end-of-day batch." : m === "bank_transfer" ? "Match the bank app's credits for today." : "Match the Lynk merchant app."}</span></span>
                {sum.isLoading ? <Skeleton className="h-5 w-24" /> : <Money value={sum.data?.byMethod[m] ?? null} empty="dash" className="font-semibold text-ink" />}
              </div>
            ))}
          </CardBody>
        </Card>
      </div>

      <Card as="section" aria-labelledby="hist-h">
        <CardHeader id="hist-h" title="Recent drawer closes" eyebrow={branch.shortName} />
        {history.isLoading ? <CardBody><Skeleton className="h-24 w-full" /></CardBody>
          : !history.data?.length ? <CardBody><p className="text-muted">No closed drawers yet. Each close you make appears here with its count and difference.</p></CardBody>
          : (
            <Table caption="Recent drawer closes">
              <THead><Tr><Th>Closed</Th><Th>By</Th><Th numeric>Float</Th><Th numeric>Expected</Th><Th numeric>Counted</Th><Th numeric>Over / short</Th></Tr></THead>
              <TBody>
                {history.data.map((h) => (
                  <Tr key={h.id}>
                    <Td className="tnum">{formatDateTime(h.closed_at!)} {h.is_sample ? <SampleDataLabel className="ml-1" /> : null}</Td>
                    <Td>{h.closer?.name ?? "—"}</Td>
                    <Td numeric><Money value={h.opening_float} /></Td>
                    <Td numeric><Money value={h.expected_cash} empty="dash" /></Td>
                    <Td numeric><Money value={h.counted_cash} empty="dash" /></Td>
                    <Td numeric><VarianceText v={h.variance === null ? null : Number(h.variance)} /></Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          )}
      </Card>
    </div>
  );
}

function Fig({ label, value }: { label: string; value: ReactNode }) {
  return <div><dt className="text-[13px] font-semibold text-muted">{label}</dt><dd className="mt-0.5 text-[17px]">{value}</dd></div>;
}

function VarianceText({ v, big }: { v: number | null; big?: boolean }) {
  if (v === null) return <span className={cn("text-muted", big && "text-[22px] font-bold")}>—</span>;
  const tone = v === 0 ? "text-success-ink dark:text-[#5BC48A]" : v > 0 ? "text-warning dark:text-[#F0B44C]" : "text-error dark:text-[#F2877E]";
  const text = v === 0 ? "Exact" : `${v > 0 ? "Over " : "Short "}${formatJMD(Math.abs(v))}`;
  return <span className={cn("tnum font-bold", tone, big && "num text-[22px] font-extrabold")}>{text}</span>;
}

function Totals({ sum, loading }: { sum: DaySummary | undefined; loading: boolean }) {
  if (loading) return <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <StatTileSkeleton key={i} />)}</div>;
  return (
    <div className="grid gap-2">
      {sum?.hasSample ? <SampleDataLabel className="justify-self-start" /> : null}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatTile label="Counter sales today" value={sum ? sum.salesTotal : null} format="money" hint={sum ? `${sum.salesCount} ${sum.salesCount === 1 ? "sale" : "sales"}${sum.voidedCount ? ` · ${sum.voidedCount} voided` : ""}` : undefined} />
        <StatTile label="Cash taken today" value={sum ? sum.byMethod.cash : null} format="money" hint="Sales, deposits and balances, net of refunds" />
        <StatTile label="Deposits and balances" value={sum ? Math.round((sum.byKind.deposit + sum.byKind.balance) * 100) / 100 : null} format="money" hint="Against quotes and jobs" />
        <StatTile label="Refunds today" value={sum ? sum.refunds : null} format="money" />
      </div>
    </div>
  );
}

/** 80mm printout of the close. */
function DaySlip({ branch, sum, session, business, by }: { branch: Branch; sum: DaySummary | undefined; session: DrawerSession; business: string | null; by: string | null }) {
  const row = (l: string, v: number | null) => <div className="flex justify-between gap-3 tnum"><span>{l}</span><span>{v === null ? "—" : formatJMD(v)}</span></div>;
  return (
    <div className="hs-receipt mx-auto w-full max-w-[302px] bg-white px-4 py-5 text-[12.5px] leading-[1.5] text-black">
      <div className="text-center">{business ? <p className="font-bold">{business}</p> : null}<p className="font-semibold">{branch.name}</p><p>End-of-day close · {formatDay(session.closed_at ?? new Date())}</p></div>
      <div className="my-2 border-t border-dashed border-black" />
      {sum ? <>
        {row(`Counter sales (${sum.salesCount})`, sum.salesTotal)}
        {(["cash", "card_terminal", "bank_transfer", "lynk", "cheque"] as const).map((m) => sum.byMethod[m] ? <div key={m}>{row(METHOD_LABEL[m], sum.byMethod[m])}</div> : null)}
        {row("Deposits", sum.byKind.deposit)}{row("Balances", sum.byKind.balance)}{row("Refunds", sum.refunds)}
      </> : null}
      <div className="my-2 border-t border-dashed border-black" />
      {row("Opening float", Number(session.opening_float))}
      {row("Expected cash", session.expected_cash === null ? null : Number(session.expected_cash))}
      {row("Counted cash", session.counted_cash === null ? null : Number(session.counted_cash))}
      {row("Over / short", session.variance === null ? null : Number(session.variance))}
      <div className="my-2 border-t border-dashed border-black" />
      <p>Opened {formatTime(session.opened_at)} · Closed {session.closed_at ? formatTime(session.closed_at) : "—"}{by ? ` by ${by}` : ""}</p>
    </div>
  );
}
