// The colour suggested from the logo (PHASE-1-BRIEF.md §7.8; ARCHITECTURE.md §4.3): the fitted canvas drawn at
// 192 × 192, then shared/accent.js picks the strongest hue and darkens it until white text reads at 4.5 : 1. The
// server does the same sum on its own 192 px copy and has the last word.
import { pickAccent } from '../shared/accent.js';

const SIDE = 192;

// → { color, raw, adjusted, others }
export function accentFromCanvas(canvas) {
  const c = document.createElement('canvas');
  c.width = SIDE; c.height = SIDE;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(canvas, 0, 0, SIDE, SIDE);
  const { data } = g.getImageData(0, 0, SIDE, SIDE);
  return pickAccent(data, SIDE, SIDE);
}
