/* Runs before first paint (classic script, kept tiny). */
(function (h) {
  if (!('onpagereveal' in window)) h.classList.add('fade-pages');
  // A page opened very quickly skips its transition: that is fine, not an error.
  const calmly = (e) => { const t = e.viewTransition; if (t) [t.ready, t.finished].forEach((p) => p.catch(() => {})); };
  addEventListener('pagereveal', calmly);
  addEventListener('pageswap', calmly);
  // A narrowed shop view keeps the line for its trail and chips free from the start.
  h.classList.toggle('narrowed', /[?&](grade|subject|type|q)=/.test(location.search));
  h.classList.toggle('picked-view', /[?&](grade|subject|type|personal)=/.test(location.search));
  // Slower phones start with plainer glass and a lighter 3D scene.
  if (matchMedia('(max-width: 767px)').matches && (navigator.deviceMemory <= 4 || navigator.hardwareConcurrency < 4)) h.classList.add('lite');
  try {
    if (!sessionStorage.getItem('prs:seen')) {
      sessionStorage.setItem('prs:seen', '1');
      if (!document.querySelector('meta[name="live-hero"]') && !matchMedia('(prefers-reduced-motion: reduce)').matches) h.classList.add('show-loader');
    }
  } catch (e) { /* storage blocked: skip the loader */ }
})(document.documentElement);
