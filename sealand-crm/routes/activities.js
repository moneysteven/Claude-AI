const express = require("express");
const db = require("../lib/db");
const auth = require("../lib/auth");
const config = require("../lib/config");
const models = require("../lib/models");
const time = require("../lib/time");
const access = require("../lib/access");

const router = express.Router();

function safeBack(value, fallback = "/activities") {
  const v = String(value || "");
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : fallback;
}

// Communication log across the whole business.
router.get("/", (req, res) => {
  res.locals.nav = "activities";
  const teamView = auth.can(req.user, "reports.team");
  const f = {
    type: config.ACTIVITY_TYPES.some((t) => t.key === req.query.type) || req.query.type === "system" ? req.query.type : "",
    user: String(req.query.user || (teamView ? "" : "me")),
    period: time.PERIODS.some((p) => p.key === req.query.period) ? req.query.period : "",
    from: req.query.from || "",
    to: req.query.to || "",
    q: String(req.query.q || "").trim().slice(0, 100),
  };
  const range = f.period ? time.resolvePeriod(f.period, f.from, f.to) : null;
  const q = f.q.toLowerCase();
  const limit = Math.min(Number(req.query.limit) || 100, 2000);

  const all = db.activities
    .all()
    .filter((a) => {
      if (!access.activity(req.user, a)) return false;
      if (f.type && a.type !== f.type) return false;
      if (!f.type && a.system && req.query.system !== "1") return false;
      if (f.user === "me" && a.userId !== req.user.id) return false;
      if (f.user && f.user !== "me" && a.userId !== f.user) return false;
      if (range) {
        const day = time.localDate(a.occurredAt);
        if (day < range.from || day > range.to) return false;
      }
      if (q && !a.summary.toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  res.render("activities/index", {
    title: "Communication history",
    activities: all.slice(0, limit),
    total: all.length,
    limit,
    f,
    range,
    users: models.activeUsers(),
    teamView,
  });
});

router.post("/", (req, res) => {
  const back = safeBack(req.body.returnTo, "/activities");
  if (!models.str(req.body.summary)) {
    req.flash("error", "Write a short summary of the conversation before saving.");
    return res.redirect(back);
  }
  // Only on records this person can see.
  const hidden =
    (req.body.customerId && !access.customer(req.user, db.customers.get(req.body.customerId))) ||
    (req.body.leadId && !access.lead(req.user, db.leads.get(req.body.leadId))) ||
    (req.body.dealId && !access.deal(req.user, db.deals.get(req.body.dealId)));
  if (hidden) {
    req.flash("error", "That record isn't available to you.");
    return res.redirect("/activities");
  }
  const activity = models.logActivity(req.body, req.user);
  let message = "Logged.";
  if (time.isDay(req.body.followUpDate)) {
    models.createTask(
      {
        title: models.str(req.body.followUpTitle, 300) || `Follow up: ${activity.summary.slice(0, 60)}`,
        dueDate: req.body.followUpDate,
        assignedTo: req.user.id,
        customerId: activity.customerId,
        leadId: activity.leadId,
        dealId: activity.dealId,
      },
      req.user
    );
    message = `Logged, with a follow-up on ${time.fmtDate(req.body.followUpDate)}.`;
  }
  // A first conversation moves a brand-new lead to "Contacted".
  const lead = activity.leadId && db.leads.get(activity.leadId);
  if (lead && lead.status === "new" && auth.canEdit(req.user, "lead", lead)) {
    models.setLeadStatus(lead, "contacted", req.user);
  }
  req.flash("success", message);
  res.redirect(back);
});

router.post("/:id/delete", (req, res) => {
  const a = db.activities.get(req.params.id);
  const back = safeBack(req.body.returnTo, "/activities");
  if (!a) return res.redirect(back);
  const allowed = auth.can(req.user, "records.delete") || (!a.system && a.userId === req.user.id);
  if (!allowed) {
    req.flash("error", "You can only delete entries you logged yourself.");
  } else {
    db.activities.remove(a.id);
    req.flash("success", "Entry deleted.");
  }
  res.redirect(back);
});

module.exports = router;
