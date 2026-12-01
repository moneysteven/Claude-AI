import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../data'
import { useApp, useLoad } from '../lib/store'
import { navigate, useRoute } from '../lib/router'
import { download, errInfo, fmtDateTime, jmd, parseCsv, REASON_LABEL, round2, toCsv } from '../lib/format'
import { DEPTS, type Dept, type Part, type StockMovement, type StockReason } from '../lib/types'
import { Empty, ErrorNote, PageHeader, Sheet, Skeleton, StockBadge, Tacho } from '../components/ui'
import { IBarcode, ICamera, IDownload, ISearch, IUpload } from '../components/icons'

const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(/[^\d.-]/g, '')))
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file), s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s)
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
    return (await new Promise<Blob | null>(r => c.toBlob(r, 'image/jpeg', .85))) || file
  } catch { return file }
}

export default function Inventory() {
  const { can, toast, onLive, settings } = useApp()
  const route = useRoute()
  const parts = useLoad(() => api.parts())
  const costs = useLoad(() => (can.seeCost ? api.partCosts() : Promise.resolve(null)), [can.seeCost])
  const [q, setQ] = useState(route.params.get('q') || '')
  const [dept, setDept] = useState<Dept | 'All'>('All')
  const [low, setLow] = useState(route.params.get('filter') === 'low')
  const [edit, setEdit] = useState<Part | 'new' | null>(null)
  const [adjust, setAdjust] = useState<Part | null>(null)
  const [receive, setReceive] = useState<Part | 'pick' | null>(route.params.get('receive') ? 'pick' : null)
  const [take, setTake] = useState(false)
  const [counts, setCounts] = useState<Record<string, string>>({})
  const [scan, setScan] = useState(false)
  const [importRows, setImportRows] = useState<Record<string, string>[] | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  // the address drives the filters (e.g. Ctrl+K "low stock", or a top search on Today), also when Inventory is already open
  const paramKey = route.params.toString()
  useEffect(() => { setLow(route.params.get('filter') === 'low'); const qq = route.params.get('q'); if (qq !== null) setQ(qq) }, [paramKey]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onLive(e => { if (e.table === 'parts') { const p = e.row as unknown as Part; parts.setData(l => { const a = l || []; return a.some(x => x.id === p.id) ? a.map(x => (x.id === p.id ? { ...x, ...p } : x)) : [p, ...a] }) } }), // eslint-disable-line react-hooks/exhaustive-deps
    [onLive])

  const all = (parts.data || []).filter(p => settings?.sample_data_enabled !== false || !p.is_sample)
  const t = q.trim().toLowerCase()
  const shown = useMemo(() => all.filter(p => (dept === 'All' || p.department === dept) && (!low || (p.active && p.stock_qty <= p.reorder_level))
    && (!t || `${p.name} ${p.sku || ''} ${p.barcode || ''} ${p.fits.join(' ')} ${p.bin_location || ''}`.toLowerCase().includes(t))), [all, dept, low, t])
  const replace = (p: Part) => parts.setData(l => (l || []).map(x => (x.id === p.id ? p : x)))

  async function quick(p: Part, patch: Partial<Part>, label: string) {
    const before = { ...p }; replace({ ...p, ...patch })
    try { replace(await api.updatePart(p.id, patch)); toast(label, { undo: async () => replace(await api.updatePart(p.id, Object.fromEntries(Object.keys(patch).map(k => [k, before[k as keyof Part]])))) }) }
    catch (e) { replace(before); toast(errInfo(e).message, { tone: 'bad' }) }
  }
  function exportCsv() {
    const cols = ['id', 'sku', 'barcode', 'name', 'department', 'description', 'fits', 'sell_price', ...(costs.data ? ['cost_price'] : []), 'stock_qty', 'reorder_level', 'bin_location', 'show_on_website', 'price_on_website', 'active']
    download(`negril-auto-parts-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(all.map(p => ({ ...p, cost_price: costs.data?.[p.id] ?? '' })) as unknown as Record<string, unknown>[], cols))
  }
  async function saveStockTake() {
    const changes = Object.entries(counts).filter(([id, v]) => v !== '' && all.find(p => p.id === id)?.stock_qty !== Number(v))
    let done = 0
    for (const [id, v] of changes) { try { await api.adjustStock(id, { newQty: Number(v), reason: 'stock_take', note: 'Stock-take' }); done++ } catch (e) { toast(errInfo(e).message, { tone: 'bad' }) } }
    toast(`Stock-take saved: ${done} part${done === 1 ? '' : 's'} corrected`); setTake(false); setCounts({}); void parts.reload()
  }

  return (
    <div>
      <PageHeader title="Inventory" action={can.editParts ? <>
        {can.receive && <button className="btn btn-ghost" onClick={() => setReceive('pick')}>Receive stock</button>}
        <button className="btn btn-primary" onClick={() => setEdit('new')}>Add part</button></> : undefined} />
      <div className="flex flex-wrap gap-2 items-center mb-3">
        <label className="relative flex-1 min-w-[220px] max-w-md"><span className="sr-only">Search parts</span><ISearch className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input !pl-10" placeholder="Search name, SKU, barcode, vehicle, bin" value={q} onChange={e => setQ(e.target.value)} /></label>
        <button className="btn btn-ghost" onClick={() => setScan(true)}><IBarcode width={16} />Scan</button>
        <button className="chip" aria-pressed={low} onClick={() => { setLow(l => !l); if (route.params.get('filter')) navigate('inventory', { replace: true }) }}>Low stock</button>
        {can.editParts && <button className="chip" aria-pressed={take} onClick={() => setTake(x => !x)}>Stock-take mode</button>}
        <div className="flex-1" />
        <button className="btn btn-quiet btn-sm" onClick={exportCsv}><IDownload width={15} />CSV</button>
        {can.editParts && <><button className="btn btn-quiet btn-sm" onClick={() => fileRef.current?.click()}><IUpload width={15} />Import</button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={async e => { const f = e.target.files?.[0]; if (f) setImportRows(parseCsv(await f.text())); e.target.value = '' }} /></>}
      </div>
      <div className="scroll-x flex gap-2 pb-2 mb-3" role="group" aria-label="Department">{(['All', ...DEPTS] as const).map(d => <button key={d} className="chip" aria-pressed={dept === d} onClick={() => setDept(d)}>{d}</button>)}</div>
      {take && <div className="card p-3 mb-3 flex flex-wrap items-center gap-3 border-amber/30"><span className="badge badge-warn">Stock-take</span><span className="text-sm flex-1">Type what's on the shelf. Only parts you change are corrected, each recorded as a stock-take.</span>
        <button className="btn btn-quiet btn-sm" onClick={() => { setTake(false); setCounts({}) }}>Cancel</button><button className="btn btn-primary btn-sm" onClick={saveStockTake} disabled={!Object.values(counts).some(v => v !== '')}>Save counts</button></div>}
      {parts.error && <ErrorNote error={parts.error} retry={parts.reload} />}
      {parts.loading ? <div className="grid gap-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
        : shown.length === 0 ? <Empty title={all.length ? 'No parts match' : 'No parts yet'} action={can.editParts && !all.length ? <div className="flex gap-2 flex-wrap justify-center"><button className="btn btn-primary" onClick={() => setEdit('new')}>Add your first part</button><button className="btn btn-ghost" onClick={() => fileRef.current?.click()}>Import a CSV</button></div> : undefined}>
            {all.length ? 'Clear the search or filters.' : 'Add parts here and they appear on the website parts list straight away (if "Show on website" is on).'}</Empty>
        : <div className="card overflow-hidden"><div className="scroll-x relative"><table className="w-full text-sm min-w-[760px]">
          <thead className="text-left text-[.68rem] uppercase tracking-[.14em] text-muted"><tr className="border-b border-line">
            <th className="p-3 font-extrabold">Part</th><th className="p-3 font-extrabold">Department</th><th className="p-3 font-extrabold text-right">Price</th>
            {costs.data && <th className="p-3 font-extrabold text-right">Cost</th>}<th className="p-3 font-extrabold">Stock</th><th className="p-3 font-extrabold">Website</th><th className="p-3"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{shown.map(p => <tr key={p.id} className={`border-b border-line last:border-0 ${!p.active ? 'opacity-50' : ''}`}>
            <td className="p-3"><button className="text-left font-semibold hover:underline" onClick={() => setEdit(p)}>{p.name}</button>{p.is_sample && <span className="badge badge-warn ml-1.5">Sample</span>}
              <div className="text-xs text-faint">{[p.sku, p.bin_location && `Bin ${p.bin_location}`, p.fits.slice(0, 3).join(', ')].filter(Boolean).join(' · ')}</div></td>
            <td className="p-3 text-muted">{p.department}</td>
            <td className="p-3 text-right">{can.editParts ? <PriceCell part={p} onSave={v => quick(p, { sell_price: v }, v === null ? 'Set to Ask for price' : `Price set to ${jmd(v)}`)} /> : <span className="num">{p.sell_price === null ? 'ASK' : jmd(p.sell_price)}</span>}</td>
            {costs.data && <td className="p-3 text-right num text-muted">{costs.data[p.id] === undefined || costs.data[p.id] === null ? '—' : jmd(costs.data[p.id])}</td>}
            <td className="p-3">{take ? <input className="input !min-h-9 !w-20 num" inputMode="numeric" aria-label={`Counted ${p.name}`} placeholder={String(p.stock_qty)} value={counts[p.id] ?? ''} onChange={e => setCounts(c => ({ ...c, [p.id]: e.target.value.replace(/\D/g, '') }))} />
              : <StockBadge qty={p.stock_qty} reorder={p.reorder_level} />}</td>
            <td className="p-3"><div className="grid gap-1">
              <Toggle label="Show" on={p.show_on_website} disabled={!can.editParts} onChange={v => quick(p, { show_on_website: v }, v ? 'Shown on website' : 'Hidden from website')} />
              <Toggle label="Price" on={p.price_on_website} disabled={!can.editParts || p.sell_price === null} onChange={v => quick(p, { price_on_website: v }, v ? 'Price shown on website' : 'Price hidden on website')} /></div></td>
            <td className="p-3 text-right whitespace-nowrap">{can.editParts && <><button className="btn btn-quiet btn-sm" onClick={() => setAdjust(p)}>Adjust</button>{can.receive && <button className="btn btn-quiet btn-sm ml-1" onClick={() => setReceive(p)}>Receive</button>}</>}</td>
          </tr>)}</tbody></table></div></div>}
      <p className="text-xs text-faint mt-3">{shown.length} of {all.length} parts. Stock only changes through sales, Receive, Adjust and stock-takes, and every change is recorded.</p>

      <PartSheet part={edit} costs={costs.data} onClose={() => setEdit(null)} onSaved={(p, isNew) => { parts.setData(l => (isNew ? [p, ...(l || [])] : (l || []).map(x => (x.id === p.id ? p : x)))); void costs.reload(); setEdit(p) }} />
      <AdjustSheet part={adjust} onClose={() => setAdjust(null)} onDone={() => { setAdjust(null); void parts.reload() }} />
      <ReceiveSheet target={receive} parts={all} onClose={() => { setReceive(null); if (route.params.get('receive')) navigate('inventory', { replace: true }) }} onDone={() => { setReceive(null); void parts.reload(); void costs.reload() }} canCost={can.seeCost} />
      <ScanSheet open={scan} onClose={() => setScan(false)} onCode={code => { setScan(false); const hit = all.find(p => p.barcode === code || p.sku === code); setQ(code); if (hit) setEdit(hit); else toast(`No part with barcode ${code}. Add it with "Add part".`) }} />
      <ImportSheet rows={importRows} parts={all} onClose={() => setImportRows(null)} onDone={() => { setImportRows(null); void parts.reload(); void costs.reload() }} />
    </div>
  )
}

function Toggle({ label, on, onChange, disabled }: { label: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return <label className={`relative inline-flex items-center gap-2 text-xs ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
    <input type="checkbox" role="switch" className="peer sr-only" checked={on} disabled={disabled} onChange={e => onChange(e.target.checked)} />
    <span aria-hidden="true" className={`w-8 h-[18px] rounded-full relative transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-amber ${on ? 'bg-ok/80' : 'bg-white/15'}`}>
      <span className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white transition-transform ${on ? 'translate-x-[16px]' : 'translate-x-[2px]'}`} /></span>{label}</label>
}

function PriceCell({ part, onSave }: { part: Part; onSave: (v: number | null) => void }) {
  const [v, setV] = useState(part.sell_price === null ? '' : String(part.sell_price))
  useEffect(() => { setV(part.sell_price === null ? '' : String(part.sell_price)) }, [part.sell_price])
  const commit = () => { const n = num(v); if (n !== (part.sell_price === null ? null : Number(part.sell_price)) && (n === null || n >= 0)) onSave(n === null ? null : round2(n)) }
  return <input className="input !min-h-9 !w-28 text-right num" inputMode="decimal" aria-label={`Price for ${part.name} (empty = Ask for price)`} placeholder="ASK" value={v}
    onChange={e => setV(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
}

function PartSheet({ part, costs, onClose, onSaved }: { part: Part | 'new' | null; costs: Record<string, number | null> | null; onClose: () => void; onSaved: (p: Part, isNew: boolean) => void }) {
  const { can, toast } = useApp()
  const isNew = part === 'new'
  const p = part && part !== 'new' ? part : null
  const blank = { name: '', sku: '', barcode: '', department: 'Accessories' as Dept, description: '', fits: '', sell_price: '', cost: '', reorder_level: '2', bin_location: '', show_on_website: true, price_on_website: false, active: true, opening: '0' }
  const [f, setF] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [moves, setMoves] = useState<StockMovement[] | null>(null)
  const [uploading, setUploading] = useState(false)
  useEffect(() => {
    setErr(''); setMoves(null)
    if (p) { setF({ name: p.name, sku: p.sku || '', barcode: p.barcode || '', department: p.department, description: p.description || '', fits: p.fits.join(', '), sell_price: p.sell_price === null ? '' : String(p.sell_price),
      cost: costs?.[p.id] === null || costs?.[p.id] === undefined ? '' : String(costs[p.id]), reorder_level: String(p.reorder_level), bin_location: p.bin_location || '', show_on_website: p.show_on_website, price_on_website: p.price_on_website, active: p.active, opening: '0' })
      api.stockMovements(p.id).then(setMoves).catch(() => setMoves([])) }
    else if (isNew) setF(blank)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part])
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setF(x => ({ ...x, [k]: e.target.value }))
  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr('')
    if (!f.name.trim()) return setErr('Give the part a name.')
    const price = num(f.sell_price), cost = num(f.cost), reorder = Number(f.reorder_level || 0)
    if (price !== null && (Number.isNaN(price) || price < 0)) return setErr('Check the price.')
    setBusy(true)
    const body = { name: f.name.trim(), sku: f.sku.trim() || null, barcode: f.barcode.trim() || null, department: f.department, description: f.description.trim() || null,
      fits: f.fits.split(',').map(x => x.trim()).filter(Boolean), sell_price: price === null ? null : round2(price), reorder_level: reorder, bin_location: f.bin_location.trim() || null,
      show_on_website: f.show_on_website, price_on_website: price === null ? false : f.price_on_website, active: f.active }
    try {
      let saved: Part
      if (isNew) {
        saved = await api.createPart(body)
        const open = Number(f.opening || 0); if (open > 0) { await api.adjustStock(saved.id, { newQty: open, reason: 'opening_stock', note: 'Opening stock' }); saved = { ...saved, stock_qty: open } }
      } else saved = await api.updatePart(p!.id, body)
      if (can.seeCost && cost !== (p ? costs?.[p.id] ?? null : null)) await api.setCost(saved.id, cost === null ? null : round2(cost))
      onSaved(saved, isNew); toast(isNew ? 'Part added' : 'Saved')
    } catch (er) { setErr(errInfo(er).message) } finally { setBusy(false) }
  }
  async function addPhotos(files: FileList | null) {
    if (!p || !files?.length) return
    setUploading(true)
    try {
      const paths: string[] = []
      for (const file of Array.from(files).slice(0, 6)) { const blob = await shrink(file); paths.push(await api.uploadPartPhoto(p.id, blob, 'jpg')) }
      onSaved(await api.updatePart(p.id, { photos: [...p.photos, ...paths] }), false); toast(`${paths.length} photo${paths.length === 1 ? '' : 's'} added`)
    } catch (er) { toast(errInfo(er).message, { tone: 'bad' }) } finally { setUploading(false) }
  }
  return (
    <Sheet open={!!part} onClose={onClose} title={isNew ? 'Add part' : p?.name || ''} wide>
      <form className="grid gap-3" onSubmit={save}>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="field"><span>Name</span><input className="input" value={f.name} onChange={set('name')} data-autofocus /></label>
          <label className="field"><span>Department</span><select className="input" value={f.department} onChange={set('department')}>{DEPTS.map(d => <option key={d}>{d}</option>)}</select></label>
          <label className="field"><span>SKU</span><input className="input" value={f.sku} onChange={set('sku')} /></label>
          <label className="field"><span>Barcode</span><input className="input" value={f.barcode} onChange={set('barcode')} /></label>
          <label className="field"><span>Sell price J$ (empty = ASK)</span><input className="input num" inputMode="decimal" value={f.sell_price} onChange={set('sell_price')} placeholder="ASK" /></label>
          {can.seeCost && <label className="field"><span>Cost price J$</span><input className="input num" inputMode="decimal" value={f.cost} onChange={set('cost')} placeholder="[Owner to fill in]" /></label>}
          <label className="field"><span>Reorder when stock is at or below</span><input className="input num" inputMode="numeric" value={f.reorder_level} onChange={set('reorder_level')} /></label>
          <label className="field"><span>Location / bin</span><input className="input" value={f.bin_location} onChange={set('bin_location')} /></label>
          {isNew && <label className="field"><span>Opening stock</span><input className="input num" inputMode="numeric" value={f.opening} onChange={set('opening')} /></label>}
        </div>
        <label className="field"><span>Fits (comma separated, e.g. Toyota Hiace 2015, 4HL1)</span><input className="input" value={f.fits} onChange={set('fits')} /></label>
        <label className="field"><span>Description (shown on the website)</span><textarea className="input" value={f.description} onChange={set('description')} /></label>
        <div className="flex flex-wrap gap-4">
          <Toggle label="Show on website" on={f.show_on_website} onChange={v => setF(x => ({ ...x, show_on_website: v }))} />
          <Toggle label="Show price on website" on={f.price_on_website} disabled={num(f.sell_price) === null} onChange={v => setF(x => ({ ...x, price_on_website: v }))} />
          <Toggle label="Active (can be sold)" on={f.active} onChange={v => setF(x => ({ ...x, active: v }))} />
        </div>
        {err && <p role="alert" className="text-brand-hi text-sm">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? <Tacho size={20} /> : isNew ? 'Add part' : 'Save changes'}</button>
      </form>
      {p && <div className="mt-6 grid gap-3">
        <h3 className="label">Photos (used on the website)</h3>
        <div className="flex flex-wrap gap-2">
          {p.photos.map(ph => <div key={ph} className="relative"><img src={api.partPhotoUrl(ph)} alt={`${p.name} photo`} className="w-24 h-24 object-cover rounded-lg" loading="lazy" />
            <button className="absolute -top-2 -right-2 btn btn-quiet !min-h-7 !w-7 !px-0 !rounded-full bg-raised" aria-label="Remove photo" onClick={async () => { onSaved(await api.updatePart(p.id, { photos: p.photos.filter(x => x !== ph) }), false) }}>×</button></div>)}
          <label className="w-24 h-24 rounded-lg border border-dashed border-line-strong grid place-items-center text-xs text-muted cursor-pointer text-center">
            {uploading ? <Tacho /> : <span className="grid justify-items-center gap-1"><ICamera />Add photo</span>}
            <input type="file" accept="image/*" multiple className="sr-only" onChange={e => { void addPhotos(e.target.files); e.target.value = '' }} /></label>
        </div>
        <h3 className="label mt-2">Stock history</h3>
        {!moves ? <Skeleton className="h-10" /> : moves.length === 0 ? <p className="text-sm text-muted">No stock movements yet.</p> :
          <ul className="grid gap-1 text-sm max-h-56 overflow-y-auto">{moves.map(m => <li key={m.id} className="flex gap-3"><span className={`num w-12 text-right font-bold ${m.qty_change < 0 ? 'text-brand-hi' : 'text-ok'}`}>{m.qty_change > 0 ? '+' : ''}{m.qty_change}</span>
            <span className="flex-1">{REASON_LABEL[m.reason] || m.reason}{m.note ? ` · ${m.note}` : ''}</span><span className="text-faint text-xs">{fmtDateTime(m.created_at)}</span></li>)}</ul>}
      </div>}
    </Sheet>
  )
}

function AdjustSheet({ part, onClose, onDone }: { part: Part | null; onClose: () => void; onDone: () => void }) {
  const { toast } = useApp()
  const [qty, setQty] = useState(''); const [reason, setReason] = useState<StockReason>('adjustment'); const [note, setNote] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  useEffect(() => { setQty(part ? String(part.stock_qty) : ''); setReason('adjustment'); setNote(''); setErr('') }, [part])
  return (
    <Sheet open={!!part} onClose={onClose} title={`Adjust stock · ${part?.name || ''}`}>
      <form className="grid gap-3" onSubmit={async e => {
        e.preventDefault(); if (!part) return; const n = Number(qty); if (qty === '' || Number.isNaN(n) || n < 0) return setErr('Enter the correct quantity.')
        if (!note.trim()) return setErr('Add a short note so the history makes sense.')
        setBusy(true); try { await api.adjustStock(part.id, { newQty: n, reason, note: note.trim() }); toast(`Stock set to ${n}`); onDone() } catch (er) { setErr(errInfo(er).message) } finally { setBusy(false) }
      }}>
        <p className="text-sm text-muted">Now {part?.stock_qty} in stock.</p>
        <label className="field"><span>Correct quantity</span><input className="input num !text-lg" inputMode="numeric" value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} data-autofocus /></label>
        <label className="field"><span>Reason</span><select className="input" value={reason} onChange={e => setReason(e.target.value as StockReason)}>
          {(['adjustment', 'damaged', 'returned_to_supplier', 'stock_take'] as StockReason[]).map(r => <option key={r} value={r}>{REASON_LABEL[r]}</option>)}</select></label>
        <label className="field"><span>Note</span><input className="input" value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. 2 found damaged in box" /></label>
        {err && <p role="alert" className="text-brand-hi text-sm">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? <Tacho size={20} /> : 'Save'}</button>
      </form>
    </Sheet>
  )
}

function ReceiveSheet({ target, parts, onClose, onDone, canCost }: { target: Part | 'pick' | null; parts: Part[]; onClose: () => void; onDone: () => void; canCost: boolean }) {
  const { toast } = useApp()
  const [pick, setPick] = useState<Part | null>(null); const [find, setFind] = useState(''); const [qty, setQty] = useState(''); const [cost, setCost] = useState(''); const [note, setNote] = useState('')
  const [updateCost, setUpdateCost] = useState(true); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  useEffect(() => { setPick(target && target !== 'pick' ? target : null); setFind(''); setQty(''); setCost(''); setNote(''); setErr('') }, [target])
  const hits = find.trim().length >= 2 ? parts.filter(p => `${p.name} ${p.sku || ''} ${p.barcode || ''}`.toLowerCase().includes(find.trim().toLowerCase())).slice(0, 6) : []
  return (
    <Sheet open={!!target} onClose={onClose} title="Receive stock">
      <form className="grid gap-3" onSubmit={async e => {
        e.preventDefault(); if (!pick) return setErr('Choose the part.'); const n = Number(qty); if (!(n > 0)) return setErr('Enter how many arrived.')
        setBusy(true); try { await api.receiveStock(pick.id, n, { unitCost: cost ? Number(cost) : undefined, note: note.trim() || undefined, updateCost: !!cost && updateCost }); toast(`Received ${n} × ${pick.name}`); onDone() }
        catch (er) { setErr(errInfo(er).message) } finally { setBusy(false) }
      }}>
        {pick ? <div className="card-raised px-3 py-2 flex items-center gap-2"><span className="flex-1"><b>{pick.name}</b> <span className="text-muted text-sm">· {pick.stock_qty} in stock</span></span><button type="button" className="btn btn-quiet btn-sm" onClick={() => setPick(null)}>Change</button></div>
          : <><label className="field"><span>Part</span><input className="input" value={find} onChange={e => setFind(e.target.value)} placeholder="Search name, SKU or barcode" data-autofocus /></label>
            {hits.map(p => <button type="button" key={p.id} className="card-raised px-3 py-2 text-left min-h-11" onClick={() => setPick(p)}>{p.name} <span className="text-muted text-sm">· {p.stock_qty} in stock</span></button>)}</>}
        <div className="grid grid-cols-2 gap-3">
          <label className="field"><span>Quantity received</span><input className="input num" inputMode="numeric" value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} /></label>
          {canCost && <label className="field"><span>Unit cost J$ (optional)</span><input className="input num" inputMode="decimal" value={cost} onChange={e => setCost(e.target.value.replace(/[^\d.]/g, ''))} /></label>}
        </div>
        {canCost && cost && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={updateCost} onChange={e => setUpdateCost(e.target.checked)} /> Make this the part's cost price</label>}
        <label className="field"><span>Note (supplier, invoice no.)</span><input className="input" value={note} onChange={e => setNote(e.target.value)} /></label>
        {err && <p role="alert" className="text-brand-hi text-sm">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? <Tacho size={20} /> : 'Receive'}</button>
      </form>
    </Sheet>
  )
}

function ScanSheet({ open, onClose, onCode }: { open: boolean; onClose: () => void; onCode: (c: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [err, setErr] = useState('')
  const [manual, setManual] = useState('')
  useEffect(() => {
    if (!open) return
    let stop: (() => void) | null = null, dead = false
    setErr('')
    ;(async () => {
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser')
        if (dead || !video.current) return
        const reader = new BrowserMultiFormatReader()
        const controls = await reader.decodeFromVideoDevice(undefined, video.current, (res) => { if (res && !dead) { dead = true; controls.stop(); onCode(res.getText()) } })
        stop = () => controls.stop()
      } catch { setErr('The camera is not available. Allow camera access, or type the code below.') }
    })()
    return () => { dead = true; stop?.() }
  }, [open, onCode])
  return (
    <Sheet open={open} onClose={onClose} title="Scan a barcode">
      <div className="grid gap-3">
        <video ref={video} className="w-full rounded-lg bg-black aspect-[4/3] object-cover" muted playsInline aria-label="Camera view" />
        {err && <p className="text-sm text-amber">{err}</p>}
        <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (manual.trim()) onCode(manual.trim()) }}>
          <input className="input" placeholder="Or type the barcode / SKU" value={manual} onChange={e => setManual(e.target.value)} aria-label="Barcode" /><button className="btn btn-ghost">Find</button></form>
      </div>
    </Sheet>
  )
}

function ImportSheet({ rows, parts, onClose, onDone }: { rows: Record<string, string>[] | null; parts: Part[]; onClose: () => void; onDone: () => void }) {
  const { toast, can } = useApp()
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const plan = useMemo(() => (rows || []).map((r, i) => {
    const dept = DEPTS.find(d => d.toLowerCase() === (r.department || '').toLowerCase())
    const match = (r.id && parts.find(p => p.id === r.id)) || (r.sku && parts.find(p => p.sku === r.sku)) || null
    const price = r.sell_price ? Number(r.sell_price.replace(/[^\d.]/g, '')) : null
    const problems = [!r.name && !match ? 'no name' : '', !dept && !match ? `department "${r.department || ''}" is not one of the website departments` : '', price !== null && Number.isNaN(price) ? 'bad price' : ''].filter(Boolean)
    return { line: i + 2, r, dept, match, price, problems }
  }), [rows, parts])
  const ok = plan.filter(x => !x.problems.length)
  const bool = (v: string | undefined, d: boolean) => (v === undefined || v === '' ? d : /^(true|yes|1|y)$/i.test(v))
  async function apply() {
    setBusy(true); let n = 0
    for (const x of ok) {
      const r = x.r
      const body = { ...(r.name ? { name: r.name } : {}), ...(x.dept ? { department: x.dept } : {}), ...(r.sku !== undefined ? { sku: r.sku || null } : {}), ...(r.barcode !== undefined ? { barcode: r.barcode || null } : {}),
        ...(r.description !== undefined ? { description: r.description || null } : {}), ...(r.fits !== undefined ? { fits: r.fits.split(/[;,]/).map(s => s.trim()).filter(Boolean) } : {}),
        ...(r.sell_price !== undefined ? { sell_price: x.price } : {}), ...(r.reorder_level ? { reorder_level: Number(r.reorder_level) } : {}), ...(r.bin_location !== undefined ? { bin_location: r.bin_location || null } : {}),
        ...(r.show_on_website !== undefined ? { show_on_website: bool(r.show_on_website, true) } : {}), ...(r.price_on_website !== undefined ? { price_on_website: bool(r.price_on_website, false) && x.price !== null } : {}),
        ...(r.active !== undefined ? { active: bool(r.active, true) } : {}) }
      try {
        const saved = x.match ? await api.updatePart(x.match.id, body) : await api.createPart({ name: r.name, department: x.dept!, ...body })
        if (r.stock_qty !== undefined && r.stock_qty !== '' && Number(r.stock_qty) !== (x.match?.stock_qty ?? 0))
          await api.adjustStock(saved.id, { newQty: Number(r.stock_qty), reason: x.match ? 'stock_take' : 'opening_stock', note: 'CSV import' })
        if (can.seeCost && r.cost_price !== undefined && r.cost_price !== '') await api.setCost(saved.id, Number(r.cost_price.replace(/[^\d.]/g, '')))
        n++
      } catch (e) { toast(`Line ${x.line}: ${errInfo(e).message}`, { tone: 'bad' }) }
      setProgress(n)
    }
    setBusy(false); toast(`Imported ${n} part${n === 1 ? '' : 's'}`); onDone()
  }
  return (
    <Sheet open={!!rows} onClose={onClose} title="Import parts from CSV" wide>
      <div className="grid gap-3 text-sm">
        <p className="text-muted">Columns: name, department, sku, barcode, description, fits, sell_price, cost_price, stock_qty, reorder_level, bin_location, show_on_website, price_on_website, active. Rows with a matching id or SKU update that part; others are added.</p>
        <p><b>{ok.filter(x => x.match).length}</b> to update · <b>{ok.filter(x => !x.match).length}</b> to add · <b className={plan.length - ok.length ? 'text-brand-hi' : ''}>{plan.length - ok.length}</b> with problems</p>
        {plan.some(x => x.problems.length) && <ul className="max-h-40 overflow-y-auto grid gap-1 text-brand-hi">{plan.filter(x => x.problems.length).map(x => <li key={x.line}>Line {x.line}: {x.problems.join(', ')}</li>)}</ul>}
        <button className="btn btn-primary" disabled={busy || !ok.length} onClick={apply}>{busy ? `Importing ${progress}/${ok.length}…` : `Import ${ok.length} row${ok.length === 1 ? '' : 's'}`}</button>
      </div>
    </Sheet>
  )
}
