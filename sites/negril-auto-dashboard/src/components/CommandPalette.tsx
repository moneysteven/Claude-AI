import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { api } from '../data'
import { useApp } from '../lib/store'
import { navigate } from '../lib/router'
import { canSee } from '../lib/roles'
import type { Part } from '../lib/types'
import { jmd } from '../lib/format'
import { EASE } from './ui'
import { NAV } from './Layout'
import { ISearch } from './icons'

interface Cmd { id: string; label: string; hint?: string; run: () => void; keywords?: string }

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me, lock, can } = useApp()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const [parts, setParts] = useState<Part[]>([])
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { if (open) { setQ(''); setSel(0); setTimeout(() => input.current?.focus(), 20); api.parts().then(setParts).catch(() => {}) } }, [open])

  const cmds = useMemo<Cmd[]>(() => {
    const go = (to: string) => () => { onClose(); navigate(to) }
    const base: Cmd[] = (Object.keys(NAV) as (keyof typeof NAV)[]).filter(s => canSee(me?.role, s)).map(s => ({ id: 'go-' + s, label: `Go to ${NAV[s].label}`, run: go(s) }))
    if (can.sell) base.push({ id: 'sell', label: 'New sale', keywords: 'pos sell counter', run: go('sell') })
    if (canSee(me?.role, 'quotes')) base.push({ id: 'nq', label: 'New quote', keywords: 'walk-in phone quote', run: go('quotes?new=1') })
    if (canSee(me?.role, 'inventory')) base.push({ id: 'low', label: 'Low stock', keywords: 'reorder out of stock', run: go('inventory?filter=low') }, { id: 'recv', label: 'Receive stock', keywords: 'supplier delivery', run: go('inventory?receive=1') })
    if (can.reports) base.push({ id: 'till', label: 'Close the till', keywords: 'cash drawer end of day', run: go('reports?till=1') })
    base.push({ id: 'me', label: 'My profile and PIN', run: go('profile') }, { id: 'lock', label: 'Lock screen', run: () => { onClose(); lock() } })
    const term = q.trim().toLowerCase().replace(/^sell\s+/, '')
    const partCmds: Cmd[] = can.sell && term.length >= 2 ? parts.filter(p => p.active && `${p.name} ${p.sku || ''} ${p.fits.join(' ')}`.toLowerCase().includes(term)).slice(0, 6)
      .map(p => ({ id: 'p-' + p.id, label: `Sell ${p.name}`, hint: p.sell_price !== null ? jmd(p.sell_price) : 'ASK', run: go(`sell?add=${p.id}`) })) : []
    const filtered = base.filter(c => !q.trim() || `${c.label} ${c.keywords || ''}`.toLowerCase().includes(q.trim().toLowerCase()))
    return [...partCmds, ...filtered].slice(0, 12)
  }, [q, parts, me, can, onClose, lock])
  useEffect(() => { setSel(0) }, [q])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] grid place-items-start justify-items-center pt-[12vh] px-4" onKeyDown={e => {
          if (e.key === 'Escape') onClose()
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(cmds.length - 1, s + 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(0, s - 1)) }
          if (e.key === 'Enter') { e.preventDefault(); cmds[sel]?.run() }
        }}>
          <motion.div className="absolute inset-0 bg-black/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div role="dialog" aria-modal="true" aria-label="Command palette" initial={{ opacity: 0, y: -8, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: .18, ease: EASE }} className="relative w-full max-w-xl glass !rounded-[24px] overflow-hidden">
            <div className="flex items-center gap-3 px-4 border-b border-white/[.07]"><ISearch className="text-muted" />
              <input ref={input} value={q} onChange={e => setQ(e.target.value)} placeholder='Try "sell alternator", "new quote", "low stock"' aria-label="Command"
                className="flex-1 bg-transparent h-14 outline-none placeholder:text-faint" role="combobox" aria-expanded="true" aria-controls="cmd-list" aria-activedescendant={cmds[sel] ? 'cmd-' + cmds[sel].id : undefined} /></div>
            <ul id="cmd-list" role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
              {cmds.length === 0 && <li className="p-4 text-muted text-sm">Nothing matches. Try a part name or a screen.</li>}
              {cmds.map((c, i) => (
                <li key={c.id} id={'cmd-' + c.id} role="option" aria-selected={i === sel} onMouseEnter={() => setSel(i)} onClick={c.run}
                  className={`flex items-center gap-3 min-h-11 px-3 rounded-[14px] cursor-pointer ${i === sel ? 'glass-pill' : ''}`}><span className="flex-1">{c.label}</span>{c.hint && <span className="num text-muted text-sm">{c.hint}</span>}</li>))}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
