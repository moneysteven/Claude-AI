# Sign in with Google, Apple or email for everyone (Sunday 27 December 2026)

The owner's words: "Up, everyone should have an option that says sign in with Gmail or email, as how every app would have different sign-in options. And please remove to sign up with student ID and all of that."

Every change is in both the real app and the preview, unless it says otherwise. Decisions 213 to 221 in `OWNER-DECISIONS.md`.

## What everyone sees now

- Pick your role on "Who are you?" (Parent, Student, Teacher or School admin). The next screen is the same for all four:
  - **Continue with Apple**
  - **Continue with Google**
  - **Email and password**, with "Forgot your password?" (the reset link by email) and "Set up your account" (for a set-up code)
- Face ID or fingerprint quick sign-in is still there for people who turned it on.
- Apple stays because Apple's App Store asks for "Sign in with Apple" in any iPhone app that offers Google sign-in.

## What was removed

- Signing in with a school code and student number.
- The student PIN sign-in, the "First time? Sign up with your school ID" screens in the preview, and the "Which school do you go to?" picker on the student sign-in.
- The student number is **still** on report cards, fees, SBAs and exports. It is just no longer a way to sign in.
- The PIN that opens the app on your own phone (in Settings, for everyone) is a different thing and was kept.

## Only people the school has added can get in

- Accounts are still made by the school only.
- Google or Apple only work for an email the school has already put on an account. Anyone else sees: "This Google account isn't linked to a school account yet. Ask your school to add this email." The server refuses them too; no new account is made.
- A student who was set up the old way (with the student number) cannot sign in any more and is told to ask the school to add their email.

## For the school admin

- **People, then "Add a student"**: first name, last name, student number (for school records), class, and "Sign-in email (optional)". With an email, the student gets a set-up code to print, send by WhatsApp or email. Without one, the student is put on the school list and People shows **"No sign-in email yet"** with an **"Add email"** button for later.
- **Import from a spreadsheet**: students now have an optional Email column. Students with no email are listed as "No sign-in email yet".
- A parent's Gmail can be used for a younger pupil.

## For the owner to do or decide

- **Google keys**: create a free Google Cloud sign-in client and add it in Supabase (Authentication, Providers, Google). Until then the Google button shows but opens the email form with a message.
- **Apple keys**: need a paid Apple Developer account, then the keys in Supabase.
- **Pupils under 13** (decision 220): for now a parent's Gmail, or the pupil uses the parent's account. Please confirm, and check with the attorney.
- **Hosted app**: add `https://<your app address>/sign-in` to the allowed return addresses in Supabase (Authentication, URL configuration) so Google and Apple can come back to the sign-in page.

## Checked

- Type checks, unit tests, the text, colour and syntax checks.
- Database tests (a new file checks that the student-number sign-in is gone, that Google or Apple with an unknown email is refused, and that students sign in by email), the function tests and the API tests.
- Browser tests on a phone-sized screen for all four roles, Day and Night: Apple, Google and email showing, no student number or PIN sign-in words, no sideways scrolling, no errors.
- Pictures (390 by 844, Day and Night) in `design/signin-dec27/`.
