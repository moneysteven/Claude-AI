import { Plus, Trash2 } from "lucide-react";
import { Button, IconButton, Input, Select } from "@/components/ui";
import { qtyText, type StockItem } from "../api";

export interface DraftLine { key: number; item: string; description: string; qty: string; cost: string }
let seq = 0;
export const newLine = (): DraftLine => ({ key: ++seq, item: "", description: "", qty: "", cost: "" });

/** Lines for a purchase order (item or free text, quantity, unit cost) or a transfer (item, quantity, available). */
export function LinesEditor({ lines, setLines, items, withCost, freeText, available, unitOf }: {
  lines: DraftLine[]; setLines: (f: (l: DraftLine[]) => DraftLine[]) => void; items: StockItem[];
  withCost?: boolean; freeText?: boolean; available?: (itemId: string) => number | null; unitOf?: (itemId: string) => string;
}) {
  const upd = (key: number, patch: Partial<DraftLine>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  return (
    <div className="grid gap-3">
      {lines.map((l, i) => {
        const avail = l.item && available ? available(l.item) : null;
        return (
          <div key={l.key} className="grid gap-2 rounded-[10px] border border-line p-3">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold text-muted">Line {i + 1}</span>
              <IconButton icon={Trash2} label={`Remove line ${i + 1}`} className="ml-auto" disabled={lines.length === 1}
                onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} />
            </div>
            <Select aria-label={`Item, line ${i + 1}`} value={l.item} onChange={(e) => upd(l.key, { item: e.target.value })}>
              <option value="">{freeText ? "Not a stock item (describe it below)" : "Choose an item…"}</option>
              {items.filter((it) => it.active || it.id === l.item).map((it) => <option key={it.id} value={it.id}>{it.name} · {it.sku}</option>)}
            </Select>
            {freeText && !l.item ? (
              <Input aria-label={`Description, line ${i + 1}`} value={l.description} onChange={(e) => upd(l.key, { description: e.target.value })} placeholder="What you are ordering" maxLength={200} />
            ) : null}
            <div className={withCost ? "grid grid-cols-2 gap-2" : "grid gap-2"}>
              <Input aria-label={`Quantity, line ${i + 1}`} inputMode="decimal" value={l.qty} onChange={(e) => upd(l.key, { qty: e.target.value })}
                placeholder={`Quantity${l.item && unitOf ? ` (${unitOf(l.item)})` : ""}`} className="tnum" />
              {withCost ? <Input aria-label={`Unit cost JMD, line ${i + 1}`} inputMode="decimal" value={l.cost} onChange={(e) => upd(l.key, { cost: e.target.value })} placeholder="Unit cost JMD (optional)" className="tnum" /> : null}
            </div>
            {avail !== null ? <p className="text-[13px] text-muted">Available at the sending branch: <b className="tnum text-ink">{qtyText(avail)}</b></p> : null}
          </div>
        );
      })}
      <Button icon={Plus} size="sm" className="w-fit" onClick={() => setLines((ls) => [...ls, newLine()])}>Add a line</Button>
    </div>
  );
}
