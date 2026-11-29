// Sound (3.14): off by default, never autoplays, never remembered. "Sound off" / "Sound on" with a
// three-bar equaliser that only moves when on. Web Audio loop (AudioBufferSourceNode.loop), gain
// 0 -> 0.32 over 1.6 s, +0.05 at most with scroll speed; off fades to 0 over 0.8 s, then suspends.
import gsap from 'gsap';
import { MODE, DATA, $, clamp } from './util.js';
import { scrollState } from './scroll.js';

export function initSound() {
  const btn = $('[data-sound]');
  if (!btn || MODE.reduced || !window.AudioContext || !DATA.audio) return;
  const label = $('[data-sound-label]', btn);
  btn.hidden = false;
  let ctx = null;
  let gain = null;
  let on = false;
  let loading = null;

  async function load() {
    ctx = new AudioContext();
    gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    const webm = new Audio().canPlayType('audio/webm; codecs="opus"');
    const res = await fetch((webm && DATA.audio.webm) || DATA.audio.mp3);
    const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(gain);
    src.start();
  }
  async function enable() {
    on = true;
    btn.setAttribute('aria-pressed', 'true');
    label.textContent = DATA.sound.on;
    try {
      if (!ctx) { loading ||= load(); await loading; }
      await ctx.resume();
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(0.32, t + 1.6);
    } catch {
      disable();
    }
  }
  function disable() {
    on = false;
    btn.setAttribute('aria-pressed', 'false');
    label.textContent = DATA.sound.off;
    if (!ctx || !gain) return;
    const t = ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + 0.8);
    setTimeout(() => { if (!on) ctx.suspend(); }, 850);
  }
  btn.addEventListener('click', () => (on ? disable() : enable()));
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else if (on) ctx.resume();
  });
  // Scroll speed lifts the wash a little (at most +0.05).
  gsap.ticker.add(() => {
    if (!on || !ctx || ctx.state !== 'running' || ctx.currentTime < 1.7) return;
    const target = 0.32 + clamp(Math.abs(scrollState.velocity) / 40, 0, 1) * 0.05;
    gain.gain.setTargetAtTime(target, ctx.currentTime, 0.25);
  });
}
