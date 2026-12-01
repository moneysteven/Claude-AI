import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { api } from '../data'
import { useApp } from '../lib/store'
import { navigate, useRoute } from '../lib/router'
import { cacheParts, cachedParts, dropQueued, flushQueue, queueSale } from '../lib/offline'
import { downloadReceipt, printReceipt, receiptHtml, receiptText, type ReceiptData } from '../lib/receipt'
import { errInfo, fmtDateTime, intlDigits, isNetworkError, jmd, PAY_LABEL, round2, uuid, waHref } from '../lib/format'
import { DEPTS, type CartLine, type CashSession, type Customer, type Dept, type Part, type PaymentInput, type SalePayload } from '../lib/types'
import { EASE, Empty, PageHeader, Sheet, Skeleton, StockBadge, Tacho } from '../components/ui'
import { IDownload, IMinus, IPlus, IPrinter, ISearch, IWhatsApp, IX } from '../components/icons'

type Method = PaymentInput['method']
const METHODS: Method[] = ['cash', 'card_terminal', 'bank_transfer', 'lynk']
const lineTotal = (l: CartLine) => round2((l.unit_price ?? 0) * l.qty - (l.line_discount || 0))

export default function Sell() {
  const { me, settings, can, toast, onLive, queue } = useApp()
  const route = useRoute()
  const [parts, setParts] = useState<Part[] | null>(null)
  const [partsErr, setPartsErr] = useState('')
  const [q, setQ] = useState('')
  const [dept, setDept] = useState<Dept | 'All'>('All')
  const [lines, setLines] = useState<CartLine[]>([])
  const [clientId, setClientId] = useState<string | null>(null)
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [quoteId, setQuoteId] = useState<string | null>(null)
  const [payOpen, setPayOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [receipt, setReceipt] = useState<ReceiptData | null>(null)
  const [drawer, setDrawer] = useState<CashSession | null | undefined>(undefined)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [queueOpen, setQueueOpen] = useState(route.params.get('queue') === '1')
  const search = useRef<HTMLInputElement>(null)

  const loadParts = useCallback(async () => {
    try { const p = await api.parts(); setParts(p); setPartsErr(''); void cacheParts(p) }
    catch (e) { const c = await cachedParts(); if (c) { setParts(c); setPartsErr('Showing saved parts list (offline).') } else setPartsErr(errInfo(e).message) }
  }, [])
  useEffect(() => { void loadParts(); api.currentDrawer().then(setDrawer).catch(() => setDrawer(null)) }, [loadParts])
  useEffect(() => onLive(e => { if (e.table === 'parts') { const p = e.row as unknown as Part; setParts(l => (l ? (l.some(x => x.id === p.id) ? l.map(x => (x.id === p.id ? { ...x, ...p } : x)) : [p, ...l]) : l)) } }), [onLive])

  const maxPct = can.unlimitedDiscount ? 100 : Number(settings?.cashier_max_discount_pct ?? 0)
  const rate = settings?.gct_registered && settings?.gct_rate ? Number(settings.gct_rate) : 0
  const subtotal = round2(lines.reduce((a, l) => a + lineTotal(l), 0))
  const gct = rate ? (settings?.prices_include_gct ? round2(subtotal - subtotal / (1 + rate / 100)) : round2(subtotal * rate / 100)) : 0
  const total = rate && !settings?.prices_include_gct ? round2(subtotal + gct) : subtotal
  const missingPrice = lines.some(l => l.unit_price === null || Number.isNaN(l.unit_price))

  const addPart = useCallback((p: Part) => {
    setClientId(c => c || uuid())
    setLines(ls => {
      const i = ls.findIndex(l => l.part_id === p.id)
      if (i >= 0) return ls.map((l, k) => (k === i ? { ...l, qty: l.qty + 1 } : l))
      return [...ls, { key: uuid(), part_id: p.id, description: p.name, sku: p.sku, qty: 1, unit_price: p.sell_price, line_discount: 0, stock: p.stock_qty }]
    })
  }, [])
  const addCustom = (description: string, price: number | null) => { setClientId(c => c || uuid()); setLines(ls => [...ls, { key: uuid(), part_id: null, description, sku: null, qty: 1, unit_price: price, line_discount: 0 }]) }

  // deep links: ?add=<part id> from the command palette, ?quote=<id> from "Convert to sale"
  const handled = useRef('')
  useEffect(() => {
    const add = route.params.get('add'), qid = route.params.get('quote'), key = route.params.toString()
    if (!parts || !key || handled.current === key) return
    handled.current = key
    if (add) { const p = parts.find(x => x.id === add); if (p) addPart(p) }
    if (qid) (async () => {
      try {
        const quote = (await api.quotes()).find(x => x.id === qid); if (!quote) return
        setQuoteId(quote.id)
        const match = parts.find(p => p.active && p.name.toLowerCase() === quote.part_requested.trim().toLowerCase())
        if (match) { addPart(match); if (quote.quoted_amount !== null) setLines(ls => ls.map(l => (l.part_id === match.id ? { ...l, unit_price: Number(quote.quoted_amount) } : l))) }
        else addCustom(`${quote.part_requested} · ${quote.make_model}${quote.year ? ' ' + quote.year : ''}`, quote.quoted_amount !== null ? Number(quote.quoted_amount) : null)
        const cs = await api.customers().catch(() => [] as Customer[])
        const c = (quote.customer_id && cs.find(x => x.id === quote.customer_id)) || cs.find(x => intlDigits(x.phone) === intlDigits(quote.phone))
        if (c) setCustomer(c); else setCustomer({ id: '', name: quote.customer_name, phone: quote.phone } as Customer)
      } catch (e) { toast(errInfo(e).message, { tone: 'bad' }) }
    })()
    navigate('sell', { replace: true, instant: true })
  }, [parts, route.params, addPart, toast])

  // keyboard: / search, F2 pay, Esc clear (with undo)
  const clear = useCallback(() => {
    if (!lines.length) return
    const snap = { lines, clientId, customer, quoteId }
    setLines([]); setClientId(null); setCustomer(null); setQuoteId(null)
    toast('Sale cleared', { undo: () => { setLines(snap.lines); setClientId(snap.clientId); setCustomer(snap.customer); setQuoteId(snap.quoteId) } })
  }, [lines, clientId, customer, quoteId, toast])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
      if (e.key === '/' && !typing) { e.preventDefault(); search.current?.focus() }
      else if (e.key === 'F2') { e.preventDefault(); if (lines.length && !receipt) setPayOpen(true) }
      else if (e.key === 'Escape' && !payOpen && !cartOpen && !receipt && !document.querySelector('[role=dialog]')) { if (typing) (e.target as HTMLElement).blur(); clear() }
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [lines.length, payOpen, cartOpen, receipt, clear])

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (parts || []).filter(p => p.active && (dept === 'All' || p.department === dept) && (settings?.sample_data_enabled !== false || !p.is_sample)
      && (!t || `${p.name} ${p.sku || ''} ${p.barcode || ''} ${p.fits.join(' ')} ${p.department}`.toLowerCase().includes(t)))
      .sort((a, b) => (b.stock_qty > 0 ? 1 : 0) - (a.stock_qty > 0 ? 1 : 0) || a.name.localeCompare(b.name)).slice(0, 60)
  }, [parts, q, dept, settings?.sample_data_enabled])

  async function complete(payments: PaymentInput[]): Promise<string | null> {
    if (!clientId || !lines.length) return 'Add an item first.'
    const payload: SalePayload = {
      p_client_id: clientId,
      p_items: lines.map(l => {
        const part = l.part_id ? parts?.find(p => p.id === l.part_id) : null
        const priceChanged = !part || part.sell_price === null || Number(part.sell_price) !== l.unit_price
        return { ...(l.part_id ? { part_id: l.part_id } : { description: l.description }), qty: l.qty, ...(priceChanged ? { unit_price: l.unit_price ?? undefined } : {}), ...(l.line_discount ? { line_discount: l.line_discount } : {}) }
      }),
      p_payments: payments, p_channel: 'counter', ...(customer?.id ? { p_customer_id: customer.id } : {}), ...(quoteId ? { p_quote_id: quoteId } : {}),
    }
    const at = new Date().toISOString()
    const finish = (res: ReceiptData['result']) => {
      setReceipt({ result: res, lines, payments, cashier: me?.name || '', customer: customer?.name || customer?.phone || null, phone: customer?.phone || null, at })
      setParts(ps => ps && ps.map(p => { const l = lines.find(x => x.part_id === p.id); return l ? { ...p, stock_qty: p.stock_qty - l.qty } : p }))
      setPayOpen(false); setCartOpen(false)
    }
    try { finish(await api.completeSale(payload)); return null }
    catch (e) {
      if (isNetworkError(e)) {
        await queueSale({ client_id: clientId, payload: { ...payload, p_sold_at: at }, created_at: at, total, attempts: 0 })
        const cash = payments.find(p => p.method === 'cash')
        finish({ sale_id: null, receipt_no: null, subtotal, discount: null, gct, total, change_given: cash ? Math.max(0, round2((cash.tendered ?? cash.amount) - total)) : 0, pending: true })
        toast('Saved offline. It will sync when the internet is back.')
        return null
      }
      return errInfo(e).message
    }
  }
  const newSale = () => { setReceipt(null); setLines([]); setClientId(null); setCustomer(null); setQuoteId(null); setTimeout(() => search.current?.focus(), 50) }

  const cart = (
    <CartPanel lines={lines} setLines={setLines} maxPct={maxPct} subtotal={subtotal} gct={gct} rate={rate} total={total} customer={customer} setCustomer={setCustomer}
      quoteId={quoteId} missingPrice={missingPrice} onPay={() => setPayOpen(true)} onClear={clear} onCustom={() => addCustom('Other item', null)} />
  )
  return (
    <div>
      <PageHeader title="Sell" action={<button className="btn btn-primary" disabled={!lines.length || missingPrice} onClick={() => setPayOpen(true)}>Pay {lines.length ? jmd(total) : ''} <kbd className="opacity-70 text-[.65rem]">F2</kbd></button>} />
      {drawer === null && can.sell && <div className="card p-3 mb-4 flex flex-wrap items-center gap-3 border-amber/30"><span className="badge badge-warn">Till</span>
        <span className="text-sm flex-1">The till isn't open yet. Open it with today's float before taking cash.</span><button className="btn btn-ghost btn-sm" onClick={() => setDrawerOpen(true)}>Open till</button></div>}
      {queue.length > 0 && <button className="card w-full p-3 mb-4 flex items-center gap-3 text-left border-amber/30" onClick={() => setQueueOpen(true)}>
        <span className="badge badge-warn">Offline</span><span className="text-sm flex-1">{queue.filter(x => !x.failed).length} sale(s) waiting to sync{queue.some(x => x.failed) ? `, ${queue.filter(x => x.failed).length} need review` : ''}.</span><span className="text-sm text-muted">Review</span></button>}

      <div className="grid grid-cols-12 gap-4 items-start">
        <section className="col-span-12 lg:col-span-7 xl:col-span-8 grid gap-3" aria-label="Find parts">
          <label className="relative block"><span className="sr-only">Search parts</span>
            <ISearch className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input ref={search} autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Type part, SKU or vehicle" className="input !min-h-14 !pl-12 !text-[1.05rem] !rounded-[12px]"
              onKeyDown={e => { if (e.key === 'Enter' && shown[0]) { addPart(shown[0]); setQ('') } }} /><kbd className="absolute right-4 top-1/2 -translate-y-1/2 text-faint text-xs">/</kbd></label>
          <div className="scroll-x flex gap-2 pb-1" role="group" aria-label="Department">
            {(['All', ...DEPTS] as const).map(d => <button key={d} className="chip" aria-pressed={dept === d} onClick={() => setDept(d)}>{d}</button>)}
          </div>
          {partsErr && <p className="text-sm text-amber">{partsErr}</p>}
          {!parts ? <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="h-[104px]" />)}</div>
            : shown.length === 0 ? <Empty title={parts.length ? 'No match' : 'No parts yet'} action={<button className="btn btn-ghost" onClick={() => addCustom(q.trim() || 'Other item', null)}>Sell "{q.trim() || 'other item'}" as a one-off</button>}>
                {parts.length ? 'Try a shorter word, the SKU, or the vehicle.' : 'Add parts in Inventory, or sell a one-off item.'}</Empty>
            : <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {shown.map(p => <li key={p.id}><button onClick={() => addPart(p)} className="card w-full h-full min-h-[104px] p-3.5 text-left grid gap-2 content-between hover:border-white/20 active:scale-[.98] transition-transform">
                  <span className="font-bold leading-tight">{p.name}{p.is_sample && <span className="badge badge-warn ml-1.5 align-middle">Sample</span>}</span>
                  <span className="flex items-center justify-between gap-2 flex-wrap"><span className="num font-extrabold">{p.sell_price !== null ? jmd(p.sell_price) : <span className="text-amber">ASK</span>}</span><StockBadge qty={p.stock_qty} reorder={p.reorder_level} /></span>
                </button></li>)}
              </ul>}
        </section>
        <aside className="hidden lg:block col-span-5 xl:col-span-4 sticky top-[80px]" aria-label="Current sale" style={{ viewTransitionName: quoteId ? 'quote-to-sale' : undefined }}>{cart}</aside>
      </div>

      {/* phone / tablet: cart summary bar */}
      {lines.length > 0 && !receipt && <div className="lg:hidden fixed inset-x-3 z-30 bottom-[calc(90px+env(safe-area-inset-bottom,0px))] md:bottom-4">
        <button className="w-full glass !rounded-full min-h-14 pl-3 pr-5 flex items-center gap-3" onClick={() => setCartOpen(true)}>
          <span className="badge badge-muted num">{lines.reduce((a, l) => a + l.qty, 0)}</span><span className="flex-1 text-left font-bold">Current sale</span><span className="num font-extrabold">{jmd(total)}</span></button></div>}
      <Sheet open={cartOpen} onClose={() => setCartOpen(false)} title="Current sale">{cart}</Sheet>

      <PaySheet open={payOpen} onClose={() => setPayOpen(false)} total={total} onPay={complete} />
      <ReceiptSheet data={receipt} onNew={newSale} />
      <DrawerSheet open={drawerOpen} onClose={() => setDrawerOpen(false)} onOpened={async () => { setDrawer(await api.currentDrawer().catch(() => null)); toast('Till opened') }} />
      <QueueSheet open={queueOpen} onClose={() => { setQueueOpen(false); if (route.params.get('queue')) navigate('sell', { replace: true }) }} />
    </div>
  )
}

function CartPanel({ lines, setLines, maxPct, subtotal, gct, rate, total, customer, setCustomer, quoteId, missingPrice, onPay, onClear, onCustom }: {
  lines: CartLine[]; setLines: React.Dispatch<React.SetStateAction<CartLine[]>>; maxPct: number; subtotal: number; gct: number; rate: number; total: number
  customer: Customer | null; setCustomer: (c: Customer | null) => void; quoteId: string | null; missingPrice: boolean; onPay: () => void; onClear: () => void; onCustom: () => void }) {
  const upd = (key: string, patch: Partial<CartLine>) => setLines(ls => ls.map(l => (l.key === key ? { ...l, ...patch } : l)).filter(l => l.qty > 0))
  return (
    <div className="card p-4 grid gap-3">
      <div className="flex items-center gap-2"><h2 className="label flex-1">Current sale{quoteId ? ' · from quote' : ''}</h2>
        {lines.length > 0 && <button className="btn btn-quiet btn-sm" onClick={onClear}>Clear <kbd className="opacity-60">Esc</kbd></button>}</div>
      <CustomerPicker customer={customer} setCustomer={setCustomer} />
      {lines.length === 0 ? <p className="text-sm text-muted py-6 text-center">Tap a part to add it. Press <kbd>/</kbd> to search.</p> :
        <ul className="grid gap-2">
          <AnimatePresence initial={false}>
            {lines.map(l => {
              const max = round2((l.unit_price || 0) * l.qty * maxPct / 100)
              return (
                <motion.li key={l.key} layout initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: .18, ease: EASE }} className="card-raised p-3 grid gap-2">
                  <div className="flex gap-2"><span className="flex-1 font-semibold leading-tight">{l.description}</span><span className="num font-extrabold">{l.unit_price === null ? '—' : jmd(lineTotal(l))}</span></div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1" role="group" aria-label={`Quantity of ${l.description}`}>
                      <button className="btn btn-quiet w-11 px-0" onClick={() => upd(l.key, { qty: l.qty - 1 })} aria-label="One less"><IMinus /></button>
                      <span className="num w-8 text-center font-bold" aria-live="polite">{l.qty}</span>
                      <button className="btn btn-quiet w-11 px-0" onClick={() => upd(l.key, { qty: l.qty + 1 })} aria-label="One more"><IPlus /></button></div>
                    <label className="flex items-center gap-1 text-xs text-muted"><span>Each J$</span>
                      <input className={`input !min-h-9 !w-24 num ${l.unit_price === null ? '!border-amber' : ''}`} inputMode="decimal" aria-label={`Price for ${l.description}`} placeholder="Price"
                        value={l.unit_price ?? ''} onChange={e => { const v = e.target.value.replace(/[^\d.]/g, ''); upd(l.key, { unit_price: v === '' ? null : Number(v) }) }} /></label>
                    {maxPct > 0 && l.unit_price !== null && <label className="flex items-center gap-1 text-xs text-muted"><span>Disc J$</span>
                      <input className="input !min-h-9 !w-20 num" inputMode="decimal" aria-label={`Discount on ${l.description}, up to ${jmd(max)}`} value={l.line_discount || ''} placeholder="0"
                        onChange={e => { const v = Math.min(max, Number(e.target.value.replace(/[^\d.]/g, '') || 0)); upd(l.key, { line_discount: round2(v) }) }} /></label>}
                  </div>
                  {l.unit_price === null && <p className="text-xs text-amber">This part is "Ask for price". Enter the price to sell it.</p>}
                  {l.part_id && l.stock !== undefined && l.qty > l.stock && <p className="text-xs text-amber">Only {Math.max(0, l.stock)} in stock.</p>}
                </motion.li>)
            })}
          </AnimatePresence>
        </ul>}
      <button className="text-sm text-muted hover:text-text justify-self-start min-h-11" onClick={onCustom}>+ Add a one-off item</button>
      <dl className="grid grid-cols-2 gap-1 text-sm border-t border-line pt-3">
        <dt className="text-muted">Subtotal</dt><dd className="num text-right">{jmd(subtotal)}</dd>
        {rate > 0 && <><dt className="text-muted">GCT {rate}%</dt><dd className="num text-right">{jmd(gct)}</dd></>}
        <dt className="display text-base">Total</dt><dd className="display text-xl text-right num">{jmd(total)}</dd>
      </dl>
      <button className="btn btn-primary !min-h-14 !text-[.9rem]" disabled={!lines.length || missingPrice} onClick={onPay}>Pay {jmd(total)}</button>
      {maxPct < 100 && maxPct > 0 && <p className="text-xs text-faint">Discounts up to {maxPct}% for your role.</p>}
    </div>
  )
}

function CustomerPicker({ customer, setCustomer }: { customer: Customer | null; setCustomer: (c: Customer | null) => void }) {
  const [phone, setPhone] = useState('')
  const [all, setAll] = useState<Customer[] | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  if (customer) return <div className="flex items-center gap-2 card-raised px-3 py-2"><span className="flex-1 text-sm"><b>{customer.name || 'Customer'}</b> <span className="text-muted">{customer.phone}</span>{!customer.id && <span className="text-amber text-xs"> (not saved)</span>}</span>
    <button className="btn btn-quiet w-11 px-0" onClick={() => setCustomer(null)} aria-label="Remove customer"><IX /></button></div>
  const digits = intlDigits(phone)
  const matches = digits.length >= 4 && all ? all.filter(c => intlDigits(c.phone).includes(digits.replace(/^1876/, '')) || intlDigits(c.phone) === digits).slice(0, 4) : []
  return (
    <div className="grid gap-2">
      <label className="relative block"><span className="sr-only">Customer phone</span>
        <input className="input" inputMode="tel" placeholder="Customer phone (optional)" value={phone} onFocus={() => { if (!all) api.customers().then(setAll).catch(() => setAll([])) }} onChange={e => { setPhone(e.target.value); setMsg('') }} /></label>
      {matches.map(c => <button key={c.id} className="card-raised px-3 py-2 text-left text-sm min-h-11" onClick={() => setCustomer(c)}><b>{c.name || 'No name'}</b> <span className="text-muted">{c.phone}</span></button>)}
      {digits.length >= 10 && all && matches.length === 0 && <div className="flex gap-2">
        <input className="input" placeholder="New customer's name" value={name} onChange={e => setName(e.target.value)} aria-label="New customer's name" />
        <button className="btn btn-ghost" disabled={busy || !name.trim()} onClick={async () => { setBusy(true); try { setCustomer(await api.saveCustomer(null, { name: name.trim(), phone: phone.trim() })) } catch (e) { setMsg(errInfo(e).message) } finally { setBusy(false) } }}>Add</button></div>}
      {msg && <p className="text-xs text-brand-hi">{msg}</p>}
    </div>
  )
}

function PaySheet({ open, onClose, total, onPay }: { open: boolean; onClose: () => void; total: number; onPay: (p: PaymentInput[]) => Promise<string | null> }) {
  const [method, setMethod] = useState<Method | 'split'>('cash')
  const [tendered, setTendered] = useState('')
  const [ref, setRef] = useState('')
  const [split, setSplit] = useState<{ method: Method; amount: string; reference: string }[]>([{ method: 'cash', amount: '', reference: '' }, { method: 'card_terminal', amount: '', reference: '' }])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { if (open) { setMethod('cash'); setTendered(''); setRef(''); setErr(''); setSplit([{ method: 'cash', amount: '', reference: '' }, { method: 'card_terminal', amount: '', reference: '' }]) } }, [open])
  const go = async (p: PaymentInput[]) => { setBusy(true); setErr(''); const e = await onPay(p); setBusy(false); if (e) setErr(e) }
  const cash = Number(tendered || 0), change = round2(cash - total)
  const quick = [...new Set([Math.ceil(total / 1000) * 1000, Math.ceil(total / 5000) * 5000, Math.ceil(total / 10000) * 10000])].filter(v => v > total).slice(0, 3)
  const splitSum = round2(split.reduce((a, s) => a + Number(s.amount || 0), 0)), remaining = round2(total - splitSum)
  return (
    <Sheet open={open} onClose={onClose} title={`Pay ${jmd(total)}`}>
      <div className="grid gap-4">
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2" role="group" aria-label="Payment method">
          {[...METHODS, 'split' as const].map(m => <button key={m} className={`btn ${method === m ? 'btn-primary' : 'btn-ghost'} !px-2 !text-[.68rem]`} aria-pressed={method === m} onClick={() => setMethod(m)}>{m === 'split' ? 'Split' : PAY_LABEL[m]}</button>)}
        </div>
        {method === 'cash' && <div className="grid gap-3">
          <button className="btn btn-ok !min-h-14 !text-[.9rem]" disabled={busy} onClick={() => go([{ method: 'cash', amount: total, tendered: total }])} data-autofocus>Exact cash {jmd(total)}</button>
          <label className="field"><span>Cash received</span><input className="input !min-h-12 !text-lg num" inputMode="decimal" value={tendered} onChange={e => setTendered(e.target.value.replace(/[^\d.]/g, ''))} placeholder="0.00" /></label>
          <div className="flex flex-wrap gap-2">{quick.map(v => <button key={v} className="btn btn-quiet btn-sm num" onClick={() => setTendered(String(v))}>{jmd(v)}</button>)}</div>
          <div className="flex items-baseline justify-between"><span className="label">Change</span><span className={`display text-2xl num ${change < 0 ? 'text-faint' : 'text-ok'}`}>{tendered ? jmd(Math.max(0, change)) : '—'}</span></div>
          <button className="btn btn-primary !min-h-12" disabled={busy || !tendered || change < 0} onClick={() => go([{ method: 'cash', amount: total, tendered: cash }])}>{busy ? <Tacho size={20} /> : 'Take cash'}</button>
        </div>}
        {(method === 'card_terminal' || method === 'bank_transfer' || method === 'lynk') && <div className="grid gap-3">
          <label className="field"><span>Reference (optional)</span><input className="input" value={ref} onChange={e => setRef(e.target.value)} placeholder={method === 'card_terminal' ? 'Last 4 digits or approval code' : 'Transfer or Lynk reference'} /></label>
          <button className="btn btn-primary !min-h-14" disabled={busy} data-autofocus onClick={() => go([{ method, amount: total, ...(ref.trim() ? { reference: ref.trim() } : {}) }])}>{busy ? <Tacho size={20} /> : `Charge ${jmd(total)} by ${PAY_LABEL[method]}`}</button>
        </div>}
        {method === 'split' && <div className="grid gap-2">
          {split.map((s, i) => <div key={i} className="grid grid-cols-[1fr_7rem_auto] gap-2 items-center">
            <select className="input" aria-label={`Payment ${i + 1} method`} value={s.method} onChange={e => setSplit(l => l.map((x, k) => (k === i ? { ...x, method: e.target.value as Method } : x)))}>{METHODS.map(m => <option key={m} value={m}>{PAY_LABEL[m]}</option>)}</select>
            <input className="input num" inputMode="decimal" aria-label={`Payment ${i + 1} amount`} placeholder="0.00" value={s.amount} onChange={e => setSplit(l => l.map((x, k) => (k === i ? { ...x, amount: e.target.value.replace(/[^\d.]/g, '') } : x)))} />
            <button className="btn btn-quiet w-11 px-0" aria-label="Remove payment" disabled={split.length <= 2} onClick={() => setSplit(l => l.filter((_, k) => k !== i))}><IX /></button></div>)}
          <div className="flex justify-between items-center"><button className="btn btn-quiet btn-sm" onClick={() => setSplit(l => [...l, { method: 'cash', amount: '', reference: '' }])}>Add payment</button>
            <span className={`num text-sm ${remaining === 0 ? 'text-ok' : 'text-amber'}`}>{remaining === 0 ? 'Fully paid' : remaining > 0 ? `${jmd(remaining)} left` : `${jmd(-remaining)} over`}</span></div>
          <button className="btn btn-primary !min-h-14" disabled={busy || remaining !== 0} onClick={() => go(split.filter(s => Number(s.amount) > 0).map(s => ({ method: s.method, amount: Number(s.amount), ...(s.method === 'cash' ? { tendered: Number(s.amount) } : {}) })))}>{busy ? <Tacho size={20} /> : 'Complete split payment'}</button>
        </div>}
        {err && <p role="alert" className="text-brand-hi text-sm">{err}</p>}
      </div>
    </Sheet>
  )
}

function ReceiptSheet({ data, onNew }: { data: ReceiptData | null; onNew: () => void }) {
  const { settings } = useApp()
  if (!data) return null
  const html = receiptHtml(data, settings)
  const phone = data.phone && String(data.phone).replace(/\D/g, '').length >= 7 ? data.phone : null
  return (
    <div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center bg-black/55 p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="done-h">
      <motion.div initial={{ y: 48, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: .32, ease: EASE }} className="w-full sm:max-w-md glass rounded-t-[28px] rounded-b-none sm:rounded-[28px] p-6 grid gap-4 justify-items-center text-center safe-b">
        <svg className="check-draw" width="64" height="64" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" fill="none" stroke="rgba(52,199,89,.35)" strokeWidth="2" /><path d="M15 27l7 7 15-15" fill="none" stroke="#5FE08A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <h2 id="done-h" className="display text-xl">{data.result.pending ? 'Saved offline.' : 'Paid.'}</h2>
        <p className="text-muted text-sm">{data.result.pending ? 'Receipt number comes when it syncs.' : `Receipt #${data.result.receipt_no}`} · {fmtDateTime(data.at)}</p>
        <dl className="w-full grid grid-cols-2 gap-1 text-sm card p-4 text-left">
          <dt className="text-muted">Total</dt><dd className="num text-right font-extrabold">{jmd(data.result.total)}</dd>
          <dt className="text-muted">Paid by</dt><dd className="text-right">{data.payments.map(p => PAY_LABEL[p.method]).join(' + ')}</dd>
          {data.result.change_given > 0 && <><dt className="display text-base">Change</dt><dd className="display text-xl text-right num text-ok">{jmd(data.result.change_given)}</dd></>}
        </dl>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 w-full">
          <button className="btn btn-ghost" onClick={() => printReceipt(html)}><IPrinter width={16} />Print</button>
          <button className="btn btn-ghost" onClick={() => downloadReceipt(html, String(data.result.receipt_no ?? 'pending'))}><IDownload width={16} />Save</button>
          <a className={`btn btn-ghost col-span-2 sm:col-span-1 ${phone ? '' : 'opacity-50 pointer-events-none'}`} aria-disabled={!phone} target="_blank" rel="noopener"
            href={phone ? waHref(phone, receiptText(data, settings)) : undefined}><IWhatsApp width={16} />WhatsApp</a>
        </div>
        {!phone && <p className="text-xs text-faint">Add the customer's phone before paying to send the receipt on WhatsApp.</p>}
        <button className="btn btn-primary w-full !min-h-14" onClick={onNew} autoFocus>New sale</button>
      </motion.div>
    </div>
  )
}

function DrawerSheet({ open, onClose, onOpened }: { open: boolean; onClose: () => void; onOpened: () => void }) {
  const [float, setFloat] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Sheet open={open} onClose={onClose} title="Open the till">
      <form className="grid gap-3" onSubmit={async e => { e.preventDefault(); setBusy(true); setErr(''); try { await api.openDrawer(Number(float || 0)); onClose(); onOpened() } catch (er) { setErr(errInfo(er).message) } finally { setBusy(false) } }}>
        <label className="field"><span>Opening float (cash in the drawer)</span><input className="input num" inputMode="decimal" value={float} onChange={e => setFloat(e.target.value.replace(/[^\d.]/g, ''))} placeholder="0.00" data-autofocus /></label>
        {err && <p role="alert" className="text-brand-hi text-sm">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? <Tacho size={20} /> : 'Open till'}</button>
      </form>
    </Sheet>
  )
}

function QueueSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { queue, toast } = useApp()
  const [confirm, setConfirm] = useState<string | null>(null)
  return (
    <Sheet open={open} onClose={onClose} title="Sales waiting to sync">
      {queue.length === 0 ? <p className="text-muted">Everything is synced.</p> : <ul className="grid gap-2">
        {queue.map(s => <li key={s.client_id} className="card p-3 grid gap-1">
          <div className="flex gap-2"><span className="flex-1 text-sm">{fmtDateTime(s.created_at)} · {s.payload.p_items.length} item(s)</span><span className="num font-bold">{jmd(s.total)}</span></div>
          {s.failed ? <p className="text-xs text-brand-hi">Not accepted: {s.last_error}</p> : <p className="text-xs text-amber">Waiting for internet</p>}
          <div className="flex gap-2 mt-1">
            {s.failed && <button className="btn btn-ghost btn-sm" onClick={async () => { await queueSale({ ...s, failed: false }); const r = await flushQueue(api); toast(r.synced ? 'Synced' : 'Still not accepted', { tone: r.synced ? 'ok' : 'bad' }) }}>Try again</button>}
            {confirm === s.client_id
              ? <><span className="text-xs text-brand-hi self-center">Discard this sale for good?</span><button className="btn btn-primary btn-sm" onClick={async () => { await dropQueued(s.client_id); setConfirm(null); toast('Discarded') }}>Discard</button><button className="btn btn-quiet btn-sm" onClick={() => setConfirm(null)}>Keep</button></>
              : <button className="btn btn-quiet btn-sm" onClick={() => setConfirm(s.client_id)}>Discard…</button>}
          </div></li>)}
      </ul>}
      <button className="btn btn-ghost w-full mt-4" onClick={async () => { const r = await flushQueue(api); toast(`${r.synced} synced${r.failed ? `, ${r.failed} need review` : ''}`) }}>Sync now</button>
    </Sheet>
  )
}
