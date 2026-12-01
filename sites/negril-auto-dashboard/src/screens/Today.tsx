import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { api } from '../data'
import { useApp, useLoad } from '../lib/store'
import { navigate } from '../lib/router'
import { addDays, ago, hourJM, jmd, PAY_LABEL, startOfDayJM, ymdJM } from '../lib/format'
import type { LiveEvent, Part, Quote, Reservation, Sale, SiteEvent } from '../lib/types'
import { CountUp, EASE, ErrorNote, HourBars, PageHeader, Skeleton, Tile } from '../components/ui'
import { IBox, IGlobe, IPhone, IPlus, IQuotes, ISell } from '../components/icons'


interface FeedItem { id: string; at: string; text: string; kind: 'quote' | 'sale' | 'reserve' | 'site'; fresh?: boolean }
const quoteText = (q: Quote) => `Quote from ${q.customer_name.split(' ')[0]} · ${q.make_model}${q.year ? ' ' + q.year : ''} · ${q.part_requested}`
const saleText = (s: Sale) => `Sale #${s.receipt_no} · ${jmd(s.total)} · ${PAY_LABEL[s.payment_method] || s.payment_method}`
const resText = (r: Reservation) => `Reservation #${r.reservation_no} from ${r.customer_name.split(' ')[0]} · pay at store`
const siteText = (e: SiteEvent) => ({ call_tapped: 'Call Now tapped on the website', directions_tapped: 'Get Directions tapped on the website', whatsapp_tapped: 'WhatsApp tapped on the website',
  email_tapped: 'Email tapped on the website', quote_sent: 'Quote request sent from the website', reserve_sent: 'Reservation sent from the website' } as Record<string, string>)[e.event_type]
const FEED_SITE = new Set(['call_tapped', 'directions_tapped', 'whatsapp_tapped', 'email_tapped', 'reserve_sent'])
const countable = (s: Sale) => s.status !== 'void' && s.status !== 'refunded'
const KIND = {
  sale: { label: 'Sale', icon: ISell, tint: 'bg-[#E5484D]/15 text-[#FF7A7E]' },
  quote: { label: 'Quote request', icon: IQuotes, tint: 'bg-amber/12 text-amber' },
  reserve: { label: 'Reservation', icon: IBox, tint: 'bg-[#338CED]/15 text-[#7DB5F5]' },
  site: { label: 'Website', icon: IGlobe, tint: 'bg-white/[.07] text-muted' },
} as const

export default function Today() {
  const { onLive, settings, can, me } = useApp()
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
  const [ring, setRing] = useState(false)
  useEffect(() => { if (!pulse) return; setRing(true); const t = setTimeout(() => setRing(false), 950); return () => clearTimeout(t) }, [pulse])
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
  const tileState = (l: { loading: boolean; error: string | null }) => (l.loading && !l.error ? <Skeleton className="h-8 w-24" /> : l.error ? <span className="text-faint">—</span> : null)
  const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Jamaica', hour: 'numeric', hourCycle: 'h23' }).format(new Date(now)))
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const first = me?.name?.split(' ')[0]
  const newQ = q.filter(x => x.status === 'new').length
  const maxTop = Math.max(1, ...top.map(([, n]) => n))

  return (
    <div>
      <PageHeader title="Today" action={can.sell ? <button className="btn btn-primary" onClick={() => navigate('sell')}><IPlus width={17} height={17} />New sale</button> : undefined}>
        <p className="text-muted mt-2">{greet}{first ? `, ${first}` : ''}. <span className="text-faint">{new Intl.DateTimeFormat('en-JM', { timeZone: 'America/Jamaica', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</span></p>
      </PageHeader>

      <section aria-label="Today's numbers" className="grid grid-cols-12 gap-3 sm:gap-4">
        {/* the one hero figure on this screen, with today's hours under it */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .4, ease: EASE }}
          className={`card hero-card col-span-12 xl:col-span-6 xl:row-span-3 p-5 sm:p-6 flex flex-col ${ring ? 'pulse-ring' : ''}`}>
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-[.8125rem] font-medium text-muted">Sales today</div>
              <div className="mt-3 display text-[2.75rem] sm:text-[3.75rem] tracking-[-.05em] leading-none whitespace-nowrap">{tileState(sales) ?? <CountUp value={total} money />}</div>
              <div className="mt-3 text-sm text-faint">{todaySales.length ? `${todaySales.length} sale${todaySales.length === 1 ? '' : 's'} · average ${jmd(total / todaySales.length)}` : 'No sales yet today'}</div>
            </div>
            <span className="badge badge-ok shrink-0"><span className="ping text-ok" aria-hidden="true" />Live</span>
          </div>
          <div className="mt-6 xl:mt-auto xl:pt-4">
            <h2 className="sr-only">Sales by hour</h2>
            {sales.error ? <ErrorNote error={sales.error} retry={sales.reload} /> : sales.loading ? <Skeleton className="h-[230px]" />
              : <HourBars data={byHour} height={230} />}
          </div>
        </motion.div>
        <Tile index={1} span="col-span-6 lg:col-span-4 xl:col-span-3" label="Number of sales" icon={<ISell width={16} height={16} />}>{tileState(sales) ?? <CountUp value={todaySales.length} />}</Tile>
        <Tile index={2} span="col-span-6 lg:col-span-4 xl:col-span-3" label="New quote requests" onClick={() => navigate('quotes')} tone={newQ ? 'warn' : undefined}>{tileState(quotes) ?? <CountUp value={newQ} />}</Tile>
        <Tile index={3} span="col-span-6 lg:col-span-4 xl:col-span-3" label="Waiting for a price" onClick={() => navigate('quotes')}>{tileState(quotes) ?? <CountUp value={q.filter(x => x.status === 'pricing').length} />}</Tile>
        <Tile index={4} span="col-span-6 lg:col-span-4 xl:col-span-3" label="Low-stock parts" tone={low.length ? 'bad' : undefined} onClick={() => navigate('inventory?filter=low')}>{tileState(parts) ?? <CountUp value={low.length} />}</Tile>
        <Tile index={5} span="col-span-6 lg:col-span-4 xl:col-span-3" label="Website visitors today" icon={<IGlobe width={16} height={16} />}>{tileState(events) ?? <CountUp value={visitors} />}</Tile>
        <Tile index={6} span="col-span-6 lg:col-span-4 xl:col-span-3" label="Calls / directions tapped" icon={<IPhone width={16} height={16} />}>{tileState(events) ?? <CountUp value={taps} />}</Tile>
      </section>

      <div className="grid grid-cols-12 gap-3 sm:gap-4 mt-3 sm:mt-4">
        <section aria-labelledby="feed-h" className="card col-span-12 lg:col-span-7 p-5 sm:p-6 min-h-[320px]">
          <div className="flex items-center gap-2.5 mb-4"><h2 id="feed-h" className="label">Live activity</h2><span className="ping text-ok" aria-hidden="true" /><span className="ml-auto text-xs text-faint">Website, counter and quotes</span></div>
          {(quotes.loading && sales.loading) ? <div className="grid gap-2">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-12" />)}</div>
            : feed.length === 0 ? <p className="text-muted text-sm">Nothing yet today. Quotes from the website, sales and taps on Call Now show up here the moment they happen.</p>
            : <ul className="relative grid" aria-live="polite">
              <span className="absolute left-[17px] top-3 bottom-3 w-px bg-gradient-to-b from-white/10 via-white/[.06] to-transparent" aria-hidden="true" />
              <AnimatePresence initial={false}>
                {feed.map(f => { const K = KIND[f.kind]; return (
                  <motion.li key={f.id} layout initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                    className="relative flex items-center gap-3.5 rounded-[14px] py-2 pr-2">
                    {f.fresh && <motion.span aria-hidden="true" className="absolute -inset-x-2 inset-y-0 rounded-[14px] bg-brand/15" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 2, ease: 'easeOut' }} />}
                    <span className={`relative w-9 h-9 shrink-0 rounded-full grid place-items-center ring-4 ring-[#0c0d0f] ${K.tint}`} aria-hidden="true"><K.icon width={16} height={16} /></span>
                    <span className="relative flex-1 min-w-0 text-[.9rem] leading-snug"><span className="sr-only">{K.label}: </span>{f.text}</span>
                    <span className="relative shrink-0 text-xs text-faint num">{ago(f.at, now)}</span>
                  </motion.li>) })}
              </AnimatePresence>
            </ul>}
        </section>
        <section aria-labelledby="top-h" className="card col-span-12 lg:col-span-5 lg:self-start p-5 sm:p-6">
          <h2 id="top-h" className="label">Top searches on the website</h2>
          <p className="text-sm text-faint mt-1 mb-5">Last 30 days. What people look for is what to stock.</p>
          {searches.loading ? <Skeleton className="h-40" /> : top.length === 0 ? <p className="text-sm text-muted">No searches yet. They appear as soon as visitors use the parts search on the website.</p>
            : <ol className="grid gap-1">{top.map(([t, n], i) => <li key={t}>
              <button className="w-full text-left rounded-[12px] px-2 py-2 -mx-2 hover:bg-white/[.04] transition-colors group" onClick={() => navigate(`inventory?q=${encodeURIComponent(t)}`)}>
                <span className="flex items-baseline gap-3 text-sm"><span className="text-faint num w-4">{i + 1}</span><span className="flex-1 font-medium first-letter:uppercase">{t}</span><span className="num text-muted">{n}<span className="sr-only"> search{n === 1 ? '' : 'es'}, look it up in Inventory</span></span></span>
                <span className="mt-2 ml-7 block h-1.5 rounded-full bg-white/[.05]"><span className="block h-full rounded-full bg-[#E5484D] transition-[width] duration-700" style={{ width: `${Math.max(4, (n / maxTop) * 100)}%` }} /></span>
              </button></li>)}</ol>}
        </section>
      </div>
    </div>
  )
}
