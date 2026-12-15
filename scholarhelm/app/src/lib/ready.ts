// The "data-ready" marker the check script waits for (docs/PHASES.md,
// step 1, "Open time"). A screen counts as shown when its page title is
// on screen and no loading placeholder (skeleton or aria-busy) is left.
// The marker is <html data-ready="/the/path">, and the first time each
// page load reaches it the browser also records a performance mark named
// "sh-ready", so the check script can read the time from navigation start.
// Nothing else in the app reads it.

function isReady(): boolean {
  if (!document.getElementById('page-title')) return false;
  if (document.querySelector('.sh-skeleton, [aria-busy="true"]')) return false;
  return true;
}

export function watchReady(): void {
  if (typeof MutationObserver === 'undefined') return;
  const root = document.documentElement;
  let queued = false;
  const check = () => {
    queued = false;
    const path = location.pathname;
    if (isReady()) {
      if (root.getAttribute('data-ready') !== path) {
        root.setAttribute('data-ready', path);
        try {
          performance.mark('sh-ready', { detail: path });
        } catch {
          /* old browsers: the attribute is enough */
        }
      }
    } else if (root.hasAttribute('data-ready')) {
      root.removeAttribute('data-ready');
    }
  };
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(check);
  };
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-busy', 'id'] });
  queue();
}

/**
 * Resolves once the screen shows its content (the "data-ready" marker), or
 * after `maxMs`, whichever comes first. Used to hold back work that can
 * wait, such as checking the saved account details with the server, so it
 * does not compete with the screen's own data on a slow signal (a browser
 * opens only six connections to one server at a time).
 */
export function whenScreenReady(maxMs = 2500): Promise<void> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return resolve();
    const root = document.documentElement;
    if (root.hasAttribute('data-ready')) return resolve();
    const done = () => {
      obs.disconnect();
      window.clearTimeout(timer);
      resolve();
    };
    const obs = new MutationObserver(() => {
      if (root.hasAttribute('data-ready')) done();
    });
    obs.observe(root, { attributes: true, attributeFilter: ['data-ready'] });
    const timer = window.setTimeout(done, maxMs);
  });
}
