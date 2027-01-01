// Stage 4 (owner's "Helm AI living character" prompt, Friday 1 January 2027): the small state machine
// that keeps Helm alive. It has no screen and no timers of its own: the caller asks for a pose each
// animation frame (requestAnimationFrame) and draws it with transforms and opacity only. Time, the
// random numbers and the hour are passed in, so every rule here is tested (helm/character/engine.test.ts).
//
// Part 2, idle life:
//   - always a gentle float (about 4 px over 3.2 s) with a small sway; the tassel swings behind it;
//   - a blink every 3 to 6 s (sometimes a double blink), 120 ms each;
//   - the eyes glance left, right or up every 6 to 10 s; on desktop they follow the cursor within
//     300 px; on phones they glance to where the person last tapped;
//   - one idle trick at random every 20 to 40 s, never the same one twice in a row, never within
//     20 s of the last one, and never while the person is typing, scrolling, reading a long screen
//     or watching a count-up: it waits for a calm moment (no busy signal for 1.5 s);
//   - after 2 minutes with no touch: a slow yawn, then a sleepy droop; a touch wakes it with a startle;
//   - perky in the morning (6 am to 11 am); after 9 pm calmer and sleepier.
// Part 3, reactions: boing, lean, wave, done, celebrate, error, needs you, startle and landing, plus
//   the held modes listening, thinking and speaking, and dragging with a spring back.
// Part 5: energy Calm (a trick about every 60 s), Normal or Playful (more often, still never within 20 s);
//   Calm mode (float and blink only).
// Part 6: Reduce Motion: a still character with slow blinks only; reactions become simple fades.

export const TRICKS = ['flip', 'hop', 'wiggle', 'peek', 'tassel', 'tipcap', 'tilt'] as const;
export type Trick = (typeof TRICKS)[number];
export type Reaction = 'boing' | 'lean' | 'wave' | 'done' | 'celebrate' | 'error' | 'needs' | 'startle' | 'land';
export type Mode = 'idle' | 'listening' | 'thinking' | 'speaking';
export type Energy = 'calm' | 'normal' | 'playful';
export type Sleep = 'awake' | 'yawn' | 'sleepy';
export type EyeStyle = 'pills' | 'round' | 'sleepy';

/** Never two tricks closer than this, whatever the energy. */
export const TRICK_MIN_GAP = 20_000;
/** No touch for this long: a yawn, then sleepy. */
export const LONG_IDLE = 120_000;
/** A trick waits until nothing busy has happened for this long. */
export const CALM_AFTER = 1_500;
const YAWN_MS = 3_000;

export const TRICK_MS: Record<Trick, number> = { flip: 900, hop: 760, wiggle: 820, peek: 1_100, tassel: 1_000, tipcap: 1_000, tilt: 1_400 };
export const REACTION_MS: Record<Reaction, number> = { boing: 420, lean: 650, wave: 1_400, done: 950, celebrate: 1_400, error: 820, needs: 1_300, startle: 600, land: 380 };

export interface Signals { typing: boolean; scrolling: boolean; reading: boolean; counting: boolean }
export const NO_SIGNALS: Signals = { typing: false, scrolling: false, reading: false, counting: false };

export interface EngineOptions {
  energy: Energy;
  /** Calm mode (Part 5): float and blink only. */
  calm: boolean;
  /** Reduce Motion (Part 6): still, slow blinks only, reactions as fades. */
  reduced: boolean;
  eyes: EyeStyle;
}
export const DEFAULT_OPTIONS: EngineOptions = { energy: 'normal', calm: false, reduced: false, eyes: 'pills' };

/** Where every part is this frame (viewBox units of 120, degrees, and 0 to 1 for opacity). */
export interface Pose {
  x: number; y: number; rot: number; sx: number; sy: number;
  eyeX: number; eyeY: number; eyeSX: number; eyeSY: number; eyes: 'open' | 'arc' | 'flat';
  capRot: number; capY: number; tassel: number;
  shadow: number; shadowOpacity: number;
  /** Listening: the soft pulse ring (0 = hidden). */
  ring: number; ringScale: number;
  /** Thinking: the orbiting dot's angle (null = hidden). */
  orbit: number | null; orbitOpacity: number;
  sparkle: number;
  /** Good news: 0 = hidden, otherwise how far the confetti has flown (0 to 1). */
  confetti: number;
  /** Needs you: the small dot, and the little tap against the button's edge. */
  dot: boolean; tap: number;
}

export interface Clock {
  /** 0 to 1. Tests pass their own, so a run is always the same. */
  rand: () => number;
  /** The hour of the day in Jamaica, 0 to 23. */
  hour: () => number;
}

interface Timed<T> { name: T; start: number; dur: number }

const ease = (p: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3);
const bump = (p: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** How long until the next trick: [shortest, longest] in ms, for an energy and the hour. */
export function trickGap(energy: Energy, hour: number): [number, number] {
  const base: [number, number] = energy === 'calm' ? [60_000, 80_000] : energy === 'playful' ? [20_000, 28_000] : [20_000, 40_000];
  // After 9 pm (and before 5 am) it is calmer: tricks come half as often again.
  const night = hour >= 21 || hour < 5;
  const f = night ? 1.5 : 1;
  return [Math.max(TRICK_MIN_GAP, Math.round(base[0] * f)), Math.max(TRICK_MIN_GAP, Math.round(base[1] * f))];
}

export type Daypart = 'morning' | 'day' | 'night';
export function daypart(hour: number): Daypart {
  if (hour >= 6 && hour < 11) return 'morning';
  if (hour >= 21 || hour < 5) return 'night';
  return 'day';
}

export class HelmEngine {
  opts: EngineOptions;
  private clock: Clock;
  private signals: Signals = { ...NO_SIGNALS };
  private lastBusyAt = -Infinity;
  private lastInputAt: number;
  private nextBlinkAt: number;
  private blinkAt = -Infinity;
  private doubleAt = -Infinity;
  private nextLookAt: number;
  private look = { x: 0, y: 0, tx: 0, ty: 0, until: 0 };
  private pointer: { x: number; y: number; at: number } | null = null;
  private nextTrickAt: number;
  private lastTrickAt = -Infinity;
  private last: Trick | null = null;
  private trick: Timed<Trick> | null = null;
  private reaction: (Timed<Reaction> & { band?: string }) | null = null;
  private mode: Mode = 'idle';
  private level = 0;
  private needs = false;
  private sleepState: Sleep = 'awake';
  private yawnAt = 0;
  private drag: { dx: number; dy: number; releasedAt: number | null; fromX: number; fromY: number } | null = null;
  /** Every trick that ran, with its start time (for the tests and the Customise preview). */
  readonly history: { trick: Trick; at: number }[] = [];

  constructor(now: number, opts: Partial<EngineOptions> = {}, clock: Partial<Clock> = {}) {
    this.opts = { ...DEFAULT_OPTIONS, ...opts };
    this.clock = { rand: clock.rand ?? Math.random, hour: clock.hour ?? (() => new Date().getHours()) };
    this.lastInputAt = now;
    this.nextBlinkAt = now + this.blinkGap();
    this.nextLookAt = now + 6_000 + this.clock.rand() * 4_000;
    this.nextTrickAt = now + this.newTrickGap();
  }

  // ---- inputs ----------------------------------------------------------------------------
  setOptions(o: Partial<EngineOptions>, now: number): void {
    const before = this.opts.energy;
    this.opts = { ...this.opts, ...o };
    if (o.energy && o.energy !== before) this.nextTrickAt = Math.max(now, this.lastTrickAt + TRICK_MIN_GAP, now + this.newTrickGap() * 0.5);
  }

  /** What the person is doing right now (typing, scrolling, reading a long screen, a count-up running). */
  setSignals(s: Partial<Signals>, now: number): void {
    this.signals = { ...this.signals, ...s };
    if (this.busy()) this.lastBusyAt = now;
  }

  /** A touch, a key or a scroll: it counts as the person being here (wakes it from a doze). */
  input(now: number, at?: { x: number; y: number }): void {
    this.lastInputAt = now;
    if (this.sleepState !== 'awake') {
      this.sleepState = 'awake';
      this.react('startle', now);
    }
    // On a phone the eyes glance to where the person last tapped (x and y from -1 to 1 around Helm).
    if (at && !this.still()) this.glance(at.x, at.y, now, 1_500);
  }

  /** Desktop: where the cursor is, from -1 to 1 around Helm, or null when it is more than 300 px away. */
  setPointer(at: { x: number; y: number } | null, now: number): void {
    this.pointer = at ? { ...at, at: now } : null;
  }

  /** The eyes look one way for a moment (a new message arriving, a tap). x, y from -1 to 1. */
  glance(x: number, y: number, now: number, ms = 1_200): void {
    if (this.still()) return;
    this.look.tx = clamp(x, -1, 1) * 4;
    this.look.ty = clamp(y, -1, 1) * 3.5;
    this.look.until = now + ms;
  }

  react(name: Reaction, now: number, band?: string): void {
    if (name === 'needs') this.needs = true;
    this.reaction = { name, start: now, dur: REACTION_MS[name], band };
    // A reaction ends any trick at once; the next trick still keeps its 20 s gap.
    this.trick = null;
  }
  clearNeeds(): void { this.needs = false; }
  get needsYou(): boolean { return this.needs; }
  get band(): string | undefined { return this.reaction?.band; }

  setMode(m: Mode, now: number): void {
    if (m === this.mode) return;
    this.mode = m;
    if (m !== 'idle') { this.trick = null; this.lastInputAt = now; if (this.sleepState !== 'awake') this.sleepState = 'awake'; }
  }
  get currentMode(): Mode { return this.mode; }
  /** Speaking: the voice level, 0 to 1 (a word boundary from the device's speech sets it; it fades). */
  setLevel(v: number): void { this.level = clamp(v, 0, 1); }

  /** Dragging (desktop and immersive): an offset in viewBox units; release springs it back. */
  dragTo(dx: number, dy: number): void { this.drag = { dx: clamp(dx, -40, 40), dy: clamp(dy, -30, 30), releasedAt: null, fromX: 0, fromY: 0 }; }
  release(now: number): void { if (this.drag && this.drag.releasedAt === null) this.drag = { ...this.drag, releasedAt: now, fromX: this.drag.dx, fromY: this.drag.dy }; }

  // ---- state for tests and for the renderer ---------------------------------------------
  get currentTrick(): Trick | null { return this.trick?.name ?? null; }
  get currentReaction(): Reaction | null { return this.reaction?.name ?? null; }
  get sleep(): Sleep { return this.sleepState; }
  get dueAt(): number { return this.nextTrickAt; }
  busy(): boolean { const s = this.signals; return s.typing || s.scrolling || s.reading || s.counting; }
  /** Reduce Motion or Calm mode: no tricks, no glances, no yawns. */
  still(): boolean { return this.opts.reduced || this.opts.calm; }

  /** The Customise preview: do a trick now (still never two of the same in a row). */
  showTrick(now: number): Trick | null {
    if (this.still()) return null;
    this.startTrick(now);
    return this.trick?.name ?? null;
  }

  // ---- scheduling ------------------------------------------------------------------------
  private blinkGap(): number {
    return this.opts.reduced ? 5_000 + this.clock.rand() * 3_000 : 3_000 + this.clock.rand() * 3_000;
  }
  private newTrickGap(): number {
    const [lo, hi] = trickGap(this.opts.energy, this.clock.hour());
    return lo + this.clock.rand() * (hi - lo);
  }
  private startTrick(now: number): void {
    const pool = TRICKS.filter((t) => t !== this.last);
    const pick = pool[Math.min(pool.length - 1, Math.floor(this.clock.rand() * pool.length))]!;
    this.trick = { name: pick, start: now, dur: TRICK_MS[pick] };
    this.last = pick;
    this.lastTrickAt = now;
    this.history.push({ trick: pick, at: now });
    if (this.history.length > 50) this.history.shift();
    this.nextTrickAt = now + this.newTrickGap();
  }

  /** Moves time on: blinks, glances, tricks and dozing are scheduled here. Call every frame. */
  step(now: number): void {
    if (this.busy()) this.lastBusyAt = now;
    if (this.trick && now - this.trick.start >= this.trick.dur) this.trick = null;
    if (this.reaction && now - this.reaction.start >= this.reaction.dur) this.reaction = null;
    if (this.drag?.releasedAt != null && now - this.drag.releasedAt > 900) this.drag = null;

    // Blinks (and now and then a double blink).
    if (now >= this.nextBlinkAt) {
      this.blinkAt = now;
      this.doubleAt = !this.opts.reduced && this.clock.rand() < 0.2 ? now + 230 : -Infinity;
      this.nextBlinkAt = now + this.blinkGap();
    }
    if (this.still()) return;

    // Glances every 6 to 10 s.
    if (now >= this.nextLookAt) {
      const r = this.clock.rand();
      const dir = r < 0.36 ? [-1, 0] : r < 0.72 ? [1, 0] : [0, -1];
      this.glance(dir[0]!, dir[1]!, now, 1_100);
      this.nextLookAt = now + 6_000 + this.clock.rand() * 4_000;
    }

    // Dozing after 2 minutes with no touch (not while it is doing something for the person).
    if (this.sleepState === 'awake' && this.mode === 'idle' && now - this.lastInputAt >= LONG_IDLE && !this.reaction) {
      this.sleepState = 'yawn';
      this.yawnAt = now;
      this.trick = null;
    }
    if (this.sleepState === 'yawn' && now - this.yawnAt >= YAWN_MS) this.sleepState = 'sleepy';

    // Tricks: due, calm for a moment, nothing else happening, and never within 20 s of the last one.
    if (this.trick || this.reaction || this.mode !== 'idle' || this.sleepState !== 'awake' || this.drag) return;
    if (now < this.nextTrickAt || now - this.lastTrickAt < TRICK_MIN_GAP) return;
    if (this.busy() || now - this.lastBusyAt < CALM_AFTER) return;
    this.startTrick(now);
  }

  // ---- the pose --------------------------------------------------------------------------
  pose(now: number): Pose {
    const hour = this.clock.hour();
    const part = daypart(hour);
    const reduced = this.opts.reduced;
    const fadeOnly = reduced || this.opts.calm;
    const p: Pose = {
      x: 0, y: 0, rot: -12, sx: 1, sy: 1, eyeX: 0, eyeY: 0, eyeSX: 1, eyeSY: 1, eyes: 'open', capRot: 0, capY: 0, tassel: 0,
      shadow: 1, shadowOpacity: 0.22, ring: 0, ringScale: 1, orbit: null, orbitOpacity: 0, sparkle: 0, confetti: 0, dot: this.needs, tap: 0,
    };
    // Baseline eyes: the chosen style, and sleepier at night.
    const baseEye = (this.opts.eyes === 'sleepy' ? 0.6 : 1) * (part === 'night' ? 0.86 : 1);
    p.eyeSY = baseEye;

    if (!reduced) {
      // Float and sway (Calm mode keeps the float: "float and blink only").
      const period = part === 'morning' ? 2_900 : part === 'night' || this.sleepState === 'sleepy' ? 4_400 : 3_200;
      const amp = part === 'morning' ? 5.2 : 4.5;
      const ph = (2 * Math.PI * now) / period;
      p.y = -amp * Math.sin(ph);
      p.rot = -12 + 1.6 * Math.sin((2 * Math.PI * now) / 5_200);
      p.tassel = 8 * Math.sin(ph - 0.9) - (p.rot + 12) * 1.5;
      p.shadow = 1 - 0.12 * Math.sin(ph);
      p.shadowOpacity = 0.22 - 0.05 * Math.sin(ph);
    }

    // Blink: both eyes squash to a line for 120 ms (slower, 360 ms, with Reduce Motion).
    const blinkMs = reduced ? 360 : 120;
    const inBlink = (at: number) => now >= at && now < at + blinkMs ? 1 - 0.92 * bump((now - at) / blinkMs) : 1;
    p.eyeSY *= Math.min(inBlink(this.blinkAt), inBlink(this.doubleAt));

    if (!fadeOnly) {
      // Glances, the cursor (desktop), or straight ahead.
      let tx = 0;
      let ty = 0;
      if (now < this.look.until) { tx = this.look.tx; ty = this.look.ty; }
      else if (this.pointer && now - this.pointer.at < 5_000) { tx = clamp(this.pointer.x, -1, 1) * 4; ty = clamp(this.pointer.y, -1, 1) * 3.5; }
      const k = 0.18;
      this.look.x += (tx - this.look.x) * k;
      this.look.y += (ty - this.look.y) * k;
      p.eyeX = this.look.x;
      p.eyeY = this.look.y;
    }

    // Dozing.
    if (!fadeOnly && this.sleepState === 'yawn') {
      const q = (now - this.yawnAt) / YAWN_MS;
      p.sy *= 1 + 0.12 * bump(q);
      p.sx *= 1 - 0.05 * bump(q);
      p.eyeSY = Math.min(p.eyeSY, 1 - 0.7 * bump(Math.min(1, q * 1.4)));
    }
    if (this.sleepState === 'sleepy') {
      p.eyeSY = Math.min(p.eyeSY, 0.42);
      if (!fadeOnly) { p.y += 2.5; p.rot -= 3; }
    }

    if (!fadeOnly && this.trick) this.trickPose(p, this.trick.name, (now - this.trick.start) / this.trick.dur);

    // Held modes.
    if (this.mode === 'listening') {
      p.ring = fadeOnly ? 0.5 : 0.35 + 0.35 * (0.5 + 0.5 * Math.sin((2 * Math.PI * now) / 1_400));
      p.ringScale = fadeOnly ? 1 : 1 + 0.12 * ((now % 1_400) / 1_400);
      if (!fadeOnly) { p.eyeSX *= 1.18; p.eyeSY = Math.max(p.eyeSY, 1.15 * (inBlink(this.blinkAt))); p.rot += 7; p.y += 1.5; }
    } else if (this.mode === 'thinking') {
      p.orbitOpacity = 1;
      p.orbit = fadeOnly ? 300 : ((now / 1_300) * 360) % 360;
      if (!fadeOnly) { p.eyeY = -3; p.eyeX = 3 * Math.sin((2 * Math.PI * now) / 1_900); }
    } else if (this.mode === 'speaking') {
      this.level *= 0.9;
      if (!fadeOnly) p.y -= 1.6 * Math.abs(Math.sin((2 * Math.PI * now) / 420)) + 3 * this.level;
    }

    if (this.reaction) this.reactionPose(p, this.reaction.name, (now - this.reaction.start) / this.reaction.dur, fadeOnly);

    if (this.drag && !fadeOnly) {
      let { dx, dy } = this.drag;
      if (this.drag.releasedAt !== null) {
        // A spring back: a damped wobble.
        const t = (now - this.drag.releasedAt) / 1_000;
        const d = Math.exp(-6 * t) * Math.cos(14 * t);
        dx = this.drag.fromX * d;
        dy = this.drag.fromY * d;
      }
      const dist = Math.hypot(dx, dy);
      p.x += dx;
      p.y += dy;
      p.sx *= 1 + Math.min(0.2, dist / 160);
      p.sy *= 1 - Math.min(0.14, dist / 220);
    }
    return p;
  }

  private trickPose(p: Pose, t: Trick, q: number): void {
    switch (t) {
      case 'flip': {
        p.rot += 360 * ease(q / 0.85);
        p.y -= 16 * bump(q / 0.85);
        if (q > 0.85) { const s = bump((q - 0.85) / 0.15); p.sy *= 1 - 0.2 * s; p.sx *= 1 + 0.14 * s; }
        p.shadow *= 1 - 0.4 * bump(q / 0.85);
        break;
      }
      case 'hop': {
        const h = Math.abs(Math.sin(2 * Math.PI * q)) * (1 - 0.45 * q);
        p.y -= 12 * h;
        p.shadow *= 1 - 0.35 * h;
        if (h < 0.15) { p.sy *= 0.9 + h; p.sx *= 1.08 - h * 0.5; }
        break;
      }
      case 'wiggle':
        p.rot += 9 * Math.sin(6 * Math.PI * q) * (1 - q);
        p.eyes = q > 0.15 && q < 0.85 ? 'arc' : 'open';
        break;
      case 'peek': {
        const down = q < 0.45 ? ease(q / 0.45) : q < 0.6 ? 1 : 1 - ease((q - 0.6) / 0.4);
        p.y += 26 * down;
        if (q > 0.85) { p.eyeSX *= 1.15; p.eyeSY *= 1.15; }
        break;
      }
      case 'tassel':
        p.tassel += 360 * ease(q);
        p.eyeY -= 2.5 * bump(q);
        break;
      case 'tipcap':
        p.capRot -= 24 * bump(q);
        p.capY -= 7 * bump(q);
        p.eyes = q > 0.3 && q < 0.8 ? 'arc' : 'open';
        break;
      case 'tilt':
        p.rot += 15 * bump(q);
        p.eyeY -= 2 * bump(q);
        p.eyeX += 2 * bump(q);
        break;
    }
  }

  private reactionPose(p: Pose, r: Reaction, q: number, fadeOnly: boolean): void {
    // With Reduce Motion or Calm mode every reaction is a simple fade (the sparkle, the flat or happy eyes).
    if (fadeOnly) {
      if (r === 'done' || r === 'celebrate' || r === 'wave') { p.sparkle = bump(q); p.eyes = 'arc'; }
      if (r === 'celebrate') p.confetti = 0; // no flying confetti; the sparkle fades in and out
      if (r === 'error') p.eyes = 'flat';
      return;
    }
    switch (r) {
      case 'boing': {
        const s = Math.sin(2 * Math.PI * q) * (1 - q);
        p.sy *= 1 - 0.22 * s;
        p.sx *= 1 + 0.16 * s;
        break;
      }
      case 'lean':
        p.rot += 9 * ease(q * 2);
        p.y += 2 * ease(q * 2);
        p.sx *= 1 + 0.05 * ease(q * 2);
        break;
      case 'wave':
        p.rot += 11 * Math.sin(4 * Math.PI * q) * (1 - 0.3 * q);
        p.eyes = 'arc';
        break;
      case 'done':
        p.y -= 11 * bump(q / 0.7);
        p.shadow *= 1 - 0.35 * bump(q / 0.7);
        p.eyes = 'arc';
        p.sparkle = bump(q);
        break;
      case 'celebrate':
        p.rot += 360 * ease(q / 0.7);
        p.y -= 16 * bump(q / 0.7);
        p.eyes = 'arc';
        p.confetti = q;
        p.sparkle = bump(q);
        break;
      case 'error':
        p.rot += 7 * Math.sin(6 * Math.PI * q) * (1 - q);
        p.eyes = 'flat';
        break;
      case 'needs':
        p.tap = 3 * Math.max(0, Math.sin(4 * Math.PI * q));
        p.x += p.tap;
        break;
      case 'startle':
        p.y -= 7 * bump(q);
        p.sy *= 1 + 0.12 * bump(q);
        p.eyeSX *= 1.2; p.eyeSY = Math.max(p.eyeSY, 1.2);
        break;
      case 'land': {
        const s = bump(q);
        p.sy *= 1 - 0.22 * s;
        p.sx *= 1 + 0.16 * s;
        break;
      }
    }
  }
}
