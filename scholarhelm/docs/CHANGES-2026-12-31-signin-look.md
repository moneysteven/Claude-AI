# The new sign-in look (Thursday 31 December 2026)

Your words: "Redesign ONLY the look and animation of the ScholarHelm JA sign-in screen (and the matching Forgot password and Set up your account screens). Do NOT change the sign-in flow or security."

Only the look and the movement changed, in the app and in the preview. Signing in works exactly as before: email and password, Face ID or fingerprint (passkeys), "Shared computer", the robot check (Cloudflare Turnstile), the lock after 5 wrong passwords in 15 minutes, the authenticator code for staff and admins, staying signed in until you tap Sign out, and every message word for word. No server function, check or rule was touched.

Pictures and two short recordings: `design/signin-look/` (listed at the end).

## What you see now

1. **A living background.** Soft emerald and champagne light drifts slowly behind the frosted glass. On a computer it leans a little toward the mouse; on an Android phone it leans a little as you tilt the phone. On an iPhone it does not follow the tilt, because the iPhone would first ask "Allow motion?" and we never ask that just for a look. The ScholarHelm app icon floats at the top with a soft shadow and a gentle glow that breathes every 3 seconds. Under it: **Welcome back** in bold, and the smaller line **Sign in to follow your school day**. The small cap above the screen stays hidden here, as on every screen that shows the big app icon.
2. **One glass card.** Everything sits in one rounded frosted card (no wider than 420 points, in the middle), which springs up and fades in when the screen opens. When this phone or computer can use Face ID, fingerprint or a passkey, the first button is **Sign in with Face ID / Passkey** (or **Sign in with fingerprint / Passkey** on Android and computers), with a face or fingerprint picture. Then a thin line with **or use email**.
3. **The boxes.** The words "Email" and "Password" sit inside the boxes and glide up and shrink when you tap in or type. An envelope picture in Email and a padlock in Password. The box you are in gets an emerald edge with a soft emerald glow. The password's "Show" word is now an eye; when the password shows, a line draws across the eye. **Caps Lock is on.** appears under the password when it is on. When the browser fills your email and password in by itself, the boxes keep the same colours (no yellow or blue). The boxes are 56 points tall with 16 point text, so an iPhone never zooms in.
4. **Shared computer.** The white tick box is now an iPhone-style switch: **Shared computer – don't stay signed in**, with a small "i". Tap the "i" for one line: "Nothing is saved on this computer, and you are signed out when you close the browser." What the switch does has not changed.
5. **Messages.** A message now shows right under the box it is about, with a small alert sign, in the Support red (dark red in Day mode, a brighter red by Night). That box turns red and gives a gentle little shake. The message goes away as soon as you start typing again. When an account is locked, a calm glass panel says "Account locked for 15 minutes", with the same words as before and a gold ring that counts down: "Try again in 14:32".
6. **The Sign in button.** A full-width emerald button, 56 points tall. A soft shine sweeps across it once when the screen opens. It shrinks a touch when you press it. It stays pale and cannot be pressed until both boxes have something in them. While your password is being checked, the words fade into a small spinner inside the button (the button keeps its size). When you are in, the spinner becomes a tick, and the card gently grows and fades into the app (600 milliseconds in all).
7. **The two links.** "Forgot your password?" and "Set up your account" sit side by side under the button (one above the other on very narrow phones), in emerald, with a line that slides in under them when you point at them or reach them with the keyboard. The robot check sits quietly under the button and follows Day or Night.
8. **For everyone.** Everything works with the keyboard alone, with a clear focus ring. VoiceOver and TalkBack read every box, button and switch, and read messages out when they appear. The words pass the AA contrast rule by Day and by Night. With Reduce Motion (on the phone, or in Settings in the app) the light does not drift or follow, nothing breathes, shakes or grows: things simply fade. Only smooth, cheap movements are used (sliding and fading), so a low-cost Android phone stays smooth.

**Forgot password** and **Set up your account** have the same background, card, boxes, button, messages and links. What they do has not changed.

## Choices made for you (please say if you want them different)

- **Where a message goes when it is not about one box.** "That email and password don't match", "Too many tries", the robot check, "You're offline" and any other sign-in problem show under the Password box. A badly typed email shows under the Email box. A Face ID or passkey problem shows under the Face ID / Passkey button, and a Google or Apple problem under those buttons. On Set up your account, a wrong or used code shows under the code box, a weak password under the password box. On a new password, "The passwords don't match" shows under "Type it again".
- **When the Face ID / Passkey button shows.** Exactly as before: only when the phone or computer can do it (in the app on the phones it stays hidden until the passkey domain set-up in `APP-STORES.md` is done; in the preview it shows once you have turned it on). It is now always the first button when it shows.
- **The dash.** Your wording "Shared computer – don't stay signed in" keeps its dash; the text checks allow it.
- **Screen readers.** The switch's spoken name also says "Shared computer, don't save" at the end (hidden on screen), so older tests and anyone used to the old words still find it.
- **The tick by Night.** By Night the button is the app's bright mint with dark writing (as every main button is by Night), so the tick is dark, not white. By Day it is white on emerald, as you asked.
- **The lock panel's ring** counts down the 15 minutes; the time under it is not read out every second (the panel's words are read once).
- **On a phone** the email boxes still open with "Continue with Email" (as before); the new look applies once they are open.

## What changed in the files

- App: `app/src/design/glass.tsx` (new: the boxes, password eye, switch, button, lock ring and background), `app/src/auth/SignIn.tsx`, `AuthLayout.tsx`, `PasswordScreens.tsx`, `SetUp.tsx`, `RobotCheck.tsx` (only the look), `app/src/lib/strings.en.ts` (the new words), `app/src/styles.css` (the "sign-in look" part at the end).
- Preview: layer v46 (`scripts/demo-v46-patches.py`, `scripts/demo-parts/v46.js`, `scripts/demo-parts/v46.css`), registered in `scripts/build-polished-demo.py`; `docs/design/ScholarHelm-JA-demo.html` rebuilt.
- Tests (new): `app/e2e/signin-look.spec.ts` (app) and `app/e2e/signin-look-preview.spec.ts` (preview). No existing test was changed.

## Tests

- Type check, the text checks (0 findings) and the colour checks (0) are clean; the app builds.
- Unit tests: 359 of 359 pass, including the rule that only smooth movements (sliding and fading) and the two house curves are used.
- All the sign-in and safety tests pass unchanged on the phone: signin, signin-email, security, security-v3 (lock, reset, authenticator), captcha (skipped where no robot-check key is set, as before), offline, roles, who, journeys, devices-limit, step4 (set-up), immersive-cp1, v20-zoom, cap-mark, ck7-safe-areas (44 point targets), ck7-delete-account, design (blur rule), a11y and ui. On the last full run, one admin test in signin-email ("No sign-in email yet") tripped over test students left in the shared test database by earlier runs (it finds 39 rows where it expects one); it has nothing to do with sign-in and passed on the run before.
- The preview tests that sign in pass: alignment, cap-mark, ck6, ck7, design-pass, fixes-dec29, gate-pin, helm, life-dec28, map-real and s1-cp1-fixes.
- New: 12 app checks and 9 preview checks (the label that glides up, the emerald ring, the eye, Caps Lock, the switch and its "i", the message under its box that clears on typing, the lock panel's countdown, the button that waits for both boxes, the spinner that keeps the size, the tick, Reduce Motion, the background following the mouse, no console errors, and AA contrast plus an accessibility scan by Day and by Night on iPhone and computer sizes).

## Pictures

In `design/signin-look/`, for the app (`app-…`) and the preview (`preview-…`), on an iPhone (390 by 844) and a computer (1440 by 900), by Day (`-light`) and by Night (`-dark`):

- `…-empty-…`, `…-focused-…`, `…-error-…`, `…-lockout-…`, `…-loading-…`, `…-success-…`
- `…-forgot-empty-…` and `…-setup-empty-…` (Forgot password and Set up your account)
- Recordings of the whole sign-in on an iPhone: `app-iphone-signin-animation.webm` and `preview-iphone-signin-animation.webm`

## Decision (to be numbered on merge)

**The sign-in look (owner, Thursday 31 December 2026).** The sign-in, Forgot password and Set up your account screens (app and preview) use one warm Liquid Glass card on a slowly drifting emerald and champagne light, with the floating app icon (3 second breathing glow), "Welcome back" and "Sign in to follow your school day". Inside: the Face ID / Passkey button first when the device can use it (same rule as before), then "or use email"; boxes 56 points tall with the label inside that glides up, envelope and padlock pictures, an emerald edge and 4 point glow on focus, an eye that gets a line across it, and "Caps Lock is on."; the "Shared computer – don't stay signed in" switch with an "i"; messages under the box they belong to (anything not about one box goes under Password; Face ID under its button; Google and Apple under theirs), in the Support red, with a 3-shake, cleared on typing; the lock as a calm panel with a countdown ring; a full-width 56 point emerald button that waits for both boxes, shows a spinner then a tick, and lets the card grow and fade into the app in 600 milliseconds. The light follows the mouse on computers and the tilt on Android, never on iPhone (no motion prompt). Reduce Motion and Lite mode stop the drifting, breathing, shaking and growing (fades only). The sign-in flow, security and every message are unchanged.
