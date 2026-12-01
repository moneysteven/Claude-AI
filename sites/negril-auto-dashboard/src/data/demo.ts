// In-browser demo backend: SAMPLE DATA ONLY, never sent anywhere. Used for the private preview and for automated tests.
// It mirrors the live RPC rules (stock only moves through sales/adjust/receive, idempotent client_id, sequential receipts, PIN lockout).
import type { TablesInsert, TablesUpdate } from '../lib/database.types'
import type { AuditEntry, CashSession, Customer, Dept, LiveEvent, Part, Payment, Quote, Reservation, Role, Sale, SaleItem, SalePayload, Settings, SiteEvent,
  Staff, StaffProfile, StockMovement, Vehicle } from '../lib/types'
import { round2, startOfDayJM, uuid } from '../lib/format'
import { type Api, normaliseSale } from './api'

const now = () => new Date().toISOString()
const minsAgo = (m: number) => new Date(Date.now() - m * 60000).toISOString()
const fail = (code: string, msg: string) => { throw new Error(`${code}: ${msg}`) }
const offline = () => typeof navigator !== 'undefined' && !navigator.onLine

export interface DemoControls { setRole(r: Role): void; role(): Role; simulateWebsiteQuote(): void; simulateSiteVisit(): void
  injectQuote(q: { name: string; phone: string; make_model: string; year?: number | null; part: string; pref?: 'call' | 'whatsapp' | 'email' }): void }

export function createDemoApi(): Api & { demo: DemoControls } {
  let signedIn = /[?&]autologin\b/.test(location.search), role: Role = 'owner', pinHash: string | null = '1234', pinFails = 0, pinLockedUntil = 0
  const me: Staff = { id: 'demo-staff-owner', name: 'Demo Owner', email: 'demo@negrilauto.test', role: 'owner', active: true, created_at: minsAgo(60 * 24 * 30), updated_at: now() }
  const listeners = new Set<(e: LiveEvent) => void>()
  const emit = (table: LiveEvent['table'], type: LiveEvent['type'], row: object) => setTimeout(() => listeners.forEach(l => l({ table, type, row: row as Record<string, unknown> })), 30)
  const audit: AuditEntry[] = []
  let auditId = 1
  const log = (action: string, table: string, record: string | null, nw: unknown = null, old: unknown = null) =>
    audit.unshift({ id: auditId++, action, table_name: table, record_id: record, actor_id: me.id, new_data: nw as never, old_data: old as never, created_at: now() })

  const settings: Settings = { id: 1, business_name: 'Negril Auto', legal_name: 'Negril Auto Sales & Rentals Ltd.', address_line: 'Bay Road', town: 'Little London', parish: 'Westmoreland',
    country: 'Jamaica', phone: '(876) 955-7861', email: 'info@negrilauto.com', whatsapp: null, currency: 'JMD', timezone: 'America/Jamaica',
    hours: { mon: { open: '09:00', close: '17:00' }, tue: { open: '09:00', close: '17:00' }, wed: { open: '09:00', close: '17:00' }, thu: { open: '09:00', close: '17:00' },
      fri: { open: '09:00', close: '17:00' }, sat: { open: '09:00', close: '17:00' }, sun: null },
    gct_registered: null, gct_rate: null, prices_include_gct: null, receipt_footer: null, cashier_max_discount_pct: 10, online_reserve_enabled: false, sample_data_enabled: true, updated_at: now() }

  const P = (name: string, department: Dept, sell_price: number | null, stock_qty: number, extra: Partial<Part> = {}): Part => ({
    id: uuid(), sku: null, barcode: null, name, department, description: null, fits: [], photos: [], sell_price, stock_qty, reorder_level: 2, bin_location: null,
    show_on_website: true, price_on_website: false, active: true, is_sample: true, created_at: minsAgo(60 * 24 * 10), updated_at: now(), ...extra })
  const parts: Part[] = [
    P('4HL1 Alternator', 'Electrical', 28500, 2, { sku: 'SAMPLE-ALT-4HL1', fits: ['Isuzu 4HL1'], description: 'Sample listing', created_at: minsAgo(60 * 5) }),
    P('Hino Ranger Gearbox', 'Drivetrain', null, 1, { sku: 'SAMPLE-GBX-J05D', fits: ['Hino Ranger J05D', 'J07E'], description: 'Sample listing. Ask for price.', created_at: minsAgo(60 * 4) }),
    P('Hino Ranger Power Steering Pump', 'Steering & Suspension', 19800, 3, { sku: 'SAMPLE-PSP-HINO', fits: ['Hino Ranger'], created_at: minsAgo(60 * 3) }),
    P('Brake Pads (front)', 'Brakes', 6500, 14, { sku: 'SAMPLE-BRK-01', fits: ['Toyota Hiace'], bin_location: 'A3' }),
    P('Engine Oil 5W-30 (4 L)', 'Oils & Fluids', 7200, 22, { sku: 'SAMPLE-OIL-530', bin_location: 'C1' }),
    P('Oil Filter', 'Oils & Fluids', 1800, 1, { sku: 'SAMPLE-FLT-01', fits: ['Toyota Hiace', 'Toyota Wish'], reorder_level: 5 }),
    P('Seat Covers (set)', 'Accessories', 9500, 6, { sku: 'SAMPLE-ACC-SEAT' }),
    P('Headlight Bulb H4', 'Lighting', 2400, 0, { sku: 'SAMPLE-LGT-H4', reorder_level: 4 }),
    P('Shock Absorber (front)', 'Steering & Suspension', 14500, 4, { sku: 'SAMPLE-SUS-01', fits: ['Toyota Hiace'] }),
    P('Car Battery 12V', 'Electrical', 21000, 5, { sku: 'SAMPLE-BAT-12' }),
  ]
  const costs: Record<string, number | null> = Object.fromEntries(parts.map(p => [p.id, p.sell_price ? round2(p.sell_price * 0.62) : null]))
  const customers: Customer[] = [
    { id: uuid(), name: 'Marlon (sample)', phone: '876-555-0101', email: null, notes: null, is_sample: true, first_seen: minsAgo(60 * 24 * 20), last_seen: minsAgo(60 * 2), created_at: minsAgo(60 * 24 * 20), updated_at: now() },
    { id: uuid(), name: 'Tanya (sample)', phone: '876-555-0102', email: null, notes: 'Prefers WhatsApp', is_sample: true, first_seen: minsAgo(60 * 24 * 9), last_seen: minsAgo(60 * 26), created_at: minsAgo(60 * 24 * 9), updated_at: now() },
  ]
  const vehicles: Vehicle[] = [
    { id: uuid(), customer_id: customers[0].id, make: 'Toyota', model: 'Hiace', year: 2015, engine: null, plate: null, notes: null, created_at: minsAgo(9000), updated_at: now() },
    { id: uuid(), customer_id: customers[1].id, make: 'Isuzu', model: 'Elf', year: 2012, engine: '4HL1', plate: null, notes: null, created_at: minsAgo(9000), updated_at: now() },
  ]
  const Q = (name: string, phone: string, make_model: string, year: number | null, part: string, status: Quote['status'], mins: number, extra: Partial<Quote> = {}): Quote => ({
    id: uuid(), customer_name: name, phone, email: null, make_model, year, part_requested: part, status, preferred_contact: 'call', source: 'website', photo_path: null,
    quoted_amount: null, quoted_at: null, assigned_to: null, customer_id: null, notes: null, lost_reason: null, closed_at: null, is_sample: true,
    created_at: minsAgo(mins), status_changed_at: minsAgo(mins), updated_at: minsAgo(mins), ...extra })
  const quotes: Quote[] = [
    Q('Marlon (sample)', '876-555-0101', 'Toyota Hiace', 2015, 'Alternator', 'new', 3, { customer_id: customers[0].id }),
    Q('Kemar (sample)', '876-555-0103', 'Honda Fit', 2010, 'Front shocks', 'new', 95),
    Q('Tanya (sample)', '876-555-0102', 'Isuzu Elf', 2012, '4HL1 alternator', 'pricing', 300, { customer_id: customers[1].id, preferred_contact: 'whatsapp' }),
    Q('Andre (sample)', '876-555-0104', 'Toyota Wish', 2016, 'Seat covers', 'quoted', 60 * 26, { quoted_amount: 9500, quoted_at: minsAgo(60 * 25) }),
    Q('Shanice (sample)', '876-555-0105', 'Nissan AD Wagon', 2014, 'Headlight assembly', 'won', 60 * 50),
    Q('Ricardo (sample)', '876-555-0106', 'Mitsubishi Lancer', 2008, 'Gearbox', 'lost', 60 * 70, { lost_reason: 'Bought elsewhere' }),
  ]
  const sales: Sale[] = [], items: SaleItem[] = [], payments: Payment[] = [], itemCosts: Record<string, number | null> = {}
  const moves: StockMovement[] = []
  let moveId = 1, receiptNo = 1000
  const reservations: Reservation[] = []
  const events: SiteEvent[] = []
  let evId = 1
  const drawers: CashSession[] = []
  const staffList: Staff[] = [me, { id: 'demo-staff-cashier', name: 'Sample Cashier', email: 'cashier@negrilauto.test', role: 'cashier', active: true, created_at: minsAgo(9000), updated_at: now() }]

  function recordSale(p: SalePayload, soldAt: string, sample: boolean) {
    const existing = sales.find(s => s.client_id === p.p_client_id)
    if (existing) return { sale_id: existing.id, receipt_no: existing.receipt_no, subtotal: existing.subtotal, discount: existing.discount, gct: existing.gct, total: existing.total, change_given: 0, duplicate: true }
    if (!p.p_items.length) fail('EMPTY_SALE', 'Add at least one item.')
    const lines = p.p_items.map(it => {
      const part = it.part_id ? parts.find(x => x.id === it.part_id) : null
      if (it.part_id && !part) fail('PART_NOT_FOUND', 'That part no longer exists.')
      const price = it.unit_price ?? part?.sell_price ?? null
      if (price === null || price === undefined) fail('PRICE_REQUIRED', `Enter a price for ${part?.name || it.description || 'this item'}.`)
      if (!(it.qty > 0)) fail('INVALID_QTY', 'Quantity must be more than 0.')
      return { part, it, price: Number(price), lineTotal: round2(Number(price) * it.qty - (it.line_discount || 0)) }
    })
    const subtotal = round2(lines.reduce((a, l) => a + l.lineTotal, 0)), discount = round2(p.p_discount || 0)
    const rate = settings.gct_registered && settings.gct_rate ? Number(settings.gct_rate) : 0
    const base = round2(subtotal - discount)
    const gct = rate ? (settings.prices_include_gct ? round2(base - base / (1 + rate / 100)) : round2(base * rate / 100)) : 0
    const total = rate && !settings.prices_include_gct ? round2(base + gct) : base
    const paid = round2((p.p_payments || []).reduce((a, x) => a + x.amount, 0))
    if (paid + 0.001 < total) fail('UNDERPAID', `Payments (${paid}) are less than the total (${total}).`)
    const tendered = round2((p.p_payments || []).reduce((a, x) => a + (x.method === 'cash' ? (x.tendered ?? x.amount) : x.amount), 0))
    const change = round2(Math.max(0, tendered - total))
    const id = uuid(); receiptNo += 1
    const methods = new Set((p.p_payments || []).map(x => x.method))
    const sale: Sale = { id, client_id: p.p_client_id, receipt_no: receiptNo, staff_id: me.id, customer_id: p.p_customer_id ?? null, channel: p.p_channel || 'counter',
      subtotal, discount, gct, gct_rate: rate || null, total, payment_method: methods.size > 1 ? 'mixed' : ([...methods][0] || 'cash'), status: 'paid', note: p.p_note ?? null,
      quote_id: p.p_quote_id ?? null, reservation_id: null, sold_at: soldAt, is_sample: sample, void_reason: null, voided_at: null, voided_by: null, created_at: soldAt, updated_at: soldAt }
    sales.unshift(sale)
    for (const l of lines) {
      const si: SaleItem = { id: uuid(), sale_id: id, part_id: l.part?.id ?? null, description: l.part?.name ?? l.it.description ?? 'Item', sku: l.part?.sku ?? null, qty: l.it.qty,
        unit_price: l.price, line_discount: l.it.line_discount || 0, line_total: l.lineTotal, refunded_qty: 0, created_at: soldAt }
      items.push(si); itemCosts[si.id] = l.part ? costs[l.part.id] ?? null : null
      if (l.part) { l.part.stock_qty -= l.it.qty; moves.unshift({ id: moveId++, part_id: l.part.id, qty_change: -l.it.qty, qty_after: l.part.stock_qty, reason: 'sale', sale_id: id,
        sale_item_id: si.id, staff_id: me.id, note: null, unit_cost: null, purchase_order_item_id: null, refund_id: null, created_at: soldAt }); emit('parts', 'UPDATE', l.part) }
    }
    for (const x of p.p_payments || []) payments.push({ id: uuid(), sale_id: id, method: x.method, amount: x.method === 'cash' ? round2(x.amount) : x.amount, tendered: x.tendered ?? null,
      change_given: x.method === 'cash' ? change : 0, reference: x.reference ?? null, received_by: me.id, cash_drawer_session_id: drawers.find(d => !d.closed_at)?.id ?? null, created_at: soldAt })
    if (p.p_quote_id) { const q = quotes.find(x => x.id === p.p_quote_id); if (q) { q.status = 'won'; q.closed_at = soldAt; q.status_changed_at = soldAt; emit('quotes', 'UPDATE', q) } }
    log('sale_completed', 'sales', id, { receipt_no: receiptNo, total })
    emit('sales', 'INSERT', sale)
    return { sale_id: id, receipt_no: receiptNo, subtotal, discount, gct, total, change_given: change }
  }
  // sample sales history so the charts and reports have something to show (all flagged sample)
  const seed = [[0, 9.5, 0, 2, 'cash'], [0, 11.2, 4, 1, 'card_terminal'], [0, 13.6, 9, 1, 'lynk'], [1, 10.1, 3, 2, 'cash'], [1, 15.4, 6, 1, 'bank_transfer'], [2, 12.3, 1, 1, 'cash'],
    [3, 9.8, 4, 3, 'cash'], [4, 14.1, 9, 1, 'card_terminal'], [6, 10.6, 2, 1, 'cash'], [8, 16.2, 0, 1, 'lynk'], [11, 11.9, 3, 2, 'cash']] as const
  for (const [day, hour, pi, qty, method] of seed) {
    const d = new Date(startOfDayJM().getTime() - day * 86400000 + hour * 3600000)
    if (d.getTime() > Date.now()) continue
    const part = parts[pi]; part.stock_qty += qty
    const total = (part.sell_price || 0) * qty
    try { recordSale({ p_client_id: uuid(), p_items: [{ part_id: part.id, qty }], p_payments: [{ method, amount: total, tendered: total }] }, d.toISOString(), true) } catch { /* skip */ }
  }
  for (let i = 0; i < 40; i++) events.push({ id: evId++, event_type: i % 5 === 0 ? 'search' : i % 7 === 0 ? 'call_tapped' : i % 11 === 0 ? 'directions_tapped' : 'page_view',
    session_id: `sample-${i % 17}`, search_term: i % 5 === 0 ? ['alternator', 'seat covers', 'brake pads', 'gearbox', 'alternator', 'shocks'][i % 6] : null, part_id: null, department: null, path: '/', created_at: minsAgo(i * 13) })

  const api: Api & { demo: DemoControls } = {
    mode: 'demo',
    async currentEmail() { return signedIn ? me.email : null },
    onAuthChange() { return () => {} },
    async signIn(email, password) { if (!email || !password) fail('INVALID', 'Enter your email and password.'); signedIn = true; me.email = email.trim().toLowerCase() },
    async signUp() { return { needsConfirmation: false } },
    async signOut() { signedIn = false },
    async resetPassword() {},
    async profile(): Promise<StaffProfile | null> { return signedIn ? { id: me.id, name: me.name, role, email: me.email, active: true, has_pin: !!pinHash } : null },
    async setPin(pin) { if (!/^\d{4,6}$/.test(pin)) fail('INVALID_PIN', 'Use 4 to 6 digits.'); pinHash = pin; pinFails = 0 },
    async verifyPin(pin) {
      if (Date.now() < pinLockedUntil) fail('PIN_LOCKED', `Too many wrong tries. Try again in ${Math.ceil((pinLockedUntil - Date.now()) / 60000)} min.`)
      if (pin !== pinHash) { pinFails++; if (pinFails >= 5) { pinLockedUntil = Date.now() + 5 * 60000; pinFails = 0; fail('PIN_LOCKED', 'Too many wrong tries. Locked for 5 minutes.') } fail('PIN_WRONG', `Wrong PIN. ${5 - pinFails} tries left.`) }
      pinFails = 0
    },
    async updateMyName(name) { me.name = name },

    async settings() { return { ...settings } },
    async saveSettings(patch) { if (role !== 'owner') fail('FORBIDDEN', 'Only the owner can change settings.'); Object.assign(settings, patch, { updated_at: now() }); log('settings_updated', 'settings', '1', patch); return { ...settings } },

    async parts() { return parts.map(p => ({ ...p })) },
    async partCosts() { return role === 'owner' || role === 'manager' ? { ...costs } : null },
    async createPart(p) {
      if (role === 'cashier') fail('FORBIDDEN', 'Cashiers cannot add parts.')
      const part = P(p.name, p.department, p.sell_price ?? null, 0, { ...(p as Partial<Part>), stock_qty: 0, id: uuid(), is_sample: true, created_at: now() })
      parts.unshift(part); log('part_created', 'parts', part.id, part); emit('parts', 'INSERT', part); return { ...part }
    },
    async updatePart(id, patch: TablesUpdate<'parts'>) {
      if (role === 'cashier') fail('FORBIDDEN', 'Cashiers cannot edit parts.')
      if ('stock_qty' in patch) fail('STOCK_LOCKED', 'Change stock with Adjust or Receive.')
      const p = parts.find(x => x.id === id) || fail('NOT_FOUND', 'Part not found.')
      const old = { ...p }; Object.assign(p, patch, { updated_at: now() })
      if ('sell_price' in patch && patch.sell_price !== old.sell_price) log('price_changed', 'parts', id, { sell_price: patch.sell_price }, { sell_price: old.sell_price })
      else log('part_updated', 'parts', id, patch); emit('parts', 'UPDATE', p); return { ...p }
    },
    async setCost(partId, cost) { if (role !== 'owner' && role !== 'manager') fail('FORBIDDEN', 'Not allowed.'); log('cost_changed', 'part_costs', partId, { cost_price: cost }, { cost_price: costs[partId] }); costs[partId] = cost },
    async adjustStock(partId, o) {
      const p = parts.find(x => x.id === partId) || fail('NOT_FOUND', 'Part not found.')
      const delta = o.newQty !== undefined ? o.newQty - p.stock_qty : (o.delta || 0)
      if (!delta) return
      p.stock_qty += delta; moves.unshift({ id: moveId++, part_id: partId, qty_change: delta, qty_after: p.stock_qty, reason: o.reason, note: o.note ?? null, staff_id: me.id,
        sale_id: null, sale_item_id: null, unit_cost: null, purchase_order_item_id: null, refund_id: null, created_at: now() })
      log('stock_adjusted', 'parts', partId, { delta, reason: o.reason }); emit('parts', 'UPDATE', p)
    },
    async receiveStock(partId, qty, o = {}) {
      const p = parts.find(x => x.id === partId) || fail('NOT_FOUND', 'Part not found.')
      if (!(qty > 0)) fail('INVALID_QTY', 'Quantity must be more than 0.')
      p.stock_qty += qty; if (o.updateCost && o.unitCost !== undefined) costs[partId] = o.unitCost
      moves.unshift({ id: moveId++, part_id: partId, qty_change: qty, qty_after: p.stock_qty, reason: 'purchase_received', note: o.note ?? null, staff_id: me.id, sale_id: null,
        sale_item_id: null, unit_cost: o.unitCost ?? null, purchase_order_item_id: null, refund_id: null, created_at: now() })
      log('stock_received', 'parts', partId, { qty }); emit('parts', 'UPDATE', p)
    },
    async stockMovements(partId) { return moves.filter(m => m.part_id === partId) },
    async uploadPartPhoto(_partId, file) { return URL.createObjectURL(file) },
    partPhotoUrl(path) { return path },

    async quotes() { return quotes.map(q => ({ ...q })) },
    async createQuote(q) { const n: Quote = { ...Q(q.customer_name, q.phone, q.make_model, q.year ?? null, q.part_requested, q.status || 'new', 0), ...(q as Partial<Quote>), id: uuid(), is_sample: true };
      quotes.unshift(n); emit('quotes', 'INSERT', n); return { ...n } },
    async updateQuote(id, patch) {
      const q = quotes.find(x => x.id === id) || fail('NOT_FOUND', 'Quote not found.')
      if (patch.status && patch.status !== q.status) { patch.status_changed_at = now(); if (patch.status === 'won' || patch.status === 'lost') patch.closed_at = now() }
      Object.assign(q, patch, { updated_at: now() }); emit('quotes', 'UPDATE', q); return { ...q }
    },
    async quotePhotoUrl() { return null },

    async completeSale(p) {
      await new Promise(r => setTimeout(r, 120))
      if (offline()) throw new TypeError('Failed to fetch')
      if (role === 'parts_clerk') fail('FORBIDDEN', 'Parts clerks cannot sell.')
      return normaliseSale(recordSale(p, p.p_sold_at || now(), true))
    },
    async voidSale(id, reason) {
      if (role !== 'owner' && role !== 'manager') fail('FORBIDDEN', 'Only the owner or a manager can void.')
      const s = sales.find(x => x.id === id) || fail('NOT_FOUND', 'Sale not found.'); if (s.status === 'void') fail('ALREADY_VOID', 'Already voided.')
      s.status = 'void'; s.void_reason = reason; s.voided_at = now(); s.voided_by = me.id
      for (const it of items.filter(i => i.sale_id === id && i.part_id)) { const part = parts.find(x => x.id === it.part_id); if (part) { part.stock_qty += it.qty; emit('parts', 'UPDATE', part) } }
      log('sale_voided', 'sales', id, { reason }); emit('sales', 'UPDATE', s)
    },
    async refundSale(_c, id, reason) { if (role !== 'owner' && role !== 'manager') fail('FORBIDDEN', 'Only the owner or a manager can refund.'); const s = sales.find(x => x.id === id) || fail('NOT_FOUND', 'Sale not found.'); s.status = 'refunded'; log('sale_refunded', 'sales', id, { reason }); emit('sales', 'UPDATE', s) },
    async sales(from, to) { return sales.filter(s => s.sold_at >= from && s.sold_at < to).map(s => ({ ...s })) },
    async saleItems(ids) { const set = new Set(ids); return items.filter(i => set.has(i.sale_id)).map(i => ({ ...i })) },
    async saleItemCosts(ids) { return role === 'owner' || role === 'manager' ? Object.fromEntries(ids.map(i => [i, itemCosts[i] ?? null])) : null },
    async payments(from, to) { return payments.filter(p => p.created_at >= from && p.created_at < to) },
    async reservations(from) { return reservations.filter(r => r.created_at >= from) },

    async customers() { return customers.map(c => ({ ...c })) },
    async customerDetail(id) {
      const c = customers.find(x => x.id === id) || fail('NOT_FOUND', 'Customer not found.')
      return { customer: { ...c }, vehicles: vehicles.filter(v => v.customer_id === id), quotes: quotes.filter(q => q.customer_id === id || q.phone === c.phone), sales: sales.filter(s => s.customer_id === id) }
    },
    async saveCustomer(id, patch: TablesInsert<'customers'>) {
      if (id) { const c = customers.find(x => x.id === id) || fail('NOT_FOUND', 'Customer not found.'); Object.assign(c, patch, { updated_at: now() }); return { ...c } }
      if (patch.phone && customers.some(c => c.phone === patch.phone)) fail('DUPLICATE_PHONE', 'A customer with that phone already exists.')
      const c: Customer = { id: uuid(), name: patch.name ?? null, phone: patch.phone ?? null, email: patch.email ?? null, notes: patch.notes ?? null, is_sample: true, first_seen: now(), last_seen: now(), created_at: now(), updated_at: now() }
      customers.unshift(c); return { ...c }
    },
    async addVehicle(v) { const n: Vehicle = { id: uuid(), customer_id: v.customer_id, make: v.make, model: v.model ?? null, year: v.year ?? null, engine: v.engine ?? null, plate: v.plate ?? null, notes: null, created_at: now(), updated_at: now() }; vehicles.push(n); return n },

    async siteEvents(from, to) { return events.filter(e => e.created_at >= from && (!to || e.created_at < to)) },
    async currentDrawer() { return drawers.find(d => !d.closed_at) ?? null },
    async drawerSessions(from, to) { return drawers.filter(d => d.opened_at >= from && d.opened_at < to) },
    async openDrawer(float) {
      if (drawers.some(d => !d.closed_at)) fail('DRAWER_OPEN', 'A till is already open.')
      drawers.unshift({ id: uuid(), opened_at: now(), opened_by: me.id, opening_float: float, closed_at: null, closed_by: null, counted_cash: null, expected_cash: null, difference: null, notes: null, created_at: now(), updated_at: now() })
    },
    async closeDrawer(counted, notes) {
      const d = drawers.find(x => !x.closed_at) || fail('NO_OPEN_DRAWER', 'No till is open.')
      const cash = payments.filter(p => p.cash_drawer_session_id === d.id && p.method === 'cash').reduce((a, p) => a + p.amount, 0)
      d.expected_cash = round2(d.opening_float + cash); d.counted_cash = counted; d.difference = round2(counted - d.expected_cash); d.closed_at = now(); d.closed_by = me.id; d.notes = notes ?? null
      log('drawer_closed', 'cash_drawer_sessions', d.id, { expected: d.expected_cash, counted, difference: d.difference })
      return { expected_cash: d.expected_cash, counted_cash: counted, difference: d.difference }
    },
    async staff() { return staffList.map(s => ({ ...s })) },
    async addStaff(email, name, r) { if (role !== 'owner') fail('FORBIDDEN', 'Only the owner can add staff.'); staffList.push({ id: uuid(), email, name, role: r, active: true, created_at: now(), updated_at: now() }) },
    async updateStaff(id, patch) { const s = staffList.find(x => x.id === id); if (s) Object.assign(s, patch) },
    async auditLog(limit = 200) { return audit.slice(0, limit) },
    async exportAll() { return { settings: [settings], parts, quotes, customers, vehicles, sales, sale_items: items, payments, stock_movements: moves, audit_log: audit } },
    subscribe(onEvent, onStatus) { listeners.add(onEvent); setTimeout(() => onStatus?.(true), 50); return () => { listeners.delete(onEvent) } },

    demo: {
      setRole(r) { role = r; me.role = r },
      role: () => role,
      simulateWebsiteQuote() {
        const names = ['Marlon', 'Kerry-Ann', 'Devon', 'Shelly', 'Omar'], cars = ['Toyota Hiace 2015', 'Honda Fit 2012', 'Isuzu Elf 2012', 'Nissan Note 2016'], wants = ['alternator', 'seat covers', 'front shocks', 'brake pads']
        const i = Math.floor(Math.random() * 1000), [mm, yr] = cars[i % cars.length].split(/ (?=\d{4}$)/)
        const q = Q(`${names[i % names.length]} (sample)`, '876-555-01' + String(10 + (i % 80)), mm, Number(yr), wants[i % wants.length], 'new', 0)
        quotes.unshift(q); emit('quotes', 'INSERT', q)
        const ev: SiteEvent = { id: evId++, event_type: 'quote_sent', session_id: 'sample-web', part_id: null, department: null, search_term: null, path: '/', created_at: now() }
        events.unshift(ev); emit('site_events', 'INSERT', ev)
      },
      injectQuote(x) {   // used by the recording: what the website form sent arrives exactly as typed
        const q = Q(x.name, x.phone, x.make_model, x.year ?? null, x.part, 'new', 0, { preferred_contact: x.pref || 'call' })
        quotes.unshift(q); emit('quotes', 'INSERT', q)
      },
      simulateSiteVisit() { const ev: SiteEvent = { id: evId++, event_type: 'call_tapped', session_id: 'sample-web-' + evId, part_id: null, department: null, search_term: null, path: '/', created_at: now() }; events.unshift(ev); emit('site_events', 'INSERT', ev) },
    },
  }
  return api
}
