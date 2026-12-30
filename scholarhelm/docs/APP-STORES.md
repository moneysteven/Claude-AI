# The iPhone and Android apps: step by step for the owner

Checkpoint 8, Monday 28 December 2026. The app is wrapped with Capacitor (free), so the same app that runs in a phone's browser now also has an iPhone project (`app/ios/`) and an Android project (`app/android/`). This page says exactly what you do on your Mac to get them onto your iPhone, into TestFlight, onto the App Store and onto Google Play.

Nothing has been submitted. Claude cannot buy the store memberships, create accounts or sign in for you.

## What was done here, and what needs your Mac

| | Done here (Linux) | Needs you |
|---|---|---|
| iPhone project | Made, with the icons, launch screen, camera wording and sign-in return address | Building and running needs a Mac with Xcode. Claude cannot do this part. |
| Android project | Made, with the icons, launch screens, permissions and sign-in return address | A test build was not possible here: Google's Android download site is blocked from this computer. Android Studio on your Mac builds it. |
| Web app inside both | `npm run build` and `npx cap sync` pass | Build again with the live settings before you upload (step 2 below) |
| Store screenshots | Made with demo data: `docs/store/` | Choose which ones to upload |

## The costs (the stores' own fees, your decision)

- **Apple Developer Program: US$99 a year.** Needed to put the app on the App Store or TestFlight. Without it you can still run the app on your own iPhone from Xcode, but it stops opening after 7 days.
- **Google Play developer account: US$25, once.** New personal accounts must run a closed test with at least 12 testers for 14 days before the app can go public (as we understand Google's current rule).

These are paid to Apple and Google directly. Claude cannot pay them or sign up for you.

## Decisions only you can make first

1. **The app id: `jm.scholarhelm.app` (suggested).** It is permanent once the app is published on either store. If you want a different one, tell Claude before the first upload; it is written in four places and a test checks they match.
2. **The hosted web address** (for example a page on your own domain). Needed for: the privacy policy link, the support link, the set-up links on slips, and Face ID in the app. [Owner to fill in: hosted domain]
3. **Support email.** [Owner to fill in: support email]
4. **Apple sign-in.** Apple's rule 4.8: if the iPhone app offers Google sign-in, it must also offer Sign in with Apple. So the store build has both buttons or neither (email and password always work). Set `VITE_GOOGLE_SIGN_IN=off` and `VITE_APPLE_SIGN_IN=off` in `.env.local` for a build with neither.
5. **Children.** See "Age rating" below: flag for the attorney.

## 1. Install the free tools on your Mac

1. **Xcode** (free): open the **App Store** app on the Mac, search "Xcode", press **Get**. It is large; let it finish, then open it once and accept the licence.
2. **Node.js 24** (free): from nodejs.org, the "LTS" download. Capacitor 9 needs Node 24 or newer.
3. **Android Studio** (free), for Android: from developer.android.com/studio. Open it once and let it download what it asks for.
4. Get the code onto the Mac (GitHub Desktop is the easiest way: **File > Clone Repository**).
5. In **Terminal**, go to the app folder and install:
   ```
   cd Claude-AI/scholarhelm/app
   npm ci
   ```

## 2. Build the web app with the live settings

1. In `scholarhelm/app/`, make `.env.local` from `.env.example` and fill in the **live** Supabase project's address and publishable key (never the secret key), and `VITE_PUBLIC_SITE_URL` (the hosted address, so set-up links work from the app).
2. In Terminal:
   ```
   npm run build
   npx cap sync
   ```
   Run these two again every time the app changes, before building in Xcode or Android Studio.

While the live project still holds demo data only, the store app shows the demo, with the "Demo data - not real" label.

## 3. Supabase: let Google and Apple sign-in come back to the app

In the Supabase dashboard of the live project: **Authentication > URL Configuration > Redirect URLs > Add URL**, and add exactly:

```
jm.scholarhelm.app://sign-in
```

Keep the website's address there too (`https://[hosted domain]/sign-in`). Without this, Google and Apple sign-in in the app return to the website instead of the app. Inside the app, Google's page opens in the phone's own browser sheet (Google does not allow sign-in inside an app's web view) and the app takes over when it comes back.

## 4. iPhone: run it on your own phone

1. In Terminal: `npx cap open ios`. Xcode opens `ios/App/App.xcodeproj`. (This project uses Swift Package Manager, so there is no `.xcworkspace` file; open the `.xcodeproj`.) The first time, Xcode spends a minute "Resolving Packages"; wait for it.
2. In the left column, click the blue **App** project, then under **TARGETS** click **App**.
3. Open the **Signing & Capabilities** tab:
   - Tick **Automatically manage signing**.
   - **Team**: choose your name. If it is empty: **Xcode > Settings > Accounts > +**, sign in with your Apple ID, then come back. A free Apple ID shows as "(Personal Team)"; after you join the paid programme your name appears without that.
   - **Bundle Identifier**: `jm.scholarhelm.app`.
4. Plug your iPhone into the Mac with a cable. On the iPhone, tap **Trust**. Turn on **Settings > Privacy & Security > Developer Mode** (the iPhone restarts).
5. At the top of Xcode, click the device menu and choose your iPhone. Press the **Run** button (the triangle).
6. With a free Apple ID, the first time: on the iPhone open **Settings > General > VPN & Device Management**, tap your Apple ID, tap **Trust**.

Check on the phone: sign in with a demo account, the status bar in Day and Night, the QR scanner (it asks for the camera with the words "ScholarHelm uses the camera only to scan a child's link code."), Delete my account, and turning the phone sideways.

The app is set to iPhone only for the first release (iPads can still run it in iPhone size). The layout has been tested at phone and computer sizes, not at iPad sizes, and iPhone only means no iPad screenshots are needed. This can change later.

## 5. iPhone: TestFlight and the App Store

Needs the paid Apple Developer Program.

1. **Make the app record:** sign in at appstoreconnect.apple.com, **Apps > +** (top left) **> New App**. Platform **iOS**; Name **ScholarHelm JA**; Primary Language **English (U.K.)**; Bundle ID **jm.scholarhelm.app** (pick it from the list; if it is not there, run the app once from Xcode with your paid team, or add it at developer.apple.com under **Certificates, Identifiers & Profiles > Identifiers**); SKU anything you like, for example `scholarhelm-ja`; User Access **Full Access**. Press **Create**.
2. **Version numbers:** in Xcode, target **App > General**: **Version** `1.0`, **Build** `1`. Every upload needs a higher Build number (2, 3, ...).
3. **Archive:** in the device menu at the top choose **Any iOS Device (arm64)**. Menu **Product > Archive**. When it finishes, the **Organizer** window opens.
4. **Upload:** in Organizer select the archive, press **Distribute App**, choose **App Store Connect**, then **Upload** (or **Distribute**), keep the ticked options, press **Upload**.
5. **Encryption question:** App Store Connect asks about encryption. The app uses only the standard encrypted connections (HTTPS) built into iOS. Answer from that; if unsure, ask the attorney.
6. **TestFlight:** after 10 to 30 minutes the build appears in App Store Connect under **TestFlight**. Add yourself under **Internal Testing**, install **TestFlight** from the App Store on your iPhone, and open the invitation.
7. **Submit for review:** on the app's **App Store** tab fill in the listing (below), choose the build, then **Add for Review** and **Submit**.

## 6. Android: build the app bundle for Google Play

1. In Terminal: `npx cap open android` (or in Android Studio **File > Open** and choose the `scholarhelm/app/android` folder). Wait for **Gradle sync** to finish (bottom bar).
2. To try it: plug in an Android phone with **Developer options > USB debugging** on, choose it at the top, press **Run**.
3. **Version numbers:** in `android/app/build.gradle`, `versionCode 1` and `versionName "1.0"`. Every upload needs a higher `versionCode`.
4. **The signed bundle:** menu **Build > Generate Signed App Bundle or APK...**, choose **Android App Bundle**, **Next**.
5. **Make the upload key (once):** under **Key store path** press **Create new...**:
   - Save it **outside** the project folder, for example `Documents/ScholarHelm keys/scholarhelm-upload.jks`.
   - Choose a strong password for the key store and for the key. **Alias**: `upload`. **Validity**: 25 years. Fill in your name; Organisation "Steven Scale Solutions".
   - Press **OK**, then **Next**, choose **release**, press **Create** (or **Finish**).
6. The bundle is saved as `android/app/release/app-release.aab`.

**Back up the key now.** Copy the `.jks` file and both passwords to two safe places (for example an encrypted USB stick and a password manager). Never put the key or its passwords in the GitHub repository, in chat, or in an email; the repository ignores `.jks` and `.keystore` files so they cannot be added by mistake. With Google Play App Signing (the default), Google keeps the key that signs the app for phones and yours is only the upload key, so a lost upload key can be replaced through Google support, but it takes time.

## 7. Android: Google Play

1. play.google.com/console: **Create app**. App name **ScholarHelm JA**; Default language **English (United Kingdom)**; **App**; **Free**; tick the declarations.
2. **Testing > Closed testing > Create track** (or use "Alpha"), add your 12 or more testers' Google account emails, **Create new release**, upload `app-release.aab`, name it `1.0 (1)`, **Save > Review release > Start rollout**.
3. Fill in **App content** (privacy policy, app access, ads, content rating, target audience, data safety) and the **Main store listing**, from the drafts below.
4. After 14 days of closed testing, apply for production access.

## The store listing (drafts)

| Field | Draft |
|---|---|
| App name (both, 30 characters) | ScholarHelm JA |
| Subtitle (Apple, 30) | Attendance, marks and the bus |
| Short description (Google, 80) | Your child's school day: attendance, marks, homework, notices and the bus. |
| Category | Education (both) |
| Keywords (Apple, 100) | school,jamaica,attendance,parents,homework,report,marks,teacher,register,bus,notices,CSEC |
| Privacy policy URL | `https://[hosted domain]/legal/privacy-policy.html` [Owner to fill in: hosted domain] |
| Support URL | [Owner to fill in: support page or address] |
| Copyright (Apple) | 2027 Steven Scale Solutions |

**Description (both):**

> ScholarHelm JA is the school app for Jamaican schools, for parents, students and staff.
>
> Parents see whether their child was marked present, late or absent today, follow term marks subject by subject, read teachers' notes, and get the school's notices and messages. Where the school runs buses, the map shows the bus on its route.
>
> Students see their timetable, homework and marks in one place.
>
> Teachers take the register, set homework and record marks. School admins manage people, classes, notices and alerts.
>
> Each school decides who can use the app. Parents link to their own child with the child's code from the school, and see only their own children. Accounts can be deleted in the app at any time from Settings.
>
> ScholarHelm JA is run by Steven Scale Solutions in Jamaica.

## App Review: the demo sign-in

Apple needs a working sign-in (**App Review Information > Sign-in required**), and Google asks under **App content > App access**.

- **User name:** `demo.parent@demohigh.example`
- **Password:** `Demo-only-2027-JA` (the demo password from the README)
- **Notes for the reviewer:**
  > This is demo data only: a pretend school ("Demo High School") with pretend people. Every screen shows the label "Demo data - not real". For the student view, sign in with demo.student@demohigh.example and the same password. Staff accounts (demo.teacher@demohigh.example, demo.admin@demohigh.example) also ask for a 6-digit code: add the DEMO key JBSWY3DPEHPK3PXP to any authenticator app. Account deletion: Settings > Delete my account (on demo accounts it runs to the end and then says that nothing was deleted). The camera is used only to scan a child's QR link code (parent: Home, the child switcher, Add a child).

**Flag:** the live project must have the demo school loaded while Apple and Google review. Live mode can only be switched on after every demo account is removed (`BEFORE-REAL-DATA.md`), and Apple reviews every update too. Decide before the first update after going live how reviewers will sign in (for example a separate review project). [Owner's decision]

## Age rating and children (flag for the attorney)

- **Apple:** answer the age rating questions truthfully: no violence, no gambling, no ads, no open web browsing; there is messaging, but only between the school and families, not public chat. Apple works out the rating. **Do not tick the Kids Category** unless you decide to after the attorney's advice: it has extra rules for apps made for children under 12.
- **Google:** **Target audience and content** asks for age groups. Students may be under 13, and if under-13s are a target audience Google's Families policy applies. Ask the attorney before answering; this links to the open question about students under 13.

## Privacy answers (drafts from what the app actually collects; for the attorney to check)

Taken from the code and the draft privacy policy. The app has no advertising, no analytics, no crash reporting and no tracking. It reads the phone's location in one place only: when a school admin taps "Use my location" on the school gate pin screen (decision 338, owner, Wednesday 30 December 2026), once, at that moment. It never reads it on opening, in the background or for anyone else, and keeps only the pin the admin then saves.

**Apple "App Privacy"** (all **linked to the person**, **not used for tracking**, purpose **App Functionality**):

| Apple's type | What it is in ScholarHelm |
|---|---|
| Contact Info: Name, Email Address, Phone Number | The account, set up by the school |
| User Content: Other User Content | Messages and notices between families and the school; notes |
| User Content: Photos or Videos | Homework hand-in files; absence-note photos only if the school switches them on (off now) |
| Identifiers: User ID | The account id |
| Identifiers: Device ID | The "Devices signed in" list (device names) |
| Location: Precise Location | My Bus Zone, a point the parent chooses by hand on the map (optional). And "Use my location" on the school gate pin screen: school admins only, only when they tap it, read once; only the gate pin they then save is kept (as the school's place on the map). Purpose: App Functionality. Not used for tracking. Optional [Attorney to confirm whether My Bus Zone counts] |
| Location: Coarse Location | The same "Use my location" tap (the phone may give an approximate position first, or only that if precise location is off). School admins only, App Functionality, not used for tracking, optional |
| Other Data | Students' school records: class, student number, date of birth, attendance, marks, homework, reports |
| Usage Data: Product Interaction | The audit log of important actions (who did what, when), for security [Attorney to confirm] |

Not collected: health, financial info (fees are recorded by the school office; no card payments), contacts, browsing history, search history, diagnostics, purchases.

**Google "Data safety":**

- Collected: Personal info (name, email address, phone number, user IDs, other info: date of birth and school records); Messages (other in-app messages); Photos and videos (homework files, absence photos if switched on); Files and docs (homework hand-ins); Location (approximate and precise, optional: My Bus Zone, chosen by hand; and "Use my location" on the school gate pin screen, school admins only, read once when they tap it, used for app functionality, not shared; only the saved gate pin is kept); App activity (other actions: the audit log); Device or other IDs.
- Shared with third parties: **No** (Supabase stores it for us as a service provider). [Owner to confirm: never sold or used for advertising]
- Encrypted in transit: **Yes**.
- People can ask for their data to be deleted: **Yes**, in the app (Settings > Delete my account), and the web address is the privacy policy page.
- Required or optional: the account is required; My Bus Zone, "Use my location" (the gate pin can always be placed by dragging the map), photos and push alerts are optional.
- Location in Data safety: collected **Yes** (approximate and precise), shared **No**, processed only while the app is open (no background location), optional, purpose **App functionality**.

## Screenshots

Made from the demo, Day only, with `CK8_SHOTS=1 npx playwright test e2e/ck8-store-shots.spec.ts --project=phone --trace off` in `app/` (local Supabase with the demo loaded). Saved in `docs/store/`, parent (Home, Map, Progress, Notes, Settings) and student (Today, Progress, Homework, Notices, Settings):

| Store | Size | Files |
|---|---|---|
| App Store, iPhone 6.9 inch (required) | 1320 x 2868 | `iphone-6.9-*.jpg` |
| App Store, iPhone 6.5 inch (if asked) | 1284 x 2778 | `iphone-6.5-*.jpg` |
| Google Play, phone (2 to 8) | 1080 x 1920 | `android-*.jpg` |
| Google Play icon | 512 x 512 | `play-icon-512.png` (stand-in, see below) |
| Google Play feature graphic | 1024 x 500 | `play-feature-graphic-1024x500.png` |

No iPad screenshots are needed while the app is iPhone only. Up to 10 screenshots per device size on Apple; pick the five that tell the story best (for example parent Home, Map, Progress, Notes and student Homework).

## Icons and launch screens

Made from your logo only (`app/resources/logo-source-384.jpg`, a copy of your 384 x 384 app icon, the same picture as the welcome screen). Nothing new was drawn. Contact sheet: `docs/design/ck8/icons-and-splash.png`.

- **iPhone icon:** the whole logo. Apple needs a 1024 x 1024 master, so the 384 px logo had to be stretched 2.67 times: on the phone's Home Screen (180 px and smaller) it looks clean, but on the App Store page it will look soft. **Please send a 1024 x 1024 (or larger) original of the logo** before the first submission; Claude then runs `python3 scripts/make-native-assets.py` again.
- **App icons (iPhone, Android, Google Play):** the whole logo is visible in every shape the phones use (squircle, rounded square, circle, iPhone). The artwork is not cropped or changed: it sits as large as it can inside each shape, and the scene's own colours carry on out to the edges so there is no box or seam (your request, 29 December 2026). Android uses a proper two-layer icon. Every shape at large and small sizes: `docs/design/ck8/icon-shapes-sizes.png`; before and after: `docs/design/ck8/android-icon-before-after.png`.
- **Launch screens:** the logo in the middle of the Day canvas (`#faf8f3`) or the Night canvas (`#0b0d0f`), following the phone's setting. Never stretched more than 1.25 times.
- **Google Play 512 px icon:** the full square picture with square corners. Google Play rounds the corners itself and does not allow icons that are already rounded or have see-through corners, so it is uploaded square and shows rounded in the store. Stretched 1.33 times; replace with the 1024 px original too.

To remake everything from a new logo: replace `app/resources/logo-source-384.jpg` (any square size; keep the file name or change it in the script), then in `app/` run `python3 scripts/make-native-assets.py` (needs Python with Pillow: `pip3 install pillow`).

## Face ID and fingerprint in the app (later, needs the domain)

On the website, Face ID and fingerprint sign-in use passkeys. Inside the app, passkeys only work once the app and the hosted domain are linked, so **the Face ID button is hidden inside the app for now** (email, password and the other sign-ins work). To switch it on, once you have the domain and the paid Apple programme:

1. **iPhone:** Xcode, target **App > Signing & Capabilities > + Capability > Associated Domains**, add `webcredentials:[hosted domain]`. On the website, publish `https://[hosted domain]/.well-known/apple-app-site-association` naming `[Apple Team ID].jm.scholarhelm.app` under `webcredentials`.
2. **Android:** publish `https://[hosted domain]/.well-known/assetlinks.json` with the app id and the SHA-256 fingerprint of the app signing key (Play Console, **Setup > App signing**).
3. Supabase passkey settings use the same domain.
4. Claude then removes the "inside the app" line in `app/src/auth/biometric.ts` and it is checked on a real iPhone.

[Owner to fill in: hosted domain, Apple Team ID]

## Push alerts in the app

Lock-screen alerts on the website use web push. Inside the iPhone app web push is not available, so the app does not offer alerts there; in-app notices still work. Native push (Apple's and Google's push services) is a later step if you want it.

## Native settings (for a developer)

- `app/capacitor.config.ts`: app id, name, `webDir: dist`, launch screen, keyboard resize (`native`), status bar over the page.
- `app/src/lib/native.ts`: sign-in return (`appUrlOpen` to `/sign-in?...`, only that page), status bar follows Day and Night (`StatusBar.setStyle`, light text at Night, dark text by Day and with high contrast), `html.sh-native` stops the page bouncing past its ends. The plugins load only inside the app.
- `app/src/auth/oauthStart.ts`: inside the app, `signInWithOAuth` with `skipBrowserRedirect` and the browser sheet (`@capacitor/browser`).
- iOS `Info.plist`: `CFBundleURLSchemes` `jm.scholarhelm.app`, `NSCameraUsageDescription`, and `NSLocationWhenInUseUsageDescription` ("ScholarHelm uses your location only when a school admin taps Use my location to set the school gate pin.", decision 338). Only "when in use": no "always" key and no background location. iPhone only (`TARGETED_DEVICE_FAMILY = 1`).
- Android: `CAMERA`, `INTERNET`, and `ACCESS_COARSE_LOCATION` with `ACCESS_FINE_LOCATION` for "Use my location" on the gate pin screen (decision 338; no `ACCESS_BACKGROUND_LOCATION`, the GPS is marked not required); the `jm.scholarhelm.app` link opens the app; no cloud backup or device transfer of app data (`allowBackup="false"`, `data_extraction_rules.xml`), so a sign-in is never copied to another phone.
- `src/lib/native.test.ts` checks the app id matches in every file, the camera and location wording, that there is no background location, and that the location is read only in `src/lib/myLocation.ts`, used only by the gate pin screen and only from the "Use my location" button's tap.
