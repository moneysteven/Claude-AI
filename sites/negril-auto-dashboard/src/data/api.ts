import type { TablesInsert, TablesUpdate } from '../lib/database.types'
import type { AuditEntry, CashSession, Customer, LiveEvent, Part, Payment, Quote, Reservation, Role, Sale, SaleItem, SalePayload, SaleResult, Settings,
  SiteEvent, Staff, StaffProfile, StockMovement, StockReason, Vehicle } from '../lib/types'

export interface CustomerDetail { customer: Customer; vehicles: Vehicle[]; quotes: Quote[]; sales: Sale[] }

/** Everything the dashboard reads or writes goes through this interface (live Supabase, or the in-browser demo). */
export interface Api {
  mode: 'live' | 'demo'
  // auth
  currentEmail(): Promise<string | null>
  onAuthChange(cb: () => void): () => void
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string): Promise<{ needsConfirmation: boolean }>
  signOut(): Promise<void>
  resetPassword(email: string): Promise<void>
  profile(): Promise<StaffProfile | null>
  setPin(pin: string): Promise<void>
  verifyPin(pin: string): Promise<void>
  updateMyName(name: string): Promise<void>
  // settings
  settings(): Promise<Settings>
  saveSettings(patch: TablesUpdate<'settings'>): Promise<Settings>
  // parts and stock
  parts(): Promise<Part[]>
  partCosts(): Promise<Record<string, number | null> | null>
  createPart(p: TablesInsert<'parts'>): Promise<Part>
  updatePart(id: string, patch: TablesUpdate<'parts'>): Promise<Part>
  setCost(partId: string, cost: number | null): Promise<void>
  adjustStock(partId: string, opts: { newQty?: number; delta?: number; reason: StockReason; note?: string }): Promise<void>
  receiveStock(partId: string, qty: number, opts?: { unitCost?: number; note?: string; updateCost?: boolean }): Promise<void>
  stockMovements(partId: string): Promise<StockMovement[]>
  uploadPartPhoto(partId: string, file: Blob, ext: string): Promise<string>
  partPhotoUrl(path: string): string
  // quotes
  quotes(): Promise<Quote[]>
  createQuote(q: TablesInsert<'quotes'>): Promise<Quote>
  updateQuote(id: string, patch: TablesUpdate<'quotes'>): Promise<Quote>
  quotePhotoUrl(path: string): Promise<string | null>
  // sales
  completeSale(p: SalePayload): Promise<SaleResult>
  voidSale(saleId: string, reason: string): Promise<void>
  refundSale(clientId: string, saleId: string, reason: string, opts?: { lines?: { sale_item_id: string; qty: number }[]; method?: string; restock?: boolean }): Promise<void>
  sales(fromIso: string, toIso: string): Promise<Sale[]>
  saleItems(saleIds: string[]): Promise<SaleItem[]>
  saleItemCosts(itemIds: string[]): Promise<Record<string, number | null> | null>
  payments(fromIso: string, toIso: string): Promise<Payment[]>
  reservations(fromIso: string): Promise<Reservation[]>
  // customers
  customers(): Promise<Customer[]>
  customerDetail(id: string): Promise<CustomerDetail>
  saveCustomer(id: string | null, patch: TablesInsert<'customers'>): Promise<Customer>
  addVehicle(v: TablesInsert<'vehicles'>): Promise<Vehicle>
  // website analytics
  siteEvents(fromIso: string, toIso?: string): Promise<SiteEvent[]>
  // cash drawer
  currentDrawer(): Promise<CashSession | null>
  drawerSessions(fromIso: string, toIso: string): Promise<CashSession[]>
  openDrawer(float: number): Promise<void>
  closeDrawer(counted: number, notes?: string): Promise<Record<string, unknown> | null>
  // staff and audit
  staff(): Promise<Staff[]>
  addStaff(email: string, name: string, role: Role): Promise<void>
  updateStaff(id: string, patch: TablesUpdate<'staff'>): Promise<void>
  auditLog(limit?: number): Promise<AuditEntry[]>
  exportAll(): Promise<Record<string, unknown[]>>
  // realtime: quotes, sales, site_events, parts, reservations
  subscribe(onEvent: (e: LiveEvent) => void, onStatus?: (connected: boolean) => void): () => void
}

export const LIVE_TABLES = ['quotes', 'sales', 'site_events', 'parts', 'reservations'] as const

export function normaliseSale(raw: unknown): SaleResult {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const n = (k: string) => (r[k] === null || r[k] === undefined ? null : Number(r[k]))
  return { sale_id: (r.sale_id ?? r.id ?? null) as string | null, receipt_no: n('receipt_no'), subtotal: n('subtotal'), discount: n('discount'), gct: n('gct'),
    total: Number(r.total ?? 0), change_given: Number(r.change_given ?? r.change ?? 0), raw }
}
export function normaliseProfile(raw: unknown): StaffProfile | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!r.id || !r.role) return null
  return { id: String(r.id), name: String(r.name || ''), role: r.role as Role, email: (r.email as string) ?? null, active: r.active !== false, has_pin: !!(r.has_pin ?? r.pin_set) }
}
