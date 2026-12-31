// The small graduation cap before "ScholarHelm JA" in the top bar (owner, 31 December 2026). A plain solid
// glyph in the manner of the phone's own symbols: no tile, no box, no border. Drawn in code (our own
// drawing), so it is never cropped and stays sharp. 20 x 20, near-black by Day and white by Night
// (--cap-ink), decorative: the name next to it is what people read. The preview draws the same cap
// (scripts/demo-parts/v44.js; the unit test keeps the two in step).
export const CAP_BOARD = 'M12 4 23 9 12 14 1 9Z';
export const CAP_BODY = 'M5.5 12.6v3.9c0 2 2.9 3.6 6.5 3.6s6.5-1.6 6.5-3.6v-3.9L12 15.6Z';
export const CAP_TASSEL = 'M20.4 9.9h1.2v5.3h.2a.6.6 0 0 1 .6.6v1.7a.6.6 0 0 1-.6.6h-1.6a.6.6 0 0 1-.6-.6v-1.7a.6.6 0 0 1 .6-.6h.2Z';

export function CapGlyph() {
  return (
    <svg aria-hidden="true" focusable="false" data-cap-glyph="" viewBox="0 0 24 24" width="20" height="20"
      className="block size-5 shrink-0" style={{ color: 'var(--cap-ink)' }} fill="currentColor">
      <path d={CAP_BOARD} stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
      <path d={CAP_BODY} />
      <path d={CAP_TASSEL} />
    </svg>
  );
}
