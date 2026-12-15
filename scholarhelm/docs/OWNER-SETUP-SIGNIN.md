# Sign-in v2: what the owner must do

Written Tuesday 15 December 2026, for the request "stay signed in, Face ID or fingerprint, lost phone" (end of `docs/SPEC.md`).

Everything here is free. Nothing needs a paid Supabase plan, a paid Apple account or any other paid service.

## What people will see

- **Stay signed in.** Nobody is signed out for not using the app, on any device, for any role. People stay signed in until they tap **Sign out**, or until they (or a school admin) sign that device out.
- **Authenticator code on a new device only.** Staff (admins, teachers, drivers, the Ministry) still must have an authenticator app set up. They type its 6-digit code only the first time they sign in on a new phone or computer. After that, signing in again on the same device needs only the password. Parents who chose to set up an authenticator are treated the same way.
- **Face ID or fingerprint to open the app.** After the first sign-in on a phone that can do it, the app asks once: "Use Face ID to open ScholarHelm?" (on Android: "Use fingerprint to open ScholarHelm?"), with **Turn on** and **Not now**. "Not now" is remembered. **Settings** has a switch to turn it on or off. When it is on, the app asks for Face ID or the fingerprint each time it is opened. After 3 failed or cancelled tries it offers **Use passcode** (the phone's own passcode) and **Sign in with password**.
- **Devices signed in.** In **Settings**, each phone or computer signed in to the account is listed with a name such as "iPhone, Safari" and the day it was last used ("Tuesday 15 December 2026"). Each has a **Sign out** button, and there is **Sign out of all devices**. No internet address or place is shown.
- **Lost staff phone.** A school admin opens **People**, then **Staff**, taps **Sign out** next to the staff member, and confirms with **Sign out of all devices**. This is recorded in the activity log.

## 1. The final https address (needed for Face ID and fingerprint)

Face ID and fingerprint use a passkey that belongs to the app's web address. The browser allows it only on a secure (https) address with a proper name, never on a bare number address, and the passkey made on one address does not work on another.

1. Choose the final address, for example `app.scholarhelm.com`. Do this before schools start using Face ID, because passkeys made on a test address will not work on the final one (people would simply be asked once more to turn it on).
2. Host the app there with https (Hostinger and Cloudflare Pages both give free https certificates).
3. In the Supabase dashboard: **Project Settings**, then **Edge Functions**, then **Secrets** (in some versions: **Edge Functions**, then **Manage secrets**). Click **Add new secret**:
   - Name: `APP_ORIGINS`
   - Value: the full address with `https://` and no slash at the end, for example `https://app.scholarhelm.com`. If there is more than one address, separate them with commas.
   - Click **Save**.
   The `unlock` function then accepts Face ID and fingerprint answers only from that address.
4. Deploy the new Edge Function: on the computer with the project, run `npx supabase functions deploy unlock --no-verify-jwt`. (The function checks the person itself; that is why the gateway's own check is off, as for `pin`, `reset` and `upload`.)
5. Apply the new database changes: `npx supabase db push` (three new files whose names start with `20261215002`).

## 2. Supabase dashboard: short tokens, quiet refresh, no time limits

These keep the sign-in safe while people stay signed in. Supabase's own short "access token" runs out after 15 minutes and is replaced quietly in the background by a "refresh token" that changes each time it is used.

1. **JWT expiry (15 minutes).** Dashboard: **Project Settings**, then **JWT Keys** (older dashboards: **API**, then **JWT Settings**). Find **Access token expiry time** (or **JWT expiry limit**) and set it to `900` seconds. Click **Save**.
2. **Refresh token rotation (on).** Dashboard: **Authentication**, then **Sessions** (older dashboards: **Authentication**, then **Settings**, then **Refresh Tokens**). Make sure **Detect and revoke potentially compromised refresh tokens** (refresh token rotation) is **on**, and **Refresh token reuse interval** is `10` seconds. Click **Save**.
3. **Confirm the time limits are off.** On the same **Sessions** page:
   - **Time-box user sessions** must be **0** or **never** (off).
   - **Inactivity timeout** must be **0** or **never** (off).
   - **Enforce single session per user** must be **off** (people use a phone and a computer).
   These three are paid-plan features, so on the free plan they are already off; if the project is ever moved to a paid plan, check them again.
4. **Authenticator (TOTP).** **Authentication**, then **Multi-Factor** (or **Sign In / Providers**, then **Multi-Factor Authentication**): **TOTP** must be **Enabled**. Phone (text) codes stay off.

The same settings are written in `supabase/config.jsonc` for the local test copy: `jwt_expiry` 900, `enable_refresh_token_rotation` true, `refresh_token_reuse_interval` 10, and no `sessions` block (so no time-box and no inactivity timeout).

## 3. Test on a real iPhone and a real Android phone

The automatic tests use Chrome's built-in test authenticator and a software stand-in for the phone; they cannot press a real finger or look at a real face. Please check these by hand on the final https address, with a demo account (never a real pupil's data).

### iPhone (Safari, and the app added to the Home Screen)

1. Make sure the iPhone has Face ID (or Touch ID) and a passcode set up (**Settings**, **Face ID & Passcode**).
2. Open the app address in Safari. Sign in as a demo parent. The question "Use Face ID to open ScholarHelm?" appears once. Tap **Turn on**. The iPhone shows its Face ID prompt; look at the phone.
3. Close Safari completely (swipe it away), open the app again. Face ID is asked before anything of the app shows, and the app opens.
4. Close and open again, and cover the camera (or look away) three times, tapping **Cancel**. **Use passcode** and **Sign in with password** appear. Tap **Use passcode**, and type the iPhone's passcode in the iPhone's own prompt. The app opens.
5. Add the app to the Home Screen (**Share**, **Add to Home Screen**), open it from there, and repeat steps 3 and 4.
6. **Settings** in the app: the switch "Use Face ID to open ScholarHelm" is on. Turn it off, close and open the app: it opens without Face ID, and the question is not asked again.
7. Sign in as a demo teacher. The authenticator code is asked. Sign out, sign in again: no code. On a second device, sign in as the same teacher: the code is asked.
8. **Settings**, **Devices signed in**: this phone shows as "iPhone, Safari" with today's date and "This device". Sign the second device out from here; on the second device, the next action goes back to the sign-in screen.
9. Leave the app signed in overnight, open it the next day: it is still signed in (Face ID asked if it is on).

### Android (Chrome)

1. Make sure the phone has a fingerprint (or face unlock) and a screen lock set up.
2. Open the app address in Chrome. Sign in as a demo parent. "Use fingerprint to open ScholarHelm?" appears. Tap **Turn on** and touch the sensor.
3. Close Chrome (swipe it away from recent apps), open the app again: the fingerprint is asked first, then the app opens.
4. Use a wrong finger or tap **Cancel** three times: **Use passcode** and **Sign in with password** appear. **Use passcode** lets you use the phone's PIN, pattern or password in the phone's own prompt.
5. Install the app (**Add to Home screen** or **Install app**) and repeat steps 3 and 4.
6. Repeat steps 6 to 9 of the iPhone list ("Use fingerprint to open ScholarHelm"; the device shows as "Android phone, Chrome").

### A school admin and a lost phone

1. Sign in as the demo admin on a computer. **People**, **Staff**: find the demo teacher, tap **Sign out**, then **Sign out of all devices** in the box that opens.
2. On the teacher's phone, the next action goes back to the sign-in screen; the password and the authenticator code are both needed again.
3. An admin of a different school cannot do this (the server refuses it), and families are not listed there.

If any step does not work, note the phone model, its system version (for example iOS 18.2 or Android 14) and the browser, and send it to Steven Scale Solutions.

## How a trusted device works (for the record)

- After a correct authenticator code, the server makes a 256-bit secret for this device with its own random generator, keeps only its SHA-256 fingerprint, and gives the secret to the device once. The app keeps it in the browser's IndexedDB on that device.
- On the next sign-in there, the app shows the secret to the server. The server links that sign-in (the session id inside Supabase's signed token) to the trusted device. Every server check that asks for the authenticator (`rls.aal2()`, used by the read rules and server functions) then counts that sign-in as confirmed. The app skips the code screen only when the server says so; a flag in the browser alone changes nothing (tested in `supabase/tests/database/21_signin_v2.test.sql` and `scripts/api-signin-test.mjs`).
- A trusted device counts only while the person still has a working authenticator, so staff must keep one set up. Trusting a device needs a real, fresh code, not another trusted-device sign-in.
- Trust lasts a year after the device was last used to sign in. It ends at once when the device is signed out from **Devices signed in**, with **Sign out of all devices**, or by an admin. A shared computer is never trusted.

## How unlock works (for the record)

- No face or fingerprint data is ever stored or sent. The phone checks the person itself and only signs a one-time challenge with a passkey that never leaves the phone (WebAuthn, `userVerification: "required"`).
- It is a real lock, not only a screen. When unlock is on, the saved sign-in (with its refresh token) is kept on the phone only encrypted (AES-GCM) with a 256-bit key that is stored on the server, not on the phone. When the app opens, the `unlock` Edge Function gives a one-time challenge, checks the phone's signature against the passkey's public key (and that the phone really checked the person, the right site and the right challenge), and only then returns the key, so the saved sign-in can be opened.
- Signing out (on the phone, from **Devices signed in**, with **Sign out of all devices**, or by an admin) deletes that key on the server, so what is saved on the phone can never be opened again.
- Opening the app with unlock on needs signal, because the key is on the server (the same choice as question 37 for the old PIN). Without signal, the lock screen says so; nothing opens.
- If the phone cannot check a face, finger or screen lock, unlock is not offered and the app simply opens.
