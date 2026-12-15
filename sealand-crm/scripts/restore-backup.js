#!/usr/bin/env node
// Puts a full backup (downloaded by an owner under Settings → Backup) back
// into the data folder, for example when moving the CRM to a new server.
//
// Stop the CRM first: it keeps the data in memory and would write over the
// restored files. Then:
//
//   node scripts/restore-backup.js path/to/sealand-crm-backup.zip
//
// On a data folder that already has data, add --replace. The current files
// are moved into a folder named _before-restore-<date> inside the data
// folder, not deleted. Then start the CRM again.

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { readZip } = require("../lib/backup");

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const replace = args.includes("--replace");
const DATA_DIR = path.resolve(__dirname, "..", process.env.DATA_DIR || "data");

if (!file) {
  console.error("Usage: node scripts/restore-backup.js <backup.zip> [--replace]");
  process.exit(1);
}

let files;
try {
  files = readZip(fs.readFileSync(file));
} catch (err) {
  console.error(`Couldn't read ${file}: ${err.message}`);
  process.exit(1);
}
if (!files.some((f) => f.name === "users.json")) {
  console.error("That file doesn't look like a CRM backup (it has no users.json). Nothing was changed.");
  process.exit(1);
}

fs.mkdirSync(DATA_DIR, { recursive: true });
const existing = fs.readdirSync(DATA_DIR).filter((n) => !n.startsWith("_"));
if (existing.length) {
  if (!replace) {
    console.error(`${DATA_DIR} already has data (${existing.length} files or folders). Nothing was changed.`);
    console.error("To replace it, run again with --replace; the current data is kept in a _before-restore folder.");
    process.exit(1);
  }
  const keep = path.join(DATA_DIR, `_before-restore-${new Date().toISOString().replace(/[:.]/g, "-")}`);
  fs.mkdirSync(keep);
  for (const n of existing) fs.renameSync(path.join(DATA_DIR, n), path.join(keep, n));
  console.log(`Current data moved to ${keep}`);
}

for (const f of files) {
  const target = path.join(DATA_DIR, f.name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, f.data);
}
console.log(`Restored ${files.length} files into ${DATA_DIR}. Start the CRM again.`);
