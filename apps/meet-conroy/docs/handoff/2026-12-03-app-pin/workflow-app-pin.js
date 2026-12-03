export const meta = {
  name: 'meet-conroy-app-pin',
  description: 'Meet Conroy: build the app PIN lock with Forgot PIN by email, verify it from three angles, fix, translate the new strings into 19 languages, final QA and preview build',
  phases: [
    { title: 'Build', detail: 'js/pin.js, PIN lock screen, Welcome PIN step, Account › Security › App PIN, Forgot PIN by email, spec + QA check' },
    { title: 'Verify', detail: 'three independent reviewers: lock bypass and security, flows end to end, look / accessibility / languages' },
    { title: 'Fix', detail: 'reproduce each finding, fix at the root, re-run the targeted QA' },
    { title: 'Translate', detail: 'freeze the string list, translate only the new strings into 19 languages' },
    { title: 'Final', detail: 'full QA, string + dictionary checks, screenshots, preview build' },
  ],
}

const APP = '/home/user/Claude-AI/apps/meet-conroy'
const SP = '/tmp/claude-0/-home-user-Claude-AI/3afce3c9-23e8-5837-96dd-a422a77520cb/scratchpad'
const WORK = SP + '/wfC'

const CONTEXT = `Context: Meet Conroy is an AI "business best friend" app for small-business owners in Jamaica (and beyond). The round-2 prototype is BUILT and passing QA in ${APP} (vanilla HTML/CSS/ES-module PWA, no build step, hash router, lazy views js/views/<id>.js + css/views/<id>.css; GOLD CIRCUIT look: metallic gold + blue-to-violet neural light on a dark ground the customer can recolour; Cinzel caps headlines, Manrope UI). It runs in 20 languages (js/i18n.js exact-match DOM translator + t(); dictionaries js/i18n/<code>.js; source list content/strings.en.json from tools/extract_strings.js), including Arabic right to left. Read docs/VIEW-CONTRACT.md (the shared-module contract) and docs/CHANGES-2026-12-03.md (this round's spec) before touching code.

THE NEW OWNER REQUEST (verbatim): "I know I mentioned giving the app some security sign in layers. In addition put a pin for when they are entering the app, if they forget that they could change it by clicking a forget pin option which will allow them to change the pin in their email."

The agreed design is in ${SP}/pin-spec.md (section 0.11). Read it in full; it is the source of truth. Summary: a 6-digit app PIN (no 111111 / 123456 / 654321 style PINs), set as its own step at the end of Welcome (not on the Skip / sample path, not when adding another business), asked every time the app opens and when coming back after the app was in the background longer than "Lock after" (Immediately · 1 minute default · 5 · 15 minutes). Lock screen: Conroy mark, "Welcome back.", business name, "Enter your PIN", six dots, big round gold-outline number pad, bottom row = Face ID/fingerprint key (only when device unlock from js/unlock.js is on) · 0 · delete-last-digit; checked as soon as the 6th digit is typed; wrong = shake (message only under reduced motion) + "That PIN doesn't match. {n} tries left."; waits 30 s after 5 wrong, 5 min after 10, 15 min after 15, after 20 only "Forgot PIN?" works; waits and counts survive a reload; nothing is ever erased by wrong tries. "Forgot PIN?" → sheet "Change your PIN by email. We'll send a code to s•••••@gmail.com." (account email, masked) → "Email me a code" → "Check your email": 6 code boxes (paste works), valid 15 minutes, single use, "Send it again" after 30 s, 5 wrong codes = must send a new one → "Choose a new PIN" → "Type it again" → "PIN changed. You're in." The preview cannot send email: after "Email me a code" show a clearly labelled "Preview inbox" card with the email as it would look (subject, the code, a "Change my PIN" button that jumps straight to choosing the new PIN) and the line "Preview: no email is sent. The real app emails this to you." If the prototype has no email for the person (their own new business), the PIN setup asks "Your email, for PIN resets". Account › Security › App PIN: on/off switch (turning off needs the current PIN), Change PIN (current PIN first, or Forgot PIN?), Lock after, Forgot PIN?. Face ID / fingerprint stays as it is and becomes the quick way past the same lock. Prototype storage: js/pin.js, PBKDF2-SHA-256 via WebCrypto (210,000 rounds, random 16-byte salt) in localStorage 'mc-pin' (never the PIN itself), reset code kept hashed with expiry; the PIN belongs to the account, not to a business (removing a business never touches it) and is never included in "Download all my data".

House rules that apply to every line you write:
- Never the word "free" (or "no cost") anywhere in the app, in any language.
- Removing a business always says "Remove business", never "delete". (The keypad key that erases a digit is labelled for screen readers "Delete last digit"; that is fine.)
- Conroy's line is exactly "I'm here for you".
- No waiting on taps: every press gives feedback at once (use the existing installPress / .is-pressed pattern and [data-press]); PBKDF2 may take ~100-300 ms, so show a calm "Checking…" state on the dots, never a frozen pad.
- Honest prototype notes: say plainly what the preview does not do (no real email; PIN checked on this device only, the real app checks it on the server).
- Do not change the 8% fee or the US$9 minimum price. Never use any real person's email; the sample account's email is whatever js/data.js already has.
- Every new visible string must be translatable: either a literal t('…') call or literal text in a template the extractor collects (follow how unlock.js / account.js do it). Placeholders like {n} {email} {time} go through t('…', {…}). Keep the digit keypad left-to-right in Arabic (dir="ltr" on the pad and the dots), like every phone.
- Do NOT git commit or push; the lead does that. Do not delete other people's work. Work only in ${APP} and your scratch folder under ${WORK}.`

const FINDINGS = {
  type: 'object',
  properties: {
    findings: { type: 'array', items: { type: 'object', properties: {
      id: { type: 'string' }, severity: { type: 'string', enum: ['must', 'should', 'nice'] },
      what: { type: 'string' }, evidence: { type: 'string' }, repro: { type: 'string' }, fix: { type: 'string' }, files: { type: 'array', items: { type: 'string' } },
    }, required: ['id', 'severity', 'what', 'evidence', 'fix'] } },
    checked_ok: { type: 'array', items: { type: 'string' } },
    notes: { type: 'string' },
  },
  required: ['findings', 'checked_ok'],
}

// ------------------------------------------------------------------ Build
phase('Build')
const build = await agent(`${CONTEXT}

YOUR JOB: build the whole App PIN feature, end to end, to the spec in ${SP}/pin-spec.md, and leave QA passing.

Read first: js/unlock.js (the current lock screen and Face ID passkey; showLock is called once at boot from js/app.js line ~57), js/app.js boot, js/views/welcome.js (step 3 "here", the Face ID row, "Let's go", addMode), js/views/account.js (security section ~line 568, the me/email profile ~line 180), js/ui.js (sheets, trapFocus, toast, announce, installPress), js/i18n.js (t, isRTL), js/business.js, js/data.js (sample account email), css for the lock (grep "lock__"), tools/qa.js (the 'unlock' check ~line 480 and the onboarding runs), tools/shot.js, tools/navbench.js, docs/VIEW-CONTRACT.md, docs/CHANGES-2026-12-03.md §0.9, §1 step 3, §2.

Build:
1. js/pin.js (new shared module, documented header like unlock.js): isSet(), set(pin), verify(pin) → {ok, left, waitUntil, blocked}, change, turnOff(currentPin), lockAfter get/set, state(), weak-PIN rule, the email for resets (account email or the one asked at setup), masked(email), reset: sendCode() → {sentAt, expiresAt, previewCode} (prototype keeps only a hash + expiry), checkCode(code), setAfterReset(newPin); session open flag + background timer (visibilitychange) so the lock comes back after "Lock after"; events (e.g. 'mc:pin'). Storage wrapped in try/catch: if localStorage is unavailable, the PIN cannot be switched on and the UI says so (never lock someone out).
2. The lock screen (in js/unlock.js or a new js/lock.js, your call; keep one lock that handles: PIN only, Face ID only (today's behaviour), and PIN + Face ID). Number pad as real buttons, physical keyboard digits + Backspace work, dots announce "{n} of 6 digits entered", Esc/back never get past it, app behind is inert and not visible, focus trapped, live countdown for waits, Forgot PIN flow inside the lock (sheet/panels on top of it), the Preview inbox card. Re-lock after background per Lock after. The Face ID key on the pad calls unlock() from js/unlock.js. Update the honest note: PIN and passkey are checked on this device only; the real app checks them on the server.
3. Welcome: a PIN step after step 3's promises / Face ID row, before landing on Home ("One more thing: your app PIN" → create → type it again → (email if none) → done). Not on Skip, not in addMode, not when a PIN already exists. Keep the existing step progress UI honest (the progress indicator must still make sense).
4. Account › Security: an "App PIN" block next to the Face ID row: switch (off needs current PIN; on runs create+confirm), Change PIN, Lock after (4 options), Forgot PIN?. Same visual language as the rest of Account.
5. CSS in the right files (components.css / base.css for the lock if that is where lock styles live, account.css, welcome.css). Works on every customer background colour (ground) and in Day theme, 320–1440 px, RTL, reduced motion.
6. Docs: insert the spec as "### 0.11 App PIN, and "Forgot PIN?" by email (owner, follow-up)" after §0.10 in docs/CHANGES-2026-12-03.md (adapt the prototype paragraph to what you actually built), update §0.9 (the "Use another way" card), §1 step 3 and §2 Security bullets; add pin.js to docs/VIEW-CONTRACT.md; mention it in README.md and content/app.json where unlock/security is listed.
7. tools/qa.js: a new 'pin' check (also in --r2) that drives: set a PIN in Welcome (have-a-business path), reload in a new session → lock shows, app inert; wrong PIN shows tries left; right PIN opens; 5 wrong → wait shown and persists across reload (you may shorten waits through a test hook only if the hook cannot be reached by a normal user, or fake the clock with page.clock); Forgot PIN → preview inbox → code → new PIN → in; Account turn off needs PIN; localStorage never holds the PIN digits. Update the existing onboarding runs, the 'unlock' check, tools/shot.js and tools/navbench.js so they still work with the new step (e.g. they may set up state directly). 
8. Run: node --check on changed JS; node tools/qa.js --only=welcome,account --strict and --r2=unlock,pin,onboarding,account,rtl,words (or the closest flags qa.js supports; read its header) until clean; take screenshots with tools/shot.js or Playwright of the lock (375 and 1440, en and ar), the Forgot PIN steps and Account › Security into ${WORK}/build-shots/ and LOOK at them; fix what looks wrong. Do NOT run extract_strings or touch js/i18n/*.js (translation is a later step).

Return a precise report: files changed, the API of pin.js, every new visible English string (exact list), what the QA runs printed (last lines), screenshot paths, and anything you could not do.`, { label: 'build:pin', phase: 'Build' })

// ------------------------------------------------------------------ Verify (three independent lenses)
phase('Verify')
const LENSES = [
  { key: 'security', prompt: `LENS: get past the lock, and break the PIN rules. You are an adversarial tester. Try everything a person with the phone in hand could do WITHOUT devtools: Esc, browser back/forward, changing the URL hash (#account, #conroy, #welcome), Tab/Shift-Tab out of the lock, clicking where app controls would be, opening the launch again, reloading at every step (mid-entry, during a wait, mid-Forgot-PIN, after a code was sent), opening the app in a second tab, rotating/resizing, visibility change and coming back (Lock after = Immediately / 1 min, use page.clock or emulate time), screen-reader-only paths (aria), Face ID cancel. Then check the rules: weak PINs refused; tries left count down correctly; waits 30 s / 5 min / 15 min / blocked-at-20 exactly as specified and persisted; reset code single use, expires after 15 min, 5 wrong codes forces a new one, "Send it again" only after 30 s; a reset clears waits; turning the PIN off needs the current PIN; Change PIN needs the current PIN; the PIN digits never appear in localStorage, sessionStorage, IndexedDB, console, the DOM after entry, or "Download all my data" (inspect the ZIP); removing a business (keep or delete everything) never touches the PIN; with storage blocked the person is never locked out. Also read js/pin.js and the lock code for logic bugs (timing, off-by-one, race when typing fast, double submits).` },
  { key: 'flows', prompt: `LENS: every flow end to end, as a real customer, at 375 px (and 1440 for the main ones), with Playwright. Welcome all three paths (I have a business / I want to start / I don't know) → PIN step → Home; Skip path asks for no PIN; Account › Add another business does NOT ask for a PIN again; the PIN step when the person has no email (asks for one) and when they do; Account › Security: switch on (create + confirm), off (needs PIN), Change PIN (right and wrong current PIN), Lock after options, Forgot PIN from Account; the lock with Face ID ON as well (use a CDP virtual authenticator like tools/qa.js does) — Face ID key works and PIN still works; Forgot PIN from the lock all the way through the Preview inbox and "Change my PIN" link; re-lock after background per Lock after; the existing features still work (run node tools/qa.js --only=welcome,home,account,conroy --strict and the round-2 unlock/onboarding/account checks). Also confirm the spec text in docs/CHANGES-2026-12-03.md §0.11 matches what the app actually does, word for word where it quotes the UI.` },
  { key: 'look', prompt: `LENS: look, feel, accessibility and languages. Screenshot (deviceScaleFactor 1, save under ${WORK}/verify-look/) and LOOK at: the lock screen, wrong-PIN state, wait countdown, Forgot PIN sheet, Check your email (code boxes), Preview inbox, choose new PIN, Welcome PIN step, Account › App PIN — at 320, 375 and 1440, Night and Day themes, two customer background colours (e.g. tools/shot.js --ground=210,0.6 and a light one), and with the app language set to Arabic (RTL: layout mirrors but the keypad and dots stay 1-2-3 left to right), Japanese and German (long words; note: the new strings are not translated yet, so judge layout/overflow and RTL, not wording). Check: it feels premium (GOLD CIRCUIT, not a generic keypad), keys are at least 64 px and evenly spaced, press feedback is instant on keys (touch and mouse), no layout shift when dots fill or messages appear, nothing clipped, contrast AA, reduced motion respected (no shake), focus visible, every key has an accessible name, the dots and messages are announced (aria-live), physical keyboard works, no console errors. Compare against the Face ID lock and Welcome so it is one design language.` },
]
const verdicts = await parallel(LENSES.map(l => () => agent(`${CONTEXT}

The App PIN was just built by another agent. Its report:
<build_report>
${typeof build === 'string' ? build : JSON.stringify(build)}
</build_report>

${l.prompt}

Rules: test the real app in Playwright (Chromium is pre-installed; require('playwright') works; serve the app the same way tools/qa.js does). Do NOT edit app code; you are a reviewer. Write scripts and screenshots under ${WORK}/verify-${l.key}/. Every finding needs evidence (what you did, what you saw, a screenshot or log path) and a concrete fix. List what you checked and found OK in checked_ok. Be exhaustive within your lens; do not report style opinions as "must".`, { label: `verify:${l.key}`, phase: 'Verify', schema: FINDINGS })))

const all = verdicts.filter(Boolean).flatMap((v, i) => (v.findings || []).map(f => ({ ...f, lens: LENSES[i].key })))
log(`Verify: ${all.length} findings (${all.filter(f => f.severity === 'must').length} must, ${all.filter(f => f.severity === 'should').length} should, ${all.filter(f => f.severity === 'nice').length} nice)`)

// ------------------------------------------------------------------ Fix
phase('Fix')
const fix = await agent(`${CONTEXT}

The App PIN is built. Three independent reviewers reported these findings (JSON):
<findings>
${JSON.stringify(all, null, 1)}
</findings>
Their OK lists: ${JSON.stringify(verdicts.filter(Boolean).map((v, i) => ({ lens: LENSES[i].key, ok: v.checked_ok, notes: v.notes })))}

YOUR JOB: for each finding, first reproduce it (reviewers can be wrong). Fix every real "must" and "should" at the root, and the "nice" ones that are cheap and safe. Keep the spec (${SP}/pin-spec.md and docs/CHANGES-2026-12-03.md §0.11) and the code in agreement: if a fix changes behaviour, update §0.11. Do not touch js/i18n/*.js. Then run node --check on changed files, node tools/qa.js --only=welcome,account --strict and the round-2 pin/unlock/onboarding/account/rtl/words checks until clean, and re-shoot the lock at 375 (en + ar) into ${WORK}/fix-shots/ and look at it.

Return: for each finding id → fixed / not reproducible (how you checked) / not fixed (why); files changed; the QA lines printed; the final exact list of new visible English strings this feature adds.`, { label: 'fix:pin', phase: 'Fix' })

// ------------------------------------------------------------------ Translate (freeze, then only the delta)
phase('Translate')
const freeze = await agent(`${CONTEXT}

The App PIN is built and fixed. Fix report:
<fix_report>
${typeof fix === 'string' ? fix : JSON.stringify(fix)}
</fix_report>

YOUR JOB: freeze the string list for translators.
1. Run node tools/extract_strings.js (read its header for flags; it crawls the app, takes a few minutes). It must pick up every new PIN / lock / Forgot PIN / Account App PIN string, including aria-labels, placeholders, the preview inbox email text, and t('…{n}…') templates. Diff the new content/strings.en.json against git (git diff content/strings.en.json) and compare with the fix report's list. If a visible PIN string is missing (e.g. built from a template literal the extractor cannot see), change the app code so it goes through t() with a placeholder, and re-run. Make sure no user data (emails, codes, business names) got into the list.
2. Confirm no "free" / "no cost" in the list (the tool and tools/qa.js have checks).
3. node tools/build_dict.js --all --check will now FAIL with "N missing" for every language: that is expected. Report N and the exact list of new strings.
4. Write the exact list of new strings (JSON array) to ${WORK}/new-strings.json.
Return: the count, the list, and anything you changed in app code.`, { label: 'freeze:strings', phase: 'Translate' })

const GROUPS = [
  { key: 'caribbean-romance', codes: ['jam', 'es', 'pt', 'ht', 'fr', 'it', 'nl'] },
  { key: 'europe-asia-africa', codes: ['de', 'tr', 'ru', 'ar', 'hi', 'sw', 'yo'] },
  { key: 'east-asia-pacific', codes: ['zh', 'ja', 'ko', 'vi', 'fil'] },
]
const translated = await parallel(GROUPS.map(g => () => agent(`${CONTEXT}

YOUR JOB: translate ONLY the strings added for the App PIN into these languages: ${g.codes.join(', ')}. The full list is in ${WORK}/new-strings.json (frozen by the previous step: ${typeof freeze === 'string' ? freeze.slice(0, 1500) : JSON.stringify(freeze).slice(0, 1500)}).

How (per language code): node tools/dict_chunks.js <code> ${WORK}/i18n  → it writes ${WORK}/i18n/<code>/chunks/NN.txt with only the strings the dictionary does not have yet. Translate each chunk line into ${WORK}/i18n/<code>/out/NN.txt, one "N|translation" line per input line (same N). Then node tools/dict_chunks.js <code> ${WORK}/i18n --build, which merges into js/i18n/<code>.js and runs the checker; repeat until it prints "[<code>] OK". Read the header of tools/dict_chunks.js first. If --build reports FAIL, the file may still have been written: fix and rebuild until OK.

Quality rules:
- Use the same register and terms as the existing dictionary for that language (open js/i18n/<code>.js and look up "Unlock with {label}", "Account", "Security", "Remove business", "Delete my account", "I'm here for you", "Welcome back." etc., and any glossary in ${SP}/wfB/i18n/<code>/ if present). Jamaican Patois (jam) is written the way people really text (e.g. "Yuh PIN"), not textbook spelling; ht, yo, sw, fil use simple everyday words.
- "PIN" stays "PIN" where that is the normal word on phones in that language (most), otherwise the everyday phone word (e.g. Japanese 暗証番号 or PINコード — pick what banking apps use). Be consistent within the language.
- "Forgot PIN?" is a link label: short. "Delete last digit" is the keypad key's spoken label: use the word for erasing a character, never the word used for "Remove business".
- Keep {placeholders}, [bracketed] text, brand words (Meet Conroy, Conroy, Face ID, Touch ID, Windows Hello) and the masked email pattern exactly. Never any word for "free"/"no cost".
- Short labels (keys, buttons, the dots line) should stay close to the English length; the lock must fit at 320 px.
After all your languages are OK, run node tools/build_dict.js --all --check and report your languages' lines. Do NOT edit js/i18n.js or app code. Return per language: OK line, the word chosen for PIN, and the translation of "Forgot PIN?" and "That PIN doesn't match. {n} tries left." (or the closest new key).`, { label: `translate:${g.key}`, phase: 'Translate' })))

// ------------------------------------------------------------------ Final
phase('Final')
const final = await agent(`${CONTEXT}

The App PIN is built, verified, fixed, and the new strings translated. Reports:
<build>${typeof build === 'string' ? build.slice(0, 6000) : JSON.stringify(build).slice(0, 6000)}</build>
<fix>${typeof fix === 'string' ? fix.slice(0, 6000) : JSON.stringify(fix).slice(0, 6000)}</fix>
<translate>${JSON.stringify(translated).slice(0, 6000)}</translate>

YOUR JOB: the release check. Fix at the root anything that fails, then re-run.
1. node tools/build_dict.js --all --check → every language "OK · N/N".
2. node tools/extract_strings.js --check → round-trip PASS and no change to the list (if it changes, translate the delta with tools/dict_chunks.js for all 19 codes and repeat 1).
3. The full node tools/qa.js (about 16 minutes; run it with a long timeout or in the background and wait for it) → "QA: no problems found". Report the speed lines (tab-to-tab medians).
4. A completeness critic pass against the owner's request and ${SP}/pin-spec.md: PIN on entering the app; Forgot PIN changes it through the email; works with Face ID / fingerprint; in every language; every item in the spec is either built or honestly listed as a prototype limit. Walk it once yourself in Playwright in Jamaican Patois (jam) and Arabic (ar) at 375 px and look at the screenshots: the PIN screens must be translated and laid out right.
5. Delivery screenshots at deviceScaleFactor 2, 390x844 (iPhone-size), saved to ${WORK}/deliver/ with these names: 01-lock-en.png (lock screen, empty), 02-lock-wrong-en.png (wrong PIN message), 03-forgot-en.png (Forgot PIN sheet), 04-inbox-en.png (Check your email + Preview inbox), 05-new-pin-en.png (choose a new PIN), 06-account-pin-en.png (Account › Security › App PIN), 07-welcome-pin-en.png (Welcome PIN step), 08-lock-jam.png, 09-lock-ar.png. Use the sample salon business where a business shows. Look at each one; re-shoot if anything is cut off or a sheet is mid-animation.
6. python3 tools/build_preview.py (prints the files map; it must succeed).
7. Make sure docs/CHANGES-2026-12-03.md §0.11, docs/VIEW-CONTRACT.md, README.md and content/app.json describe what was built.
Return: the QA final line + speed lines, the two check outputs, the preview build line, the screenshot paths, files changed in this step, and open issues / prototype limits (plain words).`, { label: 'final:release', phase: 'Final' })

return { build, verdicts: verdicts.map((v, i) => ({ lens: LENSES[i].key, ...(v || {}) })), fix, freeze, translated, final }
