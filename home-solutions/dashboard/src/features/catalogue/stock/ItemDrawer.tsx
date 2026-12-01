import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Minus, Plus, Save } from "lucide-react";
import { Badge, Button, Checkbox, Drawer, Field, Input, ListSkeleton, OwnerFill, RelativeTime, SampleDataLabel, Select, useToast } from "@/components/ui";
import { ALL_BRANCHES, isBranchId, useBranch, type BranchScope } from "@/lib/branches";
import {
  MANUAL_REASONS, REASON_LABEL, STOCK_CATEGORIES, adjustStock, catalogueKeys, createStockItem, errText, levelState, parseAmount, qtyText,
  saveStockCost, setReorderLevel, updateStockItem, useMovements,
  type StockCategory, type StockItem, type StockItemCost, type StockLevel, type StockReason, type Supplier
} from "../api";
import { LevelBadge } from "../bits";

/** Add or edit a counter stock item; per-branch quantity, reorder level, manual adjustment and recent movements. */
export function ItemDrawer({ open, item, levels, cost, suppliers, scope, canItems, canStock, canCost, onClose }: {
  open: boolean; item: StockItem | null; levels: StockLevel[]; cost: StockItemCost | undefined; suppliers: Supplier[];
  scope: BranchScope; canItems: boolean; canStock: boolean; canCost: boolean; onClose: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const { branches, byId } = useBranch();
  const isNew = !item;
  const [f, setF] = useState(() => init(item, cost));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const scopeBranch = isBranchId(scope) ? scope : "";
  const [opening, setOpening] = useState({ branch: scopeBranch, qty: "", reorder: "" });
  useEffect(() => { if (open) { setF(init(item, cost)); setErrors({}); setOpening({ branch: scopeBranch, qty: "", reorder: "" }); } }, [open, item, cost, scopeBranch]);
  const movements = useMovements(open && item ? item.id : null, scope);

  const invalidateStock = () => Promise.all([
    qc.invalidateQueries({ queryKey: catalogueKeys.stockItems }), qc.invalidateQueries({ queryKey: ["stock_levels"] }),
    qc.invalidateQueries({ queryKey: ["stock_movements"] }), qc.invalidateQueries({ queryKey: catalogueKeys.stockCosts })
  ]);

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const ro = !canItems;

  const save = async () => {
    const errs: Record<string, string> = {};
    const price = parseAmount(f.price);
    const unitCost = parseAmount(f.cost);
    const oq = parseAmount(opening.qty);
    const orl = parseAmount(opening.reorder);
    if (!f.name.trim()) errs.name = "Enter the item name.";
    if (!f.sku.trim()) errs.sku = "Enter a SKU (your own code for this item).";
    if (Number.isNaN(price) || (price !== null && price < 0)) errs.price = "Enter a price in JMD, or leave it blank until it is priced.";
    if (canCost && (Number.isNaN(unitCost) || (unitCost !== null && unitCost < 0))) errs.cost = "Enter a cost in JMD, or leave it blank.";
    if (isNew && (Number.isNaN(oq) || (oq !== null && oq < 0))) errs.oq = "Enter the quantity you have now, or leave it blank.";
    if (isNew && (Number.isNaN(orl) || (orl !== null && orl < 0))) errs.orl = "Enter a reorder level, or leave it blank.";
    if (isNew && (oq !== null || orl !== null) && !opening.branch) errs.ob = "Choose the branch.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const patch = {
      name: f.name.trim(), sku: f.sku.trim(), barcode: f.barcode.trim() || null, category: f.category, unit: f.unit.trim() || "each",
      sell_price: price === null ? null : Math.round(price * 100) / 100, supplier_id: f.supplier || null, active: f.active
    };
    setBusy(true);
    try {
      if (isNew) {
        const row = await createStockItem(patch);
        if (canCost && unitCost !== null) await saveStockCost(row.id, Math.round(unitCost * 100) / 100);
        if (opening.branch && orl !== null && !Number.isNaN(orl)) await setReorderLevel(row.id, opening.branch, orl);
        if (opening.branch && oq !== null && !Number.isNaN(oq) && oq > 0) await adjustStock(row.id, opening.branch, oq, "opening", "Opening stock");
        await invalidateStock();
        onClose();
        toast.show({ title: `${row.name} added`, description: oq ? `${qtyText(oq)} ${row.unit} at ${byId(opening.branch)?.shortName ?? "the branch"}.` : "Add its stock with Adjust or a stock-take." });
      } else {
        const before = { name: item.name, sku: item.sku, barcode: item.barcode, category: item.category, unit: item.unit, sell_price: item.sell_price, supplier_id: item.supplier_id, active: item.active };
        if (canItems) await updateStockItem(item.id, patch);
        const costChanged = canCost && unitCost !== (cost?.unit_cost ?? null);
        if (costChanged) await saveStockCost(item.id, unitCost === null ? null : Math.round(unitCost * 100) / 100);
        await invalidateStock();
        onClose();
        toast.show({
          title: `${patch.name} saved`,
          action: { label: "Undo", onClick: () => void (async () => {
            try { await updateStockItem(item.id, before); if (costChanged) await saveStockCost(item.id, cost?.unit_cost ?? null); await invalidateStock(); toast.show({ title: "Change undone", tone: "info" }); }
            catch (e) { toast.show({ title: "Couldn't undo", description: errText(e), tone: "error" }); }
          })() }
        });
      }
    } catch (e) { toast.show({ title: "Couldn't save the item", description: errText(e), tone: "error" }); }
    finally { setBusy(false); }
  };

  const shownBranches = useMemo(() => (scope === ALL_BRANCHES ? branches.filter((b) => isBranchId(b.id)) : branches.filter((b) => b.id === scope)), [branches, scope]);

  return (
    <Drawer open={open} onClose={onClose} title={isNew ? "Add a stock item" : item.name} width={560}
      footer={canItems || (canCost && !isNew) ? <>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" icon={Save} loading={busy} onClick={() => void save()}>{isNew ? "Add item" : "Save changes"}</Button>
      </> : <Button onClick={onClose}>Close</Button>}>
      <div className="grid gap-5">
        {item?.is_sample ? <SampleDataLabel className="w-fit" /> : null}
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field label="Name" required error={errors.name} className="sm:col-span-2">
            <Input value={f.name} onChange={(e) => set("name", e.target.value)} disabled={ro} maxLength={120} placeholder="e.g. what is written on the box" />
          </Field>
          <Field label="SKU" required error={errors.sku}><Input value={f.sku} onChange={(e) => set("sku", e.target.value)} disabled={ro} maxLength={60} className="font-mono" /></Field>
          <Field label="Barcode" optional hint="Scanned at the counter"><Input value={f.barcode} onChange={(e) => set("barcode", e.target.value)} disabled={ro} inputMode="numeric" maxLength={64} className="font-mono" /></Field>
          <Field label="Category" required>
            <Select value={f.category} onChange={(e) => set("category", e.target.value as StockCategory)} disabled={ro}>
              {STOCK_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </Select>
          </Field>
          <Field label="Sold by" hint="each, box, sq ft, length…"><Input value={f.unit} onChange={(e) => set("unit", e.target.value)} disabled={ro} maxLength={20} /></Field>
          <Field label="Counter price (JMD)" error={errors.price} hint="Blank = not priced yet (it can't be sold until it has a price)">
            <Input inputMode="decimal" value={f.price} onChange={(e) => set("price", e.target.value)} disabled={ro} className="tnum" placeholder="Not priced" />
          </Field>
          <Field label="Supplier" optional>
            <Select value={f.supplier} onChange={(e) => set("supplier", e.target.value)} disabled={ro}>
              <option value="">No supplier</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          {canCost ? (
            <Field label="Unit cost (JMD)" error={errors.cost} hint="Owner & managers only">
              <Input inputMode="decimal" value={f.cost} onChange={(e) => set("cost", e.target.value)} className="tnum" placeholder="Not set" />
            </Field>
          ) : null}
          <Checkbox label="Active (shows at the counter)" checked={f.active} disabled={ro} onChange={(e) => set("active", e.target.checked)} className="sm:col-span-2" />
        </div>
        {canCost && !isNew && (cost?.unit_cost ?? null) === null ? <p className="-mt-3 text-[13.5px]"><OwnerFill>cost price</OwnerFill></p> : null}

        {isNew ? (
          <section className="grid gap-3 rounded-card border border-line bg-surface-2 p-4" aria-labelledby="open-h">
            <h3 id="open-h" className="text-[15px] font-bold">Stock you have now <span className="font-normal text-muted">(optional)</span></h3>
            <div className="grid items-start gap-3 sm:grid-cols-3">
              <Field label="Branch" error={errors.ob}>
                <Select value={opening.branch} onChange={(e) => setOpening((o) => ({ ...o, branch: e.target.value }))} disabled={Boolean(scopeBranch)}>
                  <option value="">Choose…</option>
                  {branches.filter((b) => isBranchId(b.id)).map((b) => <option key={b.id} value={b.id}>{b.shortName}</option>)}
                </Select>
              </Field>
              <Field label="Quantity" error={errors.oq}><Input inputMode="decimal" value={opening.qty} onChange={(e) => setOpening((o) => ({ ...o, qty: e.target.value }))} className="tnum" /></Field>
              <Field label="Reorder at" error={errors.orl}><Input inputMode="decimal" value={opening.reorder} onChange={(e) => setOpening((o) => ({ ...o, reorder: e.target.value }))} className="tnum" /></Field>
            </div>
          </section>
        ) : (
          <>
            <section className="grid gap-2" aria-labelledby="lv-h">
              <h3 id="lv-h" className="text-[15px] font-bold">Stock by branch</h3>
              <ul className="divide-y divide-line rounded-card border border-line">
                {shownBranches.map((b) => {
                  const l = levels.find((x) => x.stock_item_id === item.id && x.branch_id === b.id);
                  return <BranchLevel key={b.id} item={item} branchId={b.id} branchName={b.shortName} level={l} canStock={canStock} />;
                })}
                {!shownBranches.length ? <li className="px-4 py-3 text-[14px] text-muted">No branch assigned to your account yet.</li> : null}
              </ul>
            </section>
            <section className="grid gap-2" aria-labelledby="mv-h">
              <h3 id="mv-h" className="text-[15px] font-bold">Recent movements</h3>
              {movements.isPending ? <ListSkeleton rows={3} /> : !(movements.data ?? []).length ? (
                <p className="text-[14px] text-muted">No movements yet. Stock changes when it is received, sold, transferred, counted or adjusted.</p>
              ) : (
                <ul className="divide-y divide-line rounded-card border border-line text-[14px]">
                  {(movements.data ?? []).map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <span className="grid min-w-0">
                        <span className="font-medium text-ink">{REASON_LABEL[m.reason]}{scope === ALL_BRANCHES ? ` · ${byId(m.branch_id)?.shortName ?? ""}` : ""}</span>
                        <span className="truncate text-[13px] text-muted"><RelativeTime value={m.created_at} />{m.note ? ` · ${m.note}` : ""}</span>
                      </span>
                      <span className={`tnum font-semibold ${Number(m.delta) < 0 ? "text-error dark:text-[#F2877E]" : "text-success-ink dark:text-[#5BC48A]"}`}>
                        {Number(m.delta) > 0 ? "+" : ""}{qtyText(Number(m.delta))}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </Drawer>
  );
}

/** One branch row: quantity, status, reorder level (blur saves, Undo) and a quick +/− adjustment with a reason. */
function BranchLevel({ item, branchId, branchName, level, canStock }: { item: StockItem; branchId: string; branchName: string; level: StockLevel | undefined; canStock: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const qty = Number(level?.qty ?? 0);
  const reorder = level?.reorder_level === null || level?.reorder_level === undefined ? null : Number(level.reorder_level);
  const [rl, setRl] = useState(reorder === null ? "" : String(reorder));
  const [adj, setAdj] = useState({ open: false, qty: "", reason: "adjustment" as StockReason, note: "", dir: 1 as 1 | -1 });
  const [busy, setBusy] = useState(false);
  useEffect(() => setRl(reorder === null ? "" : String(reorder)), [reorder]);
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["stock_levels"] }), qc.invalidateQueries({ queryKey: ["stock_movements"] })]);

  const saveReorder = async () => {
    const v = parseAmount(rl);
    if (Number.isNaN(v) || (v !== null && v < 0)) { toast.show({ title: "Reorder level must be a number", tone: "warning" }); setRl(reorder === null ? "" : String(reorder)); return; }
    if (v === reorder) return;
    try {
      await setReorderLevel(item.id, branchId, v);
      await refresh();
      toast.show({ title: `Reorder level at ${branchName}: ${v === null ? "none" : qtyText(v)}`,
        action: { label: "Undo", onClick: () => void setReorderLevel(item.id, branchId, reorder).then(refresh, (e) => toast.show({ title: "Couldn't undo", description: errText(e), tone: "error" })) } });
    } catch (e) { toast.show({ title: "Couldn't save the reorder level", description: errText(e), tone: "error" }); }
  };

  const doAdjust = async () => {
    const n = parseAmount(adj.qty);
    if (n === null || Number.isNaN(n) || n <= 0) { toast.show({ title: "Enter how many to add or remove", tone: "warning" }); return; }
    const delta = adj.dir * n;
    setBusy(true);
    try {
      await adjustStock(item.id, branchId, delta, adj.reason, adj.note.trim() || null);
      await refresh();
      setAdj((a) => ({ ...a, open: false, qty: "", note: "" }));
      toast.show({ title: `${delta > 0 ? "+" : ""}${qtyText(delta)} ${item.unit} at ${branchName}`, description: REASON_LABEL[adj.reason],
        action: { label: "Undo", onClick: () => void adjustStock(item.id, branchId, -delta, "adjustment", `Undo: ${REASON_LABEL[adj.reason]}`).then(refresh, (e) => toast.show({ title: "Couldn't undo", description: errText(e), tone: "error" })) } });
    } catch (e) { toast.show({ title: "Couldn't change the stock", description: errText(e), tone: "error" }); }
    finally { setBusy(false); }
  };

  return (
    <li className="grid gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="min-w-24 font-semibold text-ink">{branchName}</span>
        <span className="tnum text-[17px] font-bold text-ink">{qtyText(qty)} <span className="text-[13px] font-normal text-muted">{item.unit}</span></span>
        {level ? <LevelBadge state={levelState(qty, reorder)} /> : <Badge>Not stocked here yet</Badge>}
        <span className="ml-auto flex items-center gap-2">
          <label className="whitespace-nowrap text-[13px] text-muted" htmlFor={`rl-${item.id}-${branchId}`}>Reorder at</label>
          <div className="w-24 shrink-0"><Input id={`rl-${item.id}-${branchId}`} inputMode="decimal" value={rl} disabled={!canStock} onChange={(e) => setRl(e.target.value)}
            onBlur={() => void saveReorder()} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} className="tnum" placeholder="—" /></div>
          {canStock ? <Button size="sm" onClick={() => setAdj((a) => ({ ...a, open: !a.open }))} aria-expanded={adj.open}>Adjust</Button> : null}
        </span>
      </div>
      {adj.open ? (
        <div className="grid gap-3 rounded-[10px] bg-surface-2 p-3 sm:grid-cols-[auto_1fr_1fr]">
          <div role="radiogroup" aria-label="Add or remove" className="flex gap-1">
            <Button size="sm" variant={adj.dir === 1 ? "secondary" : "ghost"} icon={Plus} aria-pressed={adj.dir === 1} onClick={() => setAdj((a) => ({ ...a, dir: 1 }))}>Add</Button>
            <Button size="sm" variant={adj.dir === -1 ? "secondary" : "ghost"} icon={Minus} aria-pressed={adj.dir === -1} onClick={() => setAdj((a) => ({ ...a, dir: -1 }))}>Remove</Button>
          </div>
          <Input aria-label="Quantity" inputMode="decimal" value={adj.qty} onChange={(e) => setAdj((a) => ({ ...a, qty: e.target.value }))} placeholder={`How many (${item.unit})`} className="tnum" />
          <Select aria-label="Reason" value={adj.reason} onChange={(e) => setAdj((a) => ({ ...a, reason: e.target.value as StockReason }))}>
            {MANUAL_REASONS.map((r) => <option key={r} value={r}>{REASON_LABEL[r]}</option>)}
          </Select>
          <Input aria-label="Note" value={adj.note} onChange={(e) => setAdj((a) => ({ ...a, note: e.target.value }))} placeholder="Note (optional)" className="sm:col-span-2" maxLength={200} />
          <Button loading={busy} onClick={() => void doAdjust()}>Save adjustment</Button>
        </div>
      ) : null}
    </li>
  );
}

function init(i: StockItem | null, c: StockItemCost | undefined) {
  return {
    name: i?.name ?? "", sku: i?.sku ?? "", barcode: i?.barcode ?? "", category: (i?.category ?? "tiles") as StockCategory, unit: i?.unit ?? "each",
    price: i?.sell_price === null || i?.sell_price === undefined ? "" : String(i.sell_price), supplier: i?.supplier_id ?? "", active: i?.active ?? true,
    cost: c?.unit_cost === null || c?.unit_cost === undefined ? "" : String(c.unit_cost)
  };
}

