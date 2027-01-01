// The Android back button and back gesture (owner, Thursday 31 December 2026: "there should be a back
// button on all pages to go back"; decision 367). Android phones have their own back (a button or a swipe
// in from either side). Inside the store app it does what the round back button does, in this order:
//   1. an open sheet or pop-up closes first;
//   2. on an inner screen it goes back one screen;
//   3. on any other tab it goes to the first tab (Home or Today);
//   4. on the first tab it leaves the app (as every Android app does).
// Signed out (the sign-in steps): back one step if there is one, else leave the app.
// In a web browser none of this runs (the browser's own back is used); the Capacitor App plugin is only
// loaded inside the app. The decision itself is a pure function, unit tested in androidBack.test.ts.
import { Capacitor } from '@capacitor/core';
import { isNativeApp } from '../lib/native';

export type AndroidBackAction = 'close-sheet' | 'back' | 'home-tab' | 'exit';

export interface AndroidBackState {
  /** A sheet, pop-up or full-screen scanner is open. */
  sheetOpen: boolean;
  /** Signed in and inside the app's frame (tabs and screens). */
  signedIn: boolean;
  /** The screen is not one of the role's tabs (it has the round back button). */
  inner: boolean;
  /** The screen is the first tab (Home or Today). */
  onHome: boolean;
  /** The browser history has an earlier page in this visit (signed out only). */
  canGoBack: boolean;
}

/** What Android's back does now. */
export function decideAndroidBack(s: AndroidBackState): AndroidBackAction {
  if (s.sheetOpen) return 'close-sheet';
  if (!s.signedIn) return s.canGoBack ? 'back' : 'exit';
  if (s.inner) return 'back';
  if (!s.onHome) return 'home-tab';
  return 'exit';
}

/** The open sheet or pop-up, if there is one. */
export function openSheet(doc: Document = document): HTMLElement | null {
  const open = doc.querySelectorAll<HTMLDialogElement>('dialog[open]');
  if (open.length) return open[open.length - 1]!;
  return doc.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');
}

/** Closes a sheet the way Escape would. */
export function closeSheet(el: HTMLElement): void {
  if (el instanceof HTMLDialogElement) {
    const cancel = new Event('cancel', { cancelable: true });
    el.dispatchEvent(cancel);
    if (!cancel.defaultPrevented && el.open) el.close();
    return;
  }
  // The scanner and other full-screen layers close on Escape.
  const esc = { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true };
  el.dispatchEvent(new KeyboardEvent('keydown', esc));
  window.dispatchEvent(new KeyboardEvent('keydown', esc));
}

/** What the app frame (AppShell) tells the back button while a signed-in screen is showing. */
export interface AndroidBackFrame {
  inner: () => boolean;
  onHome: () => boolean;
  back: () => void;
  home: () => void;
}

let frame: AndroidBackFrame | null = null;

/** AppShell registers itself here; the returned function unregisters it. */
export function setAndroidBackFrame(f: AndroidBackFrame): () => void {
  frame = f;
  return () => { if (frame === f) frame = null; };
}

/** Runs the decision for one press of Android's back. Exported for the tests. */
export function handleAndroidBack(canGoBack: boolean, exit: () => void, doc: Document = document): AndroidBackAction {
  const sheet = openSheet(doc);
  const action = decideAndroidBack({
    sheetOpen: !!sheet,
    signedIn: !!frame,
    inner: frame ? frame.inner() : false,
    onHome: frame ? frame.onHome() : false,
    canGoBack,
  });
  if (action === 'close-sheet' && sheet) closeSheet(sheet);
  else if (action === 'back') { if (frame) frame.back(); else window.history.back(); }
  else if (action === 'home-tab') frame?.home();
  else if (action === 'exit') exit();
  return action;
}

let installed = false;

/** Called once at start-up. Does nothing in a web browser or on iPhone (which has no back button). */
export async function installAndroidBack(): Promise<void> {
  if (installed || !isNativeApp()) return;
  installed = true;
  try {
    if (Capacitor.getPlatform() !== 'android') return;
    const { App } = await import('@capacitor/app');
    // With a listener added, Android's own back no longer closes the app by itself: we decide.
    await App.addListener('backButton', (e) => {
      handleAndroidBack(!!e.canGoBack, () => { void App.exitApp(); });
    });
  } catch {
    /* the App plugin is missing: Android's back keeps its own behaviour (the web view's history) */
  }
}
