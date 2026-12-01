import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { supabase } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";
import type { CounterItem, QueuedSale, SalePayload, ReceiptData, SyncedSale } from "./types";

/**
 * Offline counter queue (DASHBOARD-BRIEF §4 Counter, §8 "Counter sale offline ×2 then reconnect ⇒ both sync once").
 *
 * - Every sale is written to IndexedDB FIRST (store "queue"), with a client_id made on the device, and only
 *   then sent to record_counter_sale. A sale leaves the queue only after the database answered for it.
 * - The database is idempotent on client_id (same id twice ⇒ the first sale is returned with duplicate: true,
 *   no second sale, no second receipt number, no second stock movement), so a retry after a lost reply,
 *   a crash between "sent" and "removed", or two tabs syncing at once can never create a duplicate.
 * - Only one drain runs at a time: a module-level promise per tab plus the Web Locks API across tabs.
 * - A network failure stops the drain (still offline); a validation error parks that sale as "error" so it
 *   does not block the others, and staff can retry or remove it.
 */

type RpcJson = Database["public"]["Functions"]["record_counter_sale"]["Args"]["p_payload"];

interface CounterDB extends DBSchema {
  queue: { key: string; value: QueuedSale; indexes: { by_created: string } };
  synced: { key: string; value: SyncedSale; indexes: { by_synced: string } };
  catalog: { key: string; value: { branch_id: string; at: string; items: CounterItem[] } };
}

const DB_NAME = "hs-counter";
let dbp: Promise<IDBPDatabase<CounterDB>> | null = null;
function db() {
  if (!dbp) {
    dbp = openDB<CounterDB>(DB_NAME, 1, {
      upgrade(d) {
        d.createObjectStore("queue", { keyPath: "client_id" }).createIndex("by_created", "created_at");
        d.createObjectStore("synced", { keyPath: "client_id" }).createIndex("by_synced", "synced_at");
        d.createObjectStore("catalog", { keyPath: "branch_id" });
      }
    });
  }
  return dbp;
}

/* ---------------- change notifications (this tab + other tabs) ---------------- */
type Listener = () => void;
const listeners = new Set<Listener>();
const bc: BroadcastChannel | null = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("hs-counter-queue") : null;
bc?.addEventListener("message", () => listeners.forEach((l) => l()));
function changed() { listeners.forEach((l) => l()); bc?.postMessage("changed"); }
export function subscribeQueue(l: Listener) { listeners.add(l); return () => { listeners.delete(l); }; }

/* ---------------- queue ---------------- */
export async function enqueueSale(payload: SalePayload, receipt: ReceiptData): Promise<QueuedSale> {
  const q: QueuedSale = { client_id: payload.client_id, branch_id: payload.branch_id, created_at: new Date().toISOString(), payload, receipt, status: "pending", attempts: 0, last_error: null };
  await (await db()).put("queue", q);
  changed();
  return q;
}
export async function listQueue(): Promise<QueuedSale[]> {
  return (await db()).getAllFromIndex("queue", "by_created");
}
/** Remove a parked sale on purpose (staff decided it should not be recorded). */
export async function discardQueued(clientId: string) { await (await db()).delete("queue", clientId); changed(); }
export async function retryQueued(clientId: string) {
  const d = await db();
  const q = await d.get("queue", clientId);
  if (q) { await d.put("queue", { ...q, status: "pending", last_error: null }); changed(); }
}
/**
 * Manager only (the database refuses a different price from a sales rep): send a parked sale again at the
 * prices actually charged on the device, for a sale refused because a price changed while it was offline.
 */
export async function retryAtChargedPrice(clientId: string) {
  const d = await db();
  const q = await d.get("queue", clientId);
  if (!q) return;
  const price = new Map<string, number>();
  q.payload.items.forEach((it, k) => { const l = q.receipt.lines[k]; if (l) price.set(it.stock_item_id, l.price); });
  const items = q.payload.items.map((it) => (price.has(it.stock_item_id) ? { ...it, unit_price: price.get(it.stock_item_id)! } : it));
  await d.put("queue", { ...q, payload: { ...q.payload, items }, status: "pending", last_error: null });
  changed();
}
export async function listSynced(limit = 30): Promise<SyncedSale[]> {
  const all = await (await db()).getAllFromIndex("synced", "by_synced");
  return all.reverse().slice(0, limit);
}
export async function getSynced(clientId: string) { return (await db()).get("synced", clientId); }

/* ---------------- catalogue cache (search works offline) ---------------- */
export async function saveCatalog(branchId: string, items: CounterItem[]) {
  try { await (await db()).put("catalog", { branch_id: branchId, at: new Date().toISOString(), items }); } catch { /* quota / private mode */ }
}
export async function loadCatalog(branchId: string) {
  try { return (await (await db()).get("catalog", branchId)) ?? null; } catch { return null; }
}
/** Keep the cached quantities honest while offline: take sold quantities off the cached catalogue. */
export async function decrementCatalog(branchId: string, items: { stock_item_id: string; quantity: number }[]) {
  const c = await loadCatalog(branchId);
  if (!c) return;
  const by = new Map(items.map((i) => [i.stock_item_id, i.quantity]));
  await saveCatalog(branchId, c.items.map((it) => (by.has(it.id) ? { ...it, qty: (it.qty ?? 0) - by.get(it.id)! } : it)));
}

/* ---------------- sync ---------------- */
export interface SyncOutcome { synced: SyncedSale[]; failed: { client_id: string; message: string }[]; offline: boolean }

interface RpcError { message: string; code?: string }
/** fetch failed (no network / DNS / CORS on a captive portal) ⇒ retry later; anything with a SQLSTATE is a real answer. */
export function isNetworkError(e: RpcError | null | undefined) {
  if (!e) return false;
  if (e.code && /^[0-9A-Z]{5}$/.test(e.code)) return false;
  return /fetch|network|load failed|timed? ?out|offline|ECONN|abort/i.test(e.message ?? "") || !e.code;
}
/** Expired session or JWT problems: keep the sale, try again once the user is signed in again. */
const isAuthError = (e: RpcError) => /JWT|PGRST30\d|401|not authenticated/i.test(`${e.code ?? ""} ${e.message}`);

let running: Promise<SyncOutcome> | null = null;
let again = false;

async function drain(): Promise<SyncOutcome> {
  const out: SyncOutcome = { synced: [], failed: [], offline: false };
  const d = await db();
  const pending = (await d.getAllFromIndex("queue", "by_created")).filter((q) => q.status === "pending");
  for (const q of pending) {
    // Re-read: another tab may have synced it while we were busy (it is then gone).
    const cur = await d.get("queue", q.client_id);
    if (!cur || cur.status !== "pending") continue;
    let res: { data: unknown; error: RpcError | null };
    try {
      res = await supabase.rpc("record_counter_sale", { p_payload: cur.payload as unknown as RpcJson });
    } catch (err) {
      res = { data: null, error: { message: String((err as Error)?.message ?? err) } };
    }
    if (res.error) {
      if (isNetworkError(res.error) || isAuthError(res.error)) { out.offline = isNetworkError(res.error); break; }
      await d.put("queue", { ...cur, status: "error", attempts: cur.attempts + 1, last_error: res.error.message });
      out.failed.push({ client_id: cur.client_id, message: res.error.message });
      changed();
      continue;
    }
    const r = res.data as { sale_id: string; receipt_no: number; duplicate: boolean };
    const done: SyncedSale = {
      client_id: cur.client_id, sale_id: r.sale_id, receipt_no: Number(r.receipt_no), duplicate: Boolean(r.duplicate),
      synced_at: new Date().toISOString(), receipt: { ...cur.receipt, receipt_no: Number(r.receipt_no) }
    };
    // One transaction: the sale leaves the queue and lands in "synced" together.
    const tx = d.transaction(["queue", "synced"], "readwrite");
    await Promise.all([tx.objectStore("queue").delete(cur.client_id), tx.objectStore("synced").put(done), tx.done]);
    out.synced.push(done);
    changed();
  }
  // keep the device's receipt history small
  const keys = await d.getAllKeysFromIndex("synced", "by_synced");
  if (keys.length > 60) { const tx = d.transaction("synced", "readwrite"); await Promise.all([...keys.slice(0, keys.length - 60).map((k) => tx.store.delete(k)), tx.done]); }
  return out;
}

/**
 * Send every waiting sale once. Safe to call as often as you like (on load, on "online", after each sale,
 * from a timer): concurrent calls share one run, and other tabs wait for the cross-tab lock.
 */
export function syncQueue(): Promise<SyncOutcome> {
  if (running) { again = true; return running; }
  const run = async (): Promise<SyncOutcome> => {
    const total: SyncOutcome = { synced: [], failed: [], offline: false };
    do {
      again = false;
      const locks = typeof navigator !== "undefined" ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
      const o = locks ? await locks.request("hs-counter-sync", () => drain()) : await drain();
      total.synced.push(...o.synced); total.failed.push(...o.failed); total.offline = o.offline;
      if (o.offline) break;
    } while (again);
    return total;
  };
  running = run().finally(() => { running = null; });
  return running;
}
