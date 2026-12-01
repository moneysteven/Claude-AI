import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { AlertTriangle, ArrowRightLeft, Boxes, ClipboardCheck, Download, FileUp, PackageX, Plus, Save, Truck } from "lucide-react";
import { Button, PageHeader, StatTile, Tabs, useToast, type TabItem } from "@/components/ui";
import { ALL_BRANCHES, branchRealtimeFilter, isBranchId, scopeLabel, useBranch } from "@/lib/branches";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { useRealtime } from "@/lib/realtime";
import { useRegisterCommands } from "@/lib/commands";
import { entranceDelay } from "@/lib/entrance";
import { riseIn, useReducedMotion } from "@/lib/motion";
import {
  errText, levelState, parseAmount, stockTake, usePurchaseOrders, useStockCosts, useStockItems, useStockLevels, useSuppliers, useTransfers,
  type StockCategory
} from "@/features/catalogue/api";
import { CatalogueNav } from "@/features/catalogue/bits";
import { LevelsTab, type LevelFilter } from "@/features/catalogue/stock/LevelsTab";
import { ItemDrawer } from "@/features/catalogue/stock/ItemDrawer";
import { StockTakeTab, type TakeState } from "@/features/catalogue/stock/StockTakeTab";
import { PoDrawer, ReceivingTab } from "@/features/catalogue/stock/ReceivingTab";
import { TransferDrawer, TransfersTab } from "@/features/catalogue/stock/TransfersTab";
import { SupplierDrawer, SuppliersTab } from "@/features/catalogue/stock/SuppliersTab";
import { StockImportDrawer, exportStockCsv } from "@/features/catalogue/stock/StockCsv";

type Tab = "levels" | "receiving" | "stocktake" | "transfers" | "suppliers";

/** Catalogue & stock → Counter stock (DASHBOARD-BRIEF §4): stock per branch with reorder levels, receiving,
 *  stock-take, transfers between branches, suppliers, CSV import/export. */
export default function StockPage() {
  const { role } = useStaff();
  const { scope, branches, locked } = useBranch();
  const qc = useQueryClient();
  const toast = useToast();
  const reduced = useReducedMotion();
  const canItems = can(role, "catalogue.edit");
  const canStock = can(role, "stock.manage");
  const canTransfer = can(role, "stock.transfer");
  const canCost = can(role, "cost.view");
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") ?? "levels") as Tab;
  const setP = (patch: Record<string, string | null>) => setParams((p) => {
    const n = new URLSearchParams(p);
    for (const [k, v] of Object.entries(patch)) { if (v && v !== "all" && !(k === "tab" && v === "levels")) n.set(k, v); else n.delete(k); }
    return n;
  }, { replace: true });

  const items = useStockItems();
  const levels = useStockLevels(scope);
  const costs = useStockCosts(canCost);
  const suppliers = useSuppliers(canStock);
  const pos = usePurchaseOrders(scope);
  const transfers = useTransfers(scope);
  // Counter sales take stock out (DB trigger); sales are on Realtime, so levels refresh live.
  useRealtime("sales", { filter: branchRealtimeFilter(scope) }, () => {
    void qc.invalidateQueries({ queryKey: ["stock_levels"] });
    void qc.invalidateQueries({ queryKey: ["stock_movements"] });
  });

  const [itemDrawer, setItemDrawer] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  const openItemId = params.get("item");
  useEffect(() => { if (openItemId) setItemDrawer({ open: true, id: openItemId }); }, [openItemId]);
  const closeItem = () => { setItemDrawer({ open: false, id: null }); if (openItemId) setP({ item: null }); };
  const [poOpen, setPoOpen] = useState(false);
  const [trOpen, setTrOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [supplier, setSupplier] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  const [take, setTake] = useState<TakeState>({ branch: isBranchId(scope) ? scope : "", counts: {}, note: "", q: "", cat: "all" });
  useEffect(() => { setTake((t) => (isBranchId(scope) ? { ...t, branch: scope, counts: t.branch === scope ? t.counts : {} } : t)); }, [scope]);
  const [saving, setSaving] = useState(false);

  const itemList = useMemo(() => items.data ?? [], [items.data]);
  const levelList = useMemo(() => levels.data ?? [], [levels.data]);
  const supplierList = useMemo(() => suppliers.data ?? [], [suppliers.data]);

  const stats = useMemo(() => {
    if (!items.data || !levels.data) return null;
    const active = itemList.filter((i) => i.active);
    const ids = new Set(active.map((i) => i.id));
    const ls = levelList.filter((l) => ids.has(l.stock_item_id));
    const low = ls.filter((l) => levelState(Number(l.qty), l.reorder_level === null ? null : Number(l.reorder_level)) === "low").length;
    const out = scope === ALL_BRANCHES
      ? active.filter((i) => ls.filter((l) => l.stock_item_id === i.id).reduce((a, l) => a + Number(l.qty), 0) <= 0).length
      : active.filter((i) => Number(ls.find((l) => l.stock_item_id === i.id)?.qty ?? 0) <= 0).length;
    const incoming = (transfers.data ?? []).filter((t) => t.status === "sent" && (scope === ALL_BRANCHES || t.to_branch_id === scope)).length
      + (pos.data ?? []).filter((p) => p.status === "ordered" || p.status === "partly_received").length;
    return { items: active.length, low, out, incoming };
  }, [items.data, levels.data, itemList, levelList, scope, transfers.data, pos.data]);

  const tabs: (TabItem & { id: Tab })[] = [
    { id: "levels", label: "Stock levels" },
    ...(canStock ? [{ id: "receiving" as const, label: "Receiving", count: (pos.data ?? []).filter((p) => ["draft", "ordered", "partly_received"].includes(p.status)).length || undefined }] : []),
    ...(canStock ? [{ id: "stocktake" as const, label: "Stock-take" }] : []),
    ...(canTransfer ? [{ id: "transfers" as const, label: "Transfers", count: (transfers.data ?? []).filter((t) => t.status === "draft" || t.status === "sent").length || undefined }] : []),
    ...(canStock ? [{ id: "suppliers" as const, label: "Suppliers" }] : [])
  ];
  const current: Tab = tabs.some((t) => t.id === tab) ? tab : "levels";

  const doExport = () => exportStockCsv({ items: itemList, levels: levelList, costs: costs.data, suppliers: supplierList, scope, branches, withCosts: canCost });

  const counted = Object.entries(take.counts).filter(([, v]) => v.trim() !== "");
  const saveTake = async () => {
    if (!take.branch) { toast.show({ title: "Choose the branch you are counting", tone: "warning" }); return; }
    const payload: { stock_item_id: string; counted: number }[] = [];
    for (const [id, v] of counted) {
      const n = parseAmount(v);
      if (n === null || Number.isNaN(n) || n < 0) { toast.show({ title: "Check the counts", description: "Counts must be numbers of 0 or more.", tone: "warning" }); return; }
      payload.push({ stock_item_id: id, counted: n });
    }
    if (!payload.length) { toast.show({ title: "Nothing counted yet", description: "Type what is on the shelf for at least one item.", tone: "warning" }); return; }
    // what the system expected before the count, for Undo
    const before = payload.map((p) => ({ stock_item_id: p.stock_item_id, counted: Number(levelList.find((l) => l.stock_item_id === p.stock_item_id && l.branch_id === take.branch)?.qty ?? 0) }));
    const branch = take.branch;
    const note = take.note.trim() || null;
    setSaving(true);
    try {
      const changed = await stockTake(branch, payload, note);
      setTake((t) => ({ ...t, counts: {}, note: "" }));
      await Promise.all([qc.invalidateQueries({ queryKey: ["stock_levels"] }), qc.invalidateQueries({ queryKey: ["stock_movements"] })]);
      const name = branches.find((b) => b.id === branch)?.shortName ?? "the branch";
      toast.show({
        title: `Stock-take saved at ${name}`, description: changed ? `${changed} item${changed === 1 ? "" : "s"} corrected; ${payload.length - changed} already matched.` : "Every count matched the system.",
        ...(changed ? { action: { label: "Undo", onClick: () => void stockTake(branch, before, "Undo stock-take").then(
          () => Promise.all([qc.invalidateQueries({ queryKey: ["stock_levels"] }), qc.invalidateQueries({ queryKey: ["stock_movements"] })]),
          (e) => toast.show({ title: "Couldn't undo", description: errText(e), tone: "error" })) } } : {})
      });
    } catch (e) { toast.show({ title: "Couldn't save the stock-take", description: errText(e), tone: "error" }); }
    finally { setSaving(false); }
  };

  const primary = current === "levels" ? (canItems
      ? <Button variant="primary" icon={Plus} onClick={() => setItemDrawer({ open: true, id: null })}>Add stock item</Button>
      : <Button variant="primary" icon={Download} disabled={!itemList.length} onClick={doExport}>Export CSV</Button>)
    : current === "receiving" ? <Button variant="primary" icon={Plus} disabled={!itemList.length} onClick={() => setPoOpen(true)}>New purchase order</Button>
    : current === "stocktake" ? <Button variant="primary" icon={Save} loading={saving} disabled={!counted.length} onClick={() => void saveTake()}>{counted.length ? `Save stock-take (${counted.length})` : "Save stock-take"}</Button>
    : current === "transfers" ? <Button variant="primary" icon={Plus} disabled={!itemList.length} onClick={() => setTrOpen(true)}>New transfer</Button>
    : <Button variant="primary" icon={Plus} onClick={() => setSupplier({ open: true, id: null })}>Add supplier</Button>;
  const secondary = current === "levels" ? <>
    {canItems ? <Button icon={Download} disabled={!itemList.length} onClick={doExport}>Export CSV</Button> : null}
    {canItems || canStock ? <Button icon={FileUp} onClick={() => setImportOpen(true)}>Import CSV</Button> : null}
  </> : undefined;

  useRegisterCommands(() => [
    ...(canItems ? [{ id: "stock.add", label: "Add stock item", group: "Catalogue", icon: Plus, requires: "catalogue.edit" as const, keywords: ["new", "sku", "counter"],
      perform: ({ navigate }: { navigate: (to: string) => void }) => { navigate("/catalogue/stock"); setItemDrawer({ open: true, id: null }); } }] : []),
    ...(canStock ? [
      { id: "stock.take", label: "Start a stock-take", group: "Catalogue", icon: ClipboardCheck, requires: "stock.manage" as const, keywords: ["count", "stocktake", "inventory"],
        perform: ({ navigate }: { navigate: (to: string) => void }) => navigate("/catalogue/stock?tab=stocktake") },
      { id: "stock.receive", label: "Receive a delivery", group: "Catalogue", icon: Truck, requires: "stock.manage" as const, keywords: ["purchase order", "po", "receiving"],
        perform: ({ navigate }: { navigate: (to: string) => void }) => navigate("/catalogue/stock?tab=receiving") },
      { id: "stock.low", label: "Stock to reorder", group: "Catalogue", icon: AlertTriangle, requires: "stock.manage" as const, keywords: ["low stock", "reorder"],
        perform: ({ navigate }: { navigate: (to: string) => void }) => navigate("/catalogue/stock?lv=low") }
    ] : []),
    ...(canTransfer ? [{ id: "stock.transfer", label: "Transfer stock between branches", group: "Catalogue", icon: ArrowRightLeft, requires: "stock.transfer" as const, keywords: ["move", "send"],
      perform: ({ navigate }: { navigate: (to: string) => void }) => { navigate("/catalogue/stock?tab=transfers"); setTrOpen(true); } }] : []),
    ...itemList.slice(0, 500).map((i) => ({ id: `stock.item:${i.id}`, label: `Stock: ${i.name}`, group: "Catalogue", icon: Boxes, requires: "screen.catalogue" as const,
      keywords: [i.sku, i.barcode ?? ""], perform: ({ navigate }: { navigate: (to: string) => void }) => navigate(`/catalogue/stock?item=${i.id}`) }))
  ], [canItems, canStock, canTransfer, itemList]);

  const tiles = [
    { label: "Active items", value: stats?.items ?? null, icon: Boxes, hint: "Sold over the counter" },
    { label: "Need reordering", value: stats?.low ?? null, icon: AlertTriangle, hint: "At or below the reorder level", href: "/catalogue/stock?lv=low" },
    { label: "Out of stock", value: stats?.out ?? null, icon: PackageX, hint: scope === ALL_BRANCHES ? "None left at any branch" : "None left at this branch", href: "/catalogue/stock?lv=out" },
    { label: "On the way", value: stats?.incoming ?? null, icon: Truck, hint: "Open orders and transfers coming in" }
  ];
  const editItem = itemDrawer.id ? itemList.find((i) => i.id === itemDrawer.id) ?? null : null;
  const editSupplier = supplier.id ? supplierList.find((s) => s.id === supplier.id) ?? null : null;

  return (
    <>
      <PageHeader eyebrow="Catalogue & stock" title="Counter stock"
        description={<>Tiles, bathroom fixtures, kitchen supplies, hardware, glass and profiles · {scopeLabel(scope, branches)}</>}
        actions={secondary} primary={primary} />
      <CatalogueNav />

      <div className="mb-6 grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        {tiles.map((t, i) => (
          <motion.div key={t.label} variants={riseIn(reduced, entranceDelay())} initial="hidden" animate="show" custom={i}>
            <StatTile label={t.label} value={t.value} icon={t.icon} hint={t.hint} href={t.href} loading={items.isPending || levels.isPending} />
          </motion.div>
        ))}
      </div>

      <Tabs items={tabs} value={current} onChange={(id) => setP({ tab: id })} label="Counter stock sections" className="mb-4" />

      <motion.div key={current} variants={riseIn(reduced)} initial="hidden" animate="show" custom={0} role="tabpanel" aria-label={tabs.find((t) => t.id === current)?.label as string}>
        {current === "levels" ? (
          <LevelsTab items={itemList} levels={levelList} costs={costs.data} scope={scope} loading={items.isPending || levels.isPending}
            error={items.error ? errText(items.error) : levels.error ? errText(levels.error) : null} canCost={canCost} canItems={canItems}
            q={params.get("q") ?? ""} cat={(params.get("cat") ?? "all") as StockCategory | "all"} filter={(params.get("lv") ?? "all") as LevelFilter}
            onFilter={(p) => setP(p)} onOpen={(id) => setItemDrawer({ open: true, id })} onAdd={() => setItemDrawer({ open: true, id: null })} />
        ) : current === "receiving" ? (
          <ReceivingTab pos={pos.data ?? []} loading={pos.isPending} error={pos.error ? errText(pos.error) : null} items={itemList} suppliers={supplierList}
            canStock={canStock} onNew={() => setPoOpen(true)} />
        ) : current === "stocktake" ? (
          <StockTakeTab items={itemList} levels={levelList} loading={items.isPending || levels.isPending} take={take} setTake={setTake} branchLocked={locked} />
        ) : current === "transfers" ? (
          <TransfersTab transfers={transfers.data ?? []} loading={transfers.isPending} error={transfers.error ? errText(transfers.error) : null}
            items={itemList} scope={scope} canTransfer={canTransfer} onNew={() => setTrOpen(true)} />
        ) : (
          <SuppliersTab suppliers={supplierList} loading={suppliers.isPending} error={suppliers.error ? errText(suppliers.error) : null} items={itemList}
            canStock={canStock} onOpen={(id) => setSupplier({ open: true, id })} onNew={() => setSupplier({ open: true, id: null })} />
        )}
      </motion.div>

      <ItemDrawer open={itemDrawer.open && (itemDrawer.id === null || Boolean(editItem))} item={editItem} levels={levelList}
        cost={editItem ? costs.data?.find((c) => c.stock_item_id === editItem.id) : undefined} suppliers={supplierList} scope={scope}
        canItems={canItems} canStock={canStock} canCost={canCost} onClose={closeItem} />
      {canStock ? <PoDrawer open={poOpen} onClose={() => setPoOpen(false)} scope={scope} items={itemList} suppliers={supplierList} branchLocked={locked} /> : null}
      {canTransfer ? <TransferDrawer open={trOpen} onClose={() => setTrOpen(false)} scope={scope} items={itemList} levels={levelList} branchLocked={locked} /> : null}
      {canStock ? <SupplierDrawer open={supplier.open} supplier={editSupplier} canStock={canStock} canDelete={role === "owner"} onClose={() => setSupplier({ open: false, id: null })} /> : null}
      {canItems || canStock ? <StockImportDrawer open={importOpen} onClose={() => setImportOpen(false)} items={itemList} levels={levelList} suppliers={supplierList}
        scope={scope} canItems={canItems} canStock={canStock} canCost={canCost} /> : null}
    </>
  );
}
