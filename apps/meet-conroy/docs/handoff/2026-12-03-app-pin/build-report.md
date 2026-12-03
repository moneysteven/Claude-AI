# App PIN build report (build:pin agent, 3 Dec 2026)

APP PIN: BUILT, AND QA PASSES

Both required QA commands end clean. Nothing was committed or pushed. js/i18n/*.js and extract_strings were not touched.

## QA last lines
1. `node tools/qa.js --only=welcome,account --strict`: "QA: no problems found", exit 0. Log: /tmp/claude-0/-home-user-Claude-AI/3afce3c9-23e8-5837-96dd-a422a77520cb/scratchpad/wfC/qa-only2.log
2. `node tools/qa.js --r2=unlock,pin,onboarding,account,rtl,words`: "QA: no problems found", exit 0 (458 ✓, about 148 s). Log: /tmp/claude-0/-home-user-Claude-AI/3afce3c9-23e8-5837-96dd-a422a77520cb/scratchpad/wfC/qa-r2c.log
- One bug was fixed at the root along the way:
  - **What failed:** an earlier strict run failed once in the Forgot flow. Digits typed right after "Change my PIN" were lost.
  - **Cause:** the focused button had been removed, and the sheet only took focus on the next frame.
  - **Fix:** js/lock.js now focuses at once in choose() and in focusIn. I checked it 3 times with the CPU slowed 8× and it holds.
- Other checks: `node tools/unlock_test.js` gives "UNLOCK: all checks passed", and `node --check` passes on every changed JS file.

## Files changed (all in /home/user/Claude-AI/apps/meet-conroy)
**New:**
- js/pin.js
- js/lock.js

**Modified:**
- js/app.js: showLock({launch}) comes from lock.js; `watchBackground(() => showLock())`.
- js/unlock.js: showLock moved to lock.js. New exports: APP_MESSAGE, markUnlocked(), enabledLabel().
- js/icons.js: new `backspace` icon.
- sw.js: VERSION mc-v4; the SHELL list adds js/pin.js and js/lock.js.
- js/views/welcome.js and css/views/welcome.css: the PIN step after step 3.
- js/views/account.js and css/views/account.css: Security now says "Your app lock". New App PIN block (switch, Change PIN, Forgot PIN?, "Lock after" chips). Face ID sits in .acc-face.
- css/components.css: lock and pad styles; Forgot sheet; inbox card; Day theme, RTL and reduced motion.
- docs/CHANGES-2026-12-03.md:
  - §0.11 inserted after §0.10, with a "Prototype (built)" paragraph.
  - §0.9: the PIN replaces the "Use another way" card.
  - §1 step 3 and §2 Security updated.
- docs/VIEW-CONTRACT.md:
  - §11: storage keys mc-pin, mc-pin-open and mc-pin-bg.
  - §14.8: new unlock exports.
  - New §14.8b: the pin.js and lock.js API.
  - Frozen list updated.
- README.md and content/app.json (JSON validated).
- tools/fixtures.js: `pinRecord(pin, {email, lockAfter, fails, waitUntil})`.
- tools/shot.js: `--pin` (for example `node tools/shot.js home 375,1440 --pin`).
- tools/qa.js:
  - New 'pin' check, also in --r2.
  - The onboarding check now goes through the PIN step.
  - The unlock check now covers PIN + Face ID.
- tools/navbench.js: unchanged. It uses fresh contexts with no PIN, so it needs no change.

## js/pin.js API
**Basics:**
- `available()`, `UNAVAILABLE_MESSAGE`, `isSet()`
- `weak(p)` → `null | 'length' | 'same' | 'run'`; `WEAK_MESSAGES`, `weakMessage(w)`

**Setting and checking:**
- `set(p, {email})`
- `verify(p)` → `{ok:true}` or `{ok:false, fails, blocked, waitUntil, left, waiting?}`
  - Waits: 5 wrong → 30 s, 10 → 5 min, 15 → 15 min. At 20 it is blocked, and only "Forgot PIN?" gets the person in.
- `change(cur, next)`, `turnOff(cur)`
- `state()` → `{available, on, fails, blocked, waitUntil, left, lockAfter, email, hasEmail}`

**Lock after:**
- `LOCK_AFTER`: 0, 60000, 300000, 900000
- `getLockAfter()` (default 60000), `setLockAfter(ms)`

**Email:**
- `validEmail`, `accountEmail()`, `email()`, `setEmail()`, `masked(e)`

**Reset by email:**
- `CODE_TTL` 15 min, `RESEND_AFTER` 30 s, `CODE_TRIES` 5
- `sendCode()` → `{ok, to, sentAt, expiresAt, resendAt, previewCode}` or `{ok:false, code: 'off' | 'no-email' | 'too-soon' | 'storage'}`
- `resetPending()`
- `checkCode(c)` → `{ok}` or `{ok:false, code: 'none' | 'used' | 'expired' | 'too-many' | 'wrong', left}`
- `setAfterReset(next)`

**Session:**
- `isOpen()`, `markOpen()`, `closeSession()`, `needsLock()`, `watchBackground(onLock)` → stop
- Event `mc:pin` with `{on, what}`

**Storage:** the record is `{v:1, kdf:'PBKDF2-SHA-256', iter:210000, salt, hash, lockAfter, fails, waitUntil, email, setAt, reset?}`. Neither the PIN nor the code is ever stored.

**js/lock.js:**
- `showLock({launch})` (one lock: PIN only, Face ID only, or both), `isLocked()`
- `pinPad({label, bio, size})`, `pinChooser(pad, {first, again, onStep, onDone})`, `pinEmailField(id)`
- `openForgot({top})`, `openPinOn()`, `openPinOff()`, `openPinChange()`

## New visible English strings (exact)
**Through t():**
- {n} of 6 digits entered
- Too many tries. Try again in {n} seconds.
- Too many tries. Try again in {n} minutes.
- You can try again now.
- Delete last digit
- Too many tries. Tap “Forgot PIN?” to change your PIN by email.
- That PIN doesn't match. 1 try left.
- That PIN doesn't match. {n} tries left.
- Create your app PIN
- Type it again
- Those PINs don't match. Let's start again.
- Use another way for now.
- Enter your PIN
- Prototype: your PIN and passkey are checked on this device only. The real app checks them on the server.
- Prototype: your PIN is checked on this device only. The real app checks it on the server.
- PIN changed. You're in.
- No problem. Type your PIN, or try again.
- Type your PIN for now.
- See the email
- Preview inbox
- Your Meet Conroy PIN was changed
- Your Meet Conroy PIN was changed. If this wasn't you, reply to this email.
- Change your PIN by email
- Forgot PIN?
- We'll send a code to {email}.
- There is no email for PIN resets on this device, so a code can't be sent.
- Check your email
- Type the 6-digit code we sent to {email}.
- Code from the email
- Digit {n} of 6
- Change your Meet Conroy PIN
- Here is your code. It works for 15 minutes.
- Didn't ask for this? Ignore this email. Your PIN stays the same.
- That code doesn't match. Check the newest email.
- Too many wrong codes. Send a new one.
- That code has run out. Send a new one.
- That code was already used. Send a new one.
- We sent a new code. Use the newest email.
- Choose a new PIN
- That took too long. Send a new code.
- App PIN
- PIN changed.
- Six digits you type each time you open the app.
- Your app PIN is on.
- The same six digits again.
- One more thing
- Type an email like name@example.com.
- Turn off app PIN
- Type your current PIN to turn it off.
- App PIN is off.
- Enter your current PIN
- Change PIN
- Immediately
- After 1 minute
- After 5 minutes
- After 15 minutes
- On. Asked each time the app opens, and after the app has been in the background.
- We’ll email a code to {email}
- Change it with a code by email
- Lock after: {when}
- Continue (Welcome step 3 button while the PIN step is ahead)

**pin.js (shown through t()):**
- Your PIN needs 6 digits.
- One digit six times is easy to guess. Pick another PIN.
- A straight run like 123456 is easy to guess. Pick another PIN.
- This browser can’t keep a PIN (private browsing or blocked storage), so the app opens without one. The installed app always can.

**Template or plain literals:**
- Your email, for PIN resets
- you@example.com (placeholder)
- If you forget your PIN, the code to change it goes here. The real app uses your sign-in email and doesn't ask.
- You can also set an app PIN in Account › Security.
- Preview: no email is sent. The real app emails this to you.
- Email me a code
- The real app sends the code to your sign-in email.
- The code works for 15 minutes.
- Send it again
- Change my PIN
- Save my PIN
- ONE MORE THING:
- YOUR APP PIN.
- Six digits you type each time you open the app, so your business stays yours.
- Your PIN matches.
- Your app lock
- Your current PIN first
- Lock after
- How long the app can sit in the background before it asks for your PIN again.
- Prototype: your PIN and passkey are checked on this device only. The real app checks them on the server, and the iPhone and Android apps use the phone's own Face ID or fingerprint.

**Reused, but missing from strings.en.json and the dictionaries:**
- Unlocked.

**Reused, already translated:** Welcome / back., Checking…, Let’s go, Step 3 of 3, Unlock with {label}.

## Screenshots (looked at)
All in /tmp/claude-0/-home-user-Claude-AI/3afce3c9-23e8-5837-96dd-a422a77520cb/scratchpad/wfC/build-shots/:
- Lock screen, 375 and 1440, en and ar:
  - home-375-lock.png, home-1440-lock.png, home-375-ar-lock.png, home-1440-ar-lock.png
  - smoke-lock-375-en.png, smoke-lock-1440-en.png, smoke-lock-375-ar.png
  - smoke-wrong-375-en.png, smoke-wrong-375-ar.png
  - Day theme: smoke-lock-375-en-day.png, smoke-wrong-375-en-day.png (re-shot after the Day fix)
- Welcome PIN step: welcome-pin-375.png, welcome-pin-again-375.png, welcome-pin-email-375.png
- Lock with the person's own business: lock-own-375.png
- Forgot PIN steps: forgot-1-ask-375.png, forgot-2-code-375.png, forgot-2b-wrong-375.png, forgot-3-new-375.png, forgot-4-in-375.png
- Account › Security: account-security-375.png, account-off-sheet-375.png
- The same smoke shots also exist as -1440 and -375-ar versions.
- QA also wrote /home/user/Claude-AI/apps/meet-conroy/qa/pin-lock-ar-375.png

## What could not be done
- **No translations yet.** The new strings are not in the 19 dictionaries, because extract_strings and js/i18n were off limits. The lead needs to run `node tools/extract_strings.js`, then dict_chunks/build_dict for each language, then `node tools/build_dict.js --all --check`. Until then the PIN screens show English in other languages. Arabic RTL layout is still correct: the keypad and dots stay left to right.
- **No real email.** The prototype sends nothing. The "Preview inbox" card shows the code and says so honestly.
- **PIN checked on this device only.** The real app checks it on the server; the honest note says this.
- **docs/kit.html** was not updated with the pad.
- **"Faster sign-in"** is no longer shown in Account; Security now says "Your app lock". The old dictionary entry is left as it was.
