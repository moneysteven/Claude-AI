# App PIN: where the work stopped (3 Dec 2026, paused by the owner until usage resets)

## Done and live
- Round 2 is committed and published: 20 languages (3,279 strings each, `node tools/build_dict.js --all --check` OK),
  PDFs in every script, the audit fixes, and a clean full QA. Preview version 2:
  https://claude.ai/artifact/PyiFfbiHV38p5k7jnwJ73s
- The live preview does **not** have the PIN yet.

## App PIN: built, reviewed, fixes half applied (this commit is work in progress)
- Owner request: a PIN when entering the app, plus "Forgot PIN?" that changes the PIN through their email.
- Spec: `pin-spec.md` here. A version adapted to the build is already in `docs/CHANGES-2026-12-03.md` §0.11.
- Built (see `build-report.md`):
  - `js/pin.js`: PBKDF2 hash, tries and waits, email reset code.
  - `js/lock.js`: the PIN pad lock, Forgot PIN, Preview inbox.
  - The Welcome PIN step and Account › Security › App PIN.
  - The `tools/qa.js` "app PIN" check, and docs updates.
- Three independent reviews found 30 issues (`verify-findings.json`): 6 must, 13 should, 11 nice.
  - Must:
    - SEC-1: a deep link opens a dialog behind the lock.
    - F1 / L2: "Skip" on the PIN step drops the new business.
    - F2 / L10: the Welcome pad sits under the back bar on short phones.
    - L1 / L3: contrast of the red error text and of the "Preview inbox" tag in Day theme.
  - The fix agent was part way through these when it was stopped. Some fixes may already be in the files; some are not.
- The last QA run during the fixes: everything passed except tab-to-tab speed at 1440 px (median 170 ms against a
  target under 120 ms). That run happened while other agents were using the machine; re-measure before treating it
  as real.

## Next steps
1. Re-run the Fix phase against `verify-findings.json`: reproduce each finding first, fix it at the root, and keep
   §0.11 matching the code.
2. Freeze the strings: `node tools/extract_strings.js`, then write the new strings to a list.
3. Translate only the new strings into the 19 languages: `node tools/dict_chunks.js <code> <workDir>`, then `--build`.
4. Final checks:
   - the full `node tools/qa.js`;
   - `extract_strings --check`;
   - `build_dict --all --check`;
   - delivery screenshots (lock, wrong PIN, Forgot PIN, inbox, new PIN, Account, Welcome, jam, ar);
   - `python3 tools/build_preview.py`.
5. Commit and push, republish to the same artifact URL, and update the item 142 paste
   (`paste-to-claude-2026-12-02b-item-142.md` here already has the PIN bullet).

`workflow-app-pin.js` is the workflow that ran. It can be re-run with the Build and Verify stages replaced by these
saved reports.

## Owner questions still open
- The cut-off message ("…and also when rem…").
- Whop's processing fee and payout schedule.
- How long chats are kept.
- Keep or remove "Made with Meet Conroy".
- The chat lede "Ask in plain words or Patois".
- PIN length (6 digits, or 4?) and whether the PIN can be switched off.
- Owner files: a transparent logo, the Privacy Notice link, and the two videos.
