/**
 * One toast for the whole app: a short confirmation after an action.
 */
import { useEffect, useState } from 'preact/hooks';

let message: { text: string; id: number } | null = null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

export function notify(text: string): void {
  message = { text, id: (message?.id ?? 0) + 1 };
  listeners.forEach((l) => l());
  clearTimeout(timer);
  timer = setTimeout(() => {
    message = null;
    listeners.forEach((l) => l());
    // Long messages stay up longer: about 4 to 8 seconds.
  }, Math.min(8000, 3000 + text.length * 40));
}

export function useToast(): { text: string; id: number } | null {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return message;
}

/** Said after anything that would reach other people, while the demo has no server. */
export const DEMO_NOTHING_SENT = 'In the demo, nothing leaves this phone.';

/**
 * The route the app is on. Normally it is location.hash, but a locked-down frame
 * (such as the hosted demo page) can refuse a hash change, so the app keeps its
 * own copy and redraws from that.
 */
let current: string | null = null;

export function currentHash(): string {
  return current ?? location.hash;
}

/** Called when the browser itself changes the hash (the back button, a typed address). */
export function followBrowserHash(): void {
  current = null;
}

export function go(href: string): void {
  current = href;
  try {
    if (location.hash !== href) location.hash = href;
  } catch {
    // The frame refused: the app still moves, from its own copy.
  }
  dispatchEvent(new Event('sh-route'));
}

/**
 * Copies text for the person to paste elsewhere (the hosted demo page blocks
 * downloads, so a Copy button stands in for a file). Says plainly if the
 * browser refuses.
 */
export async function copyText(text: string, what: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    notify(`Copied ${what}. Paste it wherever you need it.`);
  } catch {
    notify(`This browser would not let the app copy ${what}. Everything is on screen to read.`);
  }
}
