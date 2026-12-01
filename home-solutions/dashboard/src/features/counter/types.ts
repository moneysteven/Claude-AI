import type { Enum } from "@/lib/database.types";

export type PayMethod = Exclude<Enum<"payment_method">, "cheque">;
export type StockCategory = Enum<"stock_category">;

export const METHOD_LABEL: Record<Enum<"payment_method">, string> = {
  cash: "Cash", card_terminal: "Card terminal", bank_transfer: "Bank transfer", lynk: "Lynk", cheque: "Cheque"
};
export const CATEGORY_LABEL: Record<StockCategory, string> = {
  tiles: "Tiles", bathroom_fixtures: "Bathroom fixtures", kitchen_supplies: "Kitchen supplies", hardware: "Hardware", glass: "Glass", profiles: "Profiles"
};

/** A counter stock item with the quantity at the selling branch (null = never stocked there). */
export interface CounterItem {
  id: string;
  sku: string;
  barcode: string | null;
  name: string;
  category: StockCategory;
  unit: string;
  sell_price: number | null;
  qty: number | null;
  is_sample: boolean;
}

export interface CartLine { item: CounterItem; qty: number }

export interface PaymentPart { method: PayMethod; amount: number; tendered?: number | null; reference?: string | null }

/** The exact JSON sent to record_counter_sale. client_id makes it idempotent. */
export interface SalePayload {
  client_id: string;
  branch_id: string;
  sold_at: string;
  customer?: { phone: string; name?: string };
  /** unit_price is only sent when a manager records a parked offline sale at the price actually charged. */
  items: { stock_item_id: string; quantity: number; unit_price?: number }[];
  discount: number;
  payments: PaymentPart[];
  notes?: string | null;
}

/** What the receipt needs, kept with the queued sale so an offline receipt can be printed. */
export interface ReceiptData {
  kind: "sale" | "payment";
  client_id: string;
  branch_id: string;
  branch_name: string;
  branch_address: string;
  branch_phones: string[];
  cashier: string | null;
  at: string;
  lines: { name: string; sku: string; qty: number; unit: string; price: number }[];
  total: number;
  payments: PaymentPart[];
  change: number;
  customer_name?: string | null;
  customer_phone?: string | null;
  /** null until the database assigned it (offline sale still waiting). */
  receipt_no: number | null;
  /** deposit / balance receipts */
  against?: { label: string; kind: "deposit" | "balance"; balance_after: number | null } | null;
}

export type QueueStatus = "pending" | "error";

export interface QueuedSale {
  client_id: string;
  branch_id: string;
  created_at: string;
  payload: SalePayload;
  receipt: ReceiptData;
  status: QueueStatus;
  attempts: number;
  last_error?: string | null;
}

export interface SyncedSale { client_id: string; receipt_no: number; sale_id: string; duplicate: boolean; synced_at: string; receipt: ReceiptData }

/** "each" for the plain unit, otherwise "per box", "per m²"… */
export const unitText = (unit: string) => (!unit || unit === "each" ? "each" : `per ${unit}`);

/** The database refused a sale because the cart's prices no longer match the current prices. */
export const isPriceMismatch = (message: string | null | undefined) => /must add up to the total/i.test(message ?? "");
