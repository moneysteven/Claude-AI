import { lazy, Suspense, useEffect, useState } from 'react'
import { MotionConfig } from 'motion/react'
import { AppProvider, useApp } from './lib/store'
import { useRoute, navigate } from './lib/router'
import { canSee } from './lib/roles'
import { Layout } from './components/Layout'
import { CommandPalette } from './components/CommandPalette'
import { Tacho, Toasts } from './components/ui'
import { LockScreen, SignIn, Waiting } from './screens/Auth'

const Today = lazy(() => import('./screens/Today'))
const Sell = lazy(() => import('./screens/Sell'))
const Quotes = lazy(() => import('./screens/Quotes'))
const Inventory = lazy(() => import('./screens/Inventory'))
const Customers = lazy(() => import('./screens/Customers'))
const Reports = lazy(() => import('./screens/Reports'))
const SettingsScreen = lazy(() => import('./screens/Settings'))
const Profile = lazy(() => import('./screens/Profile'))

function Screen() {
  const { me } = useApp()
  const r = useRoute()
  if (r.screen !== 'profile' && !canSee(me?.role, r.screen)) {
    return <div className="card p-8 text-center grid gap-3"><h1 className="display text-xl">Not available</h1><p className="text-muted">Your role doesn't include this screen.</p>
      <button className="btn btn-ghost justify-self-center" onClick={() => navigate('today')}>Go to Today</button></div>
  }
  const C = { today: Today, sell: Sell, quotes: Quotes, inventory: Inventory, customers: Customers, reports: Reports, settings: SettingsScreen, profile: Profile }[r.screen]
  return <C />
}

function Gate() {
  const { auth, locked } = useApp()
  const [palette, setPalette] = useState(false)
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(p => !p) } }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [])
  if (auth === 'loading') return <div className="min-h-svh grid place-items-center"><Tacho size={44} /></div>
  if (auth === 'signed-out') return <SignIn />
  if (auth === 'waiting') return <Waiting />
  return (
    <>
      <Layout onPalette={() => setPalette(true)}>
        <Suspense fallback={<div className="grid gap-4"><div className="skeleton h-10 w-60" /><div className="grid grid-cols-12 gap-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-28 col-span-6 xl:col-span-3" />)}</div></div>}>
          <Screen />
        </Suspense>
      </Layout>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
      {locked && <LockScreen />}
    </>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider><Gate /><Toasts /></AppProvider>
    </MotionConfig>
  )
}
