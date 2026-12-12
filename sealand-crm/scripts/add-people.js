// Add several people at once from a CSV file. Each gets a temporary password
// that they replace with their own the first time they sign in (then they set
// up two-step verification, if that's required). Run it on the server:
//
//   npm run add-people -- people.csv
//
// The file needs a header row with: name, email, role, and optionally title
// (job title) and phone. role is one of:
//   full        Owner (full access): everything, including QuickBooks
//   operations  Operations: the day-to-day, without QuickBooks or settings
//   manager     Sales manager
//   rep         Sales representative
//
// Anyone whose email is already on the team is skipped. The temporary
// passwords are printed once, here: give each person theirs in person or by
// phone call, not by email or text. Stop the CRM before running it, then
// start it again.

require("dotenv").config();
const crypto = require("crypto");
const db = require("../lib/db");
const audit = require("../lib/audit");
const auth = require("../lib/auth");
const config = require("../lib/config");
const peoplefile = require("../lib/peoplefile");

function temporaryPassword() {
  const letters = "abcdefghjkmnpqrstuvwxyz23456789"; // no 0/o, 1/l/i to misread
  const group = () => Array.from({ length: 4 }, () => letters[crypto.randomInt(letters.length)]).join("");
  return `${group()}-${group()}-${group()}`;
}

const file = process.argv[2];
if (!file) {
  console.error("Give the CSV file to read, e.g. npm run add-people -- people.csv");
  process.exit(1);
}
let list;
try {
  list = peoplefile.read(file);
} catch (err) {
  console.error(`Couldn't read ${file}: ${err.message}`);
  process.exit(1);
}

const script = { id: "", name: "Server script", role: "" };
const added = [];
const problems = list.problems.slice();
for (const p of list.people) {
  if (auth.findUserByEmail(p.email)) {
    problems.push(`Line ${p.line} (${p.name}): ${p.email} is already on the team, so it was skipped.`);
    continue;
  }
  let password = temporaryPassword();
  while (auth.passwordProblem(password, { email: p.email })) password = temporaryPassword();
  const user = db.users.insert({
    name: p.name,
    email: p.email,
    phone: p.phone,
    title: p.title,
    role: p.role,
    monthlyTarget: 0,
    hireDate: "",
    active: true,
    passwordHash: auth.hashPassword(password),
    sessionVersion: 1,
    mustChangePassword: true,
  });
  const access = config.label(config.ROLES, p.role);
  audit.log(null, "user.created", { kind: "user", id: user.id, label: user.name }, `Role: ${access}. Added with the add-people script`, { as: script });
  added.push({ name: p.name, email: p.email, access, password });
}
problems.sort((a, b) => Number(a.match(/\d+/)) - Number(b.match(/\d+/)));

if (added.length) {
  const w = (key) => Math.max(key.length, ...added.map((a) => a[key].length));
  const cols = ["name", "email", "access", "password"];
  const line = (a) => cols.map((c) => String(a[c]).padEnd(w(c))).join("  ");
  console.log(`\nAdded ${added.length} ${added.length === 1 ? "person" : "people"}. Temporary passwords (shown only now):\n`);
  console.log(line({ name: "name", email: "email", access: "access", password: "password" }));
  added.forEach((a) => console.log(line(a)));
  console.log("\nEach person signs in with their email and temporary password, then chooses their own.");
}
if (problems.length) console.log(`\n${problems.join("\n")}`);
if (!added.length && !problems.length) console.log("The file has no people in it.");
if (added.length) console.log("\nStart the CRM again (or restart it if it was running).");
