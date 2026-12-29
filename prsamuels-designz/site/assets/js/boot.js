/* Runs before first paint (classic script, kept tiny). */
(function (h) {
  if (!('onpagereveal' in window)) h.classList.add('fade-pages');
  // A page opened very quickly skips its transition: that is fine, not an error.
  const calmly = (e) => { const t = e.viewTransition; if (t) [t.ready, t.finished].forEach((p) => p.catch(() => {})); };
  addEventListener('pagereveal', calmly);
  addEventListener('pageswap', calmly);
  try {
    if (!sessionStorage.getItem('prs:seen')) {
      sessionStorage.setItem('prs:seen', '1');
      if (!document.querySelector('meta[name="live-hero"]') && !matchMedia('(prefers-reduced-motion: reduce)').matches) h.classList.add('show-loader');
    }
  } catch (e) { /* storage blocked: skip the loader */ }
})(document.documentElement);
