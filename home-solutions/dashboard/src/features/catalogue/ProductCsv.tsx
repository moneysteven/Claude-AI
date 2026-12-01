import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileUp, Upload } from "lucide-react";
import { Badge, Button, Drawer, EmptyState, Money, useToast } from "@/components/ui";
import { jamaicaDateKey } from "@/lib/format";
import {
  FINISHES, catalogueKeys, errText, parseAmount, productSnapshot, saveProductCost, updateProduct,
  type Product, type ProductCost, type ProductPatch
} from "./api";
import { downloadCsv, parseBool, parseCsv, toCsv, yesNo } from "./csv";

const BASE_COLS = ["slug", "category", "material", "name", "spec", "finishes_allowed", "size_mode", "fixed_width_in", "fixed_height_in",
  "sell_price", "price_note", "active", "show_on_website"];
const COST_COLS = ["unit_cost", "cost_note"];

export function exportProductsCsv(products: Product[], costs: ProductCost[] | undefined, withCosts: boolean) {
  const byId = new Map((costs ?? []).map((c) => [c.product_id, c]));
  const rows = products.map((p) => ({
    slug: p.slug, category: p.category, material: p.material, name: p.name, spec: p.spec, finishes_allowed: p.finishes_allowed,
    size_mode: p.size_mode, fixed_width_in: p.fixed_width_in, fixed_height_in: p.fixed_height_in,
    sell_price: p.sell_price, price_note: p.price_source_note, active: yesNo(p.active), show_on_website: yesNo(p.show_on_website),
    unit_cost: byId.get(p.id)?.unit_cost ?? null, cost_note: byId.get(p.id)?.cost_note ?? null
  }));
  downloadCsv(`home-solutions-products-${jamaicaDateKey()}.csv`, toCsv(withCosts ? [...BASE_COLS, ...COST_COLS] : BASE_COLS, rows));
}

interface Change { product: Product; patch: ProductPatch; cost?: { unit: number | null; note: string | null }; lines: string[] }

/** Import: matches rows to the 36 products by slug and updates only the columns present. New slugs are not created
 *  (the website lists exactly these products). Shows every change before anything is saved; Undo restores them all. */
export function ProductImportDrawer({ open, onClose, products, costs, canCost }: {
  open: boolean; onClose: () => void; products: Product[]; costs: ProductCost[] | undefined; canCost: boolean;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [changes, setChanges] = useState<Change[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const reset = () => { setFileName(""); setChanges([]); setProblems([]); if (fileRef.current) fileRef.current.value = ""; };
  const close = () => { reset(); onClose(); };

  const read = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    const { headers, rows } = parseCsv(await file.text());
    const probs: string[] = [];
    const out: Change[] = [];
    if (!headers.includes("slug")) { setProblems(["The file needs a “slug” column (export the catalogue first to get the right columns)."]); setChanges([]); return; }
    const bySlug = new Map(products.map((p) => [p.slug, p]));
    const costBy = new Map((costs ?? []).map((c) => [c.product_id, c]));
    const has = (k: string) => headers.includes(k);
    rows.forEach((r, i) => {
      const line = i + 2;
      const p = bySlug.get(r.slug ?? "");
      if (!p) { probs.push(`Row ${line}: no website product with slug “${r.slug ?? ""}”. Skipped.`); return; }
      const patch: ProductPatch = {};
      const lines: string[] = [];
      if (has("name") && r.name && r.name !== p.name) { patch.name = r.name; lines.push(`Name → ${r.name}`); }
      if (has("spec") && (r.spec || null) !== (p.spec || null)) { patch.spec = r.spec || null; lines.push(r.spec ? `Spec → ${r.spec}` : "Spec cleared"); }
      if (has("sell_price")) {
        const v = parseAmount(r.sell_price ?? "");
        if (Number.isNaN(v) || (v !== null && v < 0)) probs.push(`Row ${line} (${p.slug}): price “${r.sell_price}” is not a number. Price not changed.`);
        else if (v !== (p.sell_price === null ? null : Number(p.sell_price))) { patch.sell_price = v; lines.push(v === null ? "Price → Price on request" : `Price → ${v}`); }
      }
      if (has("price_note") && (r.price_note || null) !== (p.price_source_note || null)) { patch.price_source_note = r.price_note || null; lines.push("Price note changed"); }
      if (has("finishes_allowed")) {
        const list = (r.finishes_allowed ?? "").split(/[|;]/).map((x) => x.trim()).filter(Boolean);
        const bad = list.filter((x) => !FINISHES.includes(x));
        if (bad.length) probs.push(`Row ${line} (${p.slug}): unknown finish ${bad.join(", ")}. Use ${FINISHES.join(", ")}. Finishes not changed.`);
        else if (list.join("|") !== p.finishes_allowed.join("|")) { patch.finishes_allowed = list; lines.push(`Finishes → ${list.join(", ") || "none"}`); }
      }
      for (const [col, key, label] of [["active", "active", "Active"], ["show_on_website", "show_on_website", "On website"]] as const) {
        if (!has(col)) continue;
        const b = parseBool(r[col]);
        if (b === null) probs.push(`Row ${line} (${p.slug}): “${r[col]}” in ${col} should be yes or no.`);
        else if (b !== undefined && b !== p[key]) { patch[key] = b; lines.push(`${label} → ${yesNo(b)}`); }
      }
      let cost: Change["cost"];
      if (canCost && (has("unit_cost") || has("cost_note"))) {
        const cur = costBy.get(p.id);
        const u = has("unit_cost") ? parseAmount(r.unit_cost ?? "") : (cur?.unit_cost ?? null);
        const n = has("cost_note") ? (r.cost_note || null) : (cur?.cost_note ?? null);
        if (Number.isNaN(u) || (u !== null && u < 0)) probs.push(`Row ${line} (${p.slug}): cost “${r.unit_cost}” is not a number.`);
        else if (u !== (cur?.unit_cost ?? null) || n !== (cur?.cost_note ?? null)) { cost = { unit: u, note: n }; lines.push("Cost price changed"); }
      }
      if (lines.length) out.push({ product: p, patch, cost, lines });
    });
    setProblems(probs);
    setChanges(out);
  };

  const apply = async () => {
    setBusy(true);
    const done: { p: Product; before: ProductPatch; cost?: { unit: number | null; note: string | null } }[] = [];
    const costBy = new Map((costs ?? []).map((c) => [c.product_id, c]));
    try {
      for (const c of changes) {
        if (Object.keys(c.patch).length) await updateProduct(c.product.id, c.patch);
        if (c.cost) await saveProductCost(c.product.id, c.cost.unit, c.cost.note);
        const prev = costBy.get(c.product.id);
        done.push({ p: c.product, before: productSnapshot(c.product), cost: c.cost ? { unit: prev?.unit_cost ?? null, note: prev?.cost_note ?? null } : undefined });
      }
      await qc.invalidateQueries({ queryKey: catalogueKeys.products });
      await qc.invalidateQueries({ queryKey: catalogueKeys.productCosts });
      close();
      toast.show({
        title: `${done.length} product${done.length === 1 ? "" : "s"} updated from CSV`, description: "The website shows the changes after a reload.",
        action: { label: "Undo", onClick: () => void (async () => {
          try {
            for (const d of done) { await updateProduct(d.p.id, d.before); if (d.cost) await saveProductCost(d.p.id, d.cost.unit, d.cost.note); }
            await qc.invalidateQueries({ queryKey: catalogueKeys.products });
            await qc.invalidateQueries({ queryKey: catalogueKeys.productCosts });
            toast.show({ title: "Import undone", tone: "info" });
          } catch (e) { toast.show({ title: "Couldn't undo the import", description: errText(e), tone: "error" }); }
        })() }
      });
    } catch (e) {
      await qc.invalidateQueries({ queryKey: catalogueKeys.products });
      toast.show({ title: `Stopped after ${done.length} product${done.length === 1 ? "" : "s"}`, description: errText(e), tone: "error" });
    } finally { setBusy(false); }
  };

  return (
    <Drawer open={open} onClose={close} title="Import products from CSV" width={560}
      footer={<>
        <Button onClick={close}>Cancel</Button>
        <Button variant="primary" icon={Upload} loading={busy} disabled={!changes.length} onClick={() => void apply()}>
          {changes.length ? `Update ${changes.length} product${changes.length === 1 ? "" : "s"}` : "Update products"}
        </Button>
      </>}>
      <div className="grid gap-4">
        <p className="text-[14.5px] text-muted">
          Export the catalogue, change it in Excel or Google Sheets, then choose the file here. Rows are matched by <b>slug</b>;
          only the columns in your file change. Leave <b>sell_price</b> empty for “Price on request”. Finishes are separated with “|”.
          You'll see every change before anything is saved.
        </p>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="visually-hidden" id="product-csv" onChange={(e) => void read(e.target.files?.[0])} />
        <Button icon={FileUp} onClick={() => fileRef.current?.click()}>{fileName ? `Choose another file (${fileName})` : "Choose CSV file"}</Button>

        {problems.length ? (
          <div role="alert" className="rounded-card border border-warning/40 bg-warning-bg p-3 text-[14px] text-warning dark:bg-[#9A5B00]/20 dark:text-[#F0B44C]">
            <p className="font-semibold">{problems.length} row{problems.length === 1 ? "" : "s"} need attention</p>
            <ul className="mt-1 list-disc pl-5">{problems.slice(0, 12).map((p) => <li key={p}>{p}</li>)}</ul>
            {problems.length > 12 ? <p className="mt-1">…and {problems.length - 12} more.</p> : null}
          </div>
        ) : null}

        {fileName && !changes.length && !problems.length ? (
          <EmptyState compact icon={FileUp} title="Nothing to change">Every product in the file already matches the catalogue.</EmptyState>
        ) : null}

        {changes.length ? (
          <ul className="grid divide-y divide-line rounded-card border border-line" aria-label="Changes to save">
            {changes.map((c) => (
              <li key={c.product.id} className="grid gap-1 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ink">{c.product.name}</span>
                  {"sell_price" in c.patch ? <Money value={c.patch.sell_price ?? null} /> : <Badge>{c.lines.length} change{c.lines.length === 1 ? "" : "s"}</Badge>}
                </div>
                <p className="text-[13.5px] text-muted">{c.lines.join(" · ")}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Drawer>
  );
}
