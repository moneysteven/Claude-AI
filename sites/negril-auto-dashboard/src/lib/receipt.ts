import type { CartLine, PaymentInput, SaleResult, Settings } from './types'
import { fmtDateTime, jmd, PAY_LABEL, round2 } from './format'

export interface ReceiptData { result: SaleResult; lines: CartLine[]; payments: PaymentInput[]; cashier: string; customer?: string | null; phone?: string | null; at: string }

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
const lineTotal = (l: CartLine) => round2((l.unit_price || 0) * l.qty - (l.line_discount || 0))

/** 80 mm thermal receipt as a printable HTML document */
export function receiptHtml(d: ReceiptData, s: Settings | null): string {
  const addr = [s?.address_line, s?.town, s?.parish].filter(Boolean).join(', ')
  const no = d.result.pending ? 'PENDING SYNC' : `#${d.result.receipt_no ?? '—'}`
  const sub = d.result.subtotal ?? round2(d.lines.reduce((a, l) => a + lineTotal(l), 0))
  const rows = d.lines.map(l => `<tr><td colspan="2">${esc(l.description)}</td></tr><tr><td>${l.qty} × ${jmd(l.unit_price)}${l.line_discount ? ` <small>(−${jmd(l.line_discount)})</small>` : ''}</td><td class="r">${jmd(lineTotal(l))}</td></tr>`).join('')
  const pays = d.payments.map(p => `<tr><td>${esc(PAY_LABEL[p.method] || p.method)}${p.reference ? ` <small>${esc(p.reference)}</small>` : ''}</td><td class="r">${jmd(p.method === 'cash' ? (p.tendered ?? p.amount) : p.amount)}</td></tr>`).join('')
  return `<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${esc(no)}</title><style>
@page{size:80mm auto;margin:3mm}*{box-sizing:border-box}body{margin:0;width:74mm;font:12px/1.35 ui-monospace,Menlo,Consolas,monospace;color:#000}
h1{font:800 15px/1.2 system-ui,sans-serif;text-align:center;margin:0 0 2px;text-transform:uppercase}p{margin:0;text-align:center}table{width:100%;border-collapse:collapse;margin:6px 0}
td{padding:1px 0;vertical-align:top}.r{text-align:right;white-space:nowrap}hr{border:0;border-top:1px dashed #000;margin:6px 0}.t td{font-weight:800;font-size:14px}small{font-size:10px}</style></head><body>
<h1>${esc(s?.business_name || 'Negril Auto')}</h1>${s?.legal_name ? `<p>${esc(s.legal_name)}</p>` : ''}${addr ? `<p>${esc(addr)}</p>` : ''}${s?.phone ? `<p>${esc(s.phone)}</p>` : ''}
<hr><p>Receipt ${esc(no)}</p><p>${esc(fmtDateTime(d.at))}</p><p>Served by ${esc(d.cashier)}</p>${d.customer ? `<p>Customer: ${esc(d.customer)}</p>` : ''}<hr>
<table>${rows}</table><hr><table><tr><td>Subtotal</td><td class="r">${jmd(sub)}</td></tr>${d.result.discount ? `<tr><td>Discount</td><td class="r">−${jmd(d.result.discount)}</td></tr>` : ''}
${d.result.gct ? `<tr><td>GCT</td><td class="r">${jmd(d.result.gct)}</td></tr>` : ''}<tr class="t"><td>TOTAL</td><td class="r">${jmd(d.result.total)}</td></tr></table>
<table>${pays}${d.result.change_given ? `<tr><td>Change</td><td class="r">${jmd(d.result.change_given)}</td></tr>` : ''}</table><hr>
<p>${esc(s?.receipt_footer || 'Thank you!')}</p></body></html>`
}

export function printReceipt(html: string) {
  const f = document.createElement('iframe')
  f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.appendChild(f)
  const doc = f.contentDocument!; doc.open(); doc.write(html); doc.close()
  setTimeout(() => { try { f.contentWindow?.focus(); f.contentWindow?.print() } finally { setTimeout(() => f.remove(), 60000) } }, 250)
}
export function downloadReceipt(html: string, no: string) {
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
  const a = document.createElement('a'); a.href = url; a.download = `negril-auto-receipt-${no}.html`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000)
}
export function receiptText(d: ReceiptData, s: Settings | null): string {
  return [`${s?.business_name || 'Negril Auto'} receipt ${d.result.pending ? '(pending)' : '#' + d.result.receipt_no}`, fmtDateTime(d.at), '',
    ...d.lines.map(l => `${l.qty} × ${l.description}  ${jmd(lineTotal(l))}`), '', `Total: ${jmd(d.result.total)}`,
    `Paid: ${d.payments.map(p => PAY_LABEL[p.method]).join(' + ')}`, ...(d.result.change_given ? [`Change: ${jmd(d.result.change_given)}`] : []), '', s?.receipt_footer || 'Thank you!'].join('\n')
}
