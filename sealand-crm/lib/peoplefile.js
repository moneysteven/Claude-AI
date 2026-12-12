// Reads a list of people from a CSV file with a header row: name, email,
// role, and optionally title (job title) and phone. Used by the add-people
// and seed-demo scripts. role is one of:
//   full        Owner (full access): everything, including QuickBooks
//   operations  Operations: the day-to-day, without QuickBooks or settings
//   manager     Sales manager
//   rep         Sales representative
const fs = require("fs");
const csv = require("./csv");
const models = require("./models");
const auth = require("./auth");

const ROLE_WORDS = {
  full: "admin", "full access": "admin", owner: "admin", admin: "admin",
  operations: "operations", ops: "operations",
  manager: "manager", "sales manager": "manager",
  rep: "rep", "sales rep": "rep", "sales representative": "rep", representative: "rep",
};

// Returns { people: [{ line, name, email, role, title, phone }], problems: [text] }.
// Throws if the file can't be read or has no name/email/role columns.
function read(file) {
  const rows = csv.parse(fs.readFileSync(file, "utf8")).filter((r) => r.some((c) => String(c).trim()));
  const header = (rows.shift() || []).map((h) => String(h).trim().toLowerCase());
  const col = (name) => header.indexOf(name);
  if (col("name") < 0 || col("email") < 0 || col("role") < 0) {
    throw new Error("The first row must name the columns: name,email,role (and optionally title,phone).");
  }
  const people = [];
  const problems = [];
  const seen = new Set();
  rows.forEach((r, i) => {
    const get = (name) => (col(name) >= 0 ? String(r[col(name)] || "").trim() : "");
    const line = i + 2;
    const name = models.str(get("name"), 120);
    const email = auth.normalizeEmail(get("email"));
    const role = ROLE_WORDS[get("role").toLowerCase()];
    if (!name) return problems.push(`Line ${line}: no name.`);
    if (!models.emailLike(email)) return problems.push(`Line ${line} (${name}): "${get("email")}" isn't an email address.`);
    if (!role) return problems.push(`Line ${line} (${name}): role "${get("role")}" isn't one of full, operations, manager, rep.`);
    if (seen.has(email)) return problems.push(`Line ${line} (${name}): ${email} is already used higher up in the file, so it was skipped.`);
    seen.add(email);
    people.push({ line, name, email, role, title: models.str(get("title"), 100), phone: models.str(get("phone"), 50) });
  });
  return { people, problems };
}

module.exports = { read, ROLE_WORDS };
