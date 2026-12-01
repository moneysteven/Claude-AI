import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileUp, Upload } from "lucide-react";
import { Badge, Button, Drawer, EmptyState, useToast } from "@/components/ui";
import { ALL_BRANCHES, isBranchId, useBranch, type Branch, type BranchScope } from "@/lib/branches";
import { jamaicaDateKey } from "@/lib/format";
import {
  STOCK_CATEGORIES, catalogueKeys, createStockItem, errText, parseAmount, saveStockCost, setReorderLevel, stockTake, updateStockItem,
  type StockCategory, type StockItem, type StockItemCost, type StockItemPatch, type StockLevel, type Supplier
} from "../api";
import { downloadCsv, parseBool, parseCsv, toCsv, yesNo } from "../csv";

/** Export the counter stock for the current scope: one branch (qty + reorder level) or all branches (qty per branch). */
export function exportStockCsv({ items, levels, costs, suppliers, scope, branches, withCosts }: {
  items: StockItem[]; levels: StockLevel[]; costs: StockItemCost[] | undefined; suppliers: Supplier[]; scope: BranchScope; branches: Branch[]; withCosts: boolean;
}) {
  const real = branches.filter((b) => isBranchId(b.id));
  const shown = scope === ALL_BRANCHES ? real : real.filter((b) => b.id === scope);
  const one = shown.length === 1 && scope !== ALL_BRANCHES ? shown[0]! : null;
  const cost = new Map((costs ?? []).map((c) => [c.stock_item_id, c.unit_cost]));
  const sup = new Map(suppliers.map((s) => [s.id, s.name]));
  const headers = ["sku", "barcode", "name", "category", "unit", "sell_price", "supplier", "active", ...(withCosts ? ["unit_cost"] : []),
    ...(one ? ["qty", "reorder_level", "counted"] : shown.map((b) => `qty_${b.shortName.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`))];
  const rows = items.map((i) => {
    const r: Record<string, unknown> = {
      sku: i.sku, barcode: i.barcode, name: i.name, category: i.category, unit: i.unit, sell_price: i.sell_price,
      supplier: i.supplier_id ? sup.get(i.supplier_id) ?? "" : "", active: yesNo(i.active), unit_cost: cost.get(i.id) ?? null
    };
    if (one) {
      const l = levels.find((x) => x.stock_item_id === i.id && x.branch_id === one.id);
      r.qty = l ? Number(l.qty) : 0; r.reorder_level = l?.reorder_level ?? null; r.counted = "";
    } else for (const b of shown) {
      const l = levels.find((x) => x.stock_item_id === i.id && x.branch_id === b.id);
      r[`qty_${b.shortName.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`] = l ? Number(l.qty) : 0;
    }
    return r;
  });
  downloadCsv(`home-solutions-stock-${one ? one.shortName.toLowerCase().replace(/\s+/g, "-") : "all-branches"}-${jamaicaDateKey()}.csv`, toCsv(headers, rows));
}

const catOf = (v: string): StockCategory | null => {
  const s = v.trim().toLowerCase().replace(/&/g, "and");
  return STOCK_CATEGORIES.find((c) => c.id === s.replace(/\s+/g, "_") || c.label.toLowerCase() === s)?.id ?? null;
};

interface Plan {
  sku: string; name: string; create?: StockItemPatch & { sku: string; name: string; category: StockCategory }; update?: { item: StockItem; patch: StockItemPatch };
  cost?: number | null; reorder?: number | null; counted?: number; notes: string[];
}

/** Import: rows matched by SKU. Owner / manager: new SKUs are created and item details updated. With one branch chosen,
 *  reorder_level and counted (a stock-take for that branch) are applied too; branch managers may only do those two. */
export function StockImportDrawer({ open, onClose, items, levels, suppliers, scope, canItems, canStock, canCost }: {
  open: boolean; onClose: () => void; items: StockItem[]; levels: StockLevel[]; suppliers: Supplier[]; scope: BranchScope;
  canItems: boolean; canStock: boolean; canCost: boolean;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const { byId } = useBranch();
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [plans, setPlans] = useState<Plan[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const branch = isBranchId(scope) ? scope : null;
  const reset = () => { setFileName(""); setPlans([]); setProblems([]); if (fileRef.current) fileRef.current.value = ""; };
  const close = () => { reset(); onClose(); };

  const read = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    const { headers, rows } = parseCsv(await file.text());
    const has = (k: string) => headers.includes(k);
    if (!has("sku")) { setProblems(["The file needs a “sku” column. Export the stock first to get the right columns."]); setPlans([]); return; }
    const bySku = new Map(items.map((i) => [i.sku.toLowerCase(), i]));
    const supBy = new Map(suppliers.map((s) => [s.name.toLowerCase(), s.id]));
    const probs: string[] = [];
    const out: Plan[] = [];
    const seen = new Set<string>();
    rows.forEach((r, idx) => {
      const line = idx + 2;
      const sku = (r.sku ?? "").trim();
      if (!sku) { probs.push(`Row ${line}: no SKU. Skipped.`); return; }
      if (seen.has(sku.toLowerCase())) { probs.push(`Row ${line}: SKU ${sku} appears twice. Only the first row is used.`); return; }
      seen.add(sku.toLowerCase());
      const ex = bySku.get(sku.toLowerCase());
      const plan: Plan = { sku, name: r.name || ex?.name || sku, notes: [] };
      const price = has("sell_price") ? parseAmount(r.sell_price ?? "") : undefined;
      if (price !== undefined && (Number.isNaN(price) || (price !== null && price < 0))) { probs.push(`Row ${line} (${sku}): price “${r.sell_price}” is not a number.`); return; }
      const cat = has("category") && r.category ? catOf(r.category) : undefined;
      if (cat === null) { probs.push(`Row ${line} (${sku}): unknown category “${r.category}”. Use ${STOCK_CATEGORIES.map((c) => c.label).join(", ")}.`); return; }
      const active = has("active") ? parseBool(r.active) : undefined;
      if (active === null) { probs.push(`Row ${line} (${sku}): active should be yes or no.`); return; }
      let supplier: string | null | undefined;
      if (has("supplier")) {
        supplier = r.supplier ? supBy.get(r.supplier.toLowerCase()) : null;
        if (supplier === undefined) { probs.push(`Row ${line} (${sku}): supplier “${r.supplier}” not found; add it on the Suppliers tab. Supplier not changed.`); supplier = undefined; }
      }
      if (canItems) {
        if (!ex) {
          if (!r.name || !cat) { probs.push(`Row ${line} (${sku}): a new item needs a name and a category. Skipped.`); return; }
          plan.create = { sku, name: r.name, category: cat, unit: r.unit || "each", barcode: r.barcode || null, sell_price: price ?? null, supplier_id: supplier ?? null, active: active ?? true };
          plan.notes.push("New item");
        } else {
          const patch: StockItemPatch = {};
          if (r.name && r.name !== ex.name) patch.name = r.name;
          if (cat && cat !== ex.category) patch.category = cat;
          if (has("unit") && r.unit && r.unit !== ex.unit) patch.unit = r.unit;
          if (has("barcode") && (r.barcode || null) !== ex.barcode) patch.barcode = r.barcode || null;
          if (price !== undefined && price !== (ex.sell_price === null ? null : Number(ex.sell_price))) patch.sell_price = price;
          if (supplier !== undefined && supplier !== ex.supplier_id) patch.supplier_id = supplier;
          if (active !== undefined && active !== ex.active) patch.active = active;
          if (Object.keys(patch).length) { plan.update = { item: ex, patch }; plan.notes.push(`Details: ${Object.keys(patch).join(", ").replace(/_/g, " ")}`); }
        }
        if (canCost && has("unit_cost")) {
          const c = parseAmount(r.unit_cost ?? "");
          if (Number.isNaN(c) || (c !== null && c < 0)) probs.push(`Row ${line} (${sku}): cost “${r.unit_cost}” is not a number. Cost not changed.`);
          else if (c !== null) { plan.cost = c; plan.notes.push("Cost"); }
        }
      } else if (!ex) { probs.push(`Row ${line} (${sku}): not in the stock list. Only the owner or a manager adds new items. Skipped.`); return; }
      if (branch && canStock) {
        const lv = ex ? levels.find((l) => l.stock_item_id === ex.id && l.branch_id === branch) : undefined;
        if (has("reorder_level") && (r.reorder_level ?? "") !== "") {
          const v = parseAmount(r.reorder_level ?? "");
          if (v === null || Number.isNaN(v) || v < 0) probs.push(`Row ${line} (${sku}): reorder level “${r.reorder_level}” is not a number.`);
          else if (v !== (lv?.reorder_level === null || lv?.reorder_level === undefined ? null : Number(lv.reorder_level))) { plan.reorder = v; plan.notes.push(`Reorder at ${v}`); }
        }
        if (has("counted") && (r.counted ?? "") !== "") {
          const v = parseAmount(r.counted ?? "");
          if (v === null || Number.isNaN(v) || v < 0) probs.push(`Row ${line} (${sku}): counted “${r.counted}” is not a number.`);
          else if (v !== Number(lv?.qty ?? 0)) { plan.counted = v; plan.notes.push(`Counted ${v} (system ${Number(lv?.qty ?? 0)})`); }
        }
      }
      if (plan.notes.length) out.push(plan);
    });
    if (!branch && (has("counted") || has("reorder_level"))) probs.push("Choose one branch in the branch switcher to import reorder levels or counts. Those columns were ignored.");
    setProblems(probs);
    setPlans(out);
  };

  const apply = async () => {
    setBusy(true);
    let n = 0;
    try {
      const counts: { stock_item_id: string; counted: number }[] = [];
      for (const p of plans) {
        let id = p.update?.item.id ?? items.find((i) => i.sku.toLowerCase() === p.sku.toLowerCase())?.id;
        if (p.create) id = (await createStockItem(p.create)).id;
        if (p.update) await updateStockItem(p.update.item.id, p.update.patch);
        if (!id) continue;
        if (p.cost !== undefined) await saveStockCost(id, p.cost);
        if (branch && p.reorder !== undefined) await setReorderLevel(id, branch, p.reorder);
        if (branch && p.counted !== undefined) counts.push({ stock_item_id: id, counted: p.counted });
        n++;
      }
      const changed = branch && counts.length ? await stockTake(branch, counts, `CSV import ${jamaicaDateKey()}`) : 0;
      close();
      toast.show({ title: `${n} item${n === 1 ? "" : "s"} imported`, description: changed ? `${changed} stock count${changed === 1 ? "" : "s"} applied at ${byId(branch)?.shortName}.` : undefined });
    } catch (e) {
      toast.show({ title: `Stopped after ${n} item${n === 1 ? "" : "s"}`, description: errText(e), tone: "error" });
    } finally {
      setBusy(false);
      await Promise.all([qc.invalidateQueries({ queryKey: catalogueKeys.stockItems }), qc.invalidateQueries({ queryKey: ["stock_levels"] }),
        qc.invalidateQueries({ queryKey: catalogueKeys.stockCosts }), qc.invalidateQueries({ queryKey: ["stock_movements"] })]);
    }
  };

  return (
    <Drawer open={open} onClose={close} title="Import stock from CSV" width={560}
      footer={<>
        <Button onClick={close}>Cancel</Button>
        <Button variant="primary" icon={Upload} loading={busy} disabled={!plans.length} onClick={() => void apply()}>
          {plans.length ? `Import ${plans.length} item${plans.length === 1 ? "" : "s"}` : "Import"}
        </Button>
      </>}>
      <div className="grid gap-4">
        <div className="text-[14.5px] text-muted">
          <p>Rows are matched by <b>sku</b>. Columns: sku, name, category ({STOCK_CATEGORIES.map((c) => c.label).join(", ")}), unit, sell_price, barcode, supplier, active{canCost ? ", unit_cost" : ""}.</p>
          <p className="mt-2">{branch
            ? <>For <b className="text-ink">{byId(branch)?.name}</b> you can also fill <b>reorder_level</b> and <b>counted</b> (what is on the shelf; the difference becomes a stock-take).</>
            : "To import reorder levels or shelf counts, choose one branch in the branch switcher first."}</p>
          {!canItems ? <p className="mt-2">Only the owner or a manager adds items or changes prices; you can import reorder levels and counts for your branch.</p> : null}
        </div>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="visually-hidden" id="stock-csv" onChange={(e) => void read(e.target.files?.[0])} />
        <Button icon={FileUp} onClick={() => fileRef.current?.click()}>{fileName ? `Choose another file (${fileName})` : "Choose CSV file"}</Button>
        {problems.length ? (
          <div role="alert" className="rounded-card border border-warning/40 bg-warning-bg p-3 text-[14px] text-warning dark:bg-[#9A5B00]/20 dark:text-[#F0B44C]">
            <p className="font-semibold">{problems.length} thing{problems.length === 1 ? "" : "s"} to check</p>
            <ul className="mt-1 list-disc pl-5">{problems.slice(0, 12).map((p) => <li key={p}>{p}</li>)}</ul>
            {problems.length > 12 ? <p className="mt-1">…and {problems.length - 12} more.</p> : null}
          </div>
        ) : null}
        {fileName && !plans.length && !problems.length ? <EmptyState compact icon={FileUp} title="Nothing to change">Every row already matches the stock list.</EmptyState> : null}
        {plans.length ? (
          <ul className="grid divide-y divide-line rounded-card border border-line" aria-label="Changes to import">
            {plans.slice(0, 200).map((p) => (
              <li key={p.sku} className="grid gap-1 px-4 py-2.5">
                <span className="flex items-center justify-between gap-2"><span className="font-semibold text-ink">{p.name}</span>{p.create ? <Badge tone="info">New</Badge> : null}</span>
                <span className="text-[13px] text-muted"><span className="font-mono">{p.sku}</span> · {p.notes.join(" · ")}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Drawer>
  );
}
