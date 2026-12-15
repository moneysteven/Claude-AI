#!/usr/bin/env node
// Saves a full backup of the data folder (the same .zip owners download
// under Settings) into a backups folder, and keeps only the newest ones.
// The server setup script runs this every night.
//
//   node scripts/backup-now.js [folder] [--keep 30]
//
// The folder defaults to BACKUP_DIR, or "backups" next to the app.

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { writeZip } = require("../lib/backup");

const args = process.argv.slice(2);
const keepAt = args.indexOf("--keep");
const keep = keepAt >= 0 ? Number(args[keepAt + 1]) : 30;
const folderArg = args.find((a, i) => !a.startsWith("--") && i !== keepAt + 1);
const APP_DIR = path.resolve(__dirname, "..");
const DATA_DIR = path.resolve(APP_DIR, process.env.DATA_DIR || "data");
const OUT_DIR = path.resolve(APP_DIR, folderArg || process.env.BACKUP_DIR || "backups");
const PREFIX = "sealand-crm-backup-";

if (!Number.isInteger(keep) || keep < 1) {
  console.error("--keep needs a whole number, 1 or more.");
  process.exit(1);
}
if (!fs.existsSync(path.join(DATA_DIR, "users.json"))) {
  console.error(`No CRM data found in ${DATA_DIR}. Set DATA_DIR to the CRM's data folder.`);
  process.exit(1);
}
if (OUT_DIR === DATA_DIR || OUT_DIR.startsWith(DATA_DIR + path.sep)) {
  console.error("Keep backups outside the data folder.");
  process.exit(1);
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true, mode: 0o700 });
  // Server time to the second, e.g. sealand-crm-backup-2026-12-15-073000.zip
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  const file = path.join(OUT_DIR, `${PREFIX}${stamp}.zip`);
  const tmp = `${file}.tmp`;
  const out = fs.createWriteStream(tmp, { mode: 0o600 });
  const done = new Promise((resolve, reject) => {
    out.on("finish", resolve);
    out.on("error", reject);
  });
  await writeZip(DATA_DIR, out);
  out.end();
  await done;
  fs.renameSync(tmp, file);
  const size = fs.statSync(file).size;
  console.log(`Saved ${file} (${Math.max(1, Math.round(size / 1024))} KB).`);

  const old = fs
    .readdirSync(OUT_DIR)
    .filter((n) => n.startsWith(PREFIX) && n.endsWith(".zip"))
    .sort()
    .reverse()
    .slice(keep);
  for (const n of old) fs.unlinkSync(path.join(OUT_DIR, n));
  if (old.length) console.log(`Removed ${old.length} older backup${old.length === 1 ? "" : "s"}; keeping the newest ${keep}.`);
})().catch((err) => {
  console.error(`Backup failed: ${err.message}`);
  process.exit(1);
});
