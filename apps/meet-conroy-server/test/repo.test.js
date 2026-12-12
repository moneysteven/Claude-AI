// Repository hygiene for the owner's bar ("Hide all API etc."): no key-shaped strings anywhere in this folder or
// in the app, no runtime dependencies, names-only .env.example, no invisible characters, and never the word the
// owner bans from the product.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const appDir = join(root, "..", "meet-conroy");

function walk(dir, skip = new Set(["node_modules", ".git", "_shared"])) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, skip));
    else if (statSync(p).size < 5_000_000) out.push(p);
  }
  return out;
}

const TEXT = /\.(js|mjs|cjs|ts|json|sql|md|toml|html|css|txt|example|yml|yaml)$|(^|\/)\.(gitignore|env\.example)$/;
// Files that usually hold secrets. One that git would NOT ignore is scanned too: it could be committed.
const ENV_LIKE = /(^|\/)(\.env(\..+)?|[^/]+\.env|\.envrc|\.dev\.vars(\..+)?)$/;
function gitIgnored(f) {
  const r = spawnSync("git", ["check-ignore", "-q", f], { cwd: dirname(f) });
  return r.status === 0;
}

// Real-looking credentials. Test fakes are built at runtime or are obviously fake ("test_key_not_real").
const KEY_PATTERNS = [
  [/\bapik_[A-Za-z0-9]{16,}/, "Whop API key"],
  [/\bws_[A-Za-z0-9]{24,}\b/, "Whop webhook secret"],
  [/\bwhsec_[A-Za-z0-9+/=]{20,}/, "webhook secret"],
  [/\bsb_secret_[A-Za-z0-9_-]{20,}/, "Supabase secret key"],
  [/\bsk_(live|test)_[A-Za-z0-9]{16,}/, "secret key"],
  [/\beyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/, "JWT"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "private key"],
];

test("repo.no_secrets: no key-shaped strings in the server folder or the app folder", () => {
  const files = [...walk(root), ...(existsSync(appDir) ? walk(appDir) : [])]
    .filter((f) => TEXT.test(f) || (ENV_LIKE.test(f) && !f.endsWith(".env.example") && !gitIgnored(f)));
  assert.ok(files.length > 30);
  const hits = [];
  for (const f of files) {
    const text = readFileSync(f, "utf8");
    for (const [re, label] of KEY_PATTERNS) if (re.test(text)) hits.push(`${relative(join(root, ".."), f)}: ${label}`);
  }
  assert.deepEqual(hits, []);
});

test("repo.no_dependencies: package.json has no runtime or dev dependencies and pins Node 20+", () => {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  assert.equal(pkg.type, "module");
  assert.equal(pkg.private, true);
  assert.equal(pkg.scripts.test, "node --test");
  assert.match(pkg.engines.node, />=\s*20/);
  assert.deepEqual(pkg.dependencies || {}, {});
  assert.deepEqual(pkg.devDependencies || {}, {});
  // Nothing in src or adapters imports a package (only relative files, node: built-ins in the Node entry and tests).
  for (const f of walk(join(root, "src")).concat(walk(join(root, "adapters")))) {
    if (!/\.(m?js|ts)$/.test(f)) continue;
    for (const m of readFileSync(f, "utf8").matchAll(/^\s*import\s[^'"]*["']([^"']+)["']/gm)) {
      const spec = m[1];
      const ok = spec.startsWith(".") || (spec.startsWith("node:") && f.includes(`${join("adapters", "node")}`));
      assert.ok(ok, `${relative(root, f)} imports ${spec}`);
    }
  }
});

test("repo.env_example: variable names only, no values; .gitignore keeps .env out", () => {
  const lines = readFileSync(join(root, ".env.example"), "utf8").split("\n");
  const names = [];
  for (const line of lines) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const m = /^([A-Z][A-Z0-9_]*)=$/.exec(line.trim());
    assert.ok(m, `.env.example line has a value or bad name: ${line.replace(/=.*/, "=...")}`);
    names.push(m[1]);
  }
  for (const n of ["APP_ORIGIN", "WHOP_API_KEY", "WHOP_WEBHOOK_SECRET", "WHOP_PLATFORM_ACCOUNT_ID", "AUTH_ISSUER", "CRON_SECRET", "IP_HASH_KEY", "SUPABASE_SERVICE_ROLE_KEY"]) {
    assert.ok(names.includes(n), n);
  }
  assert.ok(!names.includes("WHOP_SETUP_API_KEY"), "the setup key never goes on the server");
  const gi = readFileSync(join(root, ".gitignore"), "utf8").split("\n").map((l) => l.trim());
  assert.ok(gi.includes(".env") && gi.includes("node_modules/"));
});

test("repo.no_invisible_characters: no raw line/paragraph separators, bidi controls or zero-width characters in code", () => {
  // Built from code points so this file itself contains none of them.
  const cp = (a, b = a) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCharCode(a + i)).join("");
  const bad = new RegExp(`[${cp(0x2028, 0x2029)}${cp(0x202a, 0x202e)}${cp(0x2066, 0x2069)}${cp(0x200b, 0x200d)}${cp(0xfeff)}]`);
  const hits = walk(root).filter((f) => TEXT.test(f) && bad.test(readFileSync(f, "utf8")));
  assert.deepEqual(hits.map((f) => relative(root, f)), []);
});

test("repo.banned_word: the server never uses the word the owner bans", () => {
  const word = ["f", "r", "e", "e"].join("");
  const re = new RegExp(`\\b${word}\\b`, "i");
  const hits = walk(root).filter((f) => TEXT.test(f) && !f.endsWith("repo.test.js") && re.test(readFileSync(f, "utf8")));
  assert.deepEqual(hits.map((f) => relative(root, f)), []);
});

test("repo.server_is_separate_from_the_app: nothing in the app imports the server, and the server ships no front-end files", () => {
  if (existsSync(appDir)) {
    for (const f of walk(appDir).filter((p) => /\.(js|mjs|html)$/.test(p))) {
      assert.ok(!readFileSync(f, "utf8").includes("meet-conroy-server"), relative(appDir, f));
    }
  }
  assert.equal(walk(root).filter((f) => /\.(html|css)$/.test(f)).length, 0);
});
