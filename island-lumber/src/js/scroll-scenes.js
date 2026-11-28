// Scroll-linked scenes. CSS scroll-driven animations handle them where supported (motion.css);
// this module is the fallback through motion's scroll(), plus the store scene's frame labels
// and video handoff, which need script either way. Nothing here runs with reduced motion,
// except the label update in the store scene.
import { scroll } from 'motion';
import { supportsScrollTimeline } from './reveal.js';
import { setCovered } from './video.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function initScrollScenes() {
  const motionOk = document.documentElement.classList.contains('motion-ok');
  const native = supportsScrollTimeline();
  initStoreScene(motionOk, native);
  if (!motionOk || native) return;

  // Parallax layers: -p% .. +p% of their own height across the viewport pass.
  for (const el of document.querySelectorAll('[data-parallax]')) {
    const p = parseFloat(getComputedStyle(el).getPropertyValue('--p')) || 6;
    scroll((progress) => { el.style.translate = `0 ${(-1 + 2 * progress) * p}%`; },
      { target: el, offset: ['start end', 'end start'] });
  }

  // Timeline line draws with scroll.
  const timeline = document.querySelector('[data-timeline]');
  const line = timeline?.querySelector('[data-timeline-progress]');
  if (line) {
    const vertical = matchMedia('(max-width: 899px)').matches;
    scroll((progress) => {
      const v = clamp01(progress / 0.6);
      line.style.scale = vertical ? `1 ${v}` : `${v} 1`;
    }, { target: timeline, offset: ['start 85%', 'end 40%'] });
  }

  // Delivery photo settles from 1.06 to 1.
  for (const frame of document.querySelectorAll('[data-scale-in]')) {
    const pic = frame.querySelector('picture');
    scroll((progress) => { pic.style.scale = String(1.06 - 0.06 * clamp01(progress / 0.55)); },
      { target: frame, offset: ['start end', 'end start'] });
  }

  // Footer seal turns 2 degrees.
  const seal = document.querySelector('[data-footer-seal]');
  if (seal) {
    scroll((progress) => { seal.style.rotate = `${-1 + 2 * progress}deg`; },
      { target: seal, offset: ['start end', 'end start'] });
  }
}

function initStoreScene(motionOk, native) {
  const track = document.querySelector('[data-store]');
  // Reduced motion: no pinned scene; the frames simply scroll past (CSS).
  if (!track || !motionOk) return;
  const desktop = matchMedia('(min-width: 900px)');
  const labels = [...track.querySelectorAll('[data-store-label]')];
  const media = [...track.querySelectorAll('[data-store-frame] .store__media')];
  const video = track.querySelector('video');
  let active = 0;

  const setActive = (n) => {
    if (n === active) return;
    active = n;
    labels.forEach((el, i) => el.classList.toggle('is-active', i + 1 === n));
  };
  setActive(1);

  scroll((progress) => {
    if (!desktop.matches) return;
    const n = progress < 0.37 ? 1 : progress < 0.69 ? 2 : 3;
    setActive(n);
    if (video) setCovered(video, progress > 0.46);
    if (native) return; // CSS scroll-driven animations handle the cross-fades
    track.style.setProperty('--store-p', progress.toFixed(4));
    const ranges = [[0, 0.3], [0.3, 0.62], [0.62, 0.96]];
    media.forEach((el, i) => {
      const [a, b] = ranges[i];
      el.style.scale = String(1.04 - 0.04 * clamp01((progress - a) / (b - a)));
    });
  }, { target: track, offset: ['start start', 'end end'] });
}
