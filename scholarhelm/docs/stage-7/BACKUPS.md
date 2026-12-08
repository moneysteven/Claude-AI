# Backups and restore

"Backups and restore tested" is one of the boxes in `BEFORE-REAL-DATA.md`. This page describes the free way to make backups, the drill that proves they can be restored, and what you still need to decide.

## What the free plan gives you

As far as I know, the Supabase **Free** plan has no backups you can download or restore yourself. The paid **Pro** plan has daily backups. GUESS: check https://supabase.com/pricing.

So for the pilot, you make the backups yourself, for free, with the scripts below. Once you move to a paid plan, which is needed before rollout beyond the pilot schools, keep these as a second copy.

## Make a backup (on your own computer)

You need:
- Node.js;
- Docker Desktop, running (free for personal and small-business use; GUESS: check Docker's terms);
- the project linked once with `npx supabase link` (see `docs/stage-3/SET-UP-YOUR-SUPABASE-PROJECT.md`, step 2).

From the `scholarhelm` folder:

```bash
./scripts/backup.sh
```

1. It asks for the database password. Type it there; it is not shown or saved.
2. It asks twice for a **passphrase**, which locks the backup file. Make a new long one and keep it in your password manager. Without it, nobody can open the backup, including you.
3. It saves `backups/scholarhelm-<date>.tar.gz.enc`. The file is encrypted with AES-256 (openssl, with a 600,000-round passphrase stretch).
4. Copy the file to a second place you control, for example an encrypted USB drive.
   - Don't email it, and don't put it in a shared folder.
   - The `backups/` folder is excluded from git, so it can never be committed by mistake.
   - Attorney to confirm where backups may be kept, and for how long.

What a backup contains:
- every table: school records, accounts and their password hashes, the audit log;
- the database structure;
- a note of which version of the app made it.

What it does **not** contain:
- **Stored files.** Absence-note photos are switched off, so for now there are none.
- **Dashboard settings:** sign-in settings, URL settings, Edge Function secrets. Write these down in your own notes after setting them up (`DEPLOY.md` lists them).

**How often:** [Owner to fill in]. GUESS: weekly while there is demo data only; daily once real data is allowed. Keep [Owner to fill in: how many] copies, and delete older ones. Attorney to confirm how long backups may be kept.

## Restore a backup

Restore only into a **new, empty** project. The script refuses to touch a database that already holds any school, so it can't overwrite live data by mistake.

1. Create a new free project, and set it up with `npx supabase db push` (`DEPLOY.md`, step 1). Don't load the demo.
2. In the new project, click **Connect** and copy the **Session pooler** connection string. It contains the database password, so use it only in your own terminal.
3. From the `scholarhelm` folder:
   ```bash
   ./scripts/restore.sh backups/scholarhelm-<date>.tar.gz.enc "<connection string>"
   ```
   It asks for the passphrase. Everything loads in one go: if anything fails, nothing is changed.
4. **After a restore:**
   - redo `DEPLOY.md` steps 1.1 and 3 in the new project (the dashboard settings);
   - point the website at the new project (Cloudflare > your project > **Settings > Environment variables**, change the two values, then **Deployments > Retry deployment**);
   - run `node scripts/check-deployment.mjs <your address>`.

## The drill: tested here (local copy, demo data)

`./scripts/backup-restore-drill.sh` runs the whole cycle on the local copy:

1. It counts every row in 106 tables (2,754 rows with the demo school).
2. It makes an encrypted backup with `backup.sh`, and checks that the file cannot be read without the passphrase.
3. It wipes the database back to empty tables.
4. It restores with `restore.sh`.
5. It counts again. Every one of the 106 tables matched.
6. A demo parent signed in with their old password.
7. The full test suites passed on the restored copy: 539 database tests and 34 API tests.

Also tested:
- a restore onto a database that already has a school is refused;
- a wrong passphrase is refused.

The first runs found two problems, both fixed in `restore.sh`:
- a new project already has a few starting rows (settings and limits) that clashed with the backup;
- two of Supabase's own storage tables can't be written to.

**Not yet tested:** a backup of a **hosted** project restored into a **new hosted** project. Do that once, with demo data, before ticking the box in `BEFORE-REAL-DATA.md`. Write down the date, how long it took, and who did it.
