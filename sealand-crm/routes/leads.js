const express = require("express");
const db = require("../lib/db");
const auth = require("../lib/auth");
const config = require("../lib/config");
const models = require("../lib/models");
const access = require("../lib/access");
const audit = require("../lib/audit");
const guard = require("../lib/guard");

const router = express.Router();
router.use((req, res, next) => {
  res.locals.nav = "leads";
  next();
});

function load(req, res, next) {
  const lead = db.leads.get(req.params.id);
  if (!access.lead(req.user, lead)) return next("route");
  req.lead = lead;
  next();
}

function requireEdit(req, res, next) {
  if (auth.canEdit(req.user, "lead", req.lead)) return next();
  req.flash("error", "This lead belongs to someone else on the team. Ask a manager to reassign it if you need to work on it.");
  res.redirect(`/leads/${req.lead.id}`);
}

router.get("/", (req, res) => {
  const editAll = auth.can(req.user, "records.editAll");
  const f = {
    q: String(req.query.q || "").trim().slice(0, 100),
    status: config.LEAD_STATUSES.some((s) => s.key === req.query.status) ? req.query.status : req.query.status === "all" ? "all" : "open",
    source: config.LEAD_SOURCES.includes(req.query.source) ? req.query.source : "",
    owner: String(req.query.owner || (editAll ? "" : "mine")),
  };
  const q = f.q.toLowerCase();
  const nextTask = new Map();
  for (const t of db.tasks.all()) {
    if (t.done || !t.leadId) continue;
    if (!nextTask.has(t.leadId) || t.dueDate < nextTask.get(t.leadId).dueDate) nextTask.set(t.leadId, t);
  }

  const visible = db.leads.all().filter((l) => access.lead(req.user, l));
  const leads = visible
    .filter((l) => {
      if (q && ![l.name, l.contactName, l.email, l.phone, l.city].some((v) => String(v || "").toLowerCase().includes(q))) return false;
      if (f.status === "open" && ["converted", "unqualified"].includes(l.status)) return false;
      if (!["open", "all"].includes(f.status) && l.status !== f.status) return false;
      if (f.source && l.source !== f.source) return false;
      if (f.owner === "mine" && l.ownerId && l.ownerId !== req.user.id) return false; // mine + unassigned
      if (f.owner === "none" && l.ownerId) return false;
      if (f.owner && !["mine", "none", "all"].includes(f.owner) && l.ownerId !== f.owner) return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const counts = Object.fromEntries(config.LEAD_STATUSES.map((s) => [s.key, 0]));
  for (const l of visible) counts[l.status] = (counts[l.status] || 0) + 1;

  res.render("leads/index", { title: "Leads", leads, f, counts, nextTask, users: models.activeUsers() });
});

router.get("/new", (req, res) => {
  res.render("leads/form", {
    title: "New lead",
    lead: { segment: "Restaurant", interests: [], source: "Referral", ownerId: req.user.id },
    users: models.activeUsers(),
    error: null,
  });
});

router.post("/", (req, res) => {
  const fields = models.leadFields(req.body);
  if (!fields.name) {
    return res.status(400).render("leads/form", { title: "New lead", lead: fields, users: models.activeUsers(), error: "Enter the business or person's name." });
  }
  if (!auth.can(req.user, "records.editAll") && fields.ownerId && fields.ownerId !== req.user.id) fields.ownerId = req.user.id;
  const lead = db.leads.insert({ ...fields, status: "new", customerId: "", convertedAt: "", createdBy: req.user.id });
  req.flash("success", "Lead added.");
  res.redirect(`/leads/${lead.id}`);
});

router.get("/:id", load, (req, res) => {
  const l = req.lead;
  guard.recordView(req, "lead", l);
  const match = l.status !== "converted" ? models.findCustomerByEmail(l.email) : null;
  res.render("leads/show", {
    title: l.name,
    lead: l,
    activities: db.activities.filter((a) => a.leadId === l.id).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    openTasks: db.tasks.filter((t) => t.leadId === l.id && !t.done).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    deals: db.deals.filter((d) => d.leadId === l.id),
    existingCustomer: access.customer(req.user, match) ? match : null,
    users: models.activeUsers(),
  });
});

router.get("/:id/edit", load, requireEdit, (req, res) => {
  res.render("leads/form", { title: `Edit ${req.lead.name}`, lead: req.lead, users: models.activeUsers(), error: null });
});

router.post("/:id", load, requireEdit, (req, res) => {
  const fields = models.leadFields(req.body, req.lead);
  if (!fields.name) {
    return res.status(400).render("leads/form", { title: `Edit ${req.lead.name}`, lead: { ...fields, id: req.lead.id }, users: models.activeUsers(), error: "Enter the business or person's name." });
  }
  if (!auth.can(req.user, "records.editAll")) fields.ownerId = req.lead.ownerId || req.user.id;
  db.leads.update(req.lead.id, fields);
  req.flash("success", "Lead saved.");
  res.redirect(`/leads/${req.lead.id}`);
});

router.post("/:id/status", load, requireEdit, (req, res) => {
  models.setLeadStatus(req.lead, req.body.status, req.user);
  res.redirect(`/leads/${req.lead.id}`);
});

router.post("/:id/claim", load, (req, res) => {
  if (req.lead.ownerId && !auth.can(req.user, "records.editAll")) {
    req.flash("error", "Someone has already picked up this lead.");
  } else {
    db.leads.update(req.lead.id, { ownerId: req.user.id });
    req.flash("success", "This lead is now yours.");
  }
  res.redirect(`/leads/${req.lead.id}`);
});

router.post("/:id/convert", load, requireEdit, (req, res) => {
  if (req.lead.status === "converted") return res.redirect(`/customers/${req.lead.customerId}`);
  const { customer, deal } = models.convertLead(req.lead, req.user, { dealTitle: req.body.dealTitle, dealValue: req.body.dealValue });
  if (!access.customer(req.user, customer)) {
    // Matched an existing account that belongs to another rep.
    req.flash("success", "Converted. Its history was added to an existing customer account that belongs to another rep.");
    return res.redirect(`/leads/${req.lead.id}`);
  }
  req.flash("success", deal ? `Converted. ${customer.name} is now a customer, with a deal in the pipeline.` : `Converted. ${customer.name} is now a customer.`);
  res.redirect(`/customers/${customer.id}`);
});

router.post("/:id/delete", load, auth.requirePermission("records.delete"), (req, res) => {
  db.activities.removeWhere((a) => a.leadId === req.lead.id && !a.customerId);
  db.tasks.removeWhere((t) => t.leadId === req.lead.id && !t.customerId);
  db.deals.updateWhere((d) => d.leadId === req.lead.id, { leadId: "" });
  db.leads.remove(req.lead.id);
  audit.log(req, "record.deleted", { kind: "lead", id: req.lead.id, label: req.lead.name });
  req.flash("success", "Lead deleted.");
  res.redirect("/leads");
});

module.exports = router;
