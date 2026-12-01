import { unitText } from "@/features/counter/types";
import { AnimatePresence, motion } from "motion/react";
import { Minus, Plus, ShoppingCart, Trash2, X } from "lucide-react";
import { EmptyState, IconButton, Money } from "@/components/ui";
import { formatNumber } from "@/lib/format";
import { uiTransition, useReducedMotion } from "@/lib/motion";
import type { CartLine } from "@/features/counter/types";
import { cartTotal } from "@/features/counter/recordSale";

const MAX_QTY = 100000;

/** Cart with quantity steppers. Quantities may be decimals for items sold by the metre / sq ft. */
export function CartPanel({ cart, setQty, remove, clear }: {
  cart: CartLine[]; setQty: (id: string, q: number) => void; remove: (id: string) => void; clear: () => void;
}) {
  const reduced = useReducedMotion();
  const count = cart.reduce((a, l) => a + l.qty, 0);
  return (
    <section aria-labelledby="cart-h" className="card">
      <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
        <h2 id="cart-h" className="text-[17px] font-bold">Sale <span className="font-semibold text-muted tnum">· {formatNumber(count, Number.isInteger(count) ? 0 : 2)} {count === 1 ? "item" : "items"}</span></h2>
        {cart.length ? <button type="button" onClick={clear} className="inline-flex min-h-touch items-center gap-1.5 rounded-pill px-3 text-[14px] font-semibold text-muted hover:bg-surface-2 hover:text-ink"><X className="size-4" aria-hidden /> Clear</button> : null}
      </div>
      {cart.length === 0 ? (
        <EmptyState icon={ShoppingCart} title="No items yet" compact className="px-5 pb-6">Search or scan an item on the left, then press + to add it.</EmptyState>
      ) : (
        <ul className="divide-y divide-line border-y border-line" data-testid="cart">
          <AnimatePresence initial={false}>
            {cart.map((l) => (
              <motion.li key={l.item.id} layout={!reduced} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={uiTransition(reduced)}
                className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 px-5 py-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{l.item.name}</p>
                  <p className="text-[13px] text-muted"><Money value={l.item.sell_price} /> {unitText(l.item.unit)}</p>
                </div>
                <Money value={Math.round(l.qty * (l.item.sell_price ?? 0) * 100) / 100} className="pt-0.5 text-right font-semibold text-ink" />
                <div className="col-span-2 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center rounded-pill border border-line-strong" role="group" aria-label={`Quantity of ${l.item.name}`}>
                    <IconButton icon={Minus} label={`One less ${l.item.name}`} onClick={() => (l.qty <= 1 ? remove(l.item.id) : setQty(l.item.id, Math.max(1, Math.round((l.qty - 1) * 1000) / 1000)))} />
                    <input aria-label={`Quantity of ${l.item.name}`} value={String(l.qty)} inputMode="decimal"
                      onChange={(e) => { const n = Number(e.target.value.replace(",", ".")); if (Number.isFinite(n) && n > 0 && n <= MAX_QTY) setQty(l.item.id, Math.round(n * 1000) / 1000); }}
                      onFocus={(e) => e.target.select()}
                      className="h-touch w-14 bg-transparent text-center text-[16px] font-bold tnum text-ink focus:outline-none" />
                    <IconButton icon={Plus} label={`One more ${l.item.name}`} onClick={() => setQty(l.item.id, Math.min(MAX_QTY, l.qty + 1))} />
                  </div>
                  <IconButton icon={Trash2} label={`Remove ${l.item.name}`} onClick={() => remove(l.item.id)} />
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      <div className="flex items-baseline justify-between px-5 py-4">
        <span className="font-semibold text-ink">Total</span>
        <Money value={cartTotal(cart)} className="num text-[26px] font-extrabold text-ink" />
      </div>
    </section>
  );
}
