import { useMemo } from "react";
import { Boxes, Search, X } from "lucide-react";
import { Button, Card, EmptyState, Input, Money, SampleDataLabel, Select, Table, TableSkeleton, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { ALL_BRANCHES, isBranchId, useBranch, type BranchScope } from "@/lib/branches";
import { STOCK_CATEGORIES, levelState, qtyText, stockCategoryLabel, type StockCategory, type StockItem, type StockItemCost, type StockLevel } from "../api";
import { Chips, LevelBadge } from "../bits";

export type LevelFilter = "all" | "low" | "out" | "inactive";

/** Counter stock per branch with reorder levels. "All branches" shows totals and where it is low. */
export function LevelsTab({ items, levels, costs, scope, loading, error, canCost, canItems, q, cat, filter, onFilter, onOpen, onAdd }: {
  items: StockItem[]; levels: StockLevel[]; costs: StockItemCost[] | undefined; scope: BranchScope; loading: boolean; error: string | null;
  canCost: boolean; canItems: boolean; q: string; cat: StockCategory | "all"; filter: LevelFilter;
  onFilter: (patch: Partial<Record<"q" | "cat" | "lv", string | null>>) => void; onOpen: (id: string) => void; onAdd: () => void;
}) {
  const { branches } = useBranch();
  const all = scope === ALL_BRANCHES;
  const costBy = useMemo(() => new Map((costs ?? []).map((c) => [c.stock_item_id, c])), [costs]);
  const rows = useMemo(() => items.map((it) => {
    const ls = levels.filter((l) => l.stock_item_id === it.id);
    const qty = ls.reduce((a, l) => a + Number(l.qty), 0);
    const one = all ? undefined : ls[0];
    const reorder = one?.reorder_level === null || one?.reorder_level === undefined ? null : Number(one.reorder_level);
    const lowAt = ls.filter((l) => { const s = levelState(Number(l.qty), l.reorder_level === null ? null : Number(l.reorder_level)); return s === "low" || s === "out" || s === "negative"; });
    const state = all ? (ls.length === 0 ? "out" as const : lowAt.length ? "low" as const : levelState(qty, null)) : levelState(qty, reorder);
    return { it, qty, reorder, state, lowAt: lowAt.length, stocked: ls.length };
  }), [items, levels, all]);
  const t = q.trim().toLowerCase();
  const list = rows.filter((r) => (cat === "all" || r.it.category === cat)
    && (filter === "inactive" ? !r.it.active : filter === "all" ? r.it.active : r.it.active && (filter === "low" ? ["low", "out", "negative"].includes(r.state) : ["out", "negative"].includes(r.state)))
    && (!t || [r.it.name, r.it.sku, r.it.barcode ?? ""].some((s) => s.toLowerCase().includes(t))));
  const counts = Object.fromEntries(STOCK_CATEGORIES.map((c) => [c.id, items.filter((i) => i.category === c.id).length]));
  const anyFilter = cat !== "all" || filter !== "all" || q;

  if (!all && !isBranchId(scope)) {
    return <Card><EmptyState icon={Boxes} title="No branch on your account yet">Ask the owner to set your home branch on the Staff screen, then reload.</EmptyState></Card>;
  }

  return (
    <Card>
      <div className="grid gap-3 border-b border-line p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
            <Input type="search" value={q} onChange={(e) => onFilter({ q: e.target.value })} placeholder="Name, SKU or barcode" aria-label="Search stock" className="pl-10" />
          </div>
          <div className="w-full sm:w-56">
            <Select aria-label="Show" value={filter} onChange={(e) => onFilter({ lv: e.target.value })}>
              <option value="all">All active items</option>
              <option value="low">Needs reordering</option>
              <option value="out">Out of stock</option>
              <option value="inactive">Inactive items</option>
            </Select>
          </div>
          {anyFilter ? <Button variant="ghost" size="sm" icon={X} onClick={() => { onFilter({ q: null, cat: null, lv: null }); }}>Clear filters</Button> : null}
        </div>
        <Chips label="Category" value={cat} onChange={(v) => onFilter({ cat: v })}
          items={[{ id: "all" as const, label: "All", count: items.length }, ...STOCK_CATEGORIES.map((c) => ({ id: c.id, label: c.label, count: counts[c.id] }))]} />
      </div>

      {loading ? <TableSkeleton rows={6} cols={5} /> : error ? (
        <EmptyState icon={Boxes} title="Couldn't load the stock">{error} Check the connection, then reload the page.</EmptyState>
      ) : !items.length ? (
        <EmptyState icon={Boxes} title="No stock items yet"
          action={canItems ? <Button onClick={onAdd}>Add the first item</Button> : undefined}>
          {canItems
            ? "Add the tiles, bathroom fixtures, kitchen supplies, hardware, glass and profiles you sell over the counter, or import them from a CSV file."
            : "The owner or a manager adds the items sold over the counter. Once they are added, you can set reorder levels and count stock here."}
        </EmptyState>
      ) : !list.length ? (
        <EmptyState icon={Search} title={filter === "low" ? "Nothing needs reordering" : filter === "out" ? "Nothing is out of stock" : "No items match"}>
          {filter === "low" || filter === "out" ? "Every item is above its reorder level." : "Try another word or category."}
        </EmptyState>
      ) : (
        <>
          <ul className="divide-y divide-line md:hidden">
            {list.map((r) => (
              <li key={r.it.id}>
                <button type="button" onClick={() => onOpen(r.it.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <span className="truncate font-semibold text-ink">{r.it.name}</span>
                    <span className="truncate text-[13px] text-muted">{r.it.sku} · {stockCategoryLabel(r.it.category)}</span>
                    <span className="flex flex-wrap items-center gap-2 pt-0.5"><LevelBadge state={r.state} />{r.it.is_sample ? <SampleDataLabel /> : null}</span>
                  </span>
                  <span className="text-right">
                    <span className="block tnum text-[18px] font-bold text-ink">{qtyText(r.qty)}</span>
                    <span className="text-[12.5px] text-muted">{r.it.unit}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Table caption="Counter stock" className="hidden md:block">
            <THead>
              <tr>
                <Th>Item</Th><Th>Category</Th><Th numeric>Price</Th>{canCost ? <Th numeric>Cost</Th> : null}
                <Th numeric>{all ? "In stock (all)" : "In stock"}</Th><Th numeric>{all ? "Branches low" : "Reorder at"}</Th><Th>Status</Th>
              </tr>
            </THead>
            <TBody>
              {list.map((r) => (
                <Tr key={r.it.id} interactive onClick={() => onOpen(r.it.id)} tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") onOpen(r.it.id); }}>
                  <Td>
                    <span className="grid">
                      <span className="font-semibold text-ink">{r.it.name}</span>
                      <span className="font-mono text-[12.5px] text-muted">{r.it.sku}{r.it.barcode ? ` · ${r.it.barcode}` : ""}</span>
                      {r.it.is_sample ? <SampleDataLabel className="mt-1 w-fit" /> : null}
                    </span>
                  </Td>
                  <Td>{stockCategoryLabel(r.it.category)}</Td>
                  <Td numeric><Money value={r.it.sell_price} empty="dash" /></Td>
                  {canCost ? <Td numeric><Money value={costBy.get(r.it.id)?.unit_cost ?? null} empty="dash" /></Td> : null}
                  <Td numeric><span className={r.qty < 0 ? "font-semibold text-error" : "font-semibold text-ink"}>{qtyText(r.qty)}</span> <span className="text-[13px] text-muted">{r.it.unit}</span></Td>
                  <Td numeric>{all ? (r.lowAt ? `${r.lowAt} of ${branches.filter((b) => isBranchId(b.id)).length}` : "—") : qtyText(r.reorder)}</Td>
                  <Td><LevelBadge state={r.state} /></Td>
                </Tr>
              ))}
            </TBody>
          </Table>
          <p className="border-t border-line px-4 py-3 text-[13.5px] text-muted">Showing {list.length} of {items.length} items. Click an item for stock by branch, reorder levels and adjustments.</p>
        </>
      )}
    </Card>
  );
}
