const express = require("express");
const db = require("../lib/db");
const auth = require("../lib/auth");
const metrics = require("../lib/metrics");
const access = require("../lib/access");

const router = express.Router();

router.get("/", (req, res) => {
  const teamView = auth.can(req.user, "reports.team");
  const scope = teamView && req.query.scope !== "me" ? "team" : "me";
  res.render("dashboard", {
    title: "Dashboard",
    nav: "dashboard",
    viewScope: scope,
    teamView,
    d: metrics.dashboard(req.user, scope),
  });
});

function matches(q, ...fields) {
  return fields.some((f) => String(f || "").toLowerCase().includes(q));
}

router.get("/search", (req, res) => {
  const raw = String(req.query.q || "").trim().slice(0, 100);
  const q = raw.toLowerCase();
  const digits = raw.replace(/\D/g, "");
  const phoneMatch = (p) => digits.length >= 4 && String(p || "").replace(/\D/g, "").includes(digits);
  const results = q
    ? {
        customers: db.customers
          .all()
          .filter((c) => access.customer(req.user, c))
          .filter((c) => matches(q, c.name, c.contactName, c.email, c.city, c.quickbooksName, (c.tags || []).join(" ")) || phoneMatch(c.phone) || phoneMatch(c.altPhone))
          .slice(0, 25),
        leads: db.leads.all().filter((l) => access.lead(req.user, l) && (matches(q, l.name, l.contactName, l.email, l.city) || phoneMatch(l.phone))).slice(0, 25),
        deals: db.deals.all().filter((d) => access.deal(req.user, d) && matches(q, d.title, d.notes)).slice(0, 25),
      }
    : { customers: [], leads: [], deals: [] };
  res.render("search", { title: "Search", q: raw, results });
});

module.exports = router;
