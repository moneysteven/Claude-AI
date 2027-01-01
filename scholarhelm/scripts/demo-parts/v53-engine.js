  // ======== V53 engine: GENERATED from app/src/helm/character/engine.ts (the real app's state machine) ========
  // Do not edit by hand. Rebuild with: cd app && npm run preview:engine
var V53E = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // src/helm/character/engine.ts
  var engine_exports = {};
  __export(engine_exports, {
    CALM_AFTER: () => CALM_AFTER,
    DEFAULT_OPTIONS: () => DEFAULT_OPTIONS,
    HelmEngine: () => HelmEngine,
    LONG_IDLE: () => LONG_IDLE,
    NO_SIGNALS: () => NO_SIGNALS,
    REACTION_MS: () => REACTION_MS,
    TRICKS: () => TRICKS,
    TRICK_MIN_GAP: () => TRICK_MIN_GAP,
    TRICK_MS: () => TRICK_MS,
    daypart: () => daypart,
    trickGap: () => trickGap
  });
  var TRICKS = ["flip", "hop", "wiggle", "peek", "tassel", "tipcap", "tilt"];
  var TRICK_MIN_GAP = 2e4;
  var LONG_IDLE = 12e4;
  var CALM_AFTER = 1500;
  var YAWN_MS = 3e3;
  var TRICK_MS = { flip: 900, hop: 760, wiggle: 820, peek: 1100, tassel: 1e3, tipcap: 1e3, tilt: 1400 };
  var REACTION_MS = { boing: 420, lean: 650, wave: 1400, done: 950, celebrate: 1400, error: 820, needs: 1300, startle: 600, land: 380 };
  var NO_SIGNALS = { typing: false, scrolling: false, reading: false, counting: false };
  var DEFAULT_OPTIONS = { energy: "normal", calm: false, reduced: false, eyes: "pills" };
  var ease = (p) => 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3);
  var bump = (p) => Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
  var clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  function trickGap(energy, hour) {
    const base = energy === "calm" ? [6e4, 8e4] : energy === "playful" ? [2e4, 28e3] : [2e4, 4e4];
    const night = hour >= 21 || hour < 5;
    const f = night ? 1.5 : 1;
    return [Math.max(TRICK_MIN_GAP, Math.round(base[0] * f)), Math.max(TRICK_MIN_GAP, Math.round(base[1] * f))];
  }
  function daypart(hour) {
    if (hour >= 6 && hour < 11) return "morning";
    if (hour >= 21 || hour < 5) return "night";
    return "day";
  }
  var HelmEngine = class {
    constructor(now, opts = {}, clock = {}) {
      __publicField(this, "opts");
      __publicField(this, "clock");
      __publicField(this, "signals", { ...NO_SIGNALS });
      __publicField(this, "lastBusyAt", -Infinity);
      __publicField(this, "lastInputAt");
      __publicField(this, "nextBlinkAt");
      __publicField(this, "blinkAt", -Infinity);
      __publicField(this, "doubleAt", -Infinity);
      __publicField(this, "nextLookAt");
      __publicField(this, "look", { x: 0, y: 0, tx: 0, ty: 0, until: 0 });
      __publicField(this, "pointer", null);
      __publicField(this, "nextTrickAt");
      __publicField(this, "lastTrickAt", -Infinity);
      __publicField(this, "last", null);
      __publicField(this, "trick", null);
      __publicField(this, "reaction", null);
      __publicField(this, "mode", "idle");
      __publicField(this, "level", 0);
      __publicField(this, "needs", false);
      __publicField(this, "sleepState", "awake");
      __publicField(this, "yawnAt", 0);
      __publicField(this, "drag", null);
      /** Every trick that ran, with its start time (for the tests and the Customise preview). */
      __publicField(this, "history", []);
      var _a, _b;
      this.opts = { ...DEFAULT_OPTIONS, ...opts };
      this.clock = { rand: (_a = clock.rand) != null ? _a : Math.random, hour: (_b = clock.hour) != null ? _b : (() => (/* @__PURE__ */ new Date()).getHours()) };
      this.lastInputAt = now;
      this.nextBlinkAt = now + this.blinkGap();
      this.nextLookAt = now + 6e3 + this.clock.rand() * 4e3;
      this.nextTrickAt = now + this.newTrickGap();
    }
    // ---- inputs ----------------------------------------------------------------------------
    setOptions(o, now) {
      const before = this.opts.energy;
      this.opts = { ...this.opts, ...o };
      if (o.energy && o.energy !== before) this.nextTrickAt = Math.max(now, this.lastTrickAt + TRICK_MIN_GAP, now + this.newTrickGap() * 0.5);
    }
    /** What the person is doing right now (typing, scrolling, reading a long screen, a count-up running). */
    setSignals(s, now) {
      this.signals = { ...this.signals, ...s };
      if (this.busy()) this.lastBusyAt = now;
    }
    /** A touch, a key or a scroll: it counts as the person being here (wakes it from a doze). */
    input(now, at) {
      this.lastInputAt = now;
      if (this.sleepState !== "awake") {
        this.sleepState = "awake";
        this.react("startle", now);
      }
      if (at && !this.still()) this.glance(at.x, at.y, now, 1500);
    }
    /** Desktop: where the cursor is, from -1 to 1 around Helm, or null when it is more than 300 px away. */
    setPointer(at, now) {
      this.pointer = at ? { ...at, at: now } : null;
    }
    /** The eyes look one way for a moment (a new message arriving, a tap). x, y from -1 to 1. */
    glance(x, y, now, ms = 1200) {
      if (this.still()) return;
      this.look.tx = clamp(x, -1, 1) * 4;
      this.look.ty = clamp(y, -1, 1) * 3.5;
      this.look.until = now + ms;
    }
    react(name, now, band) {
      if (name === "needs") this.needs = true;
      this.reaction = { name, start: now, dur: REACTION_MS[name], band };
      this.trick = null;
    }
    clearNeeds() {
      this.needs = false;
    }
    get needsYou() {
      return this.needs;
    }
    get band() {
      var _a;
      return (_a = this.reaction) == null ? void 0 : _a.band;
    }
    setMode(m, now) {
      if (m === this.mode) return;
      this.mode = m;
      if (m !== "idle") {
        this.trick = null;
        this.lastInputAt = now;
        if (this.sleepState !== "awake") this.sleepState = "awake";
      }
    }
    get currentMode() {
      return this.mode;
    }
    /** Speaking: the voice level, 0 to 1 (a word boundary from the device's speech sets it; it fades). */
    setLevel(v) {
      this.level = clamp(v, 0, 1);
    }
    /** Dragging (desktop and immersive): an offset in viewBox units; release springs it back. */
    dragTo(dx, dy) {
      this.drag = { dx: clamp(dx, -40, 40), dy: clamp(dy, -30, 30), releasedAt: null, fromX: 0, fromY: 0 };
    }
    release(now) {
      if (this.drag && this.drag.releasedAt === null) this.drag = { ...this.drag, releasedAt: now, fromX: this.drag.dx, fromY: this.drag.dy };
    }
    // ---- state for tests and for the renderer ---------------------------------------------
    get currentTrick() {
      var _a, _b;
      return (_b = (_a = this.trick) == null ? void 0 : _a.name) != null ? _b : null;
    }
    get currentReaction() {
      var _a, _b;
      return (_b = (_a = this.reaction) == null ? void 0 : _a.name) != null ? _b : null;
    }
    get sleep() {
      return this.sleepState;
    }
    get dueAt() {
      return this.nextTrickAt;
    }
    busy() {
      const s = this.signals;
      return s.typing || s.scrolling || s.reading || s.counting;
    }
    /** Reduce Motion or Calm mode: no tricks, no glances, no yawns. */
    still() {
      return this.opts.reduced || this.opts.calm;
    }
    /** The Customise preview: do a trick now (still never two of the same in a row). */
    showTrick(now) {
      var _a, _b;
      if (this.still()) return null;
      this.startTrick(now);
      return (_b = (_a = this.trick) == null ? void 0 : _a.name) != null ? _b : null;
    }
    // ---- scheduling ------------------------------------------------------------------------
    blinkGap() {
      return this.opts.reduced ? 5e3 + this.clock.rand() * 3e3 : 3e3 + this.clock.rand() * 3e3;
    }
    newTrickGap() {
      const [lo, hi] = trickGap(this.opts.energy, this.clock.hour());
      return lo + this.clock.rand() * (hi - lo);
    }
    startTrick(now) {
      const pool = TRICKS.filter((t) => t !== this.last);
      const pick = pool[Math.min(pool.length - 1, Math.floor(this.clock.rand() * pool.length))];
      this.trick = { name: pick, start: now, dur: TRICK_MS[pick] };
      this.last = pick;
      this.lastTrickAt = now;
      this.history.push({ trick: pick, at: now });
      if (this.history.length > 50) this.history.shift();
      this.nextTrickAt = now + this.newTrickGap();
    }
    /** Moves time on: blinks, glances, tricks and dozing are scheduled here. Call every frame. */
    step(now) {
      var _a;
      if (this.busy()) this.lastBusyAt = now;
      if (this.trick && now - this.trick.start >= this.trick.dur) this.trick = null;
      if (this.reaction && now - this.reaction.start >= this.reaction.dur) this.reaction = null;
      if (((_a = this.drag) == null ? void 0 : _a.releasedAt) != null && now - this.drag.releasedAt > 900) this.drag = null;
      if (now >= this.nextBlinkAt) {
        this.blinkAt = now;
        this.doubleAt = !this.opts.reduced && this.clock.rand() < 0.2 ? now + 230 : -Infinity;
        this.nextBlinkAt = now + this.blinkGap();
      }
      if (this.still()) return;
      if (now >= this.nextLookAt) {
        const r = this.clock.rand();
        const dir = r < 0.36 ? [-1, 0] : r < 0.72 ? [1, 0] : [0, -1];
        this.glance(dir[0], dir[1], now, 1100);
        this.nextLookAt = now + 6e3 + this.clock.rand() * 4e3;
      }
      if (this.sleepState === "awake" && this.mode === "idle" && now - this.lastInputAt >= LONG_IDLE && !this.reaction) {
        this.sleepState = "yawn";
        this.yawnAt = now;
        this.trick = null;
      }
      if (this.sleepState === "yawn" && now - this.yawnAt >= YAWN_MS) this.sleepState = "sleepy";
      if (this.trick || this.reaction || this.mode !== "idle" || this.sleepState !== "awake" || this.drag) return;
      if (now < this.nextTrickAt || now - this.lastTrickAt < TRICK_MIN_GAP) return;
      if (this.busy() || now - this.lastBusyAt < CALM_AFTER) return;
      this.startTrick(now);
    }
    // ---- the pose --------------------------------------------------------------------------
    pose(now) {
      const hour = this.clock.hour();
      const part = daypart(hour);
      const reduced = this.opts.reduced;
      const fadeOnly = reduced || this.opts.calm;
      const p = {
        x: 0,
        y: 0,
        rot: -12,
        sx: 1,
        sy: 1,
        eyeX: 0,
        eyeY: 0,
        eyeSX: 1,
        eyeSY: 1,
        eyes: "open",
        capRot: 0,
        capY: 0,
        tassel: 0,
        shadow: 1,
        shadowOpacity: 0.22,
        ring: 0,
        ringScale: 1,
        orbit: null,
        orbitOpacity: 0,
        sparkle: 0,
        confetti: 0,
        dot: this.needs,
        tap: 0
      };
      const baseEye = (this.opts.eyes === "sleepy" ? 0.6 : 1) * (part === "night" ? 0.86 : 1);
      p.eyeSY = baseEye;
      if (!reduced) {
        const period = part === "morning" ? 2900 : part === "night" || this.sleepState === "sleepy" ? 4400 : 3200;
        const amp = part === "morning" ? 5.2 : 4.5;
        const ph = 2 * Math.PI * now / period;
        p.y = -amp * Math.sin(ph);
        p.rot = -12 + 1.6 * Math.sin(2 * Math.PI * now / 5200);
        p.tassel = 8 * Math.sin(ph - 0.9) - (p.rot + 12) * 1.5;
        p.shadow = 1 - 0.12 * Math.sin(ph);
        p.shadowOpacity = 0.22 - 0.05 * Math.sin(ph);
      }
      const blinkMs = reduced ? 360 : 120;
      const inBlink = (at) => now >= at && now < at + blinkMs ? 1 - 0.92 * bump((now - at) / blinkMs) : 1;
      p.eyeSY *= Math.min(inBlink(this.blinkAt), inBlink(this.doubleAt));
      if (!fadeOnly) {
        let tx = 0;
        let ty = 0;
        if (now < this.look.until) {
          tx = this.look.tx;
          ty = this.look.ty;
        } else if (this.pointer && now - this.pointer.at < 5e3) {
          tx = clamp(this.pointer.x, -1, 1) * 4;
          ty = clamp(this.pointer.y, -1, 1) * 3.5;
        }
        const k = 0.18;
        this.look.x += (tx - this.look.x) * k;
        this.look.y += (ty - this.look.y) * k;
        p.eyeX = this.look.x;
        p.eyeY = this.look.y;
      }
      if (!fadeOnly && this.sleepState === "yawn") {
        const q = (now - this.yawnAt) / YAWN_MS;
        p.sy *= 1 + 0.12 * bump(q);
        p.sx *= 1 - 0.05 * bump(q);
        p.eyeSY = Math.min(p.eyeSY, 1 - 0.7 * bump(Math.min(1, q * 1.4)));
      }
      if (this.sleepState === "sleepy") {
        p.eyeSY = Math.min(p.eyeSY, 0.42);
        if (!fadeOnly) {
          p.y += 2.5;
          p.rot -= 3;
        }
      }
      if (!fadeOnly && this.trick) this.trickPose(p, this.trick.name, (now - this.trick.start) / this.trick.dur);
      if (this.mode === "listening") {
        p.ring = fadeOnly ? 0.5 : 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(2 * Math.PI * now / 1400));
        p.ringScale = fadeOnly ? 1 : 1 + 0.12 * (now % 1400 / 1400);
        if (!fadeOnly) {
          p.eyeSX *= 1.18;
          p.eyeSY = Math.max(p.eyeSY, 1.15 * inBlink(this.blinkAt));
          p.rot += 7;
          p.y += 1.5;
        }
      } else if (this.mode === "thinking") {
        p.orbitOpacity = 1;
        p.orbit = fadeOnly ? 300 : now / 1300 * 360 % 360;
        if (!fadeOnly) {
          p.eyeY = -3;
          p.eyeX = 3 * Math.sin(2 * Math.PI * now / 1900);
        }
      } else if (this.mode === "speaking") {
        this.level *= 0.9;
        if (!fadeOnly) p.y -= 1.6 * Math.abs(Math.sin(2 * Math.PI * now / 420)) + 3 * this.level;
      }
      if (this.reaction) this.reactionPose(p, this.reaction.name, (now - this.reaction.start) / this.reaction.dur, fadeOnly);
      if (this.drag && !fadeOnly) {
        let { dx, dy } = this.drag;
        if (this.drag.releasedAt !== null) {
          const t = (now - this.drag.releasedAt) / 1e3;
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
    trickPose(p, t, q) {
      switch (t) {
        case "flip": {
          p.rot += 360 * ease(q / 0.85);
          p.y -= 16 * bump(q / 0.85);
          if (q > 0.85) {
            const s = bump((q - 0.85) / 0.15);
            p.sy *= 1 - 0.2 * s;
            p.sx *= 1 + 0.14 * s;
          }
          p.shadow *= 1 - 0.4 * bump(q / 0.85);
          break;
        }
        case "hop": {
          const h = Math.abs(Math.sin(2 * Math.PI * q)) * (1 - 0.45 * q);
          p.y -= 12 * h;
          p.shadow *= 1 - 0.35 * h;
          if (h < 0.15) {
            p.sy *= 0.9 + h;
            p.sx *= 1.08 - h * 0.5;
          }
          break;
        }
        case "wiggle":
          p.rot += 9 * Math.sin(6 * Math.PI * q) * (1 - q);
          p.eyes = q > 0.15 && q < 0.85 ? "arc" : "open";
          break;
        case "peek": {
          const down = q < 0.45 ? ease(q / 0.45) : q < 0.6 ? 1 : 1 - ease((q - 0.6) / 0.4);
          p.y += 26 * down;
          if (q > 0.85) {
            p.eyeSX *= 1.15;
            p.eyeSY *= 1.15;
          }
          break;
        }
        case "tassel":
          p.tassel += 360 * ease(q);
          p.eyeY -= 2.5 * bump(q);
          break;
        case "tipcap":
          p.capRot -= 24 * bump(q);
          p.capY -= 7 * bump(q);
          p.eyes = q > 0.3 && q < 0.8 ? "arc" : "open";
          break;
        case "tilt":
          p.rot += 15 * bump(q);
          p.eyeY -= 2 * bump(q);
          p.eyeX += 2 * bump(q);
          break;
      }
    }
    reactionPose(p, r, q, fadeOnly) {
      if (fadeOnly) {
        if (r === "done" || r === "celebrate" || r === "wave") {
          p.sparkle = bump(q);
          p.eyes = "arc";
        }
        if (r === "celebrate") p.confetti = 0;
        if (r === "error") p.eyes = "flat";
        return;
      }
      switch (r) {
        case "boing": {
          const s = Math.sin(2 * Math.PI * q) * (1 - q);
          p.sy *= 1 - 0.22 * s;
          p.sx *= 1 + 0.16 * s;
          break;
        }
        case "lean":
          p.rot += 9 * ease(q * 2);
          p.y += 2 * ease(q * 2);
          p.sx *= 1 + 0.05 * ease(q * 2);
          break;
        case "wave":
          p.rot += 11 * Math.sin(4 * Math.PI * q) * (1 - 0.3 * q);
          p.eyes = "arc";
          break;
        case "done":
          p.y -= 11 * bump(q / 0.7);
          p.shadow *= 1 - 0.35 * bump(q / 0.7);
          p.eyes = "arc";
          p.sparkle = bump(q);
          break;
        case "celebrate":
          p.rot += 360 * ease(q / 0.7);
          p.y -= 16 * bump(q / 0.7);
          p.eyes = "arc";
          p.confetti = q;
          p.sparkle = bump(q);
          break;
        case "error":
          p.rot += 7 * Math.sin(6 * Math.PI * q) * (1 - q);
          p.eyes = "flat";
          break;
        case "needs":
          p.tap = 3 * Math.max(0, Math.sin(4 * Math.PI * q));
          p.x += p.tap;
          break;
        case "startle":
          p.y -= 7 * bump(q);
          p.sy *= 1 + 0.12 * bump(q);
          p.eyeSX *= 1.2;
          p.eyeSY = Math.max(p.eyeSY, 1.2);
          break;
        case "land": {
          const s = bump(q);
          p.sy *= 1 - 0.22 * s;
          p.sx *= 1 + 0.16 * s;
          break;
        }
      }
    }
  };
  return __toCommonJS(engine_exports);
})();
