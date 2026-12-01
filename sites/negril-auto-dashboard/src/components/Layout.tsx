import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { useApp } from '../lib/store'
import { navigate, useRoute } from '../lib/router'
import { ROLE_LABEL, screensFor, type Screen } from '../lib/roles'
import { demo, IS_DEMO } from '../data'
import type { Role } from '../lib/types'
import { EASE } from './ui'
import { ICollapse, ICustomers, IInventory, ILock, IQuotes, IReports, ISearch, ISell, ISettings, IToday, IUser, IWifiOff } from './icons'

export const NAV: Record<Screen, { label: string; icon: typeof IToday }> = {
  today: { label: 'Today', icon: IToday }, sell: { label: 'Sell', icon: ISell }, quotes: { label: 'Quotes', icon: IQuotes }, inventory: { label: 'Inventory', icon: IInventory },
  customers: { label: 'Customers', icon: ICustomers }, reports: { label: 'Reports', icon: IReports }, settings: { label: 'Settings', icon: ISettings },
}

const initials = (name?: string | null) => (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('') || '?'
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

/** offline / syncing / needs review / live: shown in the sidebar on desktop and in the top bar on phones */
function Status({ compact = false }: { compact?: boolean }) {
  const { online, queue, realtime } = useApp()
  const pending = queue.filter(q => !q.failed).length, failed = queue.filter(q => q.failed).length
  return <>
    {!online && <span className="badge badge-warn min-w-0 max-w-full"><IWifiOff width={14} height={14} className="shrink-0" />
      {compact ? <><span aria-hidden="true">{pending ? pending : 'Offline'}</span><span className="sr-only">Offline{pending ? ` – ${pending} sale${pending === 1 ? '' : 's'} waiting to sync` : ''}</span></>
        : <span className="truncate">Offline{pending ? ` – ${pending} sale${pending === 1 ? '' : 's'} waiting to sync` : ''}</span>}</span>}
    {online && pending > 0 && <span className="badge badge-warn">Syncing {pending}…</span>}
    {failed > 0 && <button className="badge badge-bad" onClick={() => navigate('sell?queue=1')}>{failed} sale{failed === 1 ? '' : 's'} need review</button>}
    <span className={`badge ${realtime ? 'badge-ok' : 'badge-muted'} shrink-0`} title={realtime ? 'Live updates connected' : 'Live updates connecting'}>
      <span className={realtime ? 'ping text-ok' : 'w-[7px] h-[7px] rounded-full bg-faint'} aria-hidden="true" /><span className={compact ? 'sr-only' : ''}>{realtime ? 'Live' : 'Connecting'}</span></span>
  </>
}

export function Layout({ children, onPalette }: { children: ReactNode; onPalette: () => void }) {
  const { me, lock, refreshMe } = useApp()
  const route = useRoute()
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('na-collapsed') === '1' } catch { return false } })
  const [more, setMore] = useState(false)
  useEffect(() => { try { localStorage.setItem('na-collapsed', collapsed ? '1' : '0') } catch { /* private mode */ } }, [collapsed])
  const screens = screensFor(me?.role)
  const tabs = screens.length > 5 ? [...screens.slice(0, 4)] : screens
  const overflow = screens.length > 5 ? screens.slice(4) : []
  const row = `flex items-center gap-3 min-h-10 rounded-[12px] ${collapsed ? 'justify-center' : 'px-3'} text-[.875rem] font-medium`
  const onDemoRole = async (r: Role) => { demo?.setRole(r); await refreshMe() }

  return (
    <div className="min-h-svh md:flex">
      {/* desktop sidebar: 248px, 76px collapsed */}
      <motion.aside initial={{ x: -24, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: .28, ease: EASE }}
        className={`hidden md:flex flex-col shrink-0 sticky top-3 h-[calc(100svh-24px)] my-3 ml-3 glass overflow-hidden ${collapsed ? 'w-[76px]' : 'w-[248px]'}`} style={{ transition: 'width .24s cubic-bezier(.22,1,.36,1)' }}>
        <div className={`h-[68px] shrink-0 flex items-center ${collapsed ? 'justify-center' : 'px-5'}`}>
          {collapsed ? <img src="./favicon.png" width={28} height={28} alt="Negril Auto" className="rounded-md" /> : <img src="./brand/logo-white.png" width={112} height={48} alt="Negril Auto Sales and Rentals Ltd" />}
        </div>
        <div className="px-3 grid gap-2.5">
          <button onClick={onPalette} aria-label="Search and commands" title={collapsed ? 'Search' : undefined}
            className={`h-10 rounded-[12px] flex items-center gap-2.5 bg-white/[.04] ring-1 ring-inset ring-white/[.07] text-faint hover:text-text hover:bg-white/[.06] transition-colors ${collapsed ? 'justify-center' : 'px-3'}`}>
            <ISearch width={17} height={17} />{!collapsed && <><span className="text-[.875rem]">Search…</span><span className="ml-auto flex gap-1"><kbd className="kbd">{isMac ? '⌘' : 'Ctrl'}</kbd><kbd className="kbd">K</kbd></span></>}</button>
          <div className={`flex flex-wrap gap-1.5 ${collapsed ? 'justify-center' : 'px-1'}`}><Status compact={collapsed} /></div>
        </div>
        {!collapsed && <div className="eyebrow !text-[.66rem] px-6 mt-5 mb-1.5 text-faint">Workspace</div>}
        <nav aria-label="Main" className={`flex-1 px-3 grid content-start gap-0.5 ${collapsed ? 'mt-4' : ''}`}>
          {screens.map(s => { const N = NAV[s]; const on = route.screen === s
            return <a key={s} href={`#/${s}`} onClick={e => { e.preventDefault(); navigate(s) }} aria-current={on ? 'page' : undefined} title={collapsed ? N.label : undefined}
              className={`relative ${row} transition-colors ${on ? 'text-text' : 'text-muted hover:text-text hover:bg-white/[.04]'}`}>
              {on && <motion.span layoutId="nav-on" className="absolute inset-0 rounded-[12px] glass-pill" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
              {on && <motion.span layoutId="nav-dot" className="absolute -left-3 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-brand shadow-[0_0_12px_2px_rgba(210,31,38,.7)]" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
              <N.icon width={19} height={19} className={`relative shrink-0 ${on ? 'text-brand-hi' : ''}`} /><span className={collapsed ? 'sr-only' : 'relative'}>{N.label}</span></a> })}
        </nav>
        <div className="p-3 grid gap-0.5">
          {IS_DEMO && !collapsed && <DemoBar onRole={onDemoRole} />}
          <button className={`${row} min-h-12 text-left hover:bg-white/[.04] ${route.screen === 'profile' ? 'bg-white/[.05]' : ''}`} onClick={() => navigate('profile')} title={collapsed ? 'My profile' : undefined}>
            <span className="w-8 h-8 shrink-0 rounded-full grid place-items-center text-[.75rem] font-semibold text-white bg-gradient-to-br from-[#FF5A5F] to-[#8E1218] ring-2 ring-white/10" aria-hidden="true">{initials(me?.name)}</span>
            <span className={collapsed ? 'sr-only' : 'min-w-0'}><span className="block text-text font-semibold truncate leading-tight">{me?.name || 'Me'}</span><span className="block text-xs text-faint">{me ? ROLE_LABEL[me.role] : ''}</span></span></button>
          <button className={`${row} text-muted hover:text-text hover:bg-white/[.04]`} onClick={lock}><ILock width={18} height={18} className="shrink-0" /><span className={collapsed ? 'sr-only' : ''}>Lock screen</span></button>
          <button className={`${row} text-muted hover:text-text hover:bg-white/[.04]`} onClick={() => setCollapsed(c => !c)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            <ICollapse width={18} height={18} className="shrink-0" style={{ transform: collapsed ? 'scaleX(-1)' : undefined }} /><span className={collapsed ? 'sr-only' : ''}>Collapse</span></button>
        </div>
      </motion.aside>

      <div className="flex-1 min-w-0 flex flex-col">
        {/* phone and small tablet: floating glass top bar */}
        <div className="md:hidden sticky top-0 z-30 px-3 pt-3">
          <div className="glass !rounded-[22px] pl-4 pr-2 h-14 flex items-center gap-2 min-w-0">
            <img src="./brand/logo-white.png" width={72} height={30} alt="Negril Auto" className="shrink-0" />
            <div className="flex-1" />
            {IS_DEMO && <DemoBar onRole={onDemoRole} small />}
            <Status compact />
            <button className="btn btn-quiet w-10 !min-h-10 px-0" onClick={onPalette} aria-label="Search and commands"><ISearch width={18} height={18} /></button>
          </div>
        </div>
        <main id="main" className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 md:pt-10 pb-[calc(104px+env(safe-area-inset-bottom,0px))] md:pb-12">{children}</main>
      </div>

      {/* phone: floating glass tab bar, the active tab is a glass pill that slides */}
      <nav aria-label="Main" className="md:hidden fixed z-40 inset-x-3 bottom-[calc(10px+env(safe-area-inset-bottom,0px))] glass !rounded-[30px] p-1.5">
        <div className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length + (overflow.length ? 1 : 0)}, 1fr)` }}>
          {tabs.map(s => { const N = NAV[s]; const on = route.screen === s
            return <a key={s} href={`#/${s}`} onClick={e => { e.preventDefault(); setMore(false); navigate(s) }} aria-current={on ? 'page' : undefined}
              className={`relative min-h-[54px] rounded-[24px] grid place-items-center content-center gap-0.5 text-[.68rem] font-medium ${on ? 'text-text' : 'text-muted'}`}>
              {on && <motion.span layoutId="tab-on" className="absolute inset-0 rounded-[24px] glass-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <N.icon className={`relative ${on ? 'text-brand-hi' : ''}`} /><span className="relative">{N.label}</span></a> })}
          {overflow.length > 0 && <button className={`relative min-h-[54px] rounded-[24px] grid place-items-center content-center gap-0.5 text-[.68rem] font-medium ${overflow.includes(route.screen as Screen) || more ? 'text-text' : 'text-muted'}`} onClick={() => setMore(m => !m)} aria-expanded={more} aria-controls="more-menu">
            {overflow.includes(route.screen as Screen) && <motion.span layoutId="tab-on" className="absolute inset-0 rounded-[24px] glass-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            <span className="relative text-lg leading-none" aria-hidden="true">•••</span><span className="relative">More</span></button>}
        </div>
      </nav>
      {/* outside the tab bar so its own frosted blur sees the page (nested backdrop filters can't) */}
      {more && <motion.div id="more-menu" initial={{ opacity: 0, y: 8, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: .18, ease: EASE }}
        className="md:hidden fixed z-40 right-3 bottom-[calc(90px+env(safe-area-inset-bottom,0px))] glass !rounded-[22px] p-2 grid gap-1 w-56 origin-bottom-right">
        {[...overflow, 'profile' as const].map(s => <button key={s} className="flex items-center gap-3 min-h-11 px-3 rounded-[14px] hover:bg-white/[.07] text-left" onClick={() => { setMore(false); navigate(s) }}>
          {s === 'profile' ? <><IUser />My profile</> : (() => { const N = NAV[s]; return <><N.icon />{N.label}</> })()}</button>)}
        <button className="flex items-center gap-3 min-h-11 px-3 rounded-[14px] hover:bg-white/[.07]" onClick={() => { setMore(false); lock() }}><ILock />Lock screen</button>
      </motion.div>}
    </div>
  )
}

function DemoBar({ onRole, small = false }: { onRole: (r: Role) => void; small?: boolean }) {
  const [role, setRole] = useState<Role>(demo?.role() || 'owner')
  return (
    <div className={`flex items-center gap-2 min-w-0 ${small ? '' : 'px-1 pb-2 mb-1 border-b border-white/[.06]'}`}>
      <span className="badge badge-warn shrink-0" title="Nothing here is real and nothing is saved">Sample{!small && <>&nbsp;data</>}</span>
      <label className="sr-only" htmlFor={small ? 'demo-role-s' : 'demo-role'}>View as</label>
      <select id={small ? 'demo-role-s' : 'demo-role'} className={`input !min-h-8 !h-8 !py-0 !text-xs !rounded-[10px] ${small ? '!w-[6.5rem]' : 'flex-1'}`} value={role} onChange={e => { const r = e.target.value as Role; setRole(r); onRole(r) }}>
        {(['owner', 'manager', 'cashier', 'parts_clerk'] as Role[]).map(r => <option key={r} value={r}>{ROLE_LABEL[r]} view</option>)}
      </select>
    </div>
  )
}
