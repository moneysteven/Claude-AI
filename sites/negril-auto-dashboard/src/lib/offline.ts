// Offline sales queue. Each sale keeps the client_id generated when it started, so a retry never creates a duplicate on the server.
import { openDB, type IDBPDatabase } from 'idb'
import type { Part, SalePayload } from './types'
import { errInfo, isNetworkError } from './format'
import type { Api } from '../data/api'

export interface QueuedSale { client_id: string; payload: SalePayload; created_at: string; total: number; attempts: number; last_error?: string; failed?: boolean }

let dbp: Promise<IDBPDatabase> | null = null
const db = () => (dbp ??= openDB('negril-auto-pos', 1, {
  upgrade(d) { d.createObjectStore('queue', { keyPath: 'client_id' }); d.createObjectStore('cache') },
}))

export async function queueSale(q: QueuedSale) { await (await db()).put('queue', q); notify() }
export async function queuedSales(): Promise<QueuedSale[]> { return (await (await db()).getAll('queue')) as QueuedSale[] }
export async function dropQueued(id: string) { await (await db()).delete('queue', id); notify() }
export async function cacheParts(parts: Part[]) { try { await (await db()).put('cache', parts, 'parts') } catch { /* storage full or blocked */ } }
export async function cachedParts(): Promise<Part[] | null> { try { return ((await (await db()).get('cache', 'parts')) as Part[]) ?? null } catch { return null } }

const subs = new Set<() => void>()
export const onQueueChange = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
const notify = () => subs.forEach(f => f())

let flushing = false
/** Send queued sales in order. Stops at the first network error; a sale the server rejects is kept and marked failed for review. */
export async function flushQueue(api: Api): Promise<{ synced: number; failed: number }> {
  if (flushing) return { synced: 0, failed: 0 }
  flushing = true; let synced = 0, failed = 0
  try {
    const items = (await queuedSales()).filter(q => !q.failed).sort((a, b) => a.created_at.localeCompare(b.created_at))
    for (const q of items) {
      try { await api.completeSale(q.payload); await dropQueued(q.client_id); synced++ }
      catch (e) {
        if (isNetworkError(e)) break
        failed++; await queueSale({ ...q, attempts: q.attempts + 1, failed: true, last_error: errInfo(e).message })
      }
    }
  } finally { flushing = false; notify() }
  return { synced, failed }
}
