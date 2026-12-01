import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { api } from '../data'
import { useApp, useLoad } from '../lib/store'
import { navigate } from '../lib/router'
import { addDays, ago, hourJM, jmd, PAY_LABEL, startOfDayJM, ymdJM } from '../lib/format'
import type { LiveEvent, Part, Quote, Reservation, Sale, SiteEvent } from '../lib/types'
import { CountUp, ErrorNote, PageHeader, Skeleton, Tile, WhenVisible } from '../components/ui'

const MoneyBars = lazy(() => import('../components/Charts').then(m => ({ default: m.MoneyBars })))

interface FeedItem { id: string; at: string; text: string; kind: 'quote' | 'sale' | 'reserve' | 'site'; fresh?: boolean }
const quoteText = (q: Quote) => `Quote from ${q.customer_name.split(' ')[0]} · ${q.make_model}${q.year ? ' ' + q.year : ''} · ${q.part_requested}`
const saleText = (s: Sale) => `Sale #${s.receipt_no} · ${jmd(s.total)} · ${PAY_LABEL[s.payment_method] || s.payment_method}`
const resText = (r: Reservation) => `Reservation #${r.reservation_no} from ${r.customer_name.split(' ')[0]} · pay at store`
const siteText = (e: SiteEvent) => ({ call_tapped: 'Call Now tapped on the website', directions_tapped: 'Get Directions tapped on the website', whatsapp_tapped: 'WhatsApp tapped on the website',
  email_tapped: 'Email tapped on the website', quote_sent: 'Quote request sent from the website', reserve_sent: 'Reservation sent from the website' } as Record<string, string>)[e.event_type]
const FEED_SITE = new Set(['call_tapped', 'directions_tapped', 'whatsapp_tapped', 'email_tapped', 'reserve_sent'])
const countable = (s: Sale) => s.status !== 'void' && s.status !== 'refunded'

export default function Today() {
  const { onLive, settings, can } = useApp()
  const today = ymdJM(), from = startOfDayJM(today).toISOString(), to = startOfDayJM(addDays(today, 1)).toISOString()
  const showSample = settings?.sample_data_enabled !== false
  const keep = <T extends { is_sample?: boolean }>(rows: T[]) => (showSample ? rows : rows.filter(r => !r.is_sample))
  const sales = useLoad(() => api.sales(from, to), [from])
  const quotes = useLoad(() => api.quotes())
  const parts = useLoad(() => api.parts())
  const events = useLoad(() => api.siteEvents(from))
  const searches = useLoad(() => api.siteEvents(startOfDayJM(addDays(today, -30)).toISOString()), [today])
  const reserves = useLoad(() => api.reservations(from), [from])
  const [feed, setFeed] = useState<FeedItem[]>([])
  const [pulse, setPulse] = useState(0)
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t) }, [])

  // first feed: today's quotes, sales, reservations and website taps, newest first
  useEffect(() => {
    if (!quotes.data && !sales.data) return
    const items: FeedItem[] = [
      ...keep(quotes.data || []).filter(q => q.created_at >= from).map(q => ({ id: 'q' + q.id, at: q.created_at, text: quoteText(q), kind: 'quote' as const })),
      ...keep(sales.data || []).map(s => ({ id: 's' + s.id, at: s.sold_at, text: saleText(s), kind: 'sale' as const })),
      ...keep(reserves.data || []).map(r => ({ id: 'r' + r.id, at: r.created_at, text: resText(r), kind: 'reserve' as const })),
      ...(events.data || []).filter(e => FEED_SITE.has(e.event_type)).map(e => ({ id: 'e' + e.id, at: e.created_at, text: siteText(e) || e.event_type, kind: 'site' as const })),
    ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 14)
    setFeed(items)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotes.data, sales.data, reserves.data, events.data, showSample])

  // live: new things slide into the feed and the tiles roll up
  useEffect(() => onLive((e: LiveEvent) => {
    const push = (f: FeedItem) => setFeed(list => (list.some(x => x.id === f.id) ? list : [{ ...f, fresh: true }, ...list].slice(0, 14)))
    if (e.table === 'quotes') {
      const q = e.row as unknown as Quote
      quotes.setData(list => { const l = list || []; return l.some(x => x.id === q.id) ? l.map(x => (x.id === q.id ? q : x)) : [q, ...l] })
      if (e.type === 'INSERT') push({ id: 'q' + q.id, at: q.created_at, text: quoteText(q), kind: 'quote' })
    } else if (e.table === 'sales') {
      const s = e.row as unknown as Sale
      if (s.sold_at >= from && s.sold_at < to) sales.setData(list => { const l = list || []; return l.some(x => x.id === s.id) ? l.map(x => (x.id === s.id ? s : x)) : [s, ...l] })
      if (e.type === 'INSERT') { push({ id: 's' + s.id, at: s.sold_at, text: saleText(s), kind: 'sale' }); setPulse(p => p + 1) }
    } else if (e.table === 'reservations' && e.type === 'INSERT') {
      const r = e.row as unknown as Reservation; reserves.setData(l => [r, ...(l || [])]); push({ id: 'r' + r.id, at: r.created_at, text: resText(r), kind: 'reserve' })
    } else if (e.table === 'site_events' && e.type === 'INSERT') {
      const ev = e.row as unknown as SiteEvent; events.setData(l => [ev, ...(l || [])])
      if (ev.event_type === 'search') searches.setData(l => [ev, ...(l || [])])
      if (FEED_SITE.has(ev.event_type)) push({ id: 'e' + ev.id, at: ev.created_at, text: siteText(ev) || ev.event_type, kind: 'site' })
    } else if (e.table === 'parts') {
      const p = e.row as unknown as Part; parts.setData(l => (l ? l.map(x => (x.id === p.id ? { ...x, ...p } : x)) : l))
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [onLive, from, to])

  const todaySales = keep(sales.data || []).filter(countable)
  const total = todaySales.reduce((a, s) => a + Number(s.total), 0)
  const q = keep(quotes.data || [])
  const low = (parts.data || []).filter(p => p.active && p.stock_qty <= p.reorder_level)
  const ev = events.data || []
  const visitors = new Set(ev.filter(e => e.event_type === 'page_view').map(e => e.session_id || String(e.id))).size
  const taps = ev.filter(e => e.event_type === 'call_tapped' || e.event_type === 'directions_tapped').length
  const byHour = useMemo(() => {
    const h = Array.from({ length: 24 }, (_, i) => ({ label: `${i % 12 || 12}${i < 12 ? 'a' : 'p'}`, value: 0 }))
    todaySales.forEach(s => { h[hourJM(s.sold_at)].value += Number(s.total) })
    const first = Math.min(8, ...todaySales.map(s => hourJM(s.sold_at))), last = Math.max(18, ...todaySales.map(s => hourJM(s.sold_at)))
    return h.slice(first, last + 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sales.data, showSample])
  const top = useMemo(() => {
    const m = new Map<string, number>()
    ;(searches.data || []).filter(e => e.event_type === 'search' && e.search_term).forEach(e => { const t = e.search_term!.trim().toLowerCase(); m.set(t, (m.get(t) || 0) + 1) })
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)
  }, [searches.data])
  const tileState = (l: { loading: boolean; error: string | null }) => (l.loading && !l.error ? <Skeleton className="h-7 w-24" /> : l.error ? <span className="text-faint">—</span> : null)

  return (
    <div>
      <PageHeader title="Today" action={can.sell ? <button className="btn btn-primary" onClick={() => navigate('sell')}>New sale</button> : undefined}>
        <p className="text-muted text-sm mt-1">{new Intl.DateTimeFormat('en-JM', { timeZone: 'America/Jamaica', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</p>
      </PageHeader>
      <section aria-label="Today's numbers" className="grid grid-cols-12 gap-4">
        <Tile index={0} span="col-span-12 sm:col-span-6 lg:col-span-4 xl:col-span-3" label="Sales today" pulseKey={pulse}>{tileState(sales) ?? <CountUp value={total} money />}</Tile>
        <Tile index={1} label="Number of sales">{tileState(sales) ?? <CountUp value={todaySales.length} />}</Tile>
        <Tile index={2} label="New quote requests" onClick={() => navigate('quotes')} tone={q.filter(x => x.status === 'new').length ? 'warn' : undefined}>{tileState(quotes) ?? <CountUp value={q.filter(x => x.status === 'new').length} />}</Tile>
        <Tile index={3} label="Waiting for a price" onClick={() => navigate('quotes')}>{tileState(quotes) ?? <CountUp value={q.filter(x => x.status === 'pricing').length} />}</Tile>
        <Tile index={4} span="col-span-6 lg:col-span-4" label="Low-stock parts" tone={low.length ? 'bad' : undefined} onClick={() => navigate('inventory?filter=low')}>{tileState(parts) ?? <CountUp value={low.length} />}</Tile>
        <Tile index={5} span="col-span-6 lg:col-span-4" label="Website visitors today">{tileState(events) ?? <CountUp value={visitors} />}</Tile>
        <Tile index={5} span="col-span-12 sm:col-span-6 lg:col-span-4" label="Calls / directions tapped" hint="Taps on Call Now and Get Directions on the website">{tileState(events) ?? <CountUp value={taps} />}</Tile>
      </section>

      <div className="grid grid-cols-12 gap-4 mt-4">
        <section aria-labelledby="feed-h" className="card col-span-12 lg:col-span-5 p-5 min-h-[320px]">
          <div className="flex items-center gap-2 mb-3"><h2 id="feed-h" className="label">Live activity</h2><span className="w-1.5 h-1.5 rounded-full bg-ok" aria-hidden="true" /></div>
          {(quotes.loading && sales.loading) ? <div className="grid gap-2">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-12" />)}</div>
            : feed.length === 0 ? <p className="text-muted text-sm">Nothing yet today. Quotes from the website, sales and taps on Call Now show up here the moment they happen.</p>
            : <ul className="grid gap-1.5" aria-live="polite">
              <AnimatePresence initial={false}>
                {feed.map(f => (
                  <motion.li key={f.id} layout initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                    className="relative flex items-start gap-3 rounded-[10px] px-3 py-2.5">
                    {f.fresh && <motion.span aria-hidden="true" className="absolute inset-0 rounded-[10px] bg-brand/15" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 2, ease: 'easeOut' }} />}
                    <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${f.kind === 'sale' ? 'bg-ok' : f.kind === 'quote' ? 'bg-brand' : f.kind === 'reserve' ? 'bg-amber' : 'bg-faint'}`} aria-hidden="true" />
                    <span className="relative flex-1 min-w-0 text-[.92rem]">{f.text}<span className="block text-xs text-faint">{ago(f.at, now)}</span></span>
                  </motion.li>))}
              </AnimatePresence>
            </ul>}
        </section>
        <section aria-labelledby="hour-h" className="card col-span-12 lg:col-span-7 p-5">
          <div className="flex items-baseline gap-3 mb-2"><h2 id="hour-h" className="label">Sales by hour</h2><span className="text-sm text-muted num">{jmd(total)}</span></div>
          {sales.error ? <ErrorNote error={sales.error} retry={sales.reload} /> : sales.loading ? <Skeleton className="h-[220px]" />
            : <WhenVisible height={220}><Suspense fallback={<Skeleton className="h-[220px]" />}><MoneyBars id="today-hours" data={byHour} /></Suspense></WhenVisible>}
        </section>
        <section aria-labelledby="top-h" className="card col-span-12 p-5">
          <h2 id="top-h" className="label mb-1">Top searches on the website</h2>
          <p className="text-sm text-muted mb-3">Last 30 days. What people look for is what to stock.</p>
          {searches.loading ? <Skeleton className="h-16" /> : top.length === 0 ? <p className="text-sm text-muted">No searches yet. They appear as soon as visitors use the parts search on the website.</p>
            : <ol className="flex flex-wrap gap-2">{top.map(([t, n], i) => <li key={t}><button className="chip !text-text !border-amber/40" onClick={() => navigate(`inventory?q=${encodeURIComponent(t)}`)}>
              <span className="text-amber num">{i + 1}</span>{t}<span className="text-faint num">×{n}</span></button></li>)}</ol>}
        </section>
      </div>
    </div>
  )
}
