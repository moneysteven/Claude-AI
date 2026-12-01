import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react'
import { motion } from 'motion/react'

/** Opening hours as a store clock: a live 24-hour dial for the chosen day, a week of draggable time bars with a "now" line,
 *  and the exact OPEN NOW / CLOSED badge the website shows (same rule as the website: open when open <= now < close, Jamaica time). */
export type DayRange = { open: string; close: string } | null
export type HoursMap = Record<string, DayRange>
export const DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']] as const
const KEYS = DAYS.map(d => d[0])
const STEP = 15, GAP = 30, DAY_END = 1439

const toMin = (t?: string) => { const [h, m] = String(t || '').split(':').map(Number); return Number.isFinite(h) ? Math.min(DAY_END, h * 60 + (Number.isFinite(m) ? m : 0)) : 0 }
const toHHMM = (m: number) => { const v = Math.max(0, Math.min(DAY_END, Math.round(m))); return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}` }
export const fmt12 = (m: number) => { const h = Math.floor(m / 60) % 24, mm = m % 60; return `${h % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}` }
const span = (r: DayRange) => (r ? Math.max(0, toMin(r.close) - toMin(r.open)) : 0)
const dur = (m: number) => { const h = Math.floor(m / 60), mm = m % 60; return h && mm ? `${h} h ${mm} min` : h ? `${h} h` : `${mm} min` }
const snap = (m: number) => Math.round(m / STEP) * STEP

function nowJM(at: number) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Jamaica', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(new Date(at)).map(x => [x.type, x.value]))
  return { day: String(p.weekday).toLowerCase().slice(0, 3), min: Number(String(p.hour).replace('24', '00')) * 60 + Number(p.minute) }
}
/** the website's rule, plus what happens next */
export function storeStatus(hours: HoursMap, at: number) {
  const { day, min } = nowJM(at), r = hours[day]
  if (r && min >= toMin(r.open) && min < toMin(r.close)) return { open: true, line: `Closes in ${dur(toMin(r.close) - min)}`, sub: `at ${fmt12(toMin(r.close))}` }
  if (r && min < toMin(r.open)) return { open: false, line: `Opens in ${dur(toMin(r.open) - min)}`, sub: `today at ${fmt12(toMin(r.open))}` }
  const i = KEYS.indexOf(day as typeof KEYS[number])
  for (let k = 1; k <= 7; k++) { const d = KEYS[(i + k) % 7], n = hours[d]; if (n) return { open: false, line: k === 1 ? 'Opens tomorrow' : `Opens ${DAYS[(i + k) % 7][1]}`, sub: `at ${fmt12(toMin(n.open))}` } }
  return { open: false, line: 'No opening hours set', sub: '' }
}

/* ---------- the dial ---------- */
const C = 120, R = 84
const pt = (m: number, r = R) => { const a = (m / 1440) * Math.PI * 2 - Math.PI / 2; return [C + r * Math.cos(a), C + r * Math.sin(a)] as const }
function arc(a: number, b: number) { const [x1, y1] = pt(a), [x2, y2] = pt(Math.max(a + 1, b)); return `M ${x1} ${y1} A ${R} ${R} 0 ${b - a > 720 ? 1 : 0} 1 ${x2} ${y2}` }

function Dial({ name, range, isToday, nowMin, status }: { name: string; range: DayRange; isToday: boolean; nowMin: number; status: ReturnType<typeof storeStatus> }) {
  const o = range ? toMin(range.open) : 0, c = range ? toMin(range.close) : 0
  const [hx, hy] = pt(nowMin), [ix, iy] = pt(nowMin, 46)
  const label = `${name}: ${range ? `open ${fmt12(o)} to ${fmt12(c)}` : 'closed'}.${isToday ? ` ${status.open ? 'Open now' : 'Closed now'}, ${status.line.toLowerCase()} ${status.sub}.` : ''}`
  return (
    <div className="relative w-full max-w-[280px] aspect-square mx-auto" role="img" aria-label={label}>
      <svg viewBox="0 0 240 240" className="w-full h-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id="hrs-arc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FF5A5F" /><stop offset="1" stopColor="#C51B22" /></linearGradient>
          <radialGradient id="hrs-core" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor={status.open && isToday ? 'rgba(95,224,138,.14)' : 'rgba(210,31,38,.16)'} /><stop offset="1" stopColor="rgba(0,0,0,0)" /></radialGradient>
        </defs>
        <circle cx={C} cy={C} r={70} fill="url(#hrs-core)" />
        {Array.from({ length: 96 }, (_, i) => { const m = i * 15, major = i % 24 === 0, hour = i % 4 === 0
          const [x1, y1] = pt(m, major ? 96 : hour ? 98 : 100), [x2, y2] = pt(m, 104)
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={major ? 'rgba(255,255,255,.55)' : hour ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.08)'} strokeWidth={major ? 1.6 : 1} strokeLinecap="round" /> })}
        {[[0, '12a'], [360, '6a'], [720, '12p'], [1080, '6p']].map(([m, t]) => { const [x, y] = pt(m as number, 115); return <text key={t} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize="9" fill="#8A8A91" fontWeight="500">{t}</text> })}
        <circle cx={C} cy={C} r={R} fill="none" stroke="rgba(255,255,255,.06)" strokeWidth={14} />
        {range && <motion.path key={`${o}-${c}`} d={arc(o, c)} fill="none" stroke="url(#hrs-arc)" strokeWidth={14} strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 10px rgba(210,31,38,.75))' }}
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: .7, ease: [0.22, 1, 0.36, 1] }} />}
        {isToday && <g>
          <line x1={ix} y1={iy} x2={hx} y2={hy} stroke="rgba(255,255,255,.5)" strokeWidth={1.5} strokeLinecap="round" />
          <circle cx={hx} cy={hy} r={9} fill="#fff" opacity={.18} className="hrs-ping" />
          <circle cx={hx} cy={hy} r={6} fill="#fff" stroke="#0c0d0f" strokeWidth={2} />
        </g>}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center pointer-events-none">
        <div className="grid justify-items-center gap-1 px-10">
          {isToday ? <>
            <span className={`text-[.72rem] font-semibold tracking-[.14em] uppercase ${status.open ? 'text-ok' : 'text-brand-hi'}`}>{status.open ? 'Open now' : 'Closed now'}</span>
            <span className="display text-[1.35rem] leading-tight">{status.line}</span>
            {status.sub && <span className="text-xs text-faint">{status.sub}</span>}
          </> : <>
            <span className="text-[.72rem] font-semibold tracking-[.14em] uppercase text-muted">{name}</span>
            <span className="display text-[1.35rem] leading-tight">{range ? `${fmt12(o)} – ${fmt12(c)}` : 'Closed'}</span>
            {range && <span className="text-xs text-faint">{dur(c - o)} open</span>}
          </>}
        </div>
      </div>
    </div>
  )
}

/* ---------- one day's draggable bar ---------- */
type Drag = { kind: 'open' | 'close' | 'move'; start: number; o: number; c: number }
function Track({ name, range, onChange, nowPct, isToday }: { name: string; range: DayRange; onChange: (r: DayRange) => void; nowPct: number | null; isToday: boolean }) {
  const ref = useRef<HTMLDivElement>(null), drag = useRef<Drag | null>(null)
  const [active, setActive] = useState<Drag['kind'] | null>(null)
  const o = range ? toMin(range.open) : 0, c = range ? toMin(range.close) : 0
  const at = (x: number) => { const b = ref.current!.getBoundingClientRect(); return ((x - b.left) / b.width) * 1440 }
  const apply = (no: number, nc: number) => onChange({ open: toHHMM(no), close: toHHMM(nc) })
  const down = (kind: Drag['kind']) => (e: RPointerEvent) => { if (!range) return; e.preventDefault(); e.stopPropagation(); (e.currentTarget as Element).setPointerCapture(e.pointerId); drag.current = { kind, start: at(e.clientX), o, c }; setActive(kind) }
  const move = (e: RPointerEvent) => {
    const d = drag.current; if (!d) return
    const m = at(e.clientX)
    if (d.kind === 'open') apply(Math.max(0, Math.min(snap(m), d.c - GAP)), d.c)
    else if (d.kind === 'close') apply(d.o, Math.min(DAY_END, Math.max(snap(m), d.o + GAP)))
    else { const len = d.c - d.o, no = Math.max(0, Math.min(snap(d.o + m - d.start), DAY_END - len)); apply(no, no + len) }
  }
  const up = () => { drag.current = null; setActive(null) }
  const key = (kind: 'open' | 'close') => (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? STEP : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -STEP : e.key === 'PageUp' ? 60 : e.key === 'PageDown' ? -60 : 0
    if (!step && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    if (kind === 'open') apply(e.key === 'Home' ? 0 : e.key === 'End' ? c - GAP : Math.max(0, Math.min(o + step, c - GAP)), c)
    else apply(o, e.key === 'Home' ? o + GAP : e.key === 'End' ? DAY_END : Math.min(DAY_END, Math.max(c + step, o + GAP)))
  }
  const handle = (kind: 'open' | 'close', m: number) => (
    <span role="slider" tabIndex={0} aria-label={`${name} ${kind === 'open' ? 'opens' : 'closes'}`} aria-valuemin={kind === 'open' ? 0 : o + GAP} aria-valuemax={kind === 'open' ? c - GAP : DAY_END} aria-valuenow={m} aria-valuetext={fmt12(m)}
      onPointerDown={down(kind)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key(kind)}
      className="absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 w-7 h-7 grid place-items-center cursor-ew-resize touch-none outline-none group/h" style={{ left: `${(m / 1440) * 100}%` }}>
      <span className={`w-[18px] h-[18px] rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,.6)] ring-[3px] transition-[transform,box-shadow] duration-150 group-hover/h:scale-110 group-focus-visible/h:scale-125 group-focus-visible/h:ring-brand-hi group-focus-visible/h:shadow-[0_0_0_6px_rgba(255,90,95,.35)] ${active === kind ? 'scale-125 ring-brand-hi' : 'ring-[#C51B22]/60'}`} />
      {active === kind && <span className="absolute bottom-full mb-1.5 whitespace-nowrap rounded-[8px] px-2 py-1 text-[11px] font-semibold bg-[#1a1b1e] ring-1 ring-white/10 shadow-xl">{fmt12(m)}</span>}
    </span>
  )
  return (
    <div ref={ref} className={`relative h-9 rounded-full ring-1 ring-inset transition-colors ${isToday ? 'bg-white/[.05] ring-white/[.1]' : 'bg-white/[.025] ring-white/[.06]'}`}>
      {[6, 12, 18].map(h => <span key={h} className="absolute top-2 bottom-2 w-px bg-white/[.06]" style={{ left: `${(h / 24) * 100}%` }} aria-hidden="true" />)}
      {nowPct !== null && <span className="absolute -inset-y-[7px] w-[2px] -translate-x-1/2 bg-white/70 shadow-[0_0_8px_rgba(255,255,255,.6)] z-[5] pointer-events-none" style={{ left: `${nowPct}%` }} aria-hidden="true" />}
      {range ? <>
        <span onPointerDown={down('move')} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          className={`absolute inset-y-1 rounded-full cursor-grab active:cursor-grabbing touch-none bg-gradient-to-r from-[#E3262E] to-[#FF5A5F] shadow-[0_0_18px_-2px_rgba(210,31,38,.8),inset_0_1px_0_rgba(255,255,255,.35)] ${active === 'move' ? 'brightness-110' : ''}`}
          style={{ left: `${(o / 1440) * 100}%`, width: `${((c - o) / 1440) * 100}%` }} aria-hidden="true" />
        {handle('open', o)}{handle('close', c)}
      </> : <span className="absolute inset-0 grid place-items-center text-xs text-faint">Closed</span>}
    </div>
  )
}

/* ---------- the section ---------- */
export function HoursStudio({ hours, saved, onChange, onSave, busy }: { hours: HoursMap; saved: HoursMap; onChange: (h: HoursMap) => void; onSave: () => void; busy: boolean }) {
  const [at, setAt] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setAt(Date.now()), 30000); return () => clearInterval(t) }, [])
  const now = nowJM(at)
  const [sel, setSel] = useState<string>(now.day)
  const live = storeStatus(saved, at), draft = storeStatus(hours, at)
  const dirty = JSON.stringify(hours) !== JSON.stringify(saved)
  const setDay = (k: string, r: DayRange) => onChange({ ...hours, [k]: r })
  const usual = useMemo(() => { const m = new Map<string, number>(); KEYS.forEach(k => { const r = hours[k]; if (r) { const s = `${r.open}-${r.close}`; m.set(s, (m.get(s) || 0) + 1) } })
    const best = [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]; return best ? { open: best.split('-')[0], close: best.split('-')[1] } : { open: '09:00', close: '17:00' } }, [hours])
  const total = KEYS.reduce((a, k) => a + span(hours[k]), 0), openDays = KEYS.filter(k => hours[k]).length
  const selName = DAYS.find(d => d[0] === sel)![1], selRange = hours[sel] ?? null
  const copy = (targets: readonly string[]) => onChange({ ...hours, ...Object.fromEntries(targets.map(k => [k, selRange ? { ...selRange } : null])) })
  const nowPct = (now.min / 1440) * 100

  return (
    <div className="grid gap-6">
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        <div className="min-w-0 flex-1">
          <h2 id="hrs-h" className="display text-[1.5rem]">Opening hours</h2>
          <p className="text-sm text-faint mt-1">Drag the bars to set each day. These hours drive the OPEN NOW badge on the website.</p>
        </div>
        <div className="self-start flex flex-wrap items-center gap-2.5 rounded-[16px] bg-black/30 ring-1 ring-inset ring-white/[.07] pl-3.5 pr-2 py-2">
          <span className="text-xs text-faint">Customers see now</span>
          <span className={`rounded-full px-3 py-[7px] text-[.68rem] font-extrabold tracking-[.18em] uppercase leading-none ${live.open ? 'bg-[rgba(52,199,89,.16)] text-[#5FE08A]' : 'bg-[rgba(210,31,38,.16)] text-[#FF6B6F]'}`}>{live.open ? 'Open now' : 'Closed'}</span>
          {dirty && draft.open !== live.open && <><span className="text-xs text-faint">after you save</span>
            <span className={`rounded-full px-3 py-[7px] text-[.68rem] font-extrabold tracking-[.18em] uppercase leading-none ${draft.open ? 'bg-[rgba(52,199,89,.16)] text-[#5FE08A]' : 'bg-[rgba(210,31,38,.16)] text-[#FF6B6F]'}`}>{draft.open ? 'Open now' : 'Closed'}</span></>}
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(240px,300px)_1fr] gap-6 lg:gap-10 items-center">
        <Dial name={selName} range={selRange} isToday={sel === now.day} nowMin={now.min} status={draft} />

        <div className="min-w-0">
          <div className="grid grid-cols-[3.25rem_1fr_2.75rem] sm:grid-cols-[4.5rem_1fr_9.5rem_2.75rem] gap-x-3 items-center mb-2" aria-hidden="true">
            <span /><div className="relative h-4 text-[10px] text-faint">{[[0, '12a'], [6, '6a'], [12, '12p'], [18, '6p'], [24, '12a']].map(([h, t]) =>
              <span key={String(h) + t} className="absolute -translate-x-1/2" style={{ left: `${((h as number) / 24) * 100}%` }}>{t}</span>)}</div>
          </div>
          <ul className="grid gap-2.5">
            {DAYS.map(([k, n]) => { const r = hours[k] ?? null, today = k === now.day, on = k === sel
              return <li key={k} className={`grid grid-cols-[3.25rem_1fr_2.75rem] sm:grid-cols-[4.5rem_1fr_9.5rem_2.75rem] gap-x-3 gap-y-1 items-center rounded-[14px] -mx-2 px-2 py-1.5 transition-colors ${on ? 'bg-white/[.04]' : ''}`}>
                <button className={`text-left text-sm font-semibold ${on ? 'text-text' : 'text-muted hover:text-text'}`} onClick={() => setSel(k)} aria-pressed={on} title={`Show ${n} on the clock`}>
                  {n.slice(0, 3)}{today && <span className="block text-[10px] font-medium text-brand-hi">Today</span>}</button>
                <Track name={n} range={r} onChange={v => setDay(k, v)} nowPct={today ? nowPct : null} isToday={today} />
                <span className="hidden sm:block text-right text-sm num text-muted whitespace-nowrap">{r ? `${fmt12(toMin(r.open))} – ${fmt12(toMin(r.close))}` : 'Closed'}</span>
                <button role="switch" aria-checked={!!r} aria-label={`${n} open`} onClick={() => { setDay(k, r ? null : { ...usual }); setSel(k) }}
                  className={`justify-self-end relative w-11 h-6 rounded-full transition-colors ${r ? 'bg-[#1F7F43]' : 'bg-white/[.12]'}`}>
                  <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${r ? 'translate-x-5' : ''}`} /></button>
                <span className="sm:hidden col-start-2 text-xs num text-faint -mt-0.5">{r ? `${fmt12(toMin(r.open))} – ${fmt12(toMin(r.close))}` : ''}</span>
              </li> })}
          </ul>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-white/[.06]">
        <span className="text-sm text-faint mr-auto">{openDays} day{openDays === 1 ? '' : 's'} · {dur(total)} open a week</span>
        <button className="btn btn-quiet btn-sm" disabled={!selRange} onClick={() => copy(['mon', 'tue', 'wed', 'thu', 'fri'])}>Copy {selName.slice(0, 3)} to Mon–Fri</button>
        <button className="btn btn-quiet btn-sm" disabled={!selRange} onClick={() => copy(KEYS.filter(k => hours[k]))}>Copy {selName.slice(0, 3)} to all open days</button>
        {dirty && <button className="btn btn-ghost btn-sm" onClick={() => onChange(saved)}>Undo changes</button>}
        <button className="btn btn-primary" disabled={busy || !dirty} onClick={onSave}>{dirty ? 'Save hours' : 'Saved'}</button>
      </div>
    </div>
  )
}
