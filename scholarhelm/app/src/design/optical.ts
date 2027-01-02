// Master fix Checkpoint 2 (owner, Saturday 2 January 2027): avatar letters centred on their real ink, within
// 0.5 px both ways. A canvas draws the exact letters in the element's own font and reports how far the ink
// reaches each way; the offset is the distance from the centre of the text box (its advance across, its
// capitals up and down, as .sh-avatar-txt trims it) to the centre of the ink. Each font and set of letters is
// measured once. Returns null where there is no canvas (tests) or no letters.
const cache = new Map<string, { dx: number; dy: number }>();
let ctx: CanvasRenderingContext2D | null | undefined;

export function opticalOffset(el: HTMLElement): { dx: number; dy: number } | null {
  const text = (el.textContent ?? '').trim();
  if (!text) return null;
  if (ctx === undefined) {
    try { ctx = document.createElement('canvas').getContext('2d'); } catch { ctx = null; }
  }
  if (!ctx) return null;
  const cs = getComputedStyle(el);
  const key = `${cs.fontStyle}|${cs.fontWeight}|${cs.fontSize}|${cs.fontFamily}|${cs.letterSpacing}|${text}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const size = parseFloat(cs.fontSize);
  if (!size) return null;
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${size * 10}px ${cs.fontFamily}`;
  ctx.letterSpacing = `${(parseFloat(cs.letterSpacing) || 0) * 10}px`;
  const m = ctx.measureText(text);
  ctx.letterSpacing = '0px';
  const capH = ctx.measureText('H').actualBoundingBoxAscent;
  const dx = (m.width / 2 - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2) / 10;
  const dy = ((m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 - capH / 2) / 10;
  const v = { dx: Math.round(dx * 100) / 100, dy: Math.round(dy * 100) / 100 };
  cache.set(key, v);
  return v;
}

/** Fonts finished loading: measure again. */
export function clearOpticalCache(): void { cache.clear(); }
