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
        className={`hidden md:flex flex-col shrink-0 sticky top-0 h-svh border-r border-line bg-surface ${collapsed ? 'w-[72px]' : 'w-[240px]'}`} style={{ transition: 'width .24s cubic-bezier(.22,1,.36,1)' }}>
        <div className={`h-[72px] flex items-center ${collapsed ? 'justify-center' : 'px-5'} border-b border-line`}>
          {collapsed ? <img src="./favicon.png" width={28} height={28} alt="Negril Auto" className="rounded" /> : <img src="./brand/logo-white.png" width={120} height={51} alt="Negril Auto Sales and Rentals Ltd" />}
        </div>
        <nav aria-label="Main" className="flex-1 p-3 grid content-start gap-1">
          {screens.map(s => { const N = NAV[s]; const on = route.screen === s
            return <a key={s} href={`#/${s}`} onClick={e => { e.preventDefault(); navigate(s) }} aria-current={on ? 'page' : undefined} title={collapsed ? N.label : undefined}
              className={`relative flex items-center gap-3 min-h-11 rounded-[10px] ${collapsed ? 'justify-center' : 'px-3'} font-semibold text-[.92rem] transition-colors ${on ? 'bg-white/[.06] text-text' : 'text-muted hover:text-text hover:bg-white/[.03]'}`}>
              {on && <motion.span layoutId="nav-on" className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-brand" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
              <N.icon /><span className={collapsed ? 'sr-only' : ''}>{N.label}</span></a> })}
        </nav>
        <div className="p-3 border-t border-line grid gap-1">
          <button className={`flex items-center gap-3 min-h-11 rounded-[10px] ${collapsed ? 'justify-center' : 'px-3'} text-muted hover:text-text text-left`} onClick={() => navigate('profile')}>
            <IUser /><span className={collapsed ? 'sr-only' : 'min-w-0'}><span className="block text-text font-semibold truncate">{me?.name || 'Me'}</span><span className="block text-xs">{me ? ROLE_LABEL[me.role] : ''}</span></span></button>
          <button className={`flex items-center gap-3 min-h-11 rounded-[10px] ${collapsed ? 'justify-center' : 'px-3'} text-muted hover:text-text`} onClick={lock}><ILock /><span className={collapsed ? 'sr-only' : ''}>Lock screen</span></button>
          <button className={`flex items-center gap-3 min-h-11 rounded-[10px] ${collapsed ? 'justify-center' : 'px-3'} text-muted hover:text-text`} onClick={() => setCollapsed(c => !c)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            <ICollapse style={{ transform: collapsed ? 'scaleX(-1)' : undefined }} /><span className={collapsed ? 'sr-only' : ''}>Collapse</span></button>
        </div>
      </motion.aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <div className="sticky top-0 z-30 bg-ink/90 backdrop-blur border-b border-line">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center gap-2 min-w-0">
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
        <main id="main" className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 pt-6 pb-[calc(96px+env(safe-area-inset-bottom,0px))] md:pb-10">{children}</main>
      </div>

      {/* phone: bottom tab bar */}
      <nav aria-label="Main" className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur border-t border-line safe-b">
        <div className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length + (overflow.length ? 1 : 0)}, 1fr)` }}>
          {tabs.map(s => { const N = NAV[s]; const on = route.screen === s
            return <a key={s} href={`#/${s}`} onClick={e => { e.preventDefault(); navigate(s) }} aria-current={on ? 'page' : undefined}
              className={`min-h-[60px] grid place-items-center content-center gap-1 text-[.68rem] font-bold ${on ? 'text-text' : 'text-muted'}`}><N.icon className={on ? 'text-brand-hi' : ''} />{N.label}</a> })}
          {overflow.length > 0 && <button className={`min-h-[60px] grid place-items-center content-center gap-1 text-[.68rem] font-bold ${overflow.includes(route.screen as Screen) ? 'text-text' : 'text-muted'}`} onClick={() => setMore(m => !m)} aria-expanded={more}>
            <span className="text-lg leading-none" aria-hidden="true">•••</span>More</button>}
        </div>
        {more && <div className="absolute bottom-full right-2 mb-2 card-raised p-2 grid gap-1 w-56 shadow-2xl">
          {[...overflow, 'profile' as const].map(s => <button key={s} className="flex items-center gap-3 min-h-11 px-3 rounded-lg hover:bg-white/5 text-left" onClick={() => { setMore(false); navigate(s) }}>
            {s === 'profile' ? <><IUser />My profile</> : (() => { const N = NAV[s]; return <><N.icon />{N.label}</> })()}</button>)}
          <button className="flex items-center gap-3 min-h-11 px-3 rounded-lg hover:bg-white/5" onClick={() => { setMore(false); lock() }}><ILock />Lock screen</button>
        </div>}
      </nav>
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
