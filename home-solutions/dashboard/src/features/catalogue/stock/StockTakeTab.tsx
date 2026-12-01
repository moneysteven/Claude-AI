import { useMemo } from "react";
import { ClipboardCheck, Search } from "lucide-react";
import { Card, EmptyState, Field, Input, SampleDataLabel, Select, Table, TBody, TableSkeleton, Td, Th, THead, Tr } from "@/components/ui";
import { isBranchId, useBranch } from "@/lib/branches";
import { parseAmount, qtyText, stockCategoryLabel, type StockItem, type StockLevel } from "../api";
import { Chips } from "../bits";
import { STOCK_CATEGORIES, type StockCategory } from "../api";

export interface TakeState { branch: string; counts: Record<string, string>; note: string; q: string; cat: StockCategory | "all" }

/** Stock-take: type what is on the shelf; the difference from what the system expects becomes a stock-take movement
 *  (only for items you counted). Saved with the page's primary button. */
export function StockTakeTab({ items, levels, loading, take, setTake, branchLocked }: {
  items: StockItem[]; levels: StockLevel[]; loading: boolean; take: TakeState; setTake: (f: (t: TakeState) => TakeState) => void; branchLocked: boolean;
}) {
  const { branches, byId } = useBranch();
  const real = branches.filter((b) => isBranchId(b.id));
  const expected = useMemo(() => new Map(levels.filter((l) => l.branch_id === take.branch).map((l) => [l.stock_item_id, Number(l.qty)])), [levels, take.branch]);
  const t = take.q.trim().toLowerCase();
  const list = items.filter((i) => i.active && (take.cat === "all" || i.category === take.cat) && (!t || [i.name, i.sku, i.barcode ?? ""].some((s) => s.toLowerCase().includes(t))));
  const counted = Object.entries(take.counts).filter(([, v]) => v.trim() !== "");
  const diffs = counted.map(([id, v]) => (parseAmount(v) ?? 0) - (expected.get(id) ?? 0)).filter((d) => !Number.isNaN(d) && d !== 0);

  return (
    <div className="grid gap-4">
      <Card className="grid gap-4 p-4 md:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
        <Field label="Branch being counted" required>
          <Select value={take.branch} disabled={branchLocked} onChange={(e) => setTake((s) => ({ ...s, branch: e.target.value, counts: {} }))}>
            <option value="">Choose a branch…</option>
            {real.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
        </Field>
        <Field label="Note" optional hint="Saved on every movement, e.g. Month-end count, 30 Nov">
          <Input value={take.note} onChange={(e) => setTake((s) => ({ ...s, note: e.target.value }))} maxLength={200} />
        </Field>
        {take.branch ? (
          <p className="text-[14px] text-muted md:col-span-2" aria-live="polite">
            <b className="text-ink">{counted.length}</b> counted at {byId(take.branch)?.shortName} ·{" "}
            <b className="text-ink">{diffs.length}</b> differ from what the system expects. Items you leave blank are not changed.
          </p>
        ) : null}
      </Card>

      {!take.branch ? (
        <Card><EmptyState icon={ClipboardCheck} title="Choose the branch you are counting">Then type what is on the shelf for each item. Leave an item blank to skip it.</EmptyState></Card>
      ) : (
        <Card className="min-w-0">
          <div className="grid gap-3 border-b border-line p-4">
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
              <Input type="search" value={take.q} onChange={(e) => setTake((s) => ({ ...s, q: e.target.value }))} placeholder="Find an item" aria-label="Find an item to count" className="pl-10" />
            </div>
            <Chips label="Category" value={take.cat} onChange={(v) => setTake((s) => ({ ...s, cat: v }))}
              items={[{ id: "all" as const, label: "All" }, ...STOCK_CATEGORIES.map((c) => ({ id: c.id, label: c.label }))]} />
          </div>
          {loading ? <TableSkeleton rows={6} cols={4} /> : !items.length ? (
            <EmptyState icon={ClipboardCheck} title="No stock items to count yet">Add stock items on the Stock levels tab first.</EmptyState>
          ) : !list.length ? (
            <EmptyState icon={Search} title="No items match">Try another word or category.</EmptyState>
          ) : (
            <Table caption={`Stock-take at ${byId(take.branch)?.name ?? "branch"}`}>
              <THead><tr><Th>Item</Th><Th className="hidden md:table-cell">Category</Th><Th numeric>Expected</Th><Th numeric>Counted</Th><Th numeric>Difference</Th></tr></THead>
              <TBody>
                {list.map((i) => {
                  const v = take.counts[i.id] ?? "";
                  const n = parseAmount(v);
                  const exp = expected.get(i.id) ?? 0;
                  const d = n === null || Number.isNaN(n) ? null : n - exp;
                  return (
                    <Tr key={i.id} className={d ? "bg-warning-bg/50 dark:bg-[#9A5B00]/10" : undefined}>
                      <Td><span className="grid"><span className="font-semibold text-ink">{i.name}</span><span className="font-mono text-[12.5px] text-muted">{i.sku} · {i.unit}</span>{i.is_sample ? <SampleDataLabel className="mt-1 w-fit" /> : null}</span></Td>
                      <Td className="hidden md:table-cell">{stockCategoryLabel(i.category)}</Td>
                      <Td numeric>{qtyText(exp)}</Td>
                      <Td numeric>
                        <div className="ml-auto w-24 shrink-0"><Input aria-label={`Counted ${i.name}`} inputMode="decimal" value={v} className="text-right tnum"
                          aria-invalid={n !== null && (Number.isNaN(n) || n < 0) ? true : undefined}
                          onChange={(e) => { const val = e.target.value; setTake((s) => ({ ...s, counts: { ...s.counts, [i.id]: val } })); }} /></div>
                      </Td>
                      <Td numeric className={d ? (d < 0 ? "font-semibold text-error dark:text-[#F2877E]" : "font-semibold text-success-ink dark:text-[#5BC48A]") : "text-muted"}>
                        {d === null ? "—" : `${d > 0 ? "+" : ""}${qtyText(d)}`}
                      </Td>
                    </Tr>
                  );
                })}
              </TBody>
            </Table>
          )}
        </Card>
      )}
    </div>
  );
}
