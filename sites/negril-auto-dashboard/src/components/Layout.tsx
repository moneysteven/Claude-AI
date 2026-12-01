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

export function Layout({ children, onPalette }: { children: ReactNode; onPalette: () => void }) {
  const { me, online, queue, realtime, lock, refreshMe } = useApp()
  const route = useRoute()
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('na-collapsed') === '1' } catch { return false } })
  const [more, setMore] = useState(false)
  useEffect(() => { try { localStorage.setItem('na-collapsed', collapsed ? '1' : '0') } catch { /* private mode */ } }, [collapsed])
  const screens = screensFor(me?.role)
  const pending = queue.filter(q => !q.failed).length, failed = queue.filter(q => q.failed).length
  const tabs = screens.length > 5 ? [...screens.slice(0, 4)] : screens
  const overflow = screens.length > 5 ? screens.slice(4) : []

  return (
    <div className="min-h-svh md:flex">
      {/* sidebar: 240px, 72px collapsed */}
      <motion.aside initial={{ x: -24, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: .24, ease: EASE }}
        className={`hidden md:flex flex-col shrink-0 sticky top-3 h-[calc(100svh-24px)] my-3 ml-3 glass !rounded-[26px] overflow-hidden ${collapsed ? 'w-[72px]' : 'w-[240px]'}`} style={{ transition: 'width .24s cubic-bezier(.22,1,.36,1)' }}>
        <div className={`h-[72px] shrink-0 flex items-center ${collapsed ? 'justify-center' : 'px-5'} border-b border-white/[.06]`}>
          {collapsed ? <img src="./favicon.png" width={28} height={28} alt="Negril Auto" className="rounded" /> : <img src="./brand/logo-white.png" width={120} height={51} alt="Negril Auto Sales and Rentals Ltd" />}
        </div>
        <nav aria-label="Main" className="flex-1 p-3 grid content-start gap-1">
          {screens.map(s => { const N = NAV[s]; const on = route.screen === s
            return <a key={s} href={`#/${s}`} onClick={e => { e.preventDefault(); navigate(s) }} aria-current={on ? 'page' : undefined} title={collapsed ? N.label : undefined}
              className={`relative flex items-center gap-3 min-h-11 rounded-[14px] ${collapsed ? 'justify-center' : 'px-3'} font-semibold text-[.92rem] transition-colors ${on ? 'text-text' : 'text-muted hover:text-text hover:bg-white/[.05]'}`}>
              {on && <motion.span layoutId="nav-on" className="absolute inset-0 rounded-[14px] glass-pill" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
              <N.icon className={`relative ${on ? 'text-brand-hi' : ''}`} /><span className={collapsed ? 'sr-only' : 'relative'}>{N.label}</span></a> })}
        </nav>
        <div className="p-3 border-t border-white/[.06] grid gap-1">
          <button className={`flex items-center gap-3 min-h-11 rounded-[14px] ${collapsed ? 'justify-center' : 'px-3'} text-muted hover:text-text text-left`} onClick={() => navigate('profile')}>
            <IUser /><span className={collapsed ? 'sr-only' : 'min-w-0'}><span className="block text-text font-semibold truncate">{me?.name || 'Me'}</span><span className="block text-xs">{me ? ROLE_LABEL[me.role] : ''}</span></span></button>
          <button className={`flex items-center gap-3 min-h-11 rounded-[14px] ${collapsed ? 'justify-center' : 'px-3'} text-muted hover:text-text`} onClick={lock}><ILock /><span className={collapsed ? 'sr-only' : ''}>Lock screen</span></button>
          <button className={`flex items-center gap-3 min-h-11 rounded-[14px] ${collapsed ? 'justify-center' : 'px-3'} text-muted hover:text-text`} onClick={() => setCollapsed(c => !c)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            <ICollapse style={{ transform: collapsed ? 'scaleX(-1)' : undefined }} /><span className={collapsed ? 'sr-only' : ''}>Collapse</span></button>
        </div>
      </motion.aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <div className="sticky top-0 z-30 px-3 sm:px-4 pt-3">
          <div className="glass !rounded-[22px] max-w-[1440px] mx-auto pl-4 pr-2 sm:pr-2.5 h-14 flex items-center gap-2 min-w-0">
            <img src="./brand/logo-white.png" width={72} height={30} alt="Negril Auto" className="md:hidden shrink-0" />
            <div className="flex-1" />
            {IS_DEMO && <DemoBar onRole={async r => { demo?.setRole(r); await refreshMe() }} />}
            {!online && <span className="badge badge-warn min-w-0 truncate"><IWifiOff width={14} height={14} className="shrink-0" />Offline{pending ? ` – ${pending} sale${pending === 1 ? '' : 's'} waiting to sync` : ''}</span>}
            {online && pending > 0 && <span className="badge badge-warn">Syncing {pending}…</span>}
            {failed > 0 && <button className="badge badge-bad" onClick={() => navigate('sell?queue=1')}>{failed} sale{failed === 1 ? '' : 's'} need review</button>}
            <span className={`badge ${realtime ? 'badge-ok' : 'badge-muted'} shrink-0`} title={realtime ? 'Live updates connected' : 'Live updates connecting'}><span className={`w-1.5 h-1.5 rounded-full ${realtime ? 'bg-ok' : 'bg-faint'}`} /><span className="hidden sm:inline">{realtime ? 'Live' : 'Connecting'}</span><span className="sr-only sm:hidden">{realtime ? 'Live' : 'Connecting'}</span></span>
            <button className="btn btn-quiet btn-sm hidden sm:inline-flex" onClick={onPalette} aria-label="Open command palette (Ctrl or Command + K)"><ISearch width={16} height={16} /><span className="normal-case tracking-normal font-semibold">Search</span><kbd className="text-faint text-[.7rem]">⌘K</kbd></button>
            <button className="btn btn-quiet w-11 px-0 sm:hidden" onClick={onPalette} aria-label="Search and commands"><ISearch /></button>
          </div>
        </div>
        <main id="main" className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 pt-6 pb-[calc(104px+env(safe-area-inset-bottom,0px))] md:pb-10">{children}</main>
      </div>

      {/* phone: floating glass tab bar, the active tab is a glass pill that slides */}
      <nav aria-label="Main" className="md:hidden fixed z-40 inset-x-3 bottom-[calc(10px+env(safe-area-inset-bottom,0px))] glass !rounded-[30px] p-1.5">
        <div className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length + (overflow.length ? 1 : 0)}, 1fr)` }}>
          {tabs.map(s => { const N = NAV[s]; const on = route.screen === s
            return <a key={s} href={`#/${s}`} onClick={e => { e.preventDefault(); setMore(false); navigate(s) }} aria-current={on ? 'page' : undefined}
              className={`relative min-h-[54px] rounded-[24px] grid place-items-center content-center gap-0.5 text-[.66rem] font-bold ${on ? 'text-text' : 'text-muted'}`}>
              {on && <motion.span layoutId="tab-on" className="absolute inset-0 rounded-[24px] glass-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <N.icon className={`relative ${on ? 'text-brand-hi' : ''}`} /><span className="relative">{N.label}</span></a> })}
          {overflow.length > 0 && <button className={`relative min-h-[54px] rounded-[24px] grid place-items-center content-center gap-0.5 text-[.66rem] font-bold ${overflow.includes(route.screen as Screen) || more ? 'text-text' : 'text-muted'}`} onClick={() => setMore(m => !m)} aria-expanded={more} aria-controls="more-menu">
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

function DemoBar({ onRole }: { onRole: (r: Role) => void }) {
  const [role, setRole] = useState<Role>(demo?.role() || 'owner')
  return (
    <div className="flex items-center gap-2 min-w-0">
      <span className="badge badge-warn shrink-0" title="Nothing here is real and nothing is saved">Sample<span className="hidden sm:inline">&nbsp;data</span></span>
      <label className="sr-only" htmlFor="demo-role">View as</label>
      <select id="demo-role" className="input !min-h-9 !py-0 !text-xs !w-[7.5rem] sm:!w-auto" value={role} onChange={e => { const r = e.target.value as Role; setRole(r); onRole(r) }}>
        {(['owner', 'manager', 'cashier', 'parts_clerk'] as Role[]).map(r => <option key={r} value={r}>{ROLE_LABEL[r]} view</option>)}
      </select>
    </div>
  )
}
