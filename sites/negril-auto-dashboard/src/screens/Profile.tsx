import { useState } from 'react'
import { api } from '../data'
import { useApp } from '../lib/store'
import { errInfo } from '../lib/format'
import { ROLE_LABEL } from '../lib/roles'
import { PageHeader, Tacho } from '../components/ui'

export default function Profile() {
  const { me, email, refreshMe, toast, lock } = useApp()
  const [name, setName] = useState(me?.name || '')
  const [pin, setPin] = useState(''); const [pin2, setPin2] = useState('')
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  return (
    <div className="grid gap-4 max-w-xl">
      <PageHeader title="My profile" />
      <section className="card p-5 grid gap-3"><p className="text-sm text-muted">{email} · {me ? ROLE_LABEL[me.role] : ''}</p>
        <form className="flex gap-2 items-end" onSubmit={async e => { e.preventDefault(); if (!name.trim()) return; try { await api.updateMyName(name.trim()); await refreshMe(); toast('Name saved') } catch (er) { toast(errInfo(er).message, { tone: 'bad' }) } }}>
          <label className="field flex-1"><span>Your name</span><input className="input" value={name} onChange={e => setName(e.target.value)} /></label><button className="btn btn-ghost">Save</button></form></section>
      <section className="card p-5 grid gap-3" aria-labelledby="pin-h"><h2 id="pin-h" className="label">Counter PIN</h2>
        <p className="text-sm text-muted">The screen locks after 5 minutes without use. Unlock with this 4 to 6 digit PIN. Five wrong tries locks it for 5 minutes. {me?.has_pin ? 'You have a PIN set.' : 'No PIN set yet.'}</p>
        <form className="grid sm:grid-cols-[1fr_1fr_auto] gap-2 items-end" onSubmit={async e => { e.preventDefault(); setErr('')
          if (!/^\d{4,6}$/.test(pin)) return setErr('Use 4 to 6 digits.'); if (pin !== pin2) return setErr('The PINs don\'t match.')
          setBusy(true); try { await api.setPin(pin); setPin(''); setPin2(''); await refreshMe(); toast('PIN saved') } catch (er) { setErr(errInfo(er).message) } finally { setBusy(false) } }}>
          <label className="field"><span>New PIN</span><input className="input num" type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} /></label>
          <label className="field"><span>Repeat PIN</span><input className="input num" type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={pin2} onChange={e => setPin2(e.target.value.replace(/\D/g, ''))} /></label>
          <button className="btn btn-primary" disabled={busy}>{busy ? <Tacho size={20} /> : 'Set PIN'}</button></form>
        {err && <p role="alert" className="text-brand-hi text-sm">{err}</p>}</section>
      <div className="flex gap-2"><button className="btn btn-ghost" onClick={lock}>Lock now</button><button className="btn btn-ghost" onClick={async () => { await api.signOut(); await refreshMe() }}>Sign out</button></div>
    </div>
  )
}
