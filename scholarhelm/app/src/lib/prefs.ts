// Display settings kept on this phone only: large text, high contrast,
// lite mode (fewer images, less data) and reduce motion (V20: no zooming or
// sliding between screens, the background light holds still). Applied to
// <html> so every screen follows them.

export interface DisplayPrefs {
  largeText: boolean;
  highContrast: boolean;
  lite: boolean;
  reduceMotion: boolean;
}

const KEY = 'scholarhelm-display';
export const DEFAULT_PREFS: DisplayPrefs = { largeText: false, highContrast: false, lite: false, reduceMotion: false };

export function loadPrefs(): DisplayPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_PREFS;
    const p = JSON.parse(raw) as Partial<DisplayPrefs>;
    return { largeText: Boolean(p.largeText), highContrast: Boolean(p.highContrast), lite: Boolean(p.lite), reduceMotion: Boolean(p.reduceMotion) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(p: DisplayPrefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage blocked: the setting still applies until the page is closed */
  }
  applyPrefs(p);
}

export function applyPrefs(p: DisplayPrefs): void {
  const html = document.documentElement;
  if (p.largeText) html.dataset.text = 'large';
  else delete html.dataset.text;
  if (p.highContrast) html.dataset.contrast = 'high';
  else delete html.dataset.contrast;
  if (p.lite) html.dataset.lite = 'on';
  else delete html.dataset.lite;
  if (p.reduceMotion) html.dataset.motion = 'reduce';
  else delete html.dataset.motion;
}

/** Reduce Motion from the phone or from the app's own Settings. */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  if (document.documentElement.dataset.motion === 'reduce') return true;
  return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

// Checkpoint 3 hook for Checkpoint 4: Settings will get the owner's iOS switch
// "School Bus Tracking & Zone Alerts". Families who do not use the school bus
// turn it off in one tap, which hides the bus strip on Home. Until that switch
// is built the strip shows whenever the child has a bus.
// TODO(Checkpoint 4): add the Settings switch that calls setBusOnHome().
const BUS_KEY = 'scholarhelm-bus-on-home';

/** Show the bus strip on the parent's Home (default yes; only matters when the child has a bus). */
export function busOnHome(): boolean {
  try {
    return localStorage.getItem(BUS_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setBusOnHome(on: boolean): void {
  try {
    if (on) localStorage.removeItem(BUS_KEY);
    else localStorage.setItem(BUS_KEY, 'off');
  } catch {
    /* storage blocked: the strip keeps its default */
  }
}
