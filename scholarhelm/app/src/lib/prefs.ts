// Display settings kept on this phone only: large text, high contrast and
// lite mode (fewer images, less data). Applied to <html> so every screen
// follows them.

export interface DisplayPrefs {
  largeText: boolean;
  highContrast: boolean;
  lite: boolean;
}

const KEY = 'scholarhelm-display';
export const DEFAULT_PREFS: DisplayPrefs = { largeText: false, highContrast: false, lite: false };

export function loadPrefs(): DisplayPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_PREFS;
    const p = JSON.parse(raw) as Partial<DisplayPrefs>;
    return { largeText: Boolean(p.largeText), highContrast: Boolean(p.highContrast), lite: Boolean(p.lite) };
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
}
