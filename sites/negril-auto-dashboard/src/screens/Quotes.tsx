import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { flushSync } from 'react-dom'
import { api } from '../data'
import { useApp, useLoad } from '../lib/store'
import { navigate, useRoute } from '../lib/router'
import { ageMin, ago, errInfo, fmtDateTime, jmd, STATUS_LABEL, telHref, waHref } from '../lib/format'
import { QUOTE_STATUSES, type ContactMethod, type Quote, type QuoteStatus } from '../lib/types'
import { CountUp, ErrorNote, PageHeader, Sheet, Skeleton, Tacho } from '../components/ui'
import { IPhone, ISearch, IWhatsApp } from '../components/icons'

const COL_TONE: Record<QuoteStatus, string> = { new: 'bg-brand', pricing: 'bg-amber', quoted: 'bg-[#62B0EA]', won: 'bg-ok', lost: 'bg-faint' }
const open = (s: QuoteStatus) => s === 'new' || s === 'pricing' || s === 'quoted'

export default function Quotes() {
  const { onLive, toast, settings, can } = useApp()
  const route = useRoute()
  const list = useLoad(() => api.quotes())
  const [q, setQ] = useState('')
  const [dragId, setDragId] = useState<string | null>(null)
  const [over, setOver] = useState<QuoteStatus | null>(null)
  const [ask, setAsk] = useState<{ quote: Quote; to: QuoteStatus } | null>(null)
  const [detail, setDetail] = useState<Quote | null>(null)
  const [creating, setCreating] = useState(route.params.get('new') === '1')
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t) }, [])
  useEffect(() => onLive(e => {
    if (e.table !== 'quotes') return
    const row = e.row as unknown as Quote
    list.setData(l => { const a = l || []; return a.some(x => x.id === row.id) ? a.map(x => (x.id === row.id ? row : x)) : [row, ...a] })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [onLive])

  const all = (list.data || []).filter(x => settings?.sample_data_enabled !== false || !x.is_sample)
  const t = q.trim().toLowerCase()
  const shown = all.filter(x => !t || `${x.customer_name} ${x.phone} ${x.make_model} ${x.year || ''} ${x.part_requested}`.toLowerCase().includes(t))
  const cols = useMemo(() => Object.fromEntries(QUOTE_STATUSES.map(s => [s, shown.filter(x => x.status === s).sort((a, b) => (open(s) ? a.created_at.localeCompare(b.created_at) : (b.closed_at || b.updated_at).localeCompare(a.closed_at || a.updated_at)))])) as Record<QuoteStatus, Quote[]>, [shown])
  const recent = all.filter(x => (x.status === 'won' || x.status === 'lost') && ageMin(x.closed_at || x.status_changed_at, now) < 60 * 24 * 30)
  const won = recent.filter(x => x.status === 'won').length, rate = recent.length ? Math.round((won / recent.length) * 100) : null

  async function move(quote: Quote, to: QuoteStatus, extra: Partial<Quote> = {}) {
    if (quote.status === to) return
    const before = { status: quote.status, quoted_amount: quote.quoted_amount, lost_reason: quote.lost_reason }
    list.setData(l => (l || []).map(x => (x.id === quote.id ? { ...x, status: to, ...extra } : x)))
    try {
      const saved = await api.updateQuote(quote.id, { status: to, ...extra, ...(to === 'quoted' && !quote.quoted_at ? { quoted_at: new Date().toISOString() } : {}) })
      list.setData(l => (l || []).map(x => (x.id === quote.id ? saved : x)))
      toast(`Moved to ${STATUS_LABEL[to]}`, { undo: async () => { const back = await api.updateQuote(quote.id, before); list.setData(l => (l || []).map(x => (x.id === quote.id ? back : x))) } })
    } catch (e) { list.setData(l => (l || []).map(x => (x.id === quote.id ? quote : x))); toast(errInfo(e).message, { tone: 'bad' }) }
  }
  const request = (quote: Quote, to: QuoteStatus) => { if (to === 'quoted' || to === 'lost') setAsk({ quote, to }); else void move(quote, to) }
  const colAt = (pt: { x: number; y: number }) => (document.elementsFromPoint(pt.x - scrollX, pt.y - scrollY).map(el => el.closest<HTMLElement>('[data-col]')).find(Boolean)?.dataset.col || null) as QuoteStatus | null
  const onDrop = (quote: Quote, pt: { x: number; y: number }) => { const to = colAt(pt); setOver(null); setDragId(null); if (to && to !== quote.status) request(quote, to) }
  const convert = (quote: Quote) => {
    const el = document.getElementById('qc-' + quote.id)
    if (el) flushSync(() => { el.style.viewTransitionName = 'quote-to-sale' })
    navigate(`sell?quote=${quote.id}`)
  }

  return (
    <div>
      <PageHeader title="Quotes" action={<button className="btn btn-primary" onClick={() => setCreating(true)}>New quote</button>}>
        <p className="text-sm text-muted mt-1">Won rate (30 days): <b className="text-text num">{rate === null ? '—' : `${rate}%`}</b>{recent.length ? <span className="text-faint"> · {won} won of {recent.length} closed</span> : null}</p>
      </PageHeader>
      <label className="relative block max-w-md mb-4"><span className="sr-only">Search quotes</span><ISearch className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input className="input !pl-10" placeholder="Search name, phone, vehicle or part" value={q} onChange={e => setQ(e.target.value)} /></label>
      {list.error && <ErrorNote error={list.error} retry={list.reload} />}
      <div className="scroll-x -mx-4 px-4 sm:mx-0 sm:px-0">
        <div className="grid grid-flow-col auto-cols-[minmax(272px,1fr)] gap-3 min-w-max xl:min-w-0 xl:grid-flow-row xl:grid-cols-5">
          {QUOTE_STATUSES.map(s => (
            <section key={s} data-col={s} aria-label={`${STATUS_LABEL[s]} quotes`}
              className={`rounded-[24px] border p-2.5 min-h-[50svh] transition-colors ${over === s ? 'border-amber/60 bg-amber/[.06]' : 'border-white/[.06] bg-white/[.025]'}`}>
              <h2 className="flex items-center gap-2 px-1.5 pb-2.5"><span className={`w-2 h-2 rounded-full ${COL_TONE[s]}`} aria-hidden="true" /><span className="label !text-text flex-1">{STATUS_LABEL[s]}</span>
                <span className="badge badge-muted"><CountUp value={cols[s].length} /></span></h2>
              {list.loading ? <div className="grid gap-2">{[0, 1].map(i => <Skeleton key={i} className="h-32" />)}</div> :
                <ul className="grid gap-2">
                  <AnimatePresence initial={false}>
                    {cols[s].map(x => <QuoteCard key={x.id} quote={x} now={now} dragging={dragId === x.id} onDragStart={id => setDragId(id)} onDragMove={pt => setOver(colAt(pt))} onDragEnd={pt => onDrop(x, pt)}
                      onMove={to => request(x, to)} onOpen={() => setDetail(x)} onConvert={() => convert(x)} canSell={can.sell} />)}
                  </AnimatePresence>
                  {cols[s].length === 0 && <li className="text-sm text-faint px-2 py-6 text-center">{s === 'new' ? 'New website and phone requests land here.' : 'Drag a card here.'}</li>}
                </ul>}
            </section>))}
        </div>
      </div>
      <PriceSheet ask={ask} onClose={() => setAsk(null)} onDone={(quote, to, extra) => { setAsk(null); void move(quote, to, extra) }} />
      <QuoteDetail quote={detail} onClose={() => setDetail(null)} onSaved={x => { list.setData(l => (l || []).map(y => (y.id === x.id ? x : y))); setDetail(x) }} onConvert={x => { setDetail(null); setTimeout(() => convert(x), 60) }} canSell={can.sell} />
      <NewQuote open={creating} onClose={() => { setCreating(false); if (route.params.get('new')) navigate('quotes', { replace: true }) }} onCreated={x => list.setData(l => [x, ...(l || [])])} />
    </div>
  )
}

function QuoteCard({ quote: x, now, dragging, onDragStart, onDragMove, onDragEnd, onMove, onOpen, onConvert, canSell }: { quote: Quote; now: number; dragging: boolean; onDragStart: (id: string) => void
  onDragMove: (pt: { x: number; y: number }) => void; onDragEnd: (pt: { x: number; y: number }) => void
  onMove: (to: QuoteStatus) => void; onOpen: () => void; onConvert: () => void; canSell: boolean }) {
  const [photo, setPhoto] = useState<string | null>(null)
  const controls = useDragControls()
  useEffect(() => { if (x.photo_path) api.quotePhotoUrl(x.photo_path).then(setPhoto).catch(() => {}) }, [x.photo_path])
  const age = ageMin(x.created_at, now), tone = !open(x.status) ? 'text-faint' : age > 240 ? 'text-brand-hi' : age > 60 ? 'text-amber' : 'text-muted'
  const msg = `Hi ${x.customer_name.split(' ')[0]}, this is Negril Auto about the ${x.part_requested} for your ${x.make_model}${x.year ? ' ' + x.year : ''}.`
  return (
    <li className="relative" style={{ zIndex: dragging ? 40 : undefined }}>
    <motion.div id={'qc-' + x.id} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: .96 }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }} drag dragControls={controls} dragListener={false} dragSnapToOrigin dragElastic={0.15} dragMomentum={false}
      whileDrag={{ scale: 1.02, boxShadow: '0 24px 48px rgba(0,0,0,.55)' }} onDragStart={() => onDragStart(x.id)} onDrag={(_, i) => onDragMove(i.point)} onDragEnd={(_, i) => onDragEnd(i.point)}
      className={`card-raised p-3 grid gap-2 ${dragging ? 'ring-1 ring-white/15 pointer-events-none' : ''}`}>
      <span role="button" tabIndex={-1} aria-hidden="true" title="Drag to another column" onPointerDown={e => controls.start(e)} data-grip
        className="absolute top-2 right-2 w-8 h-8 grid place-items-center rounded-[10px] text-faint hover:text-text cursor-grab active:cursor-grabbing touch-none select-none">⋮⋮</span>
      <button className="text-left grid gap-1 pr-7" onClick={onOpen}>
        <span className="flex items-start gap-2"><span className="font-bold flex-1 leading-tight">{x.customer_name}{x.is_sample && <span className="badge badge-warn ml-1.5">Sample</span>}</span>
          <span className={`text-xs num whitespace-nowrap ${tone}`} title={fmtDateTime(x.created_at)}>{open(x.status) ? ago(x.created_at, now) : ago(x.closed_at || x.status_changed_at, now)}</span></span>
        <span className="text-sm">{x.part_requested}</span>
        <span className="text-xs text-muted">{x.make_model}{x.year ? ` · ${x.year}` : ''} · {x.source.replace('_', '-')} · prefers {x.preferred_contact}</span>
        {x.quoted_amount !== null && <span className="text-sm num font-bold">{jmd(x.quoted_amount)}</span>}
        {photo && <img src={photo} alt={`Photo of the old part for ${x.customer_name}`} className="mt-1 rounded-lg h-24 w-full object-cover" loading="lazy" />}
      </button>
      <div className="flex flex-wrap gap-1.5 items-center">
        <a className="btn btn-quiet btn-sm" href={telHref(x.phone)} aria-label={`Call ${x.customer_name}`}><IPhone width={15} />Call</a>
        <a className="btn btn-quiet btn-sm" href={waHref(x.phone, msg)} target="_blank" rel="noopener" aria-label={`WhatsApp ${x.customer_name}`}><IWhatsApp width={15} />WhatsApp</a>
        {canSell && open(x.status) && <button className="btn btn-quiet btn-sm text-ok" onClick={onConvert}>Convert to sale</button>}
        <label className="ml-auto"><span className="sr-only">Move {x.customer_name}'s quote to</span>
          <select className="input !min-h-9 !w-auto !text-xs !pr-7" value={x.status} onChange={e => onMove(e.target.value as QuoteStatus)}>
            {QUOTE_STATUSES.map(s => <option key={s} value={s}>{s === x.status ? STATUS_LABEL[s] : `Move to ${STATUS_LABEL[s]}`}</option>)}</select></label>
      </div>
    </motion.div>
    </li>
  )
}

function PriceSheet({ ask, onClose, onDone }: { ask: { quote: Quote; to: QuoteStatus } | null; onClose: () => void; onDone: (q: Quote, to: QuoteStatus, extra: Partial<Quote>) => void }) {
  const [v, setV] = useState('')
  useEffect(() => { setV(ask?.to === 'quoted' && ask.quote.quoted_amount !== null ? String(ask.quote.quoted_amount) : '') }, [ask])
  if (!ask) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>
  const quoted = ask.to === 'quoted'
  return (
    <Sheet open onClose={onClose} title={quoted ? 'Quote a price' : 'Mark as lost'}>
      <form className="grid gap-3" onSubmit={e => { e.preventDefault(); if (quoted && !(Number(v) > 0)) return; onDone(ask.quote, ask.to, quoted ? { quoted_amount: Number(v) } : { lost_reason: v.trim() || null }) }}>
        <p className="text-sm text-muted">{ask.quote.customer_name} · {ask.quote.part_requested} · {ask.quote.make_model}</p>
        {quoted ? <label className="field"><span>Price quoted (J$)</span><input className="input num !text-lg" inputMode="decimal" value={v} onChange={e => setV(e.target.value.replace(/[^\d.]/g, ''))} data-autofocus placeholder="0.00" /></label>
          : <label className="field"><span>Reason (optional)</span><input className="input" value={v} onChange={e => setV(e.target.value)} placeholder="e.g. Bought elsewhere, price too high" data-autofocus /></label>}
        <button className="btn btn-primary" disabled={quoted && !(Number(v) > 0)}>{quoted ? `Save ${v ? jmd(Number(v)) : 'price'}` : 'Mark as lost'}</button>
      </form>
    </Sheet>
  )
}

function QuoteDetail({ quote, onClose, onSaved, onConvert, canSell }: { quote: Quote | null; onClose: () => void; onSaved: (q: Quote) => void; onConvert: (q: Quote) => void; canSell: boolean }) {
  const { me } = useApp()
  const [notes, setNotes] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { setNotes(quote?.notes || ''); setPhoto(null); if (quote?.photo_path) api.quotePhotoUrl(quote.photo_path).then(setPhoto).catch(() => {}) }, [quote])
  if (!quote) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>
  return (
    <Sheet open onClose={onClose} title={quote.customer_name}>
      <div className="grid gap-3">
        <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1.5 text-sm">
          <dt className="text-muted">Part</dt><dd>{quote.part_requested}</dd>
          <dt className="text-muted">Vehicle</dt><dd>{quote.make_model}{quote.year ? ` · ${quote.year}` : ''}</dd>
          <dt className="text-muted">Phone</dt><dd><a className="underline" href={telHref(quote.phone)}>{quote.phone}</a></dd>
          {quote.email && <><dt className="text-muted">Email</dt><dd><a className="underline" href={`mailto:${quote.email}`}>{quote.email}</a></dd></>}
          <dt className="text-muted">Prefers</dt><dd className="capitalize">{quote.preferred_contact}</dd>
          <dt className="text-muted">From</dt><dd className="capitalize">{quote.source.replace('_', '-')} · {fmtDateTime(quote.created_at)}</dd>
          <dt className="text-muted">Status</dt><dd>{STATUS_LABEL[quote.status]}{quote.quoted_amount !== null ? ` · ${jmd(quote.quoted_amount)}` : ''}{quote.lost_reason ? ` · ${quote.lost_reason}` : ''}</dd>
        </dl>
        {photo && <img src={photo} alt="Photo of the old part" className="rounded-lg max-h-72 w-full object-contain bg-black" />}
        <label className="field"><span>Notes</span><textarea className="input" value={notes} onChange={e => setNotes(e.target.value)} placeholder="What you found, supplier, price check…" /></label>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-ghost" disabled={busy || notes === (quote.notes || '')} onClick={async () => { setBusy(true); try { onSaved(await api.updateQuote(quote.id, { notes })) } finally { setBusy(false) } }}>{busy ? <Tacho size={20} /> : 'Save notes'}</button>
          {!quote.assigned_to && me && <button className="btn btn-quiet" onClick={async () => onSaved(await api.updateQuote(quote.id, { assigned_to: me.id }))}>Assign to me</button>}
          {canSell && open(quote.status) && <button className="btn btn-primary ml-auto" onClick={() => onConvert(quote)}>Convert to sale</button>}
        </div>
      </div>
    </Sheet>
  )
}

function NewQuote({ open: isOpen, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (q: Quote) => void }) {
  const { toast } = useApp()
  const blank = { customer_name: '', phone: '', make_model: '', year: '', part_requested: '', source: 'walk_in' as Quote['source'], preferred_contact: 'call' as ContactMethod }
  const [f, setF] = useState(blank)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (isOpen) { setF(blank); setErr('') } // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setF(x => ({ ...x, [k]: e.target.value }))
  return (
    <Sheet open={isOpen} onClose={onClose} title="New quote">
      <form className="grid gap-3" onSubmit={async e => {
        e.preventDefault(); setErr('')
        if (!f.customer_name.trim() || !f.phone.trim() || !f.make_model.trim() || !f.part_requested.trim()) return setErr('Fill in name, phone, vehicle and part.')
        setBusy(true)
        try { const q = await api.createQuote({ customer_name: f.customer_name.trim(), phone: f.phone.trim(), make_model: f.make_model.trim(), year: f.year ? Number(f.year) : null, part_requested: f.part_requested.trim(), source: f.source, preferred_contact: f.preferred_contact, status: 'new' })
          onCreated(q); toast('Quote added'); onClose() } catch (er) { setErr(errInfo(er).message) } finally { setBusy(false) }
      }}>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="field"><span>Name</span><input className="input" value={f.customer_name} onChange={set('customer_name')} data-autofocus /></label>
          <label className="field"><span>Phone</span><input className="input" inputMode="tel" placeholder="876-555-1234" value={f.phone} onChange={set('phone')} /></label>
          <label className="field"><span>Make &amp; model</span><input className="input" value={f.make_model} onChange={set('make_model')} /></label>
          <label className="field"><span>Year</span><input className="input" inputMode="numeric" maxLength={4} value={f.year} onChange={e => setF(x => ({ ...x, year: e.target.value.replace(/\D/g, '') }))} /></label>
        </div>
        <label className="field"><span>Part or accessory</span><input className="input" value={f.part_requested} onChange={set('part_requested')} /></label>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="field"><span>Came in by</span><select className="input" value={f.source} onChange={set('source')}><option value="walk_in">Walk-in</option><option value="phone">Phone</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option></select></label>
          <label className="field"><span>Prefers</span><select className="input" value={f.preferred_contact} onChange={set('preferred_contact')}><option value="call">Call</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option></select></label>
        </div>
        {err && <p role="alert" className="text-brand-hi text-sm">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? <Tacho size={20} /> : 'Add quote'}</button>
      </form>
    </Sheet>
  )
}
