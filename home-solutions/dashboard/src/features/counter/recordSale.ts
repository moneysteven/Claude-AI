import { decrementCatalog, discardQueued, enqueueSale, syncQueue } from "./queue";
import type { CartLine, PaymentPart, ReceiptData, SalePayload } from "./types";
import type { Branch } from "@/lib/branches";

/** RFC 4122 v4; crypto.randomUUID needs a secure context, so fall back to getRandomValues. */
export function newClientId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40; b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export const cartTotal = (cart: CartLine[]) => Math.round(cart.reduce((a, l) => a + l.qty * (l.item.sell_price ?? 0), 0) * 100) / 100;

export interface SaleInput {
  branch: Branch;
  cart: CartLine[];
  payments: PaymentPart[];
  change: number;
  customer: { phone: string; name: string } | null;
  cashier: string | null;
}

export type SaleOutcome =
  | { status: "synced"; receipt: ReceiptData; duplicate: boolean }
  | { status: "queued"; receipt: ReceiptData }
  | { status: "rejected"; message: string };

/**
 * Record a counter sale. The sale is written to the device queue FIRST, then sent; if the network is down
 * it simply stays queued (auto-sync sends it later, exactly once, thanks to its client_id).
 * If the database refuses it while online, nothing was recorded: the sale is taken back off the queue and
 * the reason shown, so staff can fix it there and then.
 */
export async function recordSale(input: SaleInput): Promise<SaleOutcome> {
  const total = Math.round(input.cart.reduce((a, l) => a + l.qty * (l.item.sell_price ?? 0), 0) * 100) / 100;
  const client_id = newClientId();
  const at = new Date().toISOString();
  const payload: SalePayload = {
    client_id,
    branch_id: input.branch.id,
    sold_at: at,
    items: input.cart.map((l) => ({ stock_item_id: l.item.id, quantity: l.qty })),
    discount: 0,
    payments: input.payments.map((p) => ({ method: p.method, amount: p.amount, tendered: p.tendered ?? null, reference: p.reference ?? null })),
    ...(input.customer ? { customer: { phone: input.customer.phone, ...(input.customer.name ? { name: input.customer.name } : {}) } } : {})
  };
  const receipt: ReceiptData = {
    kind: "sale", client_id, branch_id: input.branch.id, branch_name: input.branch.name, branch_address: input.branch.address,
    branch_phones: input.branch.phones, cashier: input.cashier, at,
    lines: input.cart.map((l) => ({ name: l.item.name, sku: l.item.sku, qty: l.qty, unit: l.item.unit, price: l.item.sell_price ?? 0 })),
    total, payments: input.payments, change: input.change,
    customer_name: input.customer?.name || null, customer_phone: input.customer?.phone || null, receipt_no: null
  };

  await enqueueSale(payload, receipt);
  await decrementCatalog(input.branch.id, payload.items).catch(() => undefined);
  if (!navigator.onLine) return { status: "queued", receipt };

  const out = await syncQueue();
  const ok = out.synced.find((s) => s.client_id === client_id);
  if (ok) return { status: "synced", receipt: ok.receipt, duplicate: ok.duplicate };
  const bad = out.failed.find((f) => f.client_id === client_id);
  if (bad) {
    await discardQueued(client_id);
    return { status: "rejected", message: bad.message };
  }
  return { status: "queued", receipt };
}
