# v8 Stage 0: Private gate devices (stack check and plan only)

Date: Thursday 10 December 2026 (library and price checks done today). Status: **plan for the owner to approve. Nothing new is built in this stage.** v8 overrides v7 where they differ.

Key: **REAL BLOCK**, **DETECTION** only, **DETERRENT** only, **NOT AVAILABLE**. **GUESS** = my default or an unchecked belief.

---

## 1. What the project is today (checked, not assumed)

| Question | Answer |
|---|---|
| Web app or native app? | **A web app (PWA) only.** It installs from the browser. It is not packaged as a native app. |
| Framework and build tool | Preact 10.29.8, which stands in for React 19.3.1 through aliases in `vite.config.ts`. Vite 7.3.8, TypeScript 5.9.3, Tailwind v4, vite-plugin-pwa 1.3.0. Supabase for the server. |
| Android or iOS project folder? | **None.** There is no `android/` or `ios/` folder, and no Capacitor, Expo, Cordova or React Native. |
| Demo file | A single HTML file (`docs/design/ScholarHelm-JA-demo.html`). The gate role exists only there, with **hard-coded PIN 1470** and gate IDs GATE-DHS-01 and GATE-DHS-02. |
| Gate role in the real app | **None yet** (v7 question 1). |

A web page **can't** do most of v8:
- block screenshots;
- keep a key in the phone's secure hardware;
- lock the phone to one app;
- run device integrity checks.

So v8 needs a native wrapper.

---

## 2. Recommendation: Capacitor, Android first

**Capacitor (free, MIT licence) wrapping the existing Preact build.** It keeps the same code, screens and look. The web build goes inside a real Android (and later iOS) app, which can call the phone's native features. I checked the alternatives:

| Option | Verdict |
|---|---|
| **Capacitor** (Ionic) | **Recommended.** Current version 9.1.1, released 7 December 2026 (checked on npm today). It works with any web build, including Preact and Vite. Plugins exist for most of what v8 needs, and the rest is a small amount of our own native code. |
| React Native / Expo | No. It would mean rewriting every screen. |
| Flutter | No. A full rewrite in another language. |
| Trusted Web Activity (Android) | No. It's still a web page, so there's no secure screen flag, hardware key or kiosk control from the app. |

**What it means for you, in plain words**
- The app the parents, students and teachers use doesn't change. It stays a web app (PWA), free to host and update.
- **The gate becomes a real Android app**, built from the same code. It goes only onto school-owned gate devices.

**Getting the app onto a school Android device, free:**
1. Install the app file (APK) directly on the device. This is "sideloading", and it's free.
2. To lock the device to the app properly (section 4), set the app as the device's owner once, on a freshly reset device. This takes either a computer with a USB cable and Google's free Android tools, or scanning a setup QR at first start. Both are free.

**iPhone and iPad gate devices are not free:**
- An app on an iPhone needs an **Apple Developer Program membership, which is paid every year.** I checked third-party sites only; they report US$99 a year. Not confirmed on Apple's own site.
- Apple can waive the fee for eligible accredited educational institutions and non-profits. Your company isn't a school, so the waiver probably doesn't apply to you. GUESS. [Owner to fill in]
- A free Apple ID can put the app on an iPhone from a Mac, but it stops working after 7 days. That's not usable at a gate.
- **My recommendation: Android only for gate devices.** The school buys a basic Android tablet or phone. Add iPhone gates later only if you choose to pay.

**Google Play:** a Play Console account is a **one-time paid fee** (third-party sites report US$25; not confirmed on Google's own site). You **don't need it** if you sideload, but section 6 explains one check that does need it.

**What you must install or create yourself:**
- nothing to buy;
- **Android Studio** (free) on any computer, only if I can't build the Android app file in this workspace;
- one school-owned Android device to test on.

**The build tools here:**
- This workspace has Java and Gradle, but **not the Android SDK**. I don't yet know whether this workspace's network may download it (GUESS: it may be blocked).
- If it isn't, I'll ask you to allow its download site, or to build the app file once in Android Studio from the repository, following written steps.
- I **cannot test on a real phone** here.

---

## 3. Platform capability table

| Protection | Android (school-owned, our app) | iPhone / iPad | How (library or our own code) | Maintained? (checked today) |
|---|---|---|---|---|
| Device key in secure hardware, can't be copied out | **REAL BLOCK**: Android Keystore, StrongBox where the device has it, otherwise the TEE | **REAL BLOCK** (Secure Enclave), *only with the paid Apple account* | **Our own small native code** (about 150 lines each). I found no maintained plugin that makes a non-exportable *signing* key and signs a server challenge | Our code |
| Block screenshots, recording and casting | **REAL BLOCK** (FLAG_SECURE) | **NOT AVAILABLE** (iOS doesn't allow it) | `@capacitor/privacy-screen` 3.0.0 (official) | Yes: released 30 Nov 2026, needs Capacitor ≥ 9 |
| Screenshot detection | Not needed (blocked) | **DETECTION**: logged, guard notice, principal alerted | Our own native code (`userDidTakeScreenshotNotification`) | Our code |
| Screen-recording or mirroring detection | Not needed (blocked) | **DETECTION**: content hidden while it's on | Our own native code (`UIScreen.isCaptured`) | Our code |
| App-switcher preview hidden | **REAL BLOCK** (FLAG_SECURE blanks it) | **REAL BLOCK** (cover shown) | `@capacitor/privacy-screen` 3.0.0 | Yes |
| Watermark (officer, device, time) | **DETERRENT** | **DETERRENT** | Our own code (a CSS layer) | Our code |
| No copy, select, share, print | **REAL BLOCK** in the app (no share or print code exists for the gate role) | Same | Our own code + server has no export for gate | Our code |
| Kiosk lock | Screen pinning: **DETERRENT** (a person who knows how can unpin it). Lock Task Mode as device owner: **REAL BLOCK** for normal users | Guided Access: **DETERRENT** (anyone with its passcode can leave). Single App Mode needs supervision and device management: NOT AVAILABLE free, GUESS | Our own native code: a small device-admin part plus `startLockTask` | Our code |
| Integrity check (genuine app, uncompromised device) | Hardware **key attestation**: **DETECTION**. The server checks Google's certificate chain, and it shows a locked bootloader and verified boot. Free, with no Play account. Play Integrity: needs a Play Console account (section 6) | App Attest: **DETECTION**, *needs the paid Apple account* | Our own code on the server (an Edge Function) to check the attestation chain; optional `@capacitor-firebase/app-check` 8.7.0 for Play Integrity / App Attest | Ours; that plugin released 2 Dec 2026 |
| Root, jailbreak and emulator check | **DETECTION** (can be hidden by a determined attacker) | **DETECTION** | `@capgo/capacitor-is-root` 9.0.0 | Released 1 Dec 2026, MPL-2.0 licence, needs Capacitor 9 |
| Encrypted cache | **REAL BLOCK** at rest: SQLCipher, key kept in the Keystore | Same with the Keychain | `@capacitor-community/sqlite` 8.1.1 (SQLCipher), plus `@aparajita/capacitor-secure-storage` 8.0.1 for the key | sqlite: released 6 Aug 2026, supports Capacitor ≥ 8 (GUESS that it builds on Capacitor 9; checked in Stage 1). secure-storage: released 23 Sep 2026 |
| Remote revoke and wipe | Server refuses at once: **REAL BLOCK**. Wiping the device itself happens when it next connects, plus the offline limit | Same | Server checks + our code | Our code |
| Offline limit | **REAL BLOCK**, with the clock limits described in section 5 | Same | Our own code | Our code |
| Screen stays awake while scanning | REAL | REAL | `@capacitor-community/keep-awake` 8.0.1 | Released 16 Apr 2026 |
| QR scanning | REAL (fast, on-device) | REAL | `@capacitor-mlkit/barcode-scanning` 8.2.2 (Google ML Kit, works offline) | Released 31 Oct 2026, Apache-2.0 |

Not chosen: `jsqr` 1.4.0 was last released in April 2021, so it is unmaintained. The native scanner replaces it in the app.

---

## 4. Kiosk options for a school with no IT staff

**Android**
1. **Screen pinning** (built in, free, simplest):
   - Turn on "App pinning" in Settings > Security, open the app, then pin it from the recent-apps screen.
   - Limit: anyone who knows the unpin gesture, and the device PIN if one is set, can leave the app. A deterrent only.
2. **Lock Task Mode as device owner** (free, stronger):
   - The app is made the device's owner once, on a freshly reset device with no Google account added yet.
   - It's done with a computer and USB cable (`adb` from Google's free platform tools), or by scanning a setup QR on the first welcome screen. The QR points to the app file hosted on our free site.
   - After that, the app locks the screen to itself: no status bar, no home or recents buttons, no other apps.
   - Only the principal's code in the app can unlock it. To undo it fully, the device must be factory reset.
   - **My recommendation.** I'll write the step-by-step guide.
3. **Device management services:**
   - **Google's Android Management API:** free to use according to Google's community forum, not an official price page. Its usage policy limits it to companies that *offer* device management to other customers. A school using it for itself may not qualify. Not practical with no IT staff.
   - **Headwind MDM Community:** free and open source, but you'd host its server yourself. Its own GitHub page lists kiosk mode as an Enterprise (paid) feature.
   - **Not recommended:** option 2 gives the same lock for free, with nothing extra to run.

**iPhone and iPad** (only if you buy the Apple account):
- **Guided Access:** Settings > Accessibility > Guided Access: turn on, set a passcode. Open the app, triple-click the side or Home button, then tap Start.
- It's started by a person, not a managed lock. Anyone with its passcode can end it.
- Stronger "single app mode" needs the device supervised through Apple Configurator, plus device management. Not practical or free for a school (GUESS).

**For the principal:** two printable one-page guides (Android, and iPhone/iPad), in the app's help-page style, in Stage 4.

**Hardware:** a basic school-owned Android tablet or phone, a stand or wall mount, a charger left connected, and a case. Very old or very cheap devices may lack secure hardware and fail key attestation. Section 6 explains how to check a device before the school buys it.

---

## 5. How the device credential, sign-in and offline limit work

**Enrolment**
1. The principal taps "Enrol a gate device" in the admin Gate tool. It shows a one-time QR and a typed code: single use, 10 minutes (GUESS).
2. The device scans the code, makes its key in secure hardware, and sends only the **public** key with the hardware attestation.
3. The server checks the code and stores the device, named for example "Front Gate tablet", with its gate, Android version, app version and last-seen time.

**Every gate request**
- The gate screens talk to **one server function (Supabase Edge Function, free tier)**, never straight to the database.
- Each request carries:
  - the officer's short session;
  - a **fresh signature from the device key** over the request, a counter and the time.
- The function checks the signature against the stored public key, checks the device isn't revoked, then runs the gate database function with the device, school and officer known.
- The gate database functions are callable **only** through that server function.
- So a copied token is useless on another phone: it can't make the signature.

**Officer sign-in:** officer ID and PIN, checked on the server, **only from an enrolled, active device**. From anywhere else: "This account can only be used on a school gate device." The attempt is logged.

**Lockout:** 5 wrong PINs (GUESS) locks the officer, with growing delays. Repeated lockouts alert the principal. The message never says whether the officer ID exists.

**Second factor:** on a locked, enrolled device, the device key already is a second factor (something the school owns), alongside the PIN (something the guard knows). Another code adds little. **My honest view: not needed.** It stays a school setting, OFF.

**Revoke:**
- The server refuses the device immediately.
- On its next connection, the device signs out, wipes the cache, deletes its key and returns to enrolment.

**Offline limit (12 hours, GUESS):**
- At each sync the device stores the server's time and the phone's "time since power-on" counter. Changing the clock doesn't affect that counter.
- Offline time = server time at last sync + time passed on that counter.
- **Honest limit:** that counter restarts when the phone is switched off. So after a restart while offline, the device can't tell how long it was off. It locks until it reconnects.

**What a thief could still do:**
- With the device and a guard's PIN, while within the offline limit: see that day's gate list, which is first names and initials only.
- Without a PIN: nothing. The cache is encrypted with a hardware key, and the server refuses a revoked device.
- They can't move the key to another phone or export anything.

---

## 6. Integrity checks, honestly

- **Android, free:**
  - **Hardware key attestation**, built into Android: the key's certificate chain, signed by Google's roots, says whether the key is in secure hardware and whether the bootloader is locked and the system unmodified.
  - The server checks it at enrolment and every day.
  - Root and emulator checks run on the device as an extra signal.
- **Android, Play Integrity API:**
  - The default quota is 10,000 requests a day (Google's developer docs, checked today), plenty for a school.
  - **But it needs the app linked in a Play Console account**, which is the one-time paid fee.
  - So it is **off unless you buy that account.** Attestation covers most of the same ground for free.
- **iPhone:** App Attest needs the paid Apple account.
- **No device check is perfect.** A determined attacker with a rooted or jailbroken phone can often hide it. These checks stop casual tampering. The main protection is the device key and the officer's PIN, both checked on the server.
- **Before buying a device:** I'll add a "Check this device" screen to the free app that reports whether its key is hardware-backed and whether attestation passes.
- **No server secret or signing key** will be in the app.

---

## 7. Sign-in screen (demo file): content changes only

| Today | After (same place, same look) |
|---|---|
| Field label "Gate ID" | "Officer ID" (for example OFF-DHS-014) |
| PIN hint and pre-filled PIN, hard-coded 1470 | Removed from the code; fake logins only on the demo-only "Demo accounts" sheet |
| (nothing) | A small read-only line in an existing text style: "Front Gate · Device DHS-G1". **This adds a line, so it needs your OK (question 2)** |
| "Forgot your PIN?" | Same link; opens "Please see the principal to reset your PIN." |
| "The principal creates each gate officer's account." | Unchanged |

**Demo accounts in the real build:**
- **Real app:** a build setting removes demo code entirely from the real build, and a test scans the built files to prove it. This includes the existing "Try the demo" card (also v5 question 5).
- **Demo file:** it is a demo build, so its "Demo accounts" sheet stays.

**In writing:** no existing layout, tab or screen will move. Apart from the section 7 content changes and the device line (which waits for your answer), nothing changes. The real app gets the gate role (v7 question 1) inside the new Android gate app, with the Gate and Log tabs.

---

## 8. Questions for you

1. **Android only for gate devices** (free), with iPhone gates only if you choose to pay for the Apple account?
2. **Device line:** may I add the small read-only "Front Gate · Device DHS-G1" line to the gate sign-in screen? It's a new line.
3. **Play Console account:** buy it later, only for Play Integrity? Not needed to start; hardware attestation is free.
4. **Building the Android app file:** if this workspace can't download Google's Android tools, will you allow their download site, or build it once in Android Studio from written steps?
5. **Testing:** can you get one school-owned Android device for testing? I can't test on a real phone here.
6. **Numbers:** offline hours (GUESS 12), auto-lock minutes (2), PIN tries (GUESS 5), enrolment code lifetime (GUESS 10 minutes).
7. **Attorney:** logging of screenshot attempts, officer monitoring, and the staff notice about the watermark and audit log.

---

## 9. End of Stage 0

- **What changed:** this plan only.
- **Still open:** Stages 1 to 5.
- **For you to decide:** questions 1 to 7.

Say "go" for Stage 1: device enrolment and server checks, with tests.

### Sources checked today
- npm registry (version, release date, licence and peer versions for each plugin named above)
- [Play Integrity quota limits](https://developer.android.com/google/play/integrity/quota-limits)
- [Android Management API permissible usage](https://developers.google.com/android/management/permissible-usage?authuser=0)
- [Android Enterprise community: AMAPI for internal use](https://androidenterprise.community/discussions/conversations/android-management-api-for-internal-use/10034)
- [Headwind MDM server on GitHub](https://github.com/h-mdm/hmdm-server)
- Store fees (third-party only, not confirmed on Apple's or Google's own sites): [Adalo: Apple Developer Program](https://studio.adalo.com/blog/apple-developer-program-guide), [SplitMetrics: store fees](https://splitmetrics.com/blog/google-play-apple-app-store-fees/)
