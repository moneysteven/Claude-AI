// Checkpoint 8: the iPhone and Android app. Capacitor (free, MIT) puts the
// same web app inside a real app for the App Store and Google Play.
// Steps for the owner: docs/APP-STORES.md.
import type { CapacitorConfig } from '@capacitor/cli';

// [Owner's decision] The app's id on both stores. It can never change once
// the app is published, so the owner confirms it before the first upload.
// The Google and Apple sign-in return address is the same id followed by
// "://sign-in". If it changes, change it in four places together: here,
// src/lib/native.ts (APP_SCHEME), ios/App/App/Info.plist (CFBundleURLSchemes)
// and android/app/src/main/res/values/strings.xml (custom_url_scheme).
// A unit test (src/lib/native.test.ts) checks they match.
const APP_ID = 'jm.scholarhelm.app';

const config: CapacitorConfig = {
  appId: APP_ID,
  appName: 'ScholarHelm JA',
  webDir: 'dist',
  // The Day canvas behind the app while it opens (design token --color-page).
  backgroundColor: '#faf8f3',
  ios: {
    // The web app already keeps clear of the Dynamic Island and the home
    // indicator (viewport-fit=cover and the --sh-safe-* insets, Checkpoint 7).
    contentInset: 'never',
    limitsNavigationsToAppBoundDomains: false,
  },
  android: {
    allowMixedContent: false,
    captureInput: false,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      // The launch screen shows the owner's logo until the app's first screen is ready.
      launchShowDuration: 600,
      launchAutoHide: true,
      launchFadeOutDuration: 200,
      backgroundColor: '#faf8f3',
      showSpinner: false,
      androidScaleType: 'CENTER_INSIDE',
      splashFullScreen: false,
      splashImmersive: false,
    },
    Keyboard: {
      // The screen shrinks above the keyboard, so a text box being typed in stays in view.
      resize: 'native',
      resizeOnFullScreen: true,
    },
    StatusBar: {
      // Follows Day and Night at run time (src/lib/native.ts).
      overlaysWebView: true,
    },
  },
};

export default config;
