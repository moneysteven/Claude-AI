import { useState, type FormEvent } from 'react'
import { motion } from 'motion/react'
import { api, IS_DEMO } from '../data'
import { useApp } from '../lib/store'
import { errInfo } from '../lib/format'
import { EASE, Tacho } from '../components/ui'
import { ILock } from '../components/icons'

function Brand() {
  return (
    <div className="grid justify-items-center gap-3 mb-8">
      <div className="sweep rounded-lg px-2 py-1"><img src="./brand/logo-white.png" width={220} height={93} alt="Negril Auto Sales and Rentals Ltd" /></div>
      <div className="eyebrow">Control Centre</div>
    </div>
  )
}
const Shell = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-svh grid place-items-center px-4 py-10" style={{ background: 'radial-gradient(ellipse 60% 45% at 50% 30%, rgba(210,31,38,.16), transparent 70%)' }}>
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .32, ease: EASE }} className="w-full max-w-sm">{children}</motion.div>
  </div>
)

export function SignIn() {
  const { refreshMe } = useApp()
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in')
  const [email, setEmail] = useState(IS_DEMO ? 'demo@negrilauto.test' : '')
  const [pw, setPw] = useState(IS_DEMO ? 'demo' : '')
  const [pw2, setPw2] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null)
  async function submit(e: FormEvent) {
    e.preventDefault(); setMsg(null)
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setMsg({ text: 'Enter your email address.', bad: true })
    if (mode !== 'reset' && pw.length < (mode === 'up' ? 8 : 1)) return setMsg({ text: mode === 'up' ? 'Use at least 8 characters for your password.' : 'Enter your password.', bad: true })
    if (mode === 'up' && pw !== pw2) return setMsg({ text: 'The two passwords don\'t match.', bad: true })
    setBusy(true)
    try {
      if (mode === 'in') { await api.signIn(email, pw); await refreshMe() }
      else if (mode === 'up') { const r = await api.signUp(email, pw); if (r.needsConfirmation) { setMode('in'); setMsg({ text: 'Account created. Check your email to confirm it, then sign in.' }) } else await refreshMe() }
      else { await api.resetPassword(email); setMsg({ text: 'If that email has an account, a reset link is on its way.' }) }
    } catch (er) {
      const { message } = errInfo(er)
      setMsg({ text: /invalid login/i.test(message) ? 'That email and password don\'t match.' : /email not confirmed/i.test(message) ? 'Confirm your email first (check your inbox), then sign in.' : message, bad: true })
    } finally { setBusy(false) }
  }
  return (
    <Shell>
      <Brand />
      <form onSubmit={submit} className="card p-6 grid gap-4" noValidate>
        <h1 className="display text-xl">{mode === 'in' ? 'Sign in.' : mode === 'up' ? 'Create your login.' : 'Reset password.'}</h1>
        <label className="field"><span>Email</span><input className="input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
        {mode !== 'reset' && <label className="field"><span>Password</span><input className="input" type="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={pw} onChange={e => setPw(e.target.value)} required /></label>}
        {mode === 'up' && <label className="field"><span>Repeat password</span><input className="input" type="password" autoComplete="new-password" value={pw2} onChange={e => setPw2(e.target.value)} required /></label>}
        {msg && <p role={msg.bad ? 'alert' : 'status'} className={`text-sm ${msg.bad ? 'text-brand-hi' : 'text-ok'}`}>{msg.text}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? <Tacho size={22} label="Working" /> : mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create login' : 'Send reset link'}</button>
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          {mode !== 'in' ? <button type="button" className="text-muted hover:text-text min-h-11" onClick={() => { setMode('in'); setMsg(null) }}>Back to sign in</button>
            : <><button type="button" className="text-muted hover:text-text min-h-11" onClick={() => { setMode('up'); setMsg(null) }}>New staff? Create your login</button>
              <button type="button" className="text-muted hover:text-text min-h-11" onClick={() => { setMode('reset'); setMsg(null) }}>Forgot password</button></>}
        </div>
      </form>
      {IS_DEMO && <p className="mt-4 text-center text-xs text-amber">Demo with sample data. Any email and password signs in.</p>}
    </Shell>
  )
}

export function Waiting() {
  const { email, refreshMe } = useApp()
  const [busy, setBusy] = useState(false)
  return (
    <Shell>
      <Brand />
      <div className="card p-6 grid gap-4 text-center">
        <h1 className="display text-xl">Almost there.</h1>
        <p className="text-muted">Your account is waiting for the owner to activate it.</p>
        <p className="text-sm">Signed in as <b>{email}</b>. Ask the owner to add this email on the Staff screen. This page checks again when you tap the button.</p>
        <button className="btn btn-primary" disabled={busy} onClick={async () => { setBusy(true); await refreshMe(); setBusy(false) }}>{busy ? <Tacho size={22} /> : 'Check again'}</button>
        <button className="btn btn-ghost" onClick={async () => { await api.signOut(); await refreshMe() }}>Sign out</button>
      </div>
    </Shell>
  )
}

/** counter lock: quick PIN unlock (5 wrong tries = 5-minute lock, enforced by the server), or switch person */
export function LockScreen() {
  const { me, email, unlock, refreshMe } = useApp()
  const [pin, setPin] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function go(e: FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true)
    try { if (me?.has_pin) await api.verifyPin(pin); else await api.signIn(email || '', pw); setPin(''); setPw(''); unlock() }
    catch (er) { setErr(errInfo(er).message || 'That didn\'t work.'); setPin('') } finally { setBusy(false) }
  }
  const press = (d: string) => setPin(p => (d === '⌫' ? p.slice(0, -1) : p.length < 6 ? p + d : p))
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 backdrop-blur-[40px] backdrop-saturate-150 px-4" role="dialog" aria-modal="true" aria-label="Screen locked">
      <form onSubmit={go} className="w-full max-w-xs grid gap-4 justify-items-center text-center">
        <img src="./brand/logo-white.png" width={150} height={63} alt="Negril Auto" />
        <div className="grid gap-1"><ILock className="mx-auto text-muted" /><h1 className="display text-lg">Locked</h1><p className="text-muted text-sm">{me?.name}</p></div>
        {me?.has_pin ? <>
          <div className="flex gap-2" aria-label={`${pin.length} digits entered`}>{Array.from({ length: Math.max(4, pin.length) }).map((_, i) => <span key={i} className={`w-3.5 h-3.5 rounded-full ${i < pin.length ? 'bg-text' : 'bg-white/15'}`} />)}</div>
          <input className="sr-only" inputMode="numeric" autoComplete="off" aria-label="PIN" value={pin} autoFocus onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} />
          <div className="grid grid-cols-3 gap-2 w-full">{['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0'].map(d =>
            <button type="button" key={d} className="btn btn-quiet !min-h-14 !text-lg !tracking-normal" onClick={() => press(d)} aria-label={d === '⌫' ? 'Delete' : d}>{d}</button>)}
            <button className="btn btn-primary !min-h-14" disabled={busy || pin.length < 4}>{busy ? <Tacho size={20} /> : 'Unlock'}</button></div>
        </> : <>
          <p className="text-sm text-muted">No PIN set yet. Enter your password, then set a PIN under My profile.</p>
          <input className="input" type="password" autoFocus aria-label="Password" value={pw} onChange={e => setPw(e.target.value)} />
          <button className="btn btn-primary w-full" disabled={busy || !pw}>{busy ? <Tacho size={20} /> : 'Unlock'}</button>
        </>}
        {err && <p role="alert" className="text-brand-hi text-sm">{err}</p>}
        <button type="button" className="btn btn-ghost w-full" onClick={async () => { await api.signOut(); unlock(); await refreshMe() }}>Switch person</button>
      </form>
    </div>
  )
}
