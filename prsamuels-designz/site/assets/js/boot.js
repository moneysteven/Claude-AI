/* Runs before first paint (classic script, kept tiny). */
(function (h) {
  if (!('onpagereveal' in window)) h.classList.add('fade-pages');
  try {
    if (!sessionStorage.getItem('prs:seen')) {
      sessionStorage.setItem('prs:seen', '1');
      if (!document.querySelector('meta[name="live-hero"]') && !matchMedia('(prefers-reduced-motion: reduce)').matches) h.classList.add('show-loader');
    }
  } catch (e) { /* storage blocked: skip the loader */ }
})(document.documentElement);
