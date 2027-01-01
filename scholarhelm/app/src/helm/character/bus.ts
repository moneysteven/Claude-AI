// Stage 4 (Helm AI living character, Part 3): reactions from anywhere in the app reach every Helm on
// the screen (the top bar's and the immersive one). The chat says "thinking" while it waits, "done"
// after Confirm, "error" for a "Not your child" card, "celebrate" for good news, and so on.
import type { Mode, Reaction } from './engine';

type Event =
  | { kind: 'react'; reaction: Reaction; band?: string }
  | { kind: 'mode'; mode: Mode }
  | { kind: 'glance'; x: number; y: number }
  | { kind: 'level'; level: number }
  | { kind: 'clearNeeds' };
const subs = new Set<(e: Event) => void>();
let mode: Mode = 'idle';
let needs = false;

export function onHelmEvent(f: (e: Event) => void): () => void { subs.add(f); return () => subs.delete(f); }
const send = (e: Event) => subs.forEach((f) => f(e));

export function helmReact(reaction: Reaction, band?: string): void {
  if (reaction === 'needs') needs = true;
  send({ kind: 'react', reaction, band });
}
export function helmMode(m: Mode): void { mode = m; send({ kind: 'mode', mode: m }); }
export function helmGlance(x: number, y: number): void { send({ kind: 'glance', x, y }); }
export function helmLevel(level: number): void { send({ kind: 'level', level }); }
export function helmClearNeeds(): void { needs = false; send({ kind: 'clearNeeds' }); }
/** For a Helm that appears later (the immersive one): the mode and the dot right now. */
export const helmNow = () => ({ mode, needs });
