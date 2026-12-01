import { useEffect, useMemo, useState } from 'react'
import { api } from '../data'
import { useApp, useLoad } from '../lib/store'
import { navigate } from '../lib/router'
import { errInfo, fmtDate, fmtDateTime, jmd, STATUS_LABEL, telHref, waHref } from '../lib/format'
import type { Customer, Part } from '../lib/types'
import type { CustomerDetail } from '../data/api'
import { Empty, ErrorNote, PageHeader, Sheet, Skeleton, Tacho } from '../components/ui'
import { IPhone, ISearch, IWhatsApp } from '../components/icons'

export default function Customers() {
  const { settings } = useApp()
  const list = useLoad(() => api.customers())
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const all = (list.data || []).filter(c => settings?.sample_data_enabled !== false || !c.is_sample)
  const t = q.trim().toLowerCase(), digits = q.replace(/\D/g, '')
  const shown = all.filter(c => !t || (c.name || '').toLowerCase().includes(t) || (digits.length >= 3 && (c.phone || '').replace(/\D/g, '').includes(digits)) || (c.email || '').toLowerCase().includes(t))
  return (
    <div>
      <PageHeader title="Customers" action={<button className="btn btn-primary" onClick={() => setAdding(true)}>Add customer</button>} />
      <div className="grid grid-cols-12 gap-4 items-start">
        <section className="col-span-12 lg:col-span-5 grid gap-3" aria-label="Customer list">
          <label className="relative block"><span className="sr-only">Search customers</span><ISearch className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input !pl-10" placeholder="Search name, phone or email" value={q} onChange={e => setQ(e.target.value)} /></label>
          {list.error && <ErrorNote error={list.error} retry={list.reload} />}
          {list.loading ? <div className="grid gap-2">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-14" />)}</div>
            : shown.length === 0 ? <Empty title={all.length ? 'No match' : 'No customers yet'}>{all.length ? 'Try a different name or the last digits of the phone.' : 'Customers are added when you attach them to a sale, or with Add customer.'}</Empty>
            : <ul className="card divide-y divide-line overflow-hidden">{shown.slice(0, 200).map(c => <li key={c.id}>
              <button className={`w-full text-left px-4 py-3 min-h-14 flex items-center gap-3 hover:bg-white/[.03] ${sel === c.id ? 'bg-white/[.05]' : ''}`} onClick={() => setSel(c.id)} aria-current={sel === c.id ? 'true' : undefined}>
                <span className="flex-1 min-w-0"><span className="block font-semibold truncate">{c.name || 'No name'}{c.is_sample && <span className="badge badge-warn ml-1.5">Sample</span>}</span><span className="block text-sm text-muted">{c.phone || '—'}</span></span>
                <span className="text-xs text-faint">Last seen {fmtDate(c.last_seen)}</span></button></li>)}</ul>}
        </section>
        <section className="col-span-12 lg:col-span-7" aria-label="Customer profile">
          {sel ? <Profile id={sel} onChanged={c => list.setData(l => (l || []).map(x => (x.id === c.id ? c : x)))} /> : <div className="card p-8 text-center text-muted hidden lg:block">Pick a customer to see their vehicles, quotes and purchases.</div>}
        </section>
      </div>
      <AddCustomer open={adding} onClose={() => setAdding(false)} onAdded={c => { list.setData(l => [c, ...(l || [])]); setSel(c.id) }} />
    </div>
  )
}

function Profile({ id, onChanged }: { id: string; onChanged: (c: Customer) => void }) {
  const { toast, can } = useApp()
  const d = useLoad<CustomerDetail>(() => api.customerDetail(id), [id])
  const parts = useLoad<Part[]>(() => api.parts())
  const [notes, setNotes] = useState('')
  const [veh, setVeh] = useState({ make: '', model: '', year: '', engine: '' })
  useEffect(() => { setNotes(d.data?.customer.notes || '') }, [d.data])
  const fitting = useMemo(() => {
    if (!d.data || !parts.data) return []
    const keys = d.data.vehicles.flatMap(v => [v.make, v.model, v.engine, `${v.make} ${v.model || ''}`.trim()].filter(Boolean).map(s => String(s).toLowerCase()))
    return parts.data.filter(p => p.active && p.stock_qty > 0 && p.fits.some(f => keys.some(k => k.length > 2 && f.toLowerCase().includes(k)))).slice(0, 8)
  }, [d.data, parts.data])
  if (d.loading) return <div className="grid gap-3"><Skeleton className="h-28" /><Skeleton className="h-40" /></div>
  if (d.error || !d.data) return <ErrorNote error={d.error || 'Not found'} retry={d.reload} />
  const { customer: c, vehicles, quotes, sales } = d.data
  const paid = sales.filter(s => s.status !== 'void' && s.status !== 'refunded')
  const spent = paid.reduce((a, s) => a + Number(s.total), 0)
  return (
    <div className="grid gap-4">
      <div className="card p-5 grid gap-3">
        <div className="flex flex-wrap items-start gap-3"><div className="flex-1 min-w-0"><h2 className="display text-xl">{c.name || 'No name'}</h2><p className="text-muted text-sm">{c.phone}{c.email ? ` · ${c.email}` : ''}</p></div>
          {c.phone && <><a className="btn btn-quiet btn-sm" href={telHref(c.phone)}><IPhone width={15} />Call</a><a className="btn btn-quiet btn-sm" target="_blank" rel="noopener" href={waHref(c.phone, `Hi ${c.name?.split(' ')[0] || ''}, this is Negril Auto.`)}><IWhatsApp width={15} />WhatsApp</a></>}</div>
        <dl className="grid grid-cols-3 gap-3 text-sm">
          <div><dt className="text-muted text-xs uppercase tracking-wider">Total spent</dt><dd className="num font-extrabold text-lg">{jmd(spent)}</dd></div>
          <div><dt className="text-muted text-xs uppercase tracking-wider">Purchases</dt><dd className="num font-extrabold text-lg">{paid.length}</dd></div>
          <div><dt className="text-muted text-xs uppercase tracking-wider">Last visit</dt><dd className="font-semibold">{fmtDate(c.last_seen)}</dd></div>
        </dl>
        <label className="field"><span>Notes</span><textarea className="input" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Preferences, credit terms, anything useful" /></label>
        <button className="btn btn-ghost justify-self-start" disabled={notes === (c.notes || '')} onClick={async () => { try { const s = await api.saveCustomer(c.id, { notes }); onChanged(s); d.setData(x => (x ? { ...x, customer: s } : x)); toast('Notes saved') } catch (e) { toast(errInfo(e).message, { tone: 'bad' }) } }}>Save notes</button>
      </div>
      <div className="card p-5 grid gap-3">
        <h3 className="label">Vehicles</h3>
        {vehicles.length === 0 ? <p className="text-sm text-muted">No vehicles yet.</p> : <ul className="flex flex-wrap gap-2">{vehicles.map(v => <li key={v.id} className="badge badge-muted !text-[.75rem] !normal-case !tracking-normal">{[v.year, v.make, v.model, v.engine && `(${v.engine})`].filter(Boolean).join(' ')}</li>)}</ul>}
        <form className="grid grid-cols-2 sm:grid-cols-5 gap-2" onSubmit={async e => { e.preventDefault(); if (!veh.make.trim()) return
          try { const v = await api.addVehicle({ customer_id: c.id, make: veh.make.trim(), model: veh.model.trim() || null, year: veh.year ? Number(veh.year) : null, engine: veh.engine.trim() || null }); d.setData(x => (x ? { ...x, vehicles: [...x.vehicles, v] } : x)); setVeh({ make: '', model: '', year: '', engine: '' }) } catch (er) { toast(errInfo(er).message, { tone: 'bad' }) } }}>
          <input className="input" placeholder="Make" aria-label="Make" value={veh.make} onChange={e => setVeh(x => ({ ...x, make: e.target.value }))} />
          <input className="input" placeholder="Model" aria-label="Model" value={veh.model} onChange={e => setVeh(x => ({ ...x, model: e.target.value }))} />
          <input className="input" placeholder="Year" aria-label="Year" inputMode="numeric" maxLength={4} value={veh.year} onChange={e => setVeh(x => ({ ...x, year: e.target.value.replace(/\D/g, '') }))} />
          <input className="input" placeholder="Engine (e.g. 4HL1)" aria-label="Engine" value={veh.engine} onChange={e => setVeh(x => ({ ...x, engine: e.target.value }))} />
          <button className="btn btn-ghost" disabled={!veh.make.trim()}>Add vehicle</button></form>
      </div>
      <div className="card p-5 grid gap-2">
        <h3 className="label">Parts this customer's vehicle may need</h3>
        {vehicles.length === 0 ? <p className="text-sm text-muted">Add a vehicle to see matching parts in stock.</p> : fitting.length === 0 ? <p className="text-sm text-muted">No in-stock parts list this vehicle in "Fits" yet.</p>
          : <ul className="grid sm:grid-cols-2 gap-2">{fitting.map(p => <li key={p.id} className="card-raised p-3 flex items-center gap-2"><span className="flex-1 text-sm font-semibold">{p.name}<span className="block text-xs text-muted">{p.fits.join(', ')}</span></span>
            {can.sell && <button className="btn btn-quiet btn-sm" onClick={() => navigate(`sell?add=${p.id}`)}>Sell</button>}</li>)}</ul>}
      </div>
      <div className="card p-5 grid gap-2">
        <h3 className="label">Quotes</h3>
        {quotes.length === 0 ? <p className="text-sm text-muted">No quotes.</p> : <ul className="grid gap-1 text-sm">{quotes.map(q => <li key={q.id} className="flex gap-3"><span className="flex-1">{q.part_requested} · {q.make_model}</span><span className="badge badge-muted">{STATUS_LABEL[q.status]}</span><span className="text-faint text-xs">{fmtDate(q.created_at)}</span></li>)}</ul>}
        <h3 className="label mt-3">Purchases</h3>
        {sales.length === 0 ? <p className="text-sm text-muted">No purchases yet.</p> : <ul className="grid gap-1 text-sm">{sales.map(s => <li key={s.id} className="flex gap-3"><span className="flex-1">Receipt #{s.receipt_no}{s.status !== 'paid' ? ` · ${s.status.replace('_', ' ')}` : ''}</span><span className="num font-semibold">{jmd(s.total)}</span><span className="text-faint text-xs">{fmtDateTime(s.sold_at)}</span></li>)}</ul>}
      </div>
    </div>
  )
}

function AddCustomer({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: (c: Customer) => void }) {
  const [f, setF] = useState({ name: '', phone: '', email: '' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  useEffect(() => { if (open) { setF({ name: '', phone: '', email: '' }); setErr('') } }, [open])
  return (
    <Sheet open={open} onClose={onClose} title="Add customer">
      <form className="grid gap-3" onSubmit={async e => { e.preventDefault(); if (!f.name.trim() || !f.phone.trim()) return setErr('Name and phone are needed.'); setBusy(true)
        try { onAdded(await api.saveCustomer(null, { name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim() || null })); onClose() } catch (er) { setErr(errInfo(er).message) } finally { setBusy(false) } }}>
        <label className="field"><span>Name</span><input className="input" value={f.name} onChange={e => setF(x => ({ ...x, name: e.target.value }))} data-autofocus /></label>
        <label className="field"><span>Phone</span><input className="input" inputMode="tel" placeholder="876-555-1234" value={f.phone} onChange={e => setF(x => ({ ...x, phone: e.target.value }))} /></label>
        <label className="field"><span>Email (optional)</span><input className="input" type="email" value={f.email} onChange={e => setF(x => ({ ...x, email: e.target.value }))} /></label>
        {err && <p role="alert" className="text-brand-hi text-sm">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? <Tacho size={20} /> : 'Add customer'}</button>
      </form>
    </Sheet>
  )
}
