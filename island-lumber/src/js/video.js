// Muted loops. They play only while on screen, never with Save-Data, a slow connection or
// reduced motion (then they wait on the poster with a play button), and every one has a
// pause control (WCAG 2.2.2).
const covered = new WeakMap();
const controllers = new WeakMap();

function slowConnection() {
  const c = navigator.connection;
  if (!c) return false;
  return Boolean(c.saveData) || /(^|-)2g$|3g/.test(c.effectiveType || '');
}

export function initVideos() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const autoplayAllowed = !reduced && !slowConnection();

  for (const video of document.querySelectorAll('video[data-autoplay]')) {
    const frame = video.closest('[data-video-frame]') || video.parentElement;
    const button = frame.querySelector('[data-video-toggle]');
    let userPaused = !autoplayAllowed;
    let onScreen = false;

    const label = () => {
      if (!button) return;
      const playing = !video.paused;
      button.dataset.state = playing ? 'playing' : 'paused';
    };
    const play = () => {
      if (video.preload === 'none') video.preload = 'auto';
      const p = video.play();
      if (p && p.catch) p.catch(() => label());
    };
    const sync = () => {
      if (onScreen && !userPaused && !covered.get(video)) play();
      else if (!video.paused) video.pause();
    };
    controllers.set(video, sync);

    // Lazy poster: copy the already-negotiated <picture> source into the poster attribute.
    if (video.hasAttribute('data-lazy-poster')) {
      const img = frame.querySelector('.video-poster img');
      const setPoster = () => { if (img?.currentSrc && !video.poster) video.poster = img.currentSrc; };
      if (img) {
        if (img.complete) setPoster();
        else img.addEventListener('load', setPoster, { once: true });
      }
    }

    if (button) {
      button.hidden = false;
      button.addEventListener('click', () => {
        if (video.paused) { userPaused = false; covered.set(video, false); play(); }
        else { userPaused = true; video.pause(); }
      });
    }
    video.addEventListener('play', label);
    video.addEventListener('pause', label);
    label();

    new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    }, { threshold: 0.25 }).observe(frame);
  }
}

/** The store scene pauses its loop while a later frame covers it. */
export function setCovered(video, value) {
  if (covered.get(video) === value) return;
  covered.set(video, value);
  controllers.get(video)?.();
}
