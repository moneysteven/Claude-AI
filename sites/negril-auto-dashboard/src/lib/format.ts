// Money is JMD shown as J$12,500.00; time is America/Jamaica (UTC-5 all year, no daylight saving).
export const TZ = 'America/Jamaica'

export function jmd(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—'
  const v = Number(n)
  return (v < 0 ? '-J$' : 'J$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

const ymdFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
/** YYYY-MM-DD for a moment, in Jamaica */
export const ymdJM = (d: Date | string = new Date()) => ymdFmt.format(typeof d === 'string' ? new Date(d) : d)
/** the UTC instant of 00:00 Jamaica time on that Jamaica date */
export const startOfDayJM = (ymd: string = ymdJM()) => new Date(`${ymd}T00:00:00-05:00`)
export const addDays = (ymd: string, n: number) => { const d = new Date(`${ymd}T12:00:00-05:00`); d.setUTCDate(d.getUTCDate() + n); return ymdJM(d) }
export const hourJM = (d: string | Date) => Number(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: '2-digit', hour12: false }).format(new Date(d))) % 24

export const fmtTime = (d: string | Date) => new Intl.DateTimeFormat('en-JM', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(new Date(d))
export const fmtDate = (d: string | Date) => new Intl.DateTimeFormat('en-JM', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(d))
export const fmtDateTime = (d: string | Date) => `${fmtDate(d)}, ${fmtTime(d)}`

export function ago(d: string | Date, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(d).getTime()) / 1000))
  if (s < 45) return 'just now'
  const m = Math.round(s / 60); if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60); if (h < 24) return `${h} h ago`
  const dd = Math.round(h / 24); return dd === 1 ? 'yesterday' : `${dd} days ago`
}
/** minutes since a timestamp */
export const ageMin = (d: string | Date, now = Date.now()) => (now - new Date(d).getTime()) / 60000

/** digits for tel: / wa.me links: Jamaican 10-digit numbers get the +1 country code */
export function intlDigits(phone: string | null | undefined): string {
  const d = String(phone || '').replace(/\D/g, '')
  if (d.length === 7) return '1876' + d
  if (d.length === 10) return '1' + d
  return d
}
export function fmtPhone(phone: string | null | undefined): string {
  const d = intlDigits(phone)
  if (d.length === 11 && d[0] === '1') return `${d.slice(1, 4)}-${d.slice(4, 7)}-${d.slice(7)}`
  return phone || ''
}
export const telHref = (p: string | null | undefined) => (p ? `tel:+${intlDigits(p)}` : '')
export const waHref = (p: string | null | undefined, text = '') => (p ? `https://wa.me/${intlDigits(p)}${text ? `?text=${encodeURIComponent(text)}` : ''}` : '')

export const uuid = (): string => (globalThis.crypto && 'randomUUID' in globalThis.crypto) ? globalThis.crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16) })

export const PAY_LABEL: Record<string, string> = { cash: 'Cash', card_terminal: 'Card terminal', bank_transfer: 'Bank transfer', lynk: 'Lynk', mixed: 'Split' }
export const STATUS_LABEL: Record<string, string> = { new: 'New', pricing: 'Pricing', quoted: 'Quoted', won: 'Won', lost: 'Lost' }
export const REASON_LABEL: Record<string, string> = { opening_stock: 'Opening stock', sale: 'Sale', sale_void: 'Sale voided', refund_restock: 'Refund (restocked)',
  purchase_received: 'Received from supplier', adjustment: 'Adjustment', stock_take: 'Stock-take', damaged: 'Damaged', returned_to_supplier: 'Returned to supplier' }

/** server errors come back as "CODE: message" */
export function errInfo(e: unknown): { code: string; message: string } {
  const raw = e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : String(e)
  const i = raw.indexOf(':')
  if (i > 0 && /^[A-Z][A-Z0-9_]+$/.test(raw.slice(0, i).trim())) return { code: raw.slice(0, i).trim(), message: raw.slice(i + 1).trim() }
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(raw)) return { code: 'NETWORK', message: 'No internet connection.' }
  return { code: 'ERROR', message: raw || 'Something went wrong.' }
}
export const isNetworkError = (e: unknown) => errInfo(e).code === 'NETWORK' || (typeof navigator !== 'undefined' && !navigator.onLine)

export function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? '' : Array.isArray(v) ? v.join('; ') : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
export function toCsv(rows: Record<string, unknown>[], cols?: string[]): string {
  const c = cols || Array.from(rows.reduce((set, r) => { Object.keys(r).forEach(k => set.add(k)); return set }, new Set<string>()))
  return [c.join(','), ...rows.map(r => c.map(k => csvEscape(r[k])).join(','))].join('\n')
}
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += ch }
    else if (ch === '"') q = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += ch
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
  const [head, ...body] = rows.filter(r => r.some(x => x.trim() !== ''))
  if (!head) return []
  const keys = head.map(h => h.trim().toLowerCase())
  return body.map(r => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])))
}
export function download(name: string, content: string, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }))
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
