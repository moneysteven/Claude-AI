// Services & billing (owners only): the outside services the CRM uses in
// the background, what they cost and where to pay, plus other bills the
// owners want reminding about. Changes need a fresh "confirm it's you".

const express = require("express");
const auth = require("../lib/auth");
const audit = require("../lib/audit");
const billing = require("../lib/billing");
const usage = require("../lib/ai/usage");
const time = require("../lib/time");

const router = express.Router();
router.use(auth.requirePermission("settings.manage"), (req, res, next) => {
  res.locals.nav = "billing";
  next();
});
const change = auth.requireRecentAuth;

function page(res, status, error, editing) {
  const months = usage.months();
  const keys = Object.keys(months).sort().reverse().slice(0, 6);
  res.status(status).render("billing", {
    title: "Services & billing",
    services: billing.services(),
    extras: billing.extras(),
    due: billing.due(),
    repeats: billing.REPEATS,
    history: keys.map((k) => ({ key: k, label: time.monthLabel(k, true), ...months[k] })),
    today: time.today(),
    error,
    editing: editing || null,
  });
}

router.get("/", (req, res) => page(res, 200, null));

const SERVICE_KEYS = ["ai", "quickbooks", "email", "server"];

router.post("/services/:key", change, (req, res) => {
  const key = req.params.key;
  if (!SERVICE_KEYS.includes(key)) return res.redirect("/billing");
  const checked = billing.clean(req.body);
  if (checked.error) return page(res, 400, checked.error, { key, values: req.body });
  billing.updateService(key, checked.values, req.user.id);
  const name = billing.services().find((s) => s.key === key).name;
  audit.log(req, "billing.updated", null, name);
  req.flash("success", `Saved the billing details for ${name}.`);
  res.redirect(`/billing#${key}`);
});

router.post("/credit", change, (req, res) => {
  const checked = billing.cleanCredit(req.body);
  if (checked.error) return page(res, 400, checked.error, { key: "credit", values: req.body });
  const c = billing.setCredit(checked.values, req.user.id);
  audit.log(req, "billing.credit", null, `US$${c.amount.toFixed(2)}, bought ${time.fmtDate(c.boughtOn)}`);
  req.flash("success", `Recorded US$${c.amount.toFixed(2)} of AI credit. It expires ${time.fmtDate(c.expiresOn)}.`);
  res.redirect("/billing#ai");
});

router.post("/credit/clear", change, (req, res) => {
  if (billing.clearCredit()) {
    audit.log(req, "billing.credit", null, "Stopped tracking the AI credit");
    req.flash("success", "Stopped tracking the AI credit.");
  }
  res.redirect("/billing#ai");
});

router.post("/extra", change, (req, res) => {
  const checked = billing.clean(req.body, { needName: true });
  if (checked.error) return page(res, 400, checked.error, { key: "new", values: req.body });
  const item = billing.addExtra(checked.values, req.user.id);
  audit.log(req, "billing.added", null, item.name);
  req.flash("success", `Added “${item.name}”.`);
  res.redirect("/billing#other-bills");
});

router.post("/extra/:id", change, (req, res) => {
  const checked = billing.clean(req.body, { needName: true });
  if (checked.error) return page(res, 400, checked.error, { key: req.params.id, values: req.body });
  const item = billing.updateExtra(req.params.id, checked.values, req.user.id);
  if (!item) return res.redirect("/billing");
  audit.log(req, "billing.updated", null, item.name);
  req.flash("success", `Saved “${item.name}”.`);
  res.redirect("/billing#other-bills");
});

router.post("/extra/:id/delete", change, (req, res) => {
  const item = billing.removeExtra(req.params.id);
  if (item) {
    audit.log(req, "billing.removed", null, item.name);
    req.flash("success", `Removed “${item.name}”.`);
  }
  res.redirect("/billing#other-bills");
});

router.post("/paid/:key", change, (req, res) => {
  const result = billing.markPaid(req.params.key, req.user.id);
  if (!result) return res.redirect("/billing");
  const all = [...billing.services().map((s) => ({ key: s.key, name: s.name })), ...billing.extras().map((e) => ({ key: e.id, name: e.name }))];
  const name = (all.find((x) => x.key === req.params.key) || {}).name || "the bill";
  audit.log(req, "billing.paid", null, `${name}: due ${time.fmtDate(result.was)}`);
  req.flash("success", result.next ? `Marked ${name} as paid. Next payment: ${time.fmtDate(result.next)}.` : `Marked ${name} as paid.`);
  res.redirect("/billing");
});

module.exports = router;
