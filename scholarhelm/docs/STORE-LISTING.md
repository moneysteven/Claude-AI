# Store listing: what to put where

Checkpoint 7, Monday 28 December 2026; updated at Checkpoint 8 the same day. For the App Store and Google Play listings. Nothing here is submitted yet.

**Checkpoint 8:** the full listing drafts (name, subtitle, description, keywords, category), the demo review sign-in, the age rating notes, the Apple "App Privacy" and Google "Data safety" drafts, the screenshots and the step-by-step upload guide are in `APP-STORES.md`. Screenshots are in `docs/store/`.

## Privacy Policy address

Both stores ask for a web address for the privacy policy that opens without signing in.

| What | Path | Notes |
|---|---|---|
| Static page for the stores | `/legal/privacy-policy.html` | A plain web page with no JavaScript (`app/public/legal/privacy-policy.html`). Use this one in the store listings. |
| The same page inside the app | `/privacy-policy` | Opens signed out too. Linked from the sign-in screens, Settings, Privacy and the Delete my account sheet. |

The full address is the hosted app's address followed by the path, for example `https://[Owner to fill in: hosted address]/legal/privacy-policy.html`. Some hosts also serve such a page without ".html" (as `/legal/privacy-policy`); check which address opens once the app is hosted. The static file sits in a `legal` folder so that it never takes the place of the app's own `/privacy-policy` page. There is no hosted address yet (`JANUARY-LAUNCH-CHECKLIST.md`, week 2).

Both pages carry the banner "Draft: awaiting attorney review" and placeholders such as "[Owner to fill in: support email]" until the attorney's text arrives. Replace the words in `app/src/legal/privacy-policy.json` only; the app page, the static file and the preview are all made from it. After changing it, run `UPDATE_PRIVACY_HTML=1 npx vitest run src/legal` in `app/` to rewrite the static file, then `python3 scripts/build-polished-demo.py` for the preview.

## Account deletion (Apple's rule, and Google Play's)

- In the app: Settings, Delete my account, for every role. The account is deleted at once; nobody needs to email anyone.
- Google Play also asks for a web address where people can ask for deletion without the app. Use the Privacy Policy address above: its "Deleting your account" section explains the in-app steps and the contact. [Owner to fill in: support email, so that section has a real contact]

## Still for the owner

- [ ] Support email address (shown in the stores and in the policy).
- [ ] The attorney's privacy policy text, effective date, and anything they want on the store's privacy questions.
- [ ] The hosted address, then check that `/legal/privacy-policy.html` opens on a phone with no sign-in.
- [x] Apple's "App Privacy" answers and Google's "Data safety" form: drafted at Checkpoint 8 from the facts in this repository (`APP-STORES.md`, "Privacy answers").
- [ ] The attorney checks those drafts, the age rating answers and Google's target audience (students under 13).
- [ ] A 1024 x 1024 original of the logo for the App Store icon (the current one is stretched from 384 px).
