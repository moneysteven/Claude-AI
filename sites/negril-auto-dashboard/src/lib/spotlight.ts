/** Pointer light on panels: sets --mx/--my on the panel under a mouse pointer (CSS draws the glow). One listener, one write per frame, mouse only. */
export function startSpotlight() {
  if (typeof window === 'undefined' || !matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  let last: HTMLElement | null = null, frame = 0, x = 0, y = 0, target: Element | null = null
  const clear = (el: HTMLElement | null) => { if (el) { el.style.removeProperty('--mx'); el.style.removeProperty('--my') } }
  const paint = () => {
    frame = 0
    const el = (target as HTMLElement | null)?.closest?.('.card, .card-raised') as HTMLElement | null
    if (el !== last) { clear(last); last = el }
    if (!el) return
    const r = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${x - r.left}px`); el.style.setProperty('--my', `${y - r.top}px`)
  }
  document.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; x = e.clientX; y = e.clientY; target = e.target as Element; if (!frame) frame = requestAnimationFrame(paint) }, { passive: true })
  document.addEventListener('pointerleave', () => { clear(last); last = null }, { passive: true })
}
