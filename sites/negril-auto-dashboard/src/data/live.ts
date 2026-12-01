import { createClient } from '@supabase/supabase-js'
import type { Database, TablesInsert, TablesUpdate } from '../lib/database.types'
import type { LiveEvent, Role, SalePayload, StockReason } from '../lib/types'
import { uuid } from '../lib/format'
import { type Api, LIVE_TABLES, normaliseProfile, normaliseSale } from './api'

const URL = import.meta.env.VITE_SUPABASE_URL as string
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string   // publishable (anon) key only; never a service key

export function createLiveApi(): Api {
  const sb = createClient<Database>(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'na-auth' } })
  const ok = <T>(r: { data: T | null; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data as T }
  const check = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message) }
  const rpc = async (fn: string, args: Record<string, unknown> = {}) => {
    const clean = Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (sb.rpc as any)(fn, clean)
    if (error) throw new Error(error.message)
    return data as unknown
  }
  const inChunks = async <T>(ids: string[], f: (chunk: string[]) => Promise<T[]>) => {
    const out: T[] = []; for (let i = 0; i < ids.length; i += 200) out.push(...await f(ids.slice(i, i + 200))); return out
  }

  return {
    mode: 'live',
    async currentEmail() { const { data } = await sb.auth.getSession(); return data.session?.user.email ?? null },
    onAuthChange(cb) { const { data } = sb.auth.onAuthStateChange(() => cb()); return () => data.subscription.unsubscribe() },
    async signIn(email, password) { check(await sb.auth.signInWithPassword({ email: email.trim(), password })) },
    async signUp(email, password) {
      const r = await sb.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: location.origin + location.pathname } })
      if (r.error) throw new Error(r.error.message)
      return { needsConfirmation: !r.data.session }
    },
    async signOut() { await sb.auth.signOut() },
    async resetPassword(email) { check(await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + location.pathname })) },
    async profile() { return normaliseProfile(await rpc('my_staff_profile')) },
    async setPin(pin) { await rpc('set_my_pin', { p_pin: pin }) },
    async verifyPin(pin) {
      const r = await rpc('verify_my_pin', { p_pin: pin }) as Record<string, unknown> | boolean | null
      if (r === false || (r && typeof r === 'object' && (r.ok === false || r.valid === false))) {
        const o = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>
        throw new Error(o.locked_until ? `PIN_LOCKED: Too many wrong tries. Try again after ${new Date(String(o.locked_until)).toLocaleTimeString()}.` : `PIN_WRONG: Wrong PIN.${o.attempts_left !== undefined ? ` ${o.attempts_left} tries left.` : ''}`)
      }
    },
    async updateMyName(name) { await rpc('update_my_name', { p_name: name }) },

    async settings() { return ok(await sb.from('settings').select('*').eq('id', 1).single()) },
    async saveSettings(patch) { return ok(await sb.from('settings').update(patch).eq('id', 1).select('*').single()) },

    async parts() { return ok(await sb.from('parts').select('*').order('name')) },
    async partCosts() {
      const r = await sb.from('part_costs').select('part_id,cost_price')
      if (r.error) return null   // not allowed for this role
      return Object.fromEntries(r.data.map(x => [x.part_id, x.cost_price]))
    },
    async createPart(p) { return ok(await sb.from('parts').insert(p).select('*').single()) },
    async updatePart(id, patch: TablesUpdate<'parts'>) {
      const { stock_qty: _ignored, ...safe } = patch   // stock only changes through adjust_stock / receive_stock / sales
      void _ignored
      return ok(await sb.from('parts').update(safe).eq('id', id).select('*').single())
    },
    async setCost(partId, cost) { ok(await sb.from('part_costs').upsert({ part_id: partId, cost_price: cost }, { onConflict: 'part_id' })) },
    async adjustStock(partId, o: { newQty?: number; delta?: number; reason: StockReason; note?: string }) {
      await rpc('adjust_stock', { p_part_id: partId, p_new_qty: o.newQty, p_delta: o.delta, p_reason: o.reason, p_note: o.note || undefined })
    },
    async receiveStock(partId, qty, o = {}) {
      await rpc('receive_stock', { p_part_id: partId, p_qty: qty, p_unit_cost: o.unitCost, p_note: o.note || undefined, p_update_cost: o.updateCost })
    },
    async stockMovements(partId) { return ok(await sb.from('stock_movements').select('*').eq('part_id', partId).order('created_at', { ascending: false }).limit(100)) },
    async uploadPartPhoto(partId, file, ext) {
      const path = `parts/${partId}/${uuid()}.${ext}`
      ok(await sb.storage.from('part-photos').upload(path, file, { upsert: false, contentType: file.type || 'image/jpeg' }))
      return path
    },
    partPhotoUrl(path) { return /^https?:\/\//.test(path) ? path : sb.storage.from('part-photos').getPublicUrl(path).data.publicUrl },

    async quotes() { return ok(await sb.from('quotes').select('*').order('created_at', { ascending: false }).limit(1000)) },
    async createQuote(q) { return ok(await sb.from('quotes').insert(q).select('*').single()) },
    async updateQuote(id, patch) { return ok(await sb.from('quotes').update(patch).eq('id', id).select('*').single()) },
    async quotePhotoUrl(path) { const r = await sb.storage.from('quote-photos').createSignedUrl(path, 3600); return r.error ? null : r.data.signedUrl },

    async completeSale(p: SalePayload) { return normaliseSale(await rpc('complete_sale', p as unknown as Record<string, unknown>)) },
    async voidSale(saleId, reason) { await rpc('void_sale', { p_sale_id: saleId, p_reason: reason }) },
    async refundSale(clientId, saleId, reason, o = {}) {
      await rpc('refund_sale', { p_client_id: clientId, p_sale_id: saleId, p_reason: reason, p_lines: o.lines, p_method: o.method, p_restock: o.restock })
    },
    async sales(from, to) { return ok(await sb.from('sales').select('*').gte('sold_at', from).lt('sold_at', to).order('sold_at', { ascending: false }).limit(5000)) },
    async saleItems(ids) { return ids.length ? inChunks(ids, async c => ok(await sb.from('sale_items').select('*').in('sale_id', c))) : [] },
    async saleItemCosts(ids) {
      if (!ids.length) return {}
      try { const rows = await inChunks<{ sale_item_id: string; unit_cost: number | null }>(ids, async c => ok(await sb.from('sale_item_costs').select('sale_item_id,unit_cost').in('sale_item_id', c))); return Object.fromEntries(rows.map(r => [r.sale_item_id, r.unit_cost])) }
      catch { return null }
    },
    async payments(from, to) { return ok(await sb.from('payments').select('*').gte('created_at', from).lt('created_at', to).limit(5000)) },
    async reservations(from) { return ok(await sb.from('reservations').select('*').gte('created_at', from).order('created_at', { ascending: false }).limit(500)) },

    async customers() { return ok(await sb.from('customers').select('*').order('last_seen', { ascending: false }).limit(2000)) },
    async customerDetail(id) {
      const [c, v, q, s] = await Promise.all([
        sb.from('customers').select('*').eq('id', id).single(), sb.from('vehicles').select('*').eq('customer_id', id),
        sb.from('quotes').select('*').eq('customer_id', id).order('created_at', { ascending: false }), sb.from('sales').select('*').eq('customer_id', id).order('sold_at', { ascending: false })])
      return { customer: ok(c), vehicles: ok(v), quotes: ok(q), sales: ok(s) }
    },
    async saveCustomer(id, patch: TablesInsert<'customers'>) {
      return id ? ok(await sb.from('customers').update(patch).eq('id', id).select('*').single()) : ok(await sb.from('customers').insert(patch).select('*').single())
    },
    async addVehicle(v) { return ok(await sb.from('vehicles').insert(v).select('*').single()) },

    async siteEvents(from, to) {
      let q = sb.from('site_events').select('*').gte('created_at', from).order('created_at', { ascending: false }).limit(10000)
      if (to) q = q.lt('created_at', to)
      return ok(await q)
    },

    async currentDrawer() { return ok(await sb.from('cash_drawer_sessions').select('*').is('closed_at', null).order('opened_at', { ascending: false }).limit(1).maybeSingle()) },
    async drawerSessions(from, to) { return ok(await sb.from('cash_drawer_sessions').select('*').gte('opened_at', from).lt('opened_at', to).order('opened_at', { ascending: false })) },
    async openDrawer(float) { await rpc('open_cash_drawer', { p_opening_float: float }) },
    async closeDrawer(counted, notes) { return (await rpc('close_cash_drawer', { p_counted_cash: counted, p_notes: notes || undefined })) as Record<string, unknown> | null },

    async staff() { return ok(await sb.from('staff').select('*').order('name')) },
    async addStaff(email, name, role: Role) { await rpc('add_staff', { p_email: email.trim().toLowerCase(), p_name: name.trim(), p_role: role }) },
    async updateStaff(id, patch) { ok(await sb.from('staff').update(patch).eq('id', id)) },
    async auditLog(limit = 200) { return ok(await sb.from('audit_log').select('*').order('created_at', { ascending: false }).limit(limit)) },
    async exportAll() {
      const tables = ['settings', 'staff', 'customers', 'vehicles', 'parts', 'part_costs', 'suppliers', 'purchase_orders', 'purchase_order_items', 'quotes', 'reservations',
        'reservation_items', 'sales', 'sale_items', 'sale_item_costs', 'payments', 'refunds', 'refund_items', 'stock_movements', 'expenses', 'cash_drawer_sessions', 'audit_log'] as const
      const out: Record<string, unknown[]> = {}
      for (const t of tables) { const r = await sb.from(t).select('*').limit(50000); out[t] = r.error ? [{ error: r.error.message }] : (r.data as unknown[]) }
      return out
    },

    subscribe(onEvent, onStatus) {
      const ch = sb.channel(`na-live-${uuid()}`)
      for (const t of LIVE_TABLES) {
        ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, p => onEvent({ table: t, type: p.eventType as LiveEvent['type'],
          row: (p.new || {}) as Record<string, unknown>, old: (p.old || {}) as Record<string, unknown> }))
      }
      ch.subscribe(status => onStatus?.(status === 'SUBSCRIBED'))
      return () => { void sb.removeChannel(ch) }
    },
  }
}
