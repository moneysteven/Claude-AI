require("dotenv").config();
const path = require("path");
const express = require("express");
const cookieSession = require("cookie-session");

const auth = require("./lib/auth");
const view = require("./lib/view");
const reminders = require("./lib/reminders");
const billing = require("./lib/billing");
const config = require("./lib/config");
const qboSync = require("./lib/qbo/sync");
const assistant = require("./lib/ai/assistant");

const app = express();
const production = process.env.NODE_ENV === "production";

if (production && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.startsWith("change-this"))) {
  console.error("Set SESSION_SECRET in your environment to a long random string before running in production.");
  process.exit(1);
}

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
// Hosting platforms (Render, Railway, Fly) sit behind a proxy: trust it so
// secure cookies and client IPs (for login throttling) work.
app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
    // Only this site's own scripts run; nothing can embed the CRM in a frame.
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "Cross-Origin-Opener-Policy": "same-origin",
  });
  if (production) res.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  next();
});

app.use(express.static(path.join(__dirname, "public"), { maxAge: production ? "7d" : 0 }));
// For the hosting service to check the CRM is up. Says nothing else.
app.get("/healthz", (req, res) => res.type("text/plain").send("ok"));
// QuickBooks Web Connector (QuickBooks Desktop) signs in with its own
// password, not a browser session, so it's mounted before sessions.
app.use("/qbwc", require("./lib/qbd/soap"));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

app.use(
  cookieSession({
    name: "sealand_crm",
    keys: [process.env.SESSION_SECRET || "dev-only-secret"],
    maxAge: 12 * 60 * 60 * 1000, // a working day; then log in again
    sameSite: "lax",
    httpOnly: true,
    secure: production,
  })
);

// Form posts must come from this site (defence against cross-site requests,
// on top of the SameSite cookie).
app.use((req, res, next) => {
  if (req.method !== "POST") return next();
  const origin = req.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== req.get("host")) return res.status(403).send("Cross-site request refused.");
    } catch {
      return res.status(403).send("Cross-site request refused.");
    }
  }
  next();
});

// One-off messages shown after a redirect ("Customer saved").
app.use((req, res, next) => {
  res.locals.flash = req.session.flash || null;
  if (req.session.flash) delete req.session.flash;
  req.flash = (type, text) => {
    req.session.flash = { type, text };
  };
  next();
});

app.use(auth.loadUser);
// Pages with client details aren't kept in the browser cache, so the Back
// button can't show them after signing out on a shared computer.
app.use((req, res, next) => {
  if (req.user) res.set("Cache-Control", "no-store");
  next();
});
app.use((req, res, next) => {
  res.locals.companyName = config.COMPANY_NAME;
  next();
});

app.use("/", require("./routes/auth"));

app.use(auth.requireLogin, view.locals);
app.use("/", require("./routes/home"));
app.use("/customers", require("./routes/customers"));
app.use("/leads", require("./routes/leads"));
app.use("/", require("./routes/deals"));
app.use("/activities", require("./routes/activities"));
app.use("/tasks", require("./routes/tasks"));
app.use("/team", require("./routes/team"));
app.use("/reports", require("./routes/reports"));
app.use("/data", require("./routes/data"));
app.use("/quickbooks", require("./routes/quickbooks"));
app.use("/settings", require("./routes/settings"));
app.use("/billing", require("./routes/billing"));
app.use("/security", require("./routes/security"));
app.use("/", require("./routes/assistant"));

app.use((req, res) => {
  res.status(404).render("error", { title: "Not found", message: "That page or record doesn't exist (it may have been deleted)." });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (res.headersSent) return;
  // The assistant page talks JSON.
  if (req.path.startsWith("/assistant/")) {
    if (err.type === "entity.too.large") return res.status(413).json({ error: "Those attachments are too big together. Send fewer photos at a time." });
    console.error(err);
    return res.status(500).json({ error: "The CRM hit an error. Try again." });
  }
  console.error(err);
  res.status(500).render("error", { title: "Something went wrong", message: "The CRM hit an error. Try again; if it keeps happening, tell the owner." });
});

auth.ensureInitialAdmin();
reminders.start();
qboSync.start();
assistant.start();
billing.start();

// HOST=127.0.0.1 keeps the CRM reachable only through the web server in
// front of it (the server setup script sets this).
const PORT = Number(process.env.PORT) || 4000;
const HOST = process.env.HOST || "";
const started = () => console.log(`${config.COMPANY_NAME} CRM running on http://${HOST || "localhost"}:${PORT}`);
if (HOST) app.listen(PORT, HOST, started);
else app.listen(PORT, started);
