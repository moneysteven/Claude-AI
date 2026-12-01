import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { api } from '../data'
import { useApp, useLoad } from '../lib/store'
import { navigate, useRoute } from '../lib/router'
import { addDays, download, errInfo, fmtDateTime, jmd, PAY_LABEL, round2, startOfDayJM, toCsv, uuid, ymdJM } from '../lib/format'
import { printReceipt } from '../lib/receipt'
import type { CashSession, Part, Payment, Quote, Sale, SaleItem, SiteEvent, Staff } from '../lib/types'
import { CountUp, ErrorNote, PageHeader, Sheet, Skeleton, Tacho, Tile, WhenVisible } from '../components/ui'
import { IDownload, IPrinter } from '../components/icons'

const MoneyBars = lazy(() => import('../components/Charts').then(m => ({ default: m.MoneyBars })))
const SplitPie = lazy(() => import('../components/Charts').then(m => ({ default: m.SplitPie })))

interface Data { sales: Sale[]; items: SaleItem[]; costs: Record<string, number | null> | null; payments: Payment[]; quotes: Quote[]; events: SiteEvent[]; drawers: CashSession[]; staff: Staff[]; parts: Part[] }
const PRESETS = [['today', 'Today'], ['yesterday', 'Yesterday'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['month', 'This month']] as const

export default function Reports() {
  const { settings, can } = useApp()
  const route = useRoute()
  const [act, setAct] = useState<{ sale: Sale; kind: 'void' | 'refund' } | null>(null)
  const today = ymdJM()
  const [from, setFrom] = useState(addDays(today, -6))
  const [to, setTo] = useState(today)
  const [till, setTill] = useState(route.params.get('till') === '1')
  const preset = (k: string) => {
    if (k === 'today') { setFrom(today); setTo(today) } else if (k === 'yesterday') { setFrom(addDays(today, -1)); setTo(addDays(today, -1)) }
    else if (k === 'month') { setFrom(today.slice(0, 8) + '01'); setTo(today) } else { setFrom(addDays(today, -(Number(k) - 1))); setTo(today) }
  }
  const fromIso = startOfDayJM(from).toISOString(), toIso = startOfDayJM(addDays(to, 1)).toISOString()
  const d = useLoad<Data>(async () => {
    const sales = await api.sales(fromIso, toIso)
    const items = await api.saleItems(sales.map(s => s.id))
    const [costs, payments, quotes, events, drawers, staff, parts] = await Promise.all([api.saleItemCosts(items.map(i => i.id)), api.payments(fromIso, toIso), api.quotes(),
      api.siteEvents(fromIso, toIso), api.drawerSessions(fromIso, toIso), api.staff().catch(() => []), api.parts()])
    return { sales, items, costs, payments, quotes, events, drawers, staff, parts }
  }, [fromIso, toIso])

  const r = useMemo(() => {
    if (!d.data) return null
    const keepS = settings?.sample_data_enabled !== false
    const sales = d.data.sales.filter(s => (keepS || !s.is_sample) && s.status !== 'void' && s.status !== 'refunded')
    const ids = new Set(sales.map(s => s.id)), items = d.data.items.filter(i => ids.has(i.sale_id))
    const total = sales.reduce((a, s) => a + Number(s.total), 0)
    let cost = 0, costMissing = 0, costed = 0
    if (d.data.costs) for (const i of items) { const c = d.data.costs[i.id]; if (c === null || c === undefined) costMissing++; else { cost += Number(c) * (i.qty - i.refunded_qty); costed += Number(i.line_total) } }
    const profit = d.data.costs ? round2(costed - cost) : null
    const days: { label: string; value: number }[] = []
    for (let k = from; k <= to; k = addDays(k, 1)) days.push({ label: k.slice(5).replace('-', '/'), value: 0 })
    sales.forEach(s => { const i = days.findIndex(x => x.label === ymdJM(s.sold_at).slice(5).replace('-', '/')); if (i >= 0) days[i].value += Number(s.total) })
    const best = new Map<string, { name: string; qty: number; revenue: number }>()
    items.forEach(i => { const k = i.part_id || i.description; const b = best.get(k) || { name: i.description, qty: 0, revenue: 0 }; b.qty += i.qty - i.refunded_qty; b.revenue += Number(i.line_total); best.set(k, b) })
    const sold = new Set(items.map(i => i.part_id).filter(Boolean))
    const slow = d.data.parts.filter(p => p.active && p.stock_qty > 0 && !sold.has(p.id)).sort((a, b) => b.stock_qty - a.stock_qty).slice(0, 10)
    const pay = new Map<string, number>(); d.data.payments.filter(p => ids.has(p.sale_id)).forEach(p => pay.set(p.method, (pay.get(p.method) || 0) + Number(p.amount)))
    const byStaff = new Map<string, { n: number; total: number }>(); sales.forEach(s => { const b = byStaff.get(s.staff_id) || { n: 0, total: 0 }; b.n++; b.total += Number(s.total); byStaff.set(s.staff_id, b) })
    const inRange = (t: string | null) => !!t && t >= fromIso && t < toIso
    const qs = d.data.quotes.filter(q => keepS || !q.is_sample)
    const newQ = qs.filter(q => inRange(q.created_at)), closed = qs.filter(q => (q.status === 'won' || q.status === 'lost') && inRange(q.closed_at || q.status_changed_at))
    const wonQ = closed.filter(q => q.status === 'won').length
    const ev = d.data.events, sess = (types: string[]) => new Set(ev.filter(e => types.includes(e.event_type)).map(e => e.session_id || 'x' + e.id)).size
    const funnel = [['Website visits', sess(['page_view'])], ['Looked at parts', sess(['part_opened', 'search', 'department_filter'])], ['Sent a quote request', ev.filter(e => e.event_type === 'quote_sent').length],
      ['Quote won (sale)', qs.filter(q => q.source === 'website' && q.status === 'won' && inRange(q.closed_at || q.status_changed_at)).length]] as [string, number][]
    return { sales, items, total, profit, costMissing, days, best: [...best.values()].sort((a, b) => b.qty - a.qty).slice(0, 10), slow, pay: [...pay.entries()].map(([k, v]) => ({ label: PAY_LABEL[k] || k, value: round2(v) })),
      byStaff: [...byStaff.entries()].map(([id, v]) => ({ name: d.data!.staff.find(s => s.id === id)?.name || 'Staff', ...v })).sort((a, b) => b.total - a.total), newQ: newQ.length, closed: closed.length, wonQ, funnel }
  }, [d.data, from, to, fromIso, toIso, settings?.sample_data_enabled])

  function exportCsv() {
    if (!r || !d.data) return
    const staff = (id: string) => d.data!.staff.find(s => s.id === id)?.name || id
    download(`negril-auto-sales-${from}-to-${to}.csv`, toCsv(r.items.map(i => { const s = r.sales.find(x => x.id === i.sale_id)!
      return { receipt_no: s.receipt_no, sold_at: fmtDateTime(s.sold_at), staff: staff(s.staff_id), channel: s.channel, payment: PAY_LABEL[s.payment_method], item: i.description, sku: i.sku, qty: i.qty, unit_price: i.unit_price,
        line_discount: i.line_discount, line_total: i.line_total, ...(d.data!.costs ? { unit_cost: d.data!.costs[i.id] ?? '' } : {}), sale_total: s.total, gct: s.gct } }) as Record<string, unknown>[]))
  }
  function printPdf() {
    if (!r) return
    const row = (a: string, b: string) => `<tr><td>${a}</td><td style="text-align:right">${b}</td></tr>`
    printReceipt(`<!doctype html><html><head><meta charset="utf-8"><title>Negril Auto report ${from} to ${to}</title><style>body{font:13px/1.5 system-ui,sans-serif;margin:24px;color:#111}h1{font-size:20px;margin:0}h2{font-size:14px;margin:18px 0 6px;text-transform:uppercase;letter-spacing:.08em}table{border-collapse:collapse;width:100%;max-width:640px}td{padding:4px 0;border-bottom:1px solid #ddd}</style></head><body>
      <h1>Negril Auto · Sales report</h1><p>${from} to ${to}</p><h2>Summary</h2><table>${row('Sales', jmd(r.total))}${row('Number of sales', String(r.sales.length))}${r.profit !== null ? row('Profit (sell − cost)', jmd(r.profit)) : ''}${row('Quotes won / closed', `${r.wonQ} / ${r.closed}`)}</table>
      <h2>Best sellers</h2><table>${r.best.map(b => row(`${b.name} × ${b.qty}`, jmd(b.revenue))).join('')}</table><h2>Payment methods</h2><table>${r.pay.map(p => row(p.label, jmd(p.value))).join('')}</table>
      <h2>Sales by staff</h2><table>${r.byStaff.map(s => row(`${s.name} (${s.n})`, jmd(s.total))).join('')}</table><h2>Website funnel</h2><table>${r.funnel.map(([a, b]) => row(a, String(b))).join('')}</table></body></html>`)
  }

  return (
    <div>
      <PageHeader title="Reports" action={<><button className="btn btn-ghost" onClick={() => setTill(true)}>Close the till</button><button className="btn btn-quiet" onClick={exportCsv} disabled={!r}><IDownload width={15} />CSV</button><button className="btn btn-quiet" onClick={printPdf} disabled={!r}><IPrinter width={15} />PDF</button></>} />
      <div className="card p-3 mb-4 flex flex-wrap items-end gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Date range presets">{PRESETS.map(([k, l]) => <button key={k} className="chip" onClick={() => preset(k)}>{l}</button>)}</div>
        <div className="flex-1" />
        <label className="field"><span>From</span><input className="input !min-h-10" type="date" value={from} max={to} onChange={e => e.target.value && setFrom(e.target.value)} /></label>
        <label className="field"><span>To</span><input className="input !min-h-10" type="date" value={to} min={from} max={today} onChange={e => e.target.value && setTo(e.target.value)} /></label>
      </div>
      {d.error && <ErrorNote error={d.error} retry={d.reload} />}
      {d.loading || !r ? <div className="grid grid-cols-12 gap-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 col-span-6 xl:col-span-3" />)}<Skeleton className="h-64 col-span-12" /></div> : <>
        <section className="grid grid-cols-12 gap-4" aria-label="Summary">
          <Tile index={0} span="col-span-12 sm:col-span-6 xl:col-span-3" label="Sales"><CountUp value={r.total} money /></Tile>
          <Tile index={1} span="col-span-6 xl:col-span-3" label="Number of sales" hint={r.sales.length ? `Average ${jmd(r.total / r.sales.length)}` : undefined}><CountUp value={r.sales.length} /></Tile>
          <Tile index={2} span="col-span-12 sm:col-span-6 xl:col-span-3" label="Profit (sell − cost)" hint={r.costMissing ? `${r.costMissing} item(s) have no cost price yet` : undefined}>{r.profit === null ? <span className="text-faint">—</span> : <CountUp value={r.profit} money />}</Tile>
          <Tile index={3} span="col-span-6 xl:col-span-3" label="Quote conversion" hint={`${r.newQ} new · ${r.wonQ} won of ${r.closed} closed`}>{r.closed ? `${Math.round((r.wonQ / r.closed) * 100)}%` : '—'}</Tile>
        </section>
        <div className="grid grid-cols-12 gap-4 mt-4">
          <section className="card col-span-12 xl:col-span-8 p-5"><h2 className="label mb-2">Sales by day</h2><WhenVisible height={220}><Suspense fallback={<Skeleton className="h-[220px]" />}><MoneyBars id={`rep-days-${from}-${to}`} data={r.days} /></Suspense></WhenVisible></section>
          <section className="card col-span-12 xl:col-span-4 p-5"><h2 className="label mb-2">Payment methods</h2>
            {r.pay.length ? <><WhenVisible height={200}><Suspense fallback={<Skeleton className="h-[200px]" />}><SplitPie id={`rep-pay-${from}-${to}`} data={r.pay} /></Suspense></WhenVisible>
              <ul className="grid gap-1 text-sm mt-2">{r.pay.map(p => <li key={p.label} className="flex justify-between"><span>{p.label}</span><span className="num">{jmd(p.value)}</span></li>)}</ul></> : <p className="text-sm text-muted">No payments in this range.</p>}</section>
          <List title="Best-selling parts" empty="No sales in this range." rows={r.best.map(b => [`${b.name}`, `${b.qty} sold · ${jmd(b.revenue)}`])} />
          <List title="Slow movers (in stock, not sold in this range)" empty="Everything in stock sold at least once." rows={r.slow.map(p => [p.name, `${p.stock_qty} in stock`])} />
          <List title="Sales by staff" empty="No sales in this range." rows={r.byStaff.map(s => [s.name, `${s.n} · ${jmd(s.total)}`])} />
          <section className="card col-span-12 md:col-span-6 p-5"><h2 className="label mb-3">Website funnel</h2>
            <ol className="grid gap-2">{r.funnel.map(([label, n], i) => { const max = Math.max(1, r.funnel[0][1]); return <li key={label} className="grid gap-1">
              <div className="flex justify-between text-sm"><span>{label}</span><span className="num font-bold">{n}</span></div>
              <div className="h-2 rounded-full bg-white/5 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.max(2, (n / max) * 100)}%`, background: i === 3 ? '#5FE08A' : '#D21F26', opacity: 1 - i * .12 }} /></div></li> })}</ol></section>
          <section className="card col-span-12 p-5"><h2 className="label mb-3">Sales in this range</h2>
            {d.data!.sales.length === 0 ? <p className="text-sm text-muted">No sales in this range.</p> : <div className="scroll-x relative max-h-[420px] overflow-y-auto"><table className="w-full text-sm min-w-[640px]">
              <thead className="text-left text-xs text-muted uppercase tracking-wider sticky top-0 bg-[#1A1C20]"><tr><th className="py-2">Receipt</th><th>When</th><th>Paid by</th><th className="text-right">Total</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>{d.data!.sales.filter(s => settings?.sample_data_enabled !== false || !s.is_sample).map(s => <tr key={s.id} className="border-t border-line">
                <td className="py-2 num">#{s.receipt_no}{s.is_sample && <span className="badge badge-warn ml-1.5">Sample</span>}</td><td>{fmtDateTime(s.sold_at)}</td><td>{PAY_LABEL[s.payment_method]}</td>
                <td className="text-right num font-semibold">{jmd(s.total)}</td>
                <td>{s.status === 'paid' ? <span className="badge badge-ok">Paid</span> : <span className="badge badge-bad">{s.status.replace('_', ' ')}</span>}</td>
                <td className="text-right whitespace-nowrap">{can.voidRefund && s.status === 'paid' && <><button className="btn btn-quiet btn-sm" onClick={() => setAct({ sale: s, kind: 'refund' })}>Refund</button>
                  <button className="btn btn-quiet btn-sm ml-1" onClick={() => setAct({ sale: s, kind: 'void' })}>Void</button></>}</td></tr>)}</tbody></table></div>}</section>
          <section className="card col-span-12 p-5"><h2 className="label mb-3">Cash drawer</h2>
            {d.data!.drawers.length === 0 ? <p className="text-sm text-muted">No till sessions in this range.</p> : <div className="scroll-x relative"><table className="w-full text-sm min-w-[600px]">
              <thead className="text-left text-xs text-muted uppercase tracking-wider"><tr><th className="py-2">Opened</th><th>Closed</th><th className="text-right">Float</th><th className="text-right">Expected</th><th className="text-right">Counted</th><th className="text-right">Difference</th></tr></thead>
              <tbody>{d.data!.drawers.map(x => <tr key={x.id} className="border-t border-line"><td className="py-2">{fmtDateTime(x.opened_at)}</td><td>{x.closed_at ? fmtDateTime(x.closed_at) : <span className="badge badge-warn">Open</span>}</td>
                <td className="text-right num">{jmd(x.opening_float)}</td><td className="text-right num">{jmd(x.expected_cash)}</td><td className="text-right num">{jmd(x.counted_cash)}</td>
                <td className={`text-right num font-bold ${x.difference && x.difference < 0 ? 'text-brand-hi' : x.difference && x.difference > 0 ? 'text-amber' : ''}`}>{jmd(x.difference)}</td></tr>)}</tbody></table></div>}</section>
        </div></>}
      <VoidRefund act={act} onClose={() => setAct(null)} onDone={() => { setAct(null); void d.reload() }} />
      <TillWizard open={till} onClose={() => { setTill(false); if (route.params.get('till')) navigate('reports', { replace: true }) }} onDone={() => void d.reload()} />
    </div>
  )
}

const List = ({ title, rows, empty }: { title: string; rows: [string, string][]; empty: string }) => (
  <section className="card col-span-12 md:col-span-6 p-5"><h2 className="label mb-3">{title}</h2>
    {rows.length === 0 ? <p className="text-sm text-muted">{empty}</p> : <ol className="grid gap-1.5 text-sm">{rows.map(([a, b], i) => <li key={i} className="flex gap-3"><span className="num text-faint w-5">{i + 1}</span><span className="flex-1">{a}</span><span className="num text-muted">{b}</span></li>)}</ol>}</section>)

/** void or refund: a real confirmation with a reason (these change money and stock, and are written to the audit log) */
function VoidRefund({ act, onClose, onDone }: { act: { sale: Sale; kind: 'void' | 'refund' } | null; onClose: () => void; onDone: () => void }) {
  const { toast } = useApp()
  const [reason, setReason] = useState(''); const [restock, setRestock] = useState(true); const [method, setMethod] = useState('cash')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [clientId, setClientId] = useState(uuid())
  useEffect(() => { setReason(''); setRestock(true); setErr(''); setClientId(uuid()); setMethod(act?.sale.payment_method === 'mixed' ? 'cash' : act?.sale.payment_method || 'cash') }, [act])
  if (!act) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>
  const v = act.kind === 'void'
  return (
    <Sheet open onClose={onClose} title={v ? `Void receipt #${act.sale.receipt_no}?` : `Refund receipt #${act.sale.receipt_no}?`}>
      <form className="grid gap-3" onSubmit={async e => { e.preventDefault(); if (!reason.trim()) return setErr('A reason is required.'); setBusy(true); setErr('')
        try { if (v) await api.voidSale(act.sale.id, reason.trim()); else await api.refundSale(clientId, act.sale.id, reason.trim(), { method, restock }); toast(v ? 'Sale voided' : 'Refund recorded'); onDone() }
        catch (er) { setErr(errInfo(er).message) } finally { setBusy(false) } }}>
        <p className="text-sm">{v ? 'Voiding cancels the whole sale and puts the stock back. Use it for mistakes made at the till.' : 'A full refund pays the customer back.'} Total {jmd(act.sale.total)}, {fmtDateTime(act.sale.sold_at)}.</p>
        <label className="field"><span>Reason</span><input className="input" value={reason} onChange={e => setReason(e.target.value)} data-autofocus placeholder={v ? 'e.g. Rang up the wrong part' : 'e.g. Part did not fit'} /></label>
        {!v && <><label className="field"><span>Refund paid by</span><select className="input" value={method} onChange={e => setMethod(e.target.value)}>{['cash', 'card_terminal', 'bank_transfer', 'lynk'].map(m => <option key={m} value={m}>{PAY_LABEL[m]}</option>)}</select></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={restock} onChange={e => setRestock(e.target.checked)} /> Put the parts back in stock</label></>}
        {err && <p role="alert" className="text-brand-hi text-sm">{err}</p>}
        <div className="flex gap-2"><button type="button" className="btn btn-ghost" onClick={onClose}>Keep the sale</button>
          <button className="btn btn-primary flex-1" disabled={busy}>{busy ? <Tacho size={20} /> : v ? 'Void this sale' : 'Record refund'}</button></div>
      </form>
    </Sheet>
  )
}

/** end-of-day: count the drawer, the server works out expected cash and the difference */
function TillWizard({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { toast } = useApp()
  const [drawer, setDrawer] = useState<CashSession | null | undefined>(undefined)
  const [counted, setCounted] = useState(''); const [notes, setNotes] = useState(''); const [step, setStep] = useState(1); const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const [result, setResult] = useState<Record<string, unknown> | null>(null)
  useEffect(() => { if (open) { setDrawer(undefined); setCounted(''); setNotes(''); setStep(1); setErr(''); setResult(null); api.currentDrawer().then(setDrawer).catch(e => { setDrawer(null); setErr(errInfo(e).message) }) } }, [open])
  const n = (k: string) => (result && result[k] !== undefined && result[k] !== null ? Number(result[k]) : null)
  return (
    <Sheet open={open} onClose={onClose} title="Close the till">
      {drawer === undefined ? <Tacho /> : drawer === null && !result ? <p className="text-muted">No till is open right now. {err}</p> : result ? (
        <div className="grid gap-3"><svg className="check-draw justify-self-center" width="56" height="56" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" fill="none" stroke="rgba(52,199,89,.35)" strokeWidth="2" /><path d="M15 27l7 7 15-15" fill="none" stroke="#5FE08A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <dl className="grid grid-cols-2 gap-1 card p-4"><dt className="text-muted">Expected cash</dt><dd className="num text-right">{jmd(n('expected_cash'))}</dd><dt className="text-muted">Counted</dt><dd className="num text-right">{jmd(n('counted_cash') ?? Number(counted))}</dd>
            <dt className="display text-base">Difference</dt><dd className={`display text-xl text-right num ${(n('difference') || 0) < 0 ? 'text-brand-hi' : (n('difference') || 0) > 0 ? 'text-amber' : 'text-ok'}`}>{jmd(n('difference'))}</dd></dl>
          <button className="btn btn-primary" onClick={onClose}>Done</button></div>
      ) : step === 1 ? (
        <form className="grid gap-3" onSubmit={e => { e.preventDefault(); if (counted === '') return setErr('Enter the cash you counted.'); setErr(''); setStep(2) }}>
          <p className="text-sm text-muted">Till opened {fmtDateTime(drawer!.opened_at)} with a float of {jmd(drawer!.opening_float)}. Count all the cash in the drawer, including the float.</p>
          <label className="field"><span>Cash counted (J$)</span><input className="input num !text-lg" inputMode="decimal" value={counted} onChange={e => setCounted(e.target.value.replace(/[^\d.]/g, ''))} data-autofocus /></label>
          <label className="field"><span>Notes (optional)</span><input className="input" value={notes} onChange={e => setNotes(e.target.value)} /></label>
          {err && <p role="alert" className="text-brand-hi text-sm">{err}</p>}
          <button className="btn btn-primary">Next</button></form>
      ) : (
        <div className="grid gap-3"><p>Close the till with <b className="num">{jmd(Number(counted))}</b> counted? The system works out what was expected from today's cash sales and records any difference.</p>
          {err && <p role="alert" className="text-brand-hi text-sm">{err}</p>}
          <div className="flex gap-2"><button className="btn btn-ghost" onClick={() => setStep(1)}>Back</button>
            <button className="btn btn-primary flex-1" disabled={busy} onClick={async () => { setBusy(true); setErr(''); try { setResult((await api.closeDrawer(Number(counted), notes)) || {}); toast('Till closed'); onDone() } catch (e) { setErr(errInfo(e).message) } finally { setBusy(false) } }}>{busy ? <Tacho size={20} /> : 'Close the till'}</button></div></div>
      )}
    </Sheet>
  )
}
