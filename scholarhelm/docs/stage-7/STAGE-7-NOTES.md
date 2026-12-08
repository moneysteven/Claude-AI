# Stage 7 notes: going online for free

Demo data only. Nothing here has been put online by me: each step that needs your accounts is written out in `DEPLOY.md`, with exact button names, for you to do.

## What was built (tested here)

| Piece | File | Tested |
|---|---|---|
| Automatic checks on every push (free GitHub Actions) | `.github/workflows/scholarhelm.yml` | The same steps were run here on a clean copy and all passed. GitHub runs them for the first time when this is pushed. |
| Deployment checker, run from the outside | `scripts/check-deployment.mjs` | 23 of 23 against Cloudflare's own local runner. A broken copy failed 5 checks, as it should. |
| Encrypted backup | `scripts/backup.sh` | Yes, in the drill. |
| Restore into a new empty project | `scripts/restore.sh` | Yes. It refuses a database that already has a school, and refuses a wrong passphrase. |
| Backup and restore drill | `scripts/backup-restore-drill.sh` | 106 tables restored with identical row counts. An old password still works. 539 database and 34 API tests passed on the restored copy. |
| Lost authenticator phone, owner's steps | `ROLLOUT-PLAN.md` | Locally, in a rollback. |
| Going live, owner's steps | `BEFORE-REAL-DATA.md` | The database guard is tested (schema checks 17 and 18). Not switched on. |

## Documents
- `DEPLOY.md`: Supabase, Cloudflare Pages, the website address in Supabase, the outside check, and a first sign-in per role.
- `BACKUPS.md`: making, keeping and restoring backups, and the drill.
- `LAUNCH-CHECKLIST.md`: demo online, the real-data gate, switching live mode on, the first week, more schools.
- `ROLLOUT-PLAN.md`: phases 0 to 4, one school at a time, and support.

## Problems found and fixed while testing
- The first restore failed, because a new project already has a few starting rows (settings and limits). The restore now empties only those tables first, all inside one transaction.
- Two of Supabase's own internal storage tables cannot be written to. The restore now leaves out tables that are empty in the backup.
- The lost-phone steps first used an audit action name the database does not allow. They also forgot two things: remembered driver phones, and the lost phone's own signed-in session. All three are fixed and tested.

## Not done, and why
- **Putting it online:** this needs your Supabase and Cloudflare accounts. Follow `DEPLOY.md`.
- **A hosted backup and restore:** this needs the hosted project. It must be done once before the "Backups and restore" box is ticked.
- **Dependabot alerts:** switching them on needs you, in GitHub's settings.
- **Live mode:** stays off. Only you can switch it on, after the gate.
