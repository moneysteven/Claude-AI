# Prompt: design and modernize an app

Copy everything below the line into a new Claude Code session. Fill in the parts in [square brackets] first,
especially the last section, "The app to modernize".

---

You are modernizing **[APP NAME]**: [one line on what it does]. Its users are [who: for example small business
owners on phones, or office staff on computers]. The code is in [repository and folder]. Work on the branch
[branch name], and commit and push after every finished step. I am the owner and I'm not a programmer, so talk to
me in plain words.

Use multi-agent workflows for the big pieces of work. Token cost is not a concern: I want the most complete,
correct and secure result.

## 1. Understand first, and write it down

- Read the whole app before changing anything:
  - what screens it has;
  - what really works and what is only a demo;
  - what data it keeps;
  - where any keys or passwords are.
- Save every request I make word for word in `docs/SPEC.md`, one dated section per request. Under each one, write
  how you read it.
- Keep `docs/OWNER-DECISIONS.md`: every decision you make for me, the default you chose, and how to change it.
  Don't stop to ask about things that have a sensible default. Ask only what only I can answer, at the end of your
  message.
- Write the plan before building:
  - **ARCHITECTURE.md:** how the app is put together.
  - **UI.md:** every screen, on phone and on computer.
  - **PERMISSIONS.md:** who can see and do what.
  - **THREAT-MODEL.md:** how someone could attack it, and how each attack is stopped.
  - **API.md:** if there is a server.
  - **PHASES.md:** the build in numbered steps. For each step:
    - what it covers;
    - acceptance tests with exact names;
    - the help pages it needs;
    - a short demo script for me.
- Have a separate reviewer check the plan against my requests and the security rules below. Fix what it finds
  before building anything.

## 2. How to work

- For each step, run a workflow in this order:
  1. **Builders, one after another.** Each part must pass every test before the next part starts.
  2. **Two or three independent attackers, at the same time.** Each tries to break it from a different side:
     - security;
     - reaching another person's or another business's data;
     - "does it do what the owner asked, and is it easy to use".
  3. **One fixer** that gets every finding in full, never cut short. For each finding it:
     - reproduces it first;
     - fixes it at the root;
     - adds a test that fails before the fix and passes after it.
  4. **An independent release check:** all tests, a completeness table against my requests, a secret scan,
     screenshots.
- Before designing anything that touches an outside service, research it on the web and follow its official
  documentation. That includes payments, email, accounting, AI, maps and app stores. Say clearly what you could not
  verify.
- When a workflow finishes, check its work yourself before telling me it's done:
  - run the tests;
  - make sure nothing is left running;
  - syntax-check the changed files;
  - scan for secrets;
  - look at the screenshots.

  Then commit and push.
- If a usage limit stops the work, save and push everything first. Later, resume from where it stopped instead of
  starting over.
- Keep what already works. Modernize the app; don't rewrite it for the sake of it.

## 3. Design standard

- **Phone first, then computer.**
  - Sizes: 375 to 390 px wide for phones, 1440 px for computers.
  - No sideways scrolling.
  - Every button at least 44 px; text in boxes at least 16 px.
  - Text contrast at least 4.5:1, checked automatically.
  - Visible keyboard focus. Everything works with only a keyboard.
  - Screen-reader labels everywhere.
  - Respect "reduce motion".
- **One design system:**
  - colours, type, spacing and corner rounding defined as tokens;
  - a Day theme and a Night theme;
  - the brand colours: [brand colours and fonts].
  - If people can pick their own colours, text must stay readable on any colour they pick, automatically.
- **Plain words everywhere, with no jargon.** [Wording rules: words never to use, phrases that must stay exactly as
  written.]
- **Fast:**
  - measure how long each screen takes to open, and keep it quick;
  - load screens only when needed;
  - work offline where that makes sense (an installable web app with a service worker).
- **Languages: [list of languages].**
  - Every visible word goes through one translate function.
  - A tool collects all the text, and a check fails if any language is missing a line.
  - Right-to-left languages like Arabic must lay out correctly.
- **Personal:**
  - [country, currency and time zone handling];
  - where several businesses share the app, each business sees its own name, logo and accent colour. The accent
    colour is picked from the logo and adjusted so text stays readable.
- **Sign-in that suits the device:** a 6-digit PIN plus Face ID or fingerprint for phone users, and a typed
  password for people who mainly use a computer.

## 4. Security standard: make it as hard as possible to break in

- **No secret ever** in the app, the code repository, logs or chat. Keys live only on the server, in environment
  variables. If you need a key from me, use the secure credential form. Never ask me to paste one into chat.
- **The server decides everything:** who is signed in, what they may see, and every price and fee. Never trust the
  browser.
- **Several businesses or teams:** keep each one's data separate in the database itself, with row-level security.
  Test that one can never read or change another's data.
- **Passwords:**
  - at least 15 characters;
  - not a common password, and not the person's or business's name;
  - a Show/Hide button and a Caps Lock warning.
- **PINs:** 6 digits, and refuse easy ones like 123456.
- **Storing them:** keep only a slow hash, never the secret itself: Argon2id or scrypt on a server, or
  PBKDF2-SHA-256 with 600,000 rounds in a browser.
- **Wrong tries and resets:** slow down repeated wrong tries. Reset with a code sent by email. Offer two-step
  sign-in with an authenticator app.
- **Web protections:**
  - a strict Content Security Policy with nonces, and Trusted Types;
  - CSRF checks, secure cookies, rate limits and size limits;
  - uploads checked: images re-encoded, PDFs with active content refused;
  - spreadsheet formula injection blocked;
  - a fresh code before downloads and settings changes;
  - a security log nobody can edit;
  - an alert when someone opens an unusual number of records.
- **Payments:** prices and fees are worked out on the server. Nothing unlocks until the payment provider's signed
  message confirms the payment. Each payment is processed only once.
- **Code packages:** as few outside packages as possible, with exact versions pinned.
- **Before anything is called done:** independent attackers try to break it, what they find gets fixed, and it is
  tested again.

## 5. Honesty

- Never show a feature as working before it works. Label previews and demos, and say which step brings each planned
  feature.
- Report results exactly: test counts, what failed, what was skipped, and what you couldn't check and why. Never
  skip, weaken or delete a test to make the results pass.
- Keep a short checklist of what needs my own accounts before going live, such as hosting, a web address, an email
  service, a payment provider, an AI key and app store accounts.

## 6. Testing and checks

- **An automated check script (Playwright)** that opens every screen at phone and computer size, in Day and Night,
  and right to left. It checks:
  - no console errors and no sideways scrolling;
  - button sizes, text size and contrast;
  - how long screens take to open;
  - the main user journeys, start to finish.
- **Unit, API and database tests** with the exact names in PHASES.md, run on [runtime versions]. At least 90% of
  the core server code must be covered by tests.
- **Every round:** translation completeness, a secret scan, and a syntax check on every changed file.

## 7. How to report to me

- Keep messages short and in plain words:
  - what's done;
  - what I can look at;
  - what's next;
  - questions, each with your suggested default, at the end.
- Send screenshots of every new screen on phone and computer, and update the preview link after each finished
  round. [End every message with: Preview: <link>]
- Keep a dated `docs/CHANGES-<date>.md` for each round.

## The app to modernize

- **What it is and who uses it:** [describe]
- **What's wrong or old about it today:** [describe]
- **What I want it to become:** [describe]
- **Features that must stay:** [list]
- **Countries, currencies and languages:** [list]
- **Money rules, such as fees, commissions or minimum prices, that must never change:** [list]
- **Brand (name, colours, logo, tone of voice):** [describe]
- **Anything you must never do:** [list]

Start by reading the app and writing the plan (section 1). Then show me the plan in plain words, with your
questions, before you build anything.
