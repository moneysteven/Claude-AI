# Checkpoint 8: the iPhone and Android apps, icons, launch screen, store checklist (Monday 28 December 2026)

The owner said "next" (recorded in `SPEC.md`). This is Checkpoint 8 of the final locked design prompt: "8. Capacitor iOS + Android setup, icons, launch screen, store checklist. Stop." Decisions 283 to 295 in `OWNER-DECISIONS.md`. Your step-by-step guide is `APP-STORES.md`. Pictures in `design/ck8/`, store screenshots in `store/`.

## What you get

- **An iPhone project** (`app/ios/`) and **an Android project** (`app/android/`), made with Capacitor (free). They hold the same app as the website, so every screen, test and fix carries over.
- **Icons and launch screens** from your real logo (the 384 px app icon, the same picture as the welcome screen). Nothing new was drawn. See `design/ck8/icons-and-splash.png`.
- **Store screenshots** of the demo, parent and student, at the iPhone 6.9 inch and 6.5 inch sizes and the Google Play phone size (`store/`), plus Google Play's 512 px icon and feature graphic.
- **The store checklist and listing drafts** in `APP-STORES.md`: what to install, every button to press in Xcode and Android Studio, the listing text, the demo review sign-in, age rating notes, and the Apple and Google privacy answers drafted only from what the app collects.

## What changes inside the app (nothing on the website)

- **Google and Apple sign-in** open in the phone's own browser sheet, because Google does not allow sign-in inside an app's web view, and come back to the app through `jm.scholarhelm.app://sign-in`. The app hands that to the same `/sign-in` page the website uses, so a refusal (an address the school has not added) is explained in the same plain words. Only the sign-in page can be opened this way. You add that address in Supabase (`APP-STORES.md`, step 3).
- **The status bar** (clock and battery) follows Day and Night: dark text by Day and with high contrast, light text at Night.
- **The keyboard** shrinks the screen so the box being typed in stays in view.
- **The page does not bounce** past its top and bottom, so the bars stay put like an app's. Lists and sheets scroll as before.
- **The camera** is asked for with the words "ScholarHelm uses the camera only to scan a child's link code." The app never asks for the phone's location (My Bus Zone is a point chosen by hand on the map), so there is no location permission on either phone.
- **Android** asks only for the camera and the internet, and copies nothing from the app to Google's cloud backup or to a new phone (so a sign-in never moves to another phone).
- **Face ID and fingerprint (passkeys)** are hidden inside the app until the hosted domain is linked to the app (Associated Domains on iPhone, asset links on Android). On the website nothing changes. Steps in `APP-STORES.md`.
- **Set-up links** on slips and in WhatsApp messages use the hosted address (`VITE_PUBLIC_SITE_URL`) inside the app, because the app's own page address is not a web address. On the website they are unchanged.

## Icons and launch screens

| Picture | Made how | Quality |
|---|---|---|
| iPhone app icon, 1024 px | The whole logo | Stretched 2.67 times from 384 px. Clean at Home Screen sizes; soft on the App Store page. **A stand-in: please send a 1024 x 1024 original.** |
| Android adaptive icon | The whole logo filling the shape the phone cuts, like the iPhone icon (changed 29 December, see the addendum) | Not stretched |
| Android older square and round icons | The whole logo in an iPhone-style rounded square; the round one is the same picture cut to a circle | Not stretched |
| Launch screen, iPhone and Android | The logo in the middle of the Day canvas `#faf8f3` or the Night canvas `#0b0d0f`, following the phone | At most 1.25 times |
| Google Play icon 512 px, feature graphic 1024 x 500 | The logo; the graphic is the logo on emerald, no words added | Icon stretched 1.33 times (stand-in) |

All made by `app/scripts/make-native-assets.py` from `app/resources/logo-source-384.jpg`; the masters are in `app/resources/`. A sharper logo file is open question 12; with it, one command remakes everything.

The website's own installable icon (`public/icons/icon.svg`, the helm mark) is unchanged.

## What was checked here, and what was not

- Done here: the type check, 305 unit tests (7 new), the token, wording and syntax checks, the package pin check, the web build, `npx cap sync` (both projects), the browser tests for sign-in, Delete my account, safe areas, the journeys, the UI checks and QR linking (32 passed), and the store screenshots.
- **Not possible here:** building the Android app. Google's Android download site (`dl.google.com`) is blocked from this computer, so the Android tools could not be installed. Android Studio on your Mac builds it. No CI job was added for it for the same reason (it was never seen to work).
- **Needs your Mac:** building and running the iPhone app (Xcode only runs on a Mac).
- Capacitor 9 needs Node 24 for its command line. The Node 22 that runs the app and the GitHub checks is unchanged; `npx cap sync` was run here with a separate Node 24. Install Node 24 on your Mac (`APP-STORES.md`, step 1).

## Tests

- New: `src/lib/native.test.ts` (7): the app id and return address match in all six files, the return link opens only `/sign-in`, the website and app sign-in return addresses, the set-up link address, the camera wording, no location permission or location code, Android permissions and backup.
- New: `e2e/ck8-store-shots.spec.ts`, which takes the store screenshots only with `CK8_SHOTS=1`.
- No test was changed, skipped or removed.

## For the owner

- [ ] Confirm the app id `jm.scholarhelm.app` (permanent once published).
- [ ] Apple Developer Program (US$99 a year) and Google Play (US$25 once): your decision; Claude cannot pay or sign up.
- [ ] The hosted domain; then the privacy policy and support links, `VITE_PUBLIC_SITE_URL`, and Face ID in the app.
- [ ] Add `jm.scholarhelm.app://sign-in` to the live Supabase project's Redirect URLs.
- [ ] A 1024 x 1024 original of the logo.
- [ ] Support email.
- [ ] Android upload key: make it, back it up in two places, never put it or its passwords in the repository.
- [ ] Apple sign-in and Google sign-in: both or neither in the store build (Apple's rule 4.8).
- [ ] **[Awaiting attorney]** The privacy answers, the age rating, Google's target audience (students under 13), and the encryption question.
- [ ] How App Review signs in after go-live, when the demo logins are removed.
- [ ] Try the app on your iPhone from Xcode (`APP-STORES.md`, step 4).

## Addendum, 29 December 2026: Android icons now look like the iPhone icon

The owner said the Android and Google icons did not look good ("I don't like the square in the circle") and asked for them to look like the Apple one. Only the Android and Google Play icons changed; the iPhone icon, the launch screens and the app itself are unchanged.

- **Before:** the logo was shrunk onto an emerald plate, so phones showed a small square inside a green circle or squircle.
- **After:** the whole logo fills the shape, exactly as on the iPhone. On Android 8 and later the phone cuts the icon to its own shape (rounded square, squircle or circle); the part the phone hides around the edge continues the logo's own edge colours, so no plate or border appears when the phone zooms or moves the icon. Older phones get the logo in an iPhone-style rounded square (continuous corners), and their round icon is the same full picture cut to a circle.
- **Circle phones (such as Google Pixel):** a circle trims the picture's corners and the ends of the words "ScholarHelm JA" and "Learn, Track, Achieve", as it does for every app on those phones. Shrinking the logo to avoid that would bring back the "square in a circle" look, so it was not done.
- **Google Play's 512 px icon:** stays the full square picture. Google Play rounds the corners itself and does not accept icons that are already rounded or have see-through corners, so a square upload is what shows as a rounded icon in the store.
- **No themed (one-colour) icon** for Android 13's themed icons: the logo is a full picture, and it cannot be made into a clean one-colour shape.
- Pictures: before and after `design/ck8/android-icon-before-after.png`; the contact sheet `design/ck8/icons-and-splash.png` now shows the Android icons as a phone shows them, next to the iPhone icon.
- One command remakes everything, the two pictures included: in `app/`, `python3 scripts/make-native-assets.py`. Decision 296.
