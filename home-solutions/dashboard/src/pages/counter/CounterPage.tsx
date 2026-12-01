import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Banknote, CreditCard, Lock, LockKeyhole, RefreshCw, ScanBarcode, ShoppingCart } from "lucide-react";
import { Button, ButtonLink, PageHeader, Tabs, useToast } from "@/components/ui";
import { CounterLock } from "@/components/counter/CounterLock";
import { BranchGate } from "@/components/counter/BranchGate";
import { CartPanel } from "@/components/counter/CartPanel";
import { DepositPanel } from "@/components/counter/DepositPanel";
import { DrawerCard } from "@/components/counter/DrawerCard";
import { ItemPicker } from "@/components/counter/ItemPicker";
import { OfflinePill, QueueCard } from "@/components/counter/OfflinePill";
import { PaymentSheet } from "@/components/counter/PaymentSheet";
import { ScannerDrawer } from "@/components/counter/ScannerDrawer";
import { TodaySales } from "@/components/counter/TodaySales";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { useBranch, type Branch } from "@/lib/branches";
import { useRegisterCommands } from "@/lib/commands";
import { formatJMD } from "@/lib/format";
import { findByCode, startAutoSync, useCounterItems, useQueue, useReceiptSettings, useTodaySales } from "@/features/counter/data";
import { syncQueue } from "@/features/counter/queue";
import { cartTotal } from "@/features/counter/recordSale";
import type { CartLine, CounterItem } from "@/features/counter/types";

type Tab = "sale" | "deposit" | "today";

// The PIN lock wrapper (CounterLock: 5 min idle, 5 wrong = 5 min lockout, verify_my_pin) stays around the whole screen.
export default function CounterPage() {
  const [params] = useSearchParams();
  const { role } = useStaff();
  const { current } = useBranch();
  useEffect(() => { startAutoSync(); }, []);
  return (
    <CounterLock initiallyLocked={params.get("lock") === "1"}>
      {({ lock }) => <Counter lock={lock} canClose={can(role, "counter.closeDay")} branchName={current?.shortName ?? null} />}
    </CounterLock>
  );
}

function Counter({ lock, canClose, branchName }: { lock: () => void; canClose: boolean; branchName: string | null }) {
  const [params, setParams] = useSearchParams();
  const tab = (["sale", "deposit", "today"].includes(params.get("tab") ?? "") ? params.get("tab") : "sale") as Tab;
  const setTab = (t: Tab) => setParams((p) => { const n = new URLSearchParams(p); if (t === "sale") n.delete("tab"); else n.set("tab", t); n.delete("lock"); return n; }, { replace: true });
  const [scanOpen, setScanOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const { role } = useStaff();

  return (
    <>
      <PageHeader eyebrow={<>Walk-in sales{branchName ? ` · ${branchName}` : ""}</>} title="Counter"
        description="Tiles, bathroom fixtures, kitchen supplies and hardware. Keeps selling when the internet drops."
        actions={<>
          <OfflinePill />
          <Button variant="secondary" icon={ScanBarcode} onClick={() => { setTab("sale"); setScanOpen(true); }} className="hidden md:inline-flex">Scan</Button>
          <Button variant="secondary" icon={Lock} onClick={lock}>Lock</Button>
          {canClose ? <ButtonLink to="/counter/close" variant="secondary" icon={LockKeyhole}>End-of-day close</ButtonLink> : null}
        </>}
        primary={<Button variant="primary" icon={Banknote} disabled={!cart.length} onClick={() => { setTab("sale"); setPayOpen(true); }} data-testid="take-payment">
          Take payment{cart.length ? ` · ${formatJMD(cartTotal(cart))}` : ""}
        </Button>} />
      <BranchGate>
        {(branch) => (
          <CounterBody key={branch.id} branch={branch} tab={tab} setTab={setTab} cart={cart} setCart={setCart}
            scanOpen={scanOpen} setScanOpen={setScanOpen} payOpen={payOpen} setPayOpen={setPayOpen} lock={lock}
            canDeposit={can(role, "counter.takeDeposit")} canVoid={can(role, "counter.void")} canClose={canClose} canStock={can(role, "stock.manage")} />
        )}
      </BranchGate>
    </>
  );
}

const cartKey = (staff: string, branch: string) => `hs:counter-cart:${staff}:${branch}`;

function CounterBody({ branch, tab, setTab, cart, setCart, scanOpen, setScanOpen, payOpen, setPayOpen, lock, canDeposit, canVoid, canClose, canStock }: {
  branch: Branch; tab: Tab; setTab: (t: Tab) => void; cart: CartLine[]; setCart: (f: CartLine[] | ((c: CartLine[]) => CartLine[])) => void;
  scanOpen: boolean; setScanOpen: (v: boolean) => void; payOpen: boolean; setPayOpen: (v: boolean) => void; lock: () => void;
  canDeposit: boolean; canVoid: boolean; canClose: boolean; canStock: boolean;
}) {
  const { staff } = useStaff();
  const { scope } = useBranch();
  const toast = useToast();
  const qc = useQueryClient();
  const search = useRef<HTMLInputElement>(null);
  const items = useCounterItems(branch.id);
  const settings = useReceiptSettings();
  const today = useTodaySales(branch.id);
  const { list: queued } = useQueue();
  const list = useMemo(() => items.data?.items ?? [], [items.data]);
  const key = cartKey(staff?.id ?? "anon", branch.id);

  // Cart survives a reload / the PIN lock on this device (per staff member and branch).
  const skipSave = useRef(true);
  useEffect(() => {
    try { const raw = localStorage.getItem(key); setCart(raw ? (JSON.parse(raw) as CartLine[]) : []); } catch { setCart([]); }
    skipSave.current = true; // the save effect below runs in this same commit with the old cart: skip it once
  }, [key, setCart]);
  useEffect(() => {
    if (skipSave.current) { skipSave.current = false; return; }
    try { localStorage.setItem(key, JSON.stringify(cart)); } catch { /* private mode */ }
  }, [cart, key]);
  // Keep cart prices/names in step with the latest catalogue; drop items that are gone or lost their price.
  useEffect(() => {
    if (!list.length) return;
    setCart((c) => {
      const by = new Map(list.map((i) => [i.id, i]));
      const next = c.flatMap((l) => { const i = by.get(l.item.id); return i && i.sell_price !== null ? [{ ...l, item: i }] : []; });
      return next.length === c.length && next.every((l, k) => l.item === c[k]!.item) ? c : next;
    });
  }, [list, setCart]);

  const add = useCallback((i: CounterItem, n = 1) => {
    if (i.sell_price === null) { toast.show({ title: `${i.name} has no price yet`, description: "Set its price in Counter stock first.", tone: "warning" }); return; }
    setCart((c) => {
      const at = c.findIndex((l) => l.item.id === i.id);
      if (at >= 0) return c.map((l, k) => (k === at ? { ...l, qty: Math.round((l.qty + n) * 1000) / 1000 } : l));
      return [...c, { item: i, qty: n }];
    });
  }, [setCart, toast]);
  const setQty = (id: string, q: number) => setCart((c) => c.map((l) => (l.item.id === id ? { ...l, qty: q } : l)));
  const remove = (id: string) => {
    const before = cart;
    setCart((c) => c.filter((l) => l.item.id !== id));
    const gone = before.find((l) => l.item.id === id);
    if (gone) toast.show({ title: `${gone.item.name} removed`, action: { label: "Undo", onClick: () => setCart(before) } });
  };
  const clear = () => {
    const before = cart;
    setCart([]);
    toast.show({ title: "Sale cleared", action: { label: "Undo", onClick: () => setCart(before) } });
  };
  const onCode = (code: string) => {
    const hit = findByCode(list, code);
    if (!hit || hit.sell_price === null) return false;
    add(hit);
    return true;
  };

  useRegisterCommands(() => [
    { id: "counter.scan", label: "Scan barcode", group: "Counter", icon: ScanBarcode, requires: "counter.sell", keywords: ["camera", "zxing", "barcode"], perform: () => { setTab("sale"); setScanOpen(true); } },
    { id: "counter.pay", label: "Take payment", group: "Counter", icon: Banknote, requires: "counter.sell", keywords: ["charge", "checkout", "cash"], perform: () => { if (cart.length) setPayOpen(true); } },
    { id: "counter.lock", label: "Lock counter", group: "Counter", icon: Lock, requires: "screen.counter", keywords: ["pin"], perform: lock },
    { id: "counter.sync", label: "Sync waiting counter sales", group: "Counter", icon: RefreshCw, requires: "counter.sell", keywords: ["offline", "queue"], perform: () => { void syncQueue(); } },
    ...(canDeposit ? [{ id: "counter.deposit", label: "Take a deposit or balance", group: "Counter", icon: CreditCard, requires: "counter.takeDeposit" as const, keywords: ["deposit", "balance", "job", "quote"], perform: () => setTab("deposit") }] : []),
    ...(canClose ? [{ id: "counter.close", label: "End-of-day close", group: "Counter", icon: LockKeyhole, requires: "counter.closeDay" as const, keywords: ["cash up", "drawer", "z report"], perform: ({ navigate }: { navigate: (to: string) => void }) => navigate("/counter/close") }] : [])
  ], [cart.length, canDeposit, canClose, lock]);

  const pendingHere = queued.filter((q) => q.branch_id === branch.id).length;
  const tabs = [
    { id: "sale", label: "Sale" },
    ...(canDeposit ? [{ id: "deposit", label: "Deposit or balance" }] : []),
    { id: "today", label: "Today's sales", count: (today.data?.length ?? 0) + pendingHere }
  ];

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
      <Tabs items={tabs} value={tab} onChange={(t) => setTab(t as Tab)} label="Counter" />
      {tab === "sale" ? (
        <div role="tabpanel" aria-label="Sale" className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12 lg:gap-6">
          <div className="min-w-0 lg:col-span-7 xl:col-span-8">
            <ItemPicker items={list} loading={items.isLoading} error={items.error ? (items.error as Error).message : null} cachedAt={items.data?.cachedAt ?? null}
              onAdd={(i) => add(i)} onScan={() => setScanOpen(true)} inputRef={search} canManageStock={canStock}
              onUnknownCode={(c) => toast.show({ title: `No item with code ${c}`, description: "Check the code, or search by name.", tone: "warning" })} />
          </div>
          <div className="grid min-w-0 content-start gap-4 lg:col-span-5 xl:col-span-4">
            <CartPanel cart={cart} setQty={setQty} remove={remove} clear={clear} />
            <QueueCard branchId={branch.id} canSetPrice={canVoid} />
            <DrawerCard branchId={branch.id} canClose={canClose} />
          </div>
          {cart.length ? (
            // Phone: total + pay always in reach above the bottom tab bar (navy, so the sky primary stays unique).
            <div className="fixed inset-x-0 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-30 flex items-center justify-between gap-3 border-t border-line bg-surface px-4 py-2.5 shadow-pop md:hidden">
              <div><p className="text-[12.5px] font-semibold text-muted">{cart.length} {cart.length === 1 ? "line" : "lines"}</p><p className="num text-[19px] font-extrabold text-ink tnum">{formatJMD(cartTotal(cart))}</p></div>
              <button type="button" onClick={() => setPayOpen(true)} className="inline-flex min-h-touch items-center gap-2 rounded-pill bg-navy px-5 font-semibold text-white dark:bg-white dark:text-navy">
                <ShoppingCart className="size-[18px]" aria-hidden /> Pay
              </button>
            </div>
          ) : null}
        </div>
      ) : tab === "deposit" && canDeposit ? (
        <div role="tabpanel" aria-label="Deposit or balance" className="min-w-0"><DepositPanel scope={scope} branch={branch} cashier={staff?.name ?? null} settings={settings.data} /></div>
      ) : (
        <div role="tabpanel" aria-label="Today's sales" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
          <QueueCard branchId={branch.id} canSetPrice={canVoid} />
          <TodaySales branch={branch} canVoid={canVoid} settings={settings.data} />
        </div>
      )}
      <ScannerDrawer open={scanOpen} onClose={() => { setScanOpen(false); search.current?.focus(); }} onCode={onCode} />
      <PaymentSheet open={payOpen} onClose={() => { setPayOpen(false); search.current?.focus(); }} cart={cart} branch={branch}
        cashier={staff?.name ?? null} settings={settings.data}
        onRecorded={() => {
          setCart([]);
          void qc.invalidateQueries({ queryKey: ["counter-items"] });
          void qc.invalidateQueries({ queryKey: ["counter-sales"] });
        }} />
    </div>
  );
}
