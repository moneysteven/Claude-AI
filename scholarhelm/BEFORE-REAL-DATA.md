# BEFORE REAL DATA

ScholarHelm JA must not hold any real student, parent, teacher or school data until **every** box below is ticked, with a name, a date and evidence. Until then it runs on fake demo data only and shows a "Demo data - not real" banner on every screen.

The app enforces this. The production switch (`app_settings.live_mode`) can only be turned on when all seven checks in the `go_live_checks` table are confirmed and no demo school or demo account remains. The database refuses otherwise; this is tested in `supabase/checks/stage2_schema_checks.sql`, checks 17 and 18 (run them with `scripts/test-db.sh`). Only the owner turns it on, by hand. No developer and no AI assistant may turn it on.

- [ ] Attorney has reviewed the privacy notice, consent forms, terms and data processing agreement.
- [ ] Attorney has confirmed Data Protection Act requirements, including registration, the data protection officer, breach notification and where the data may be stored.
- [ ] Security review done and all Critical and High issues fixed.
- [ ] Cross-role access tests pass.
- [ ] Backups and restore tested.
- [ ] Demo logins removed from production.
- [ ] Pilot school has signed the agreement and parents have given consent.

| Check | Confirmed by | Date | Evidence (document, report or test run) |
|---|---|---|---|
| Attorney: documents | | | |
| Attorney: Data Protection Act requirements | | | |
| Security review | | | |
| Cross-role access tests | | | |
| Backups and restore | | | |
| Demo logins removed | | | |
| Pilot agreement and consent | | | |

**App store review (Checkpoint 8):** Apple and Google review the iPhone and Android apps with a demo sign-in (`docs/APP-STORES.md`, "App Review"). Removing the demo logins for live mode also removes that sign-in, and Apple reviews every update. Decide how reviewers will sign in after go-live (for example a separate review project) before the first update after live mode is on. Never give a reviewer a real person's account.

**Helm AI, the school assistant (29 December 2026; called "@Helm" until Stage 3):** stays off for every real school until the owner records the attorney's approval in `private.helm_launch` (`docs/HELM-SETUP.md`, step 5). Before that, the attorney also decides how long the @Helm question log is kept and whether the asker's name belongs in the school admin's view (decision 304), and any real AI service must be a paid plan that does not train on the data (decision 306).

ScholarHelm JA is designed to support compliance with Jamaica's Data Protection Act, 2020, pending attorney review. It is not "compliant" or "certified" until the attorney says what is required and it has been done.

## How the owner records each check and switches live mode on

Only the owner does this, by hand, in Supabase **SQL Editor > New query**, and only once every box above is ticked with evidence.

1. Record each check, one at a time. Write your own name, and where the evidence is kept, for example "Attorney letter of [date], filed in [place]":
   ```sql
   update public.go_live_checks
      set confirmed_at = now(), confirmed_by = '[your name]', evidence = '[where the evidence is]'
    where key = 'attorney_documents';
   ```
   Repeat with each of these keys in turn:
   - `attorney_dpa_requirements`
   - `security_review`
   - `cross_role_tests`
   - `backup_restore`
   - `demo_logins_removed`
   - `pilot_agreement_consent`
2. Check that nothing is missing. This must return no rows:
   ```sql
   select key, label from public.go_live_checks where confirmed_at is null;
   ```
3. Switch live mode on:
   ```sql
   update public.app_settings set live_mode = true, live_mode_changed_by = '[your name]' where id;
   ```
   The database refuses if any check is missing, or if a demo school or demo account is still there. The refusal says which.

To switch live mode off again, run the same line with `false`.
