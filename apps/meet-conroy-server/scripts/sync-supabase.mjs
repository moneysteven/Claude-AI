#!/usr/bin/env node
// Copies the server code into adapters/supabase/functions/_shared/mc so the Supabase CLI can bundle it with
// the two Edge Functions. Run before every `supabase functions deploy`. The copy is git-ignored.
//
//   npm run supabase:sync

import { cpSync, rmSync, mkdirSync, copyFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const target = join(root, "adapters", "supabase", "functions", "_shared", "mc");

rmSync(target, { recursive: true, force: true });
mkdirSync(join(target, "adapters"), { recursive: true });
cpSync(join(root, "src"), join(target, "src"), { recursive: true });
for (const f of ["bootstrap.js", "store-supabase.js", "files-supabase.js", "store-memory.js", "files-memory.js"]) {
  copyFileSync(join(root, "adapters", f), join(target, "adapters", f));
}
const count = (d) => readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(join(d, e.name)) : 1), 0);
console.log(`Copied ${count(target)} files to adapters/supabase/functions/_shared/mc`);
