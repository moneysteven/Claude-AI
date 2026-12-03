### 0.11 App PIN, and "Forgot PIN?" by email (owner, follow-up)
> "In addition put a pin for when they are entering the app. If they forget, they could change it by clicking a
> forgot PIN option, which will allow them to change the PIN in their email."

The PIN is a second sign-in layer, on top of the account sign-in, for **entering the app**. Face ID / fingerprint
(§0.9) is the quick way past the same lock: when it is on, one glance or touch opens the app, and the PIN is always
there as the other way in.

**The PIN**
- 6 digits. Set with "Create your app PIN" and "Type it again" (they must match). Not allowed: all the same digit
  (111111) and straight runs (123456, 654321). The message says why and asks for another.
- **When it is set:** at the end of Welcome (step 3), before "Let's go" lands on the new business. It is a step of its own
  ("One more thing: your app PIN"), not a switch. The "Skip" path (sample salon) does not ask; Account › Security offers it.
- **When it is asked for:** every time the app is opened, and when the person comes back after the app was in the
  background longer than **Lock after** (Immediately · After 1 minute (default) · After 5 minutes · After 15 minutes).
- **Turn off / change:** Account › Security › App PIN: Change PIN (current PIN first), Lock after, Forgot PIN?, and an
  On/Off switch. Turning it off needs the current PIN. Removing a business does not touch the PIN (it belongs to
  the account, not a business).

**The lock screen** (replaces the "Use another way" card in §0.9)
- GOLD CIRCUIT look: the Conroy mark, "Welcome back.", the business name, "Enter your PIN", six dots, and a large
  number pad (round keys, gold outline, instant press feedback, a short vibration where the phone allows it).
  Bottom row: the Face ID / fingerprint key (only when it is on), 0, and Delete (⌫). "Forgot PIN?" below the pad.
- A full PIN is checked as soon as the 6th digit is typed. No "OK" button.
- Wrong PIN: the dots shake (a message instead under reduced motion), a short double vibration, the dots clear, and
  "That PIN doesn't match. {n} tries left." shows.
- **Too many tries:** after 5 wrong PINs, "Too many tries. Try again in 30 seconds." with a live countdown; after 10,
  5 minutes; after 15, 15 minutes. After 20 wrong PINs the pad stays locked and only "Forgot PIN?" (the email) opens
  the app. Nothing is erased by wrong tries.
- Esc and the back gesture never get past the lock. The app behind it is inert and hidden (no blur of real content).
  A physical keyboard can type the digits and Backspace.
- Screen readers: the dots read "{n} of 6 digits entered"; keys are buttons named by their digit; the result is
  announced.

**Forgot PIN?** (the email)
1. "Forgot PIN?" opens a sheet: "Change your PIN by email. We'll send a code to s•••••@gmail.com." (the account email,
   masked) and the gold "Email me a code".
2. "Check your email" screen: the 6-digit code from the email (one box per digit, paste works), "The code works for 15
   minutes.", and "Send it again" (after 30 seconds). There is no "use a different email": the code only goes to the
   account email.
   The email also has a "Change my PIN" button that opens the app straight on step 3.
3. "Choose a new PIN" → "Type it again" → "PIN changed. You're in." The app opens, and a second email says "Your Meet
   Conroy PIN was changed. If this wasn't you, reply to this email." Wrong-try waits are cleared.
- A wrong code: "That code doesn't match. Check the newest email." 5 wrong codes → a new code must be sent.
- **Prototype honesty:** the preview cannot send email. After "Email me a code" it shows a "Preview inbox" card with the
  email as it would look (subject, the code, the "Change my PIN" button), labelled "Preview: no email is sent. The real
  app emails this to you." If this prototype has no email for the person (their own new business), the PIN setup asks
  "Your email, for PIN resets" (the real app uses the sign-in email and does not ask).

**Real app (for the build plan)**
- The PIN is never stored or sent in plain text. The server keeps a slow salted hash (Argon2id) and counts wrong
  tries per account; the app keeps a device-bound copy so it opens offline, and syncs the try count. Reset codes are
  random, single-use, stored hashed, valid 15 minutes, and rate limited (5 sends an hour). Changing the PIN signs
  out other devices' PIN sessions. The iPhone app hides its content in the app switcher (snapshot cover); Android sets
  FLAG_SECURE on the lock screen. `[Owner to confirm with the auth provider in section 9]`.
- **Prototype:** `js/pin.js`. PBKDF2-SHA-256 (WebCrypto, 210,000 rounds, random 16-byte salt) in localStorage
  `mc-pin` { salt, hash, lockAfter, fails, waitUntil, email }; sessionStorage `mc-pin-open` + the time the app went
  to the background. The reset code (prototype) is random and kept hashed with a 15-minute expiry.

**Words:** all new lines are translated into the 20 languages. No "free". It is "Change your PIN", never "reset
your account".
