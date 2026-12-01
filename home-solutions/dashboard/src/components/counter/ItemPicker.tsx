import { unitText } from "@/features/counter/types";
import { useMemo, useState, type KeyboardEvent, type RefObject } from "react";
import { PackageSearch, Plus, ScanBarcode, Search } from "lucide-react";
import { Badge, ButtonLink, EmptyState, IconButton, ListSkeleton, Money, SampleDataLabel } from "@/components/ui";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";
import { findByCode, searchItems } from "@/features/counter/data";
import { CATEGORY_LABEL, type CounterItem, type StockCategory } from "@/features/counter/types";

const SHOW = 60;

export function stockLabel(i: CounterItem) {
  if (i.qty === null) return { text: "Not stocked here", tone: "neutral" as const };
  if (i.qty <= 0) return { text: i.qty < 0 ? `${formatNumber(i.qty, 0)} (check stock)` : "Out of stock", tone: "warning" as const };
  return { text: `${formatNumber(i.qty, Number.isInteger(i.qty) ? 0 : 2)} in stock`, tone: "success" as const };
}

export function ItemPicker({ items, loading, error, cachedAt, onAdd, onScan, onUnknownCode, inputRef, canManageStock }: {
  items: CounterItem[]; loading: boolean; error: string | null; cachedAt: string | null;
  onAdd: (i: CounterItem) => void; onScan: () => void; onUnknownCode: (code: string) => void;
  inputRef: RefObject<HTMLInputElement | null>; canManageStock: boolean;
}) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<StockCategory | "all">("all");
  const cats = useMemo(() => [...new Set(items.map((i) => i.category))], [items]);
  const list = useMemo(() => searchItems(cat === "all" ? items : items.filter((i) => i.category === cat), q), [items, q, cat]);

  // Enter: a scanner (USB/Bluetooth types the code + Enter) or a typed SKU adds the exact match; else the only result.
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const hit = findByCode(items, q) ?? (list.length === 1 ? list[0] : undefined);
    if (hit && hit.sell_price !== null) { onAdd(hit); setQ(""); }
    else if (q.trim() && !list.length) onUnknownCode(q.trim());
  };

  return (
    <section aria-labelledby="items-h" className="card flex min-h-[420px] flex-col">
      <div className="grid gap-3 border-b border-line p-4">
        <h2 id="items-h" className="sr-only">Items</h2>
        <div className="flex gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search or scan an item</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
            <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} type="search" autoComplete="off" enterKeyHint="search"
              placeholder="Search name, SKU or scan a barcode" data-testid="item-search"
              className="w-full min-h-12 rounded-pill border border-line-strong bg-surface pl-11 pr-4 text-[16px] text-ink placeholder:text-muted focus:border-sky focus:shadow-[0_0_0_4px_var(--c-accent-tint)] focus:outline-none" />
          </label>
          <IconButton icon={ScanBarcode} label="Scan barcode with the camera" onClick={onScan} className="size-12 border border-line-strong bg-surface" />
        </div>
        {cats.length > 1 ? (
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 scroll-thin" role="group" aria-label="Filter by category">
            {(["all", ...cats] as const).map((c) => (
              <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}
                className={cn("min-h-9 shrink-0 rounded-pill border px-3.5 text-[14px] font-semibold [@media(pointer:coarse)]:min-h-touch",
                  cat === c ? "border-navy bg-navy text-white dark:border-white dark:bg-white dark:text-navy" : "border-line bg-surface text-body hover:bg-surface-2")}>
                {c === "all" ? "All" : CATEGORY_LABEL[c]}
              </button>
            ))}
          </div>
        ) : null}
        {cachedAt ? <p className="text-[13px] text-warning dark:text-[#F0B44C]">Offline: showing the item list saved on this device. Stock figures may be behind.</p> : null}
      </div>

      <div className="flex-1">
        {loading ? <div className="p-4"><ListSkeleton rows={6} /></div>
          : error ? <EmptyState icon={PackageSearch} title="Items couldn't load" compact>{error} Check the connection; the list is saved on this device after the first load.</EmptyState>
          : items.length === 0 ? (
            <EmptyState icon={PackageSearch} title="No counter stock yet"
              action={canManageStock ? <ButtonLink to="/catalogue/stock" variant="secondary">Add counter stock</ButtonLink> : undefined}>
              {canManageStock ? "Add tiles, fixtures, kitchen supplies and hardware in Counter stock, with a price, and they appear here to sell."
                : "Ask your branch manager to add counter stock with prices. Items appear here as soon as they are added."}
            </EmptyState>
          ) : list.length === 0 ? (
            <EmptyState icon={Search} title={`Nothing matches “${q}”`} compact>Check the spelling, try the SKU, or clear the category filter.</EmptyState>
          ) : (
            <ul className="divide-y divide-line" data-testid="item-list">
              {list.slice(0, SHOW).map((i) => {
                const st = stockLabel(i);
                const priced = i.sell_price !== null;
                return (
                  <li key={i.id} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-ink">{i.name} {i.is_sample ? <SampleDataLabel className="ml-1 align-middle" /> : null}</p>
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                        <span className="tnum">{i.sku}</span><span aria-hidden>·</span><span>{CATEGORY_LABEL[i.category]}</span>
                        <Badge tone={st.tone} className="text-[12px]">{st.text}</Badge>
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <Money value={i.sell_price} className={priced ? "font-semibold text-ink" : "text-[13px]"} />
                      {priced ? <p className="text-[12px] text-muted">{unitText(i.unit)}</p> : null}
                    </div>
                    <IconButton icon={Plus} label={priced ? `Add ${i.name}` : `${i.name} has no price yet`} disabled={!priced} onClick={() => onAdd(i)}
                      className="border border-line bg-surface hover:border-sky hover:bg-accent-tint" />
                  </li>
                );
              })}
              {list.length > SHOW ? <li className="px-4 py-3 text-[13.5px] text-muted">Showing {SHOW} of {list.length}. Type more of the name to narrow it down.</li> : null}
            </ul>
          )}
      </div>
    </section>
  );
}
