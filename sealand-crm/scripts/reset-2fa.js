// Emergency unlock for an owner who has lost their phone and their recovery
// codes. Run it on the server, where only someone with access to the server
// itself can use it:
//
//   npm run reset-2fa -- owner@example.com
//
// It turns off two-step verification for that account, unpauses it, signs
// it out everywhere and writes the reset to the security log. At the next
// sign-in the person sets up two-step verification again. Stop the CRM
// before running it, then start it again.

require("dotenv").config();
const db = require("../lib/db");
const audit = require("../lib/audit");

const email = String(process.argv[2] || "").trim().toLowerCase();
if (!email) {
  console.error("Give the email of the account to reset, e.g. npm run reset-2fa -- owner@example.com");
  process.exit(1);
}
const user = db.users.all().find((u) => u.email === email);
if (!user) {
  console.error(`No account uses ${email}.`);
  process.exit(1);
}
db.users.update(user.id, {
  twoFactor: null,
  pausedAt: "",
  pausedReason: "",
  sessionVersion: (user.sessionVersion || 1) + 1,
});
audit.log(null, "2fa.reset", { kind: "user", id: user.id, label: user.name }, "Reset from the server with the reset-2fa script", { as: { id: "", name: "Server script", role: "" } });
console.log(`Two-step verification is off for ${user.name} (${email}). They will set it up again at their next sign-in.`);
console.log("Start the CRM again (or restart it if it was running).");
