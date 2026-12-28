// Checkpoint 8: the few things that differ inside the iPhone and Android app
// (Capacitor). In a web browser none of this runs: every function checks
// first, and the Capacitor plugins are only downloaded inside the app.
//
// - Google and Apple sign-in open in the phone's own browser sheet (Google
//   refuses sign-in inside an app's web view) and come back to the app
//   through jm.scholarhelm.app://sign-in, which is handed to the same
//   /sign-in page the website uses (auth/oauthReturn.ts explains refusals).
// - The status bar's clock and battery follow Day and Night (dark text on
//   the Day canvas, light text at Night; dark text with high contrast).
// - The page does not bounce past its ends (html.sh-native in styles.css).
import { Capacitor } from '@capacitor/core';

/**
 * [Owner's decision] The app's id on the stores, also the address scheme
 * Google and Apple sign-in return to. Keep it the same as appId in
 * capacitor.config.ts, CFBundleURLSchemes in ios/App/App/Info.plist and
 * custom_url_scheme in android/.../values/strings.xml (native.test.ts checks).
 */
export const APP_SCHEME = 'jm.scholarhelm.app';

/** The address the owner adds in Supabase Auth (Redirect URLs) for the app. */
export const APP_OAUTH_RETURN = `${APP_SCHEME}://sign-in`;

/** Only these pages may be opened from an outside link into the app. */
const RETURN_PAGES = new Set(['sign-in']);

/** True inside the iPhone or Android app, false in a web browser. */
export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** Where Google or Apple send the person back to after signing in. */
export function oauthRedirectTo(native = isNativeApp(), origin = typeof window !== 'undefined' ? window.location.origin : ''): string {
  return native ? APP_OAUTH_RETURN : `${origin}/sign-in`;
}

/**
 * The web address to give people (on set-up slips and in WhatsApp
 * messages). Inside the app the page's own address is not a web address,
 * so the hosted site's address is used: VITE_PUBLIC_SITE_URL, set before
 * building the store app [Owner to fill in: the hosted domain].
 */
export function publicSiteOrigin(
  native = isNativeApp(),
  configured = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined) ?? '',
  origin = typeof window !== 'undefined' ? window.location.origin : '',
): string {
  const site = configured.trim().replace(/\/+$/, '');
  if (site) return site;
  return native ? '' : origin;
}

/**
 * Turns jm.scholarhelm.app://sign-in?code=... into /sign-in?code=...
 * Anything else (another scheme, another page) gives null and is ignored.
 */
export function appLinkToPath(url: string): string | null {
  const prefix = `${APP_SCHEME}://`;
  if (!url.toLowerCase().startsWith(prefix)) return null;
  const rest = url.slice(prefix.length);
  const cut = rest.search(/[?#]/);
  const page = (cut === -1 ? rest : rest.slice(0, cut)).replace(/^\/+|\/+$/g, '');
  if (!RETURN_PAGES.has(page)) return null;
  return `/${page}${cut === -1 ? '' : rest.slice(cut)}`;
}

/** Opens the Google or Apple sign-in page in the phone's browser sheet. */
export async function openInBrowserSheet(url: string): Promise<void> {
  const { Browser } = await import('@capacitor/browser');
  await Browser.open({ url, presentationStyle: 'popover' });
}

/** Dark text by Day (and with high contrast), light text at Night. */
export function statusBarDark(): boolean {
  const night = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return night && document.documentElement.dataset.contrast !== 'high';
}

let installed = false;

/** Called once at start-up. Does nothing in a web browser. */
export function installNative(): void {
  if (installed || !isNativeApp()) return;
  installed = true;
  document.documentElement.classList.add('sh-native');
  void watchAppLinks();
  void followDayNight();
}

async function watchAppLinks(): Promise<void> {
  try {
    const [{ App }, { Browser }] = await Promise.all([import('@capacitor/app'), import('@capacitor/browser')]);
    const open = (url: string | undefined) => {
      const path = url ? appLinkToPath(url) : null;
      if (!path) return;
      void Browser.close().catch(() => undefined);
      // A fresh load of /sign-in?code=... lets the sign-in library finish
      // the sign-in (it keeps its half of the exchange on this phone).
      window.location.replace(path);
    };
    await App.addListener('appUrlOpen', (e) => open(e.url));
    const launch = await App.getLaunchUrl();
    open(launch?.url);
  } catch {
    /* the plugin is missing: Google and Apple sign-in stay on the email form */
  }
}

async function followDayNight(): Promise<void> {
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    const apply = () => void StatusBar.setStyle({ style: statusBarDark() ? Style.Dark : Style.Light }).catch(() => undefined);
    apply();
    window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', apply);
    new MutationObserver(apply).observe(document.documentElement, { attributes: true, attributeFilter: ['data-contrast'] });
  } catch {
    /* no status bar plugin: the phone's own default is used */
  }
}
