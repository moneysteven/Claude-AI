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

ScholarHelm JA is designed to support compliance with Jamaica's Data Protection Act, 2020, pending attorney review. It is not "compliant" or "certified" until the attorney says what is required and it has been done.
