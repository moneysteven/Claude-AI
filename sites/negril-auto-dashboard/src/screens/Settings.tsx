import { useEffect, useState } from 'react'
import { api } from '../data'
import { useApp, useLoad } from '../lib/store'
import { download, errInfo, fmtDateTime } from '../lib/format'
import { ROLE_LABEL } from '../lib/roles'
import type { Role, Settings as S } from '../lib/types'
import { ErrorNote, PageHeader, Skeleton, Tacho } from '../components/ui'
import { IDownload } from '../components/icons'

const DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']] as const
type Hours = Record<string, { open: string; close: string } | null>

export default function Settings() {
  const { settings, refreshSettings, toast } = useApp()
  const [f, setF] = useState<S | null>(settings)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { setF(settings) }, [settings])
  if (!f) return <div className="grid gap-3"><Skeleton className="h-10 w-48" /><Skeleton className="h-64" /></div>
  const set = <K extends keyof S>(k: K, v: S[K]) => setF(x => (x ? { ...x, [k]: v } : x))
  const hours = (f.hours || {}) as Hours
  const setDay = (k: string, v: { open: string; close: string } | null) => set('hours', { ...hours, [k]: v } as S['hours'])
  async function save(patch: Partial<S>, label = 'Saved') {
    setBusy(true); setErr('')
    try { await api.saveSettings(patch); await refreshSettings(); toast(label) } catch (e) { setErr(errInfo(e).message) } finally { setBusy(false) }
  }
  const text = (k: keyof S, label: string, hint?: string) => <label className="field"><span>{label}</span><input className="input" value={(f[k] as string | null) ?? ''} onChange={e => set(k, (e.target.value || null) as never)} placeholder={hint} /></label>
  return (
    <div className="grid gap-4">
      <PageHeader title="Settings" />
      {err && <ErrorNote error={err} />}
      <section className="card p-5 grid gap-3" aria-labelledby="biz-h"><h2 id="biz-h" className="label">Business details (shown on the website and receipts)</h2>
        <div className="grid sm:grid-cols-2 gap-3">{text('business_name', 'Business name')}{text('legal_name', 'Legal name')}{text('address_line', 'Address')}{text('town', 'Town')}{text('parish', 'Parish')}{text('country', 'Country')}
          {text('phone', 'Phone', '(876) 955-7861')}{text('whatsapp', 'WhatsApp number', '[Owner to fill in] e.g. 876-555-1234')}{text('email', 'Email')}</div>
        <button className="btn btn-primary justify-self-start" disabled={busy} onClick={() => save({ business_name: f.business_name, legal_name: f.legal_name, address_line: f.address_line, town: f.town, parish: f.parish, country: f.country, phone: f.phone, whatsapp: f.whatsapp, email: f.email })}>{busy ? <Tacho size={20} /> : 'Save details'}</button></section>

      <section className="card p-5 grid gap-3" aria-labelledby="hrs-h"><h2 id="hrs-h" className="label">Opening hours (feeds the website's OPEN NOW badge)</h2>
        <div className="grid gap-2">{DAYS.map(([k, n]) => { const v = hours[k]; return <div key={k} className="flex flex-wrap items-center gap-3">
          <span className="w-28 font-semibold">{n}</span>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!v} onChange={e => setDay(k, e.target.checked ? null : { open: '09:00', close: '17:00' })} /> Closed</label>
          {v && <><label className="sr-only" htmlFor={`o-${k}`}>{n} opens</label><input id={`o-${k}`} className="input !w-32" type="time" value={v.open} onChange={e => setDay(k, { ...v, open: e.target.value })} />
            <span className="text-muted">to</span><label className="sr-only" htmlFor={`c-${k}`}>{n} closes</label><input id={`c-${k}`} className="input !w-32" type="time" value={v.close} onChange={e => setDay(k, { ...v, close: e.target.value })} /></>}</div> })}</div>
        <button className="btn btn-primary justify-self-start" disabled={busy} onClick={() => save({ hours: f.hours }, 'Hours saved. The website updates on its next load.')}>Save hours</button></section>

      <section className="card p-5 grid gap-3" aria-labelledby="money-h"><h2 id="money-h" className="label">GCT, receipts and discounts</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="field"><span>GCT registered?</span><select className="input" value={f.gct_registered === null ? '' : f.gct_registered ? 'yes' : 'no'} onChange={e => set('gct_registered', e.target.value === '' ? null : e.target.value === 'yes')}>
            <option value="">[Owner to fill in]</option><option value="yes">Yes</option><option value="no">No</option></select></label>
          <label className="field"><span>GCT rate %</span><input className="input num" inputMode="decimal" placeholder="[Owner to fill in]" value={f.gct_rate ?? ''} onChange={e => set('gct_rate', e.target.value === '' ? null : Number(e.target.value.replace(/[^\d.]/g, '')))} /></label>
          <label className="field"><span>Prices already include GCT?</span><select className="input" value={f.prices_include_gct === null ? '' : f.prices_include_gct ? 'yes' : 'no'} onChange={e => set('prices_include_gct', e.target.value === '' ? null : e.target.value === 'yes')}>
            <option value="">[Owner to fill in]</option><option value="yes">Yes, GCT is inside the price</option><option value="no">No, add GCT at the till</option></select></label>
          <label className="field"><span>Cashier discount limit %</span><input className="input num" inputMode="numeric" value={f.cashier_max_discount_pct ?? ''} onChange={e => set('cashier_max_discount_pct', e.target.value === '' ? null : Number(e.target.value.replace(/\D/g, '')))} placeholder="0 = no discounts" /></label>
        </div>
        <label className="field"><span>Receipt footer</span><input className="input" value={f.receipt_footer ?? ''} onChange={e => set('receipt_footer', e.target.value || null)} placeholder="e.g. Thank you! Returns within 7 days with receipt. [Owner to fill in]" /></label>
        <button className="btn btn-primary justify-self-start" disabled={busy} onClick={() => save({ gct_registered: f.gct_registered, gct_rate: f.gct_rate, prices_include_gct: f.prices_include_gct, receipt_footer: f.receipt_footer, cashier_max_discount_pct: f.cashier_max_discount_pct })}>Save</button></section>

      <section className="card p-5 grid gap-4" aria-labelledby="sw-h"><h2 id="sw-h" className="label">Switches</h2>
        <Switch title="Online reserve for pickup" on={f.online_reserve_enabled} busy={busy} onChange={v => save({ online_reserve_enabled: v }, v ? 'Online reserve is ON. Parts with a price shown on the website can be reserved.' : 'Online reserve is OFF.')}>
          When on, website visitors can reserve parts that show a price, then pay at the store. No card payments online.</Switch>
        <Switch title="Show sample data" on={f.sample_data_enabled} busy={busy} onChange={v => save({ sample_data_enabled: v }, v ? 'Sample data shown' : 'Sample data hidden everywhere')}>
          Rows marked as sample are labelled "Sample" and hidden from every screen and report when this is off.</Switch>
      </section>
      <StaffSection />
      <BackupSection />
    </div>
  )
}

function Switch({ title, on, onChange, busy, children }: { title: string; on: boolean; onChange: (v: boolean) => void; busy: boolean; children: React.ReactNode }) {
  return <div className="flex items-start gap-4"><div className="flex-1"><div className="font-semibold">{title}</div><p className="text-sm text-muted">{children}</p></div>
    <button role="switch" aria-checked={on} aria-label={title} disabled={busy} onClick={() => onChange(!on)} className={`shrink-0 w-14 h-8 rounded-full relative transition-colors ${on ? 'bg-ok/80' : 'bg-white/15'}`}>
      <span className={`absolute top-1 w-6 h-6 rounded-full bg-white transition-transform ${on ? 'translate-x-7' : 'translate-x-1'}`} /></button></div>
}

function StaffSection() {
  const { toast, me } = useApp()
  const list = useLoad(() => api.staff())
  const [f, setF] = useState({ email: '', name: '', role: 'cashier' as Role })
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  return (
    <section className="card p-5 grid gap-3" aria-labelledby="staff-h"><h2 id="staff-h" className="label">Staff</h2>
      <p className="text-sm text-muted">Each person signs up on the sign-in screen with their own email first. Then add them here with their role. Turn someone off to remove their access.</p>
      {list.error && <ErrorNote error={list.error} retry={list.reload} />}
      {list.loading ? <Skeleton className="h-24" /> : <ul className="grid gap-2">{(list.data || []).map(s => <li key={s.id} className="card-raised p-3 flex flex-wrap items-center gap-3">
        <span className="flex-1 min-w-[160px]"><b>{s.name}</b><span className="block text-sm text-muted">{s.email}</span></span>
        <label className="sr-only" htmlFor={`r-${s.id}`}>Role for {s.name}</label>
        <select id={`r-${s.id}`} className="input !w-auto" value={s.role} disabled={s.id === me?.id} onChange={async e => { try { await api.updateStaff(s.id, { role: e.target.value as Role }); void list.reload(); toast(`${s.name} is now ${ROLE_LABEL[e.target.value as Role]}`) } catch (er) { toast(errInfo(er).message, { tone: 'bad' }) } }}>
          {(['owner', 'manager', 'cashier', 'parts_clerk'] as Role[]).map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
        <button className="btn btn-quiet btn-sm" disabled={s.id === me?.id} onClick={async () => { try { await api.updateStaff(s.id, { active: !s.active }); void list.reload(); toast(s.active ? `${s.name} turned off` : `${s.name} turned on`, { undo: async () => { await api.updateStaff(s.id, { active: s.active }); void list.reload() } }) } catch (er) { toast(errInfo(er).message, { tone: 'bad' }) } }}>
          {s.active ? 'Turn off' : 'Turn on'}</button>{!s.active && <span className="badge badge-muted">Off</span>}</li>)}</ul>}
      <form className="grid sm:grid-cols-[1fr_1fr_auto_auto] gap-2 items-end" onSubmit={async e => { e.preventDefault(); setErr(''); if (!/^\S+@\S+\.\S+$/.test(f.email) || !f.name.trim()) return setErr('Enter their email and name.')
        setBusy(true); try { await api.addStaff(f.email, f.name, f.role); setF({ email: '', name: '', role: 'cashier' }); void list.reload(); toast('Staff added') } catch (er) { setErr(errInfo(er).message) } finally { setBusy(false) } }}>
        <label className="field"><span>Email they signed up with</span><input className="input" type="email" value={f.email} onChange={e => setF(x => ({ ...x, email: e.target.value }))} /></label>
        <label className="field"><span>Name</span><input className="input" value={f.name} onChange={e => setF(x => ({ ...x, name: e.target.value }))} /></label>
        <label className="field"><span>Role</span><select className="input" value={f.role} onChange={e => setF(x => ({ ...x, role: e.target.value as Role }))}>{(['manager', 'cashier', 'parts_clerk', 'owner'] as Role[]).map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></label>
        <button className="btn btn-primary" disabled={busy}>{busy ? <Tacho size={20} /> : 'Add'}</button></form>
      {err && <p role="alert" className="text-brand-hi text-sm">{err}</p>}
    </section>
  )
}

function BackupSection() {
  const { toast } = useApp()
  const [busy, setBusy] = useState(false)
  const log = useLoad(() => api.auditLog(100))
  return (
    <section className="card p-5 grid gap-3" aria-labelledby="bk-h"><h2 id="bk-h" className="label">Backups and audit log</h2>
      <p className="text-sm text-muted">Download everything (parts, costs, quotes, sales, customers, stock history, audit log) as one file. Keep a copy somewhere safe each week.</p>
      <button className="btn btn-ghost justify-self-start" disabled={busy} onClick={async () => { setBusy(true); try { download(`negril-auto-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await api.exportAll(), null, 1), 'application/json'); toast('Backup downloaded') } catch (e) { toast(errInfo(e).message, { tone: 'bad' }) } finally { setBusy(false) } }}>
        {busy ? <Tacho size={20} /> : <><IDownload width={16} />Download backup</>}</button>
      <h3 className="label mt-2">Recent changes</h3>
      {log.loading ? <Skeleton className="h-20" /> : log.error ? <ErrorNote error={log.error} /> : (log.data || []).length === 0 ? <p className="text-sm text-muted">No changes recorded yet.</p> :
        <ul className="grid gap-1 text-sm max-h-72 overflow-y-auto">{(log.data || []).map(a => <li key={a.id} className="flex gap-3"><span className="flex-1">{a.action.replace(/_/g, ' ')} · {a.table_name}</span><span className="text-faint text-xs">{fmtDateTime(a.created_at)}</span></li>)}</ul>}
    </section>
  )
}
