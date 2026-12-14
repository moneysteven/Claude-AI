const express = require("express");
const db = require("../lib/db");
const auth = require("../lib/auth");
const config = require("../lib/config");
const models = require("../lib/models");
const time = require("../lib/time");
const access = require("../lib/access");
const audit = require("../lib/audit");

const router = express.Router();
// Mounted at "/", so only mark the menu for the pipeline's own pages.
router.use(["/pipeline", "/deals"], (req, res, next) => {
  res.locals.nav = "pipeline";
  next();
});

function load(req, res, next) {
  const deal = db.deals.get(req.params.id);
  if (!access.deal(req.user, deal)) return next("route");
  req.deal = deal;
  next();
}

function requireEdit(req, res, next) {
  if (auth.canEdit(req.user, "deal", req.deal)) return next();
  req.flash("error", "Only the deal's owner or a manager can change this deal.");
  res.redirect(`/deals/${req.deal.id}`);
}

function safeBack(value, fallback) {
  const v = String(value || "");
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : fallback;
}

function ownerFilter(req) {
  const editAll = auth.can(req.user, "records.editAll");
  const owner = String(req.query.owner || (editAll ? "all" : "me"));
  const test = owner === "me" ? (d) => d.ownerId === req.user.id : owner === "all" ? () => true : (d) => d.ownerId === owner;
  return { owner, test };
}

function contactName(deal) {
  const c = deal.customerId && db.customers.get(deal.customerId);
  if (c) return c.name;
  const l = deal.leadId && db.leads.get(deal.leadId);
  return l ? l.name : "";
}

// Kanban board: one column per stage. Won and Lost show the last 30 days.
router.get("/pipeline", (req, res) => {
  const { owner, test } = ownerFilter(req);
  const q = String(req.query.q || "").trim().toLowerCase().slice(0, 100);
  const since = time.addDays(time.today(), -29);
  const deals = db.deals.all().filter((d) => access.deal(req.user, d) && test(d) && (!q || d.title.toLowerCase().includes(q) || contactName(d).toLowerCase().includes(q)));

  const columns = config.DEAL_STAGES.map((stage) => {
    let items = deals.filter((d) => d.stage === stage.key);
    if (!stage.open) items = items.filter((d) => d.closedAt && time.localDate(d.closedAt) >= since);
    items.sort((a, b) => (a.expectedClose || "9999").localeCompare(b.expectedClose || "9999") || b.value - a.value);
    const value = items.reduce((s, d) => s + d.value, 0);
    return { stage, items, value, weighted: (value * stage.probability) / 100 };
  });
  const open = columns.filter((c) => c.stage.open);

  res.render("deals/pipeline", {
    title: "Sales pipeline",
    columns,
    owner,
    q: req.query.q || "",
    users: models.activeUsers(),
    totals: {
      count: open.reduce((s, c) => s + c.items.length, 0),
      value: open.reduce((s, c) => s + c.value, 0),
      weighted: open.reduce((s, c) => s + c.weighted, 0),
    },
    contactName,
  });
});

// Table view of every deal, including closed ones.
router.get("/deals", (req, res) => {
  const { owner, test } = ownerFilter(req);
  const status = ["open", "won", "lost", "all"].includes(req.query.status) ? req.query.status : "open";
  const deals = db.deals
    .all()
    .filter((d) => access.deal(req.user, d) && test(d))
    .filter((d) => (status === "all" ? true : status === "open" ? config.stage(d.stage).open : d.stage === status))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  res.render("deals/list", { title: "Deals", deals, owner, status, users: models.activeUsers(), contactName });
});

router.get("/deals/new", (req, res) => {
  const found = db.customers.get(req.query.customerId);
  const customer = access.customer(req.user, found) ? found : null;
  const foundLead = db.leads.get(req.query.leadId);
  const lead = access.lead(req.user, foundLead) ? foundLead : null;
  res.render("deals/form", {
    title: "New deal",
    deal: {
      title: "",
      customerId: customer ? customer.id : "",
      leadId: lead ? lead.id : "",
      stage: "new",
      dealType: config.DEAL_TYPES[0],
      interests: (customer || lead || {}).interests || [],
      ownerId: (customer && customer.ownerId) || req.user.id,
    },
    ...formChoices(req.user),
    error: null,
  });
});

function formChoices(user) {
  return {
    users: models.activeUsers(),
    customers: db.customers.all().filter((c) => access.customer(user, c)).sort((a, b) => a.name.localeCompare(b.name)),
    leads: db.leads.all().filter((l) => access.lead(user, l) && !["converted", "unqualified"].includes(l.status)).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

// A deal can only be attached to customers and leads the person can see.
function limitLinks(user, fields) {
  if (fields.customerId && !access.customer(user, db.customers.get(fields.customerId))) fields.customerId = "";
  if (fields.leadId && !access.lead(user, db.leads.get(fields.leadId))) fields.leadId = "";
  return fields;
}

router.post("/deals", (req, res) => {
  const fields = limitLinks(req.user, models.dealFields(req.body));
  fields.stage = models.oneOf(req.body.stage, config.OPEN_STAGES, "new");
  if (!auth.can(req.user, "records.editAll")) fields.ownerId = req.user.id;
  if (!fields.ownerId) fields.ownerId = req.user.id;
  const error = !fields.title ? "Give the deal a short name, e.g. “Weekly shrimp supply”." : !fields.customerId && !fields.leadId ? "Choose the customer or lead this deal is with." : null;
  if (error) return res.status(400).render("deals/form", { title: "New deal", deal: fields, ...formChoices(req.user), error });
  const deal = models.createDeal(fields, req.user);
  req.flash("success", "Deal added to the pipeline.");
  res.redirect(`/deals/${deal.id}`);
});

router.get("/deals/:id", load, (req, res) => {
  const d = req.deal;
  res.render("deals/show", {
    title: d.title,
    deal: d,
    customer: db.customers.get(d.customerId),
    lead: db.leads.get(d.leadId),
    activities: db.activities.filter((a) => a.dealId === d.id).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    openTasks: db.tasks.filter((t) => t.dealId === d.id && !t.done).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    askLost: req.query.askLost === "1",
    users: models.activeUsers(),
  });
});

router.get("/deals/:id/edit", load, requireEdit, (req, res) => {
  res.render("deals/form", { title: `Edit ${req.deal.title}`, deal: req.deal, ...formChoices(req.user), error: null });
});

router.post("/deals/:id", load, requireEdit, (req, res) => {
  const fields = models.dealFields(req.body, req.deal);
  // Keep links the person can't see (another rep's customer) as they were.
  if (fields.customerId !== req.deal.customerId) limitLinks(req.user, fields);
  if (fields.leadId !== req.deal.leadId && fields.leadId && !access.lead(req.user, db.leads.get(fields.leadId))) fields.leadId = req.deal.leadId;
  if (!auth.can(req.user, "records.editAll")) fields.ownerId = req.deal.ownerId;
  if (!fields.ownerId) fields.ownerId = req.deal.ownerId || req.user.id;
  const error = !fields.title ? "The deal needs a name." : !fields.customerId && !fields.leadId ? "Choose the customer or lead this deal is with." : null;
  if (error) return res.status(400).render("deals/form", { title: `Edit ${req.deal.title}`, deal: { ...req.deal, ...fields }, ...formChoices(req.user), error });
  db.deals.update(req.deal.id, fields);
  req.flash("success", "Deal saved.");
  res.redirect(`/deals/${req.deal.id}`);
});

router.post("/deals/:id/stage", load, requireEdit, (req, res) => {
  const updated = models.setDealStage(req.deal, req.body.stage, req.user, { lostReason: req.body.lostReason });
  if (updated.stage === "lost" && !updated.lostReason) {
    return res.redirect(`/deals/${updated.id}?askLost=1`);
  }
  if (updated.stage === "won" && req.deal.stage !== "won") req.flash("success", `Won: ${updated.title}. Nice work!`);
  res.redirect(safeBack(req.body.returnTo, `/deals/${updated.id}`));
});

router.post("/deals/:id/delete", load, auth.requirePermission("records.delete"), (req, res) => {
  const back = req.deal.customerId ? `/customers/${req.deal.customerId}` : "/pipeline";
  models.deleteDeal(req.deal.id);
  audit.log(req, "record.deleted", { kind: "deal", id: req.deal.id, label: req.deal.title });
  req.flash("success", "Deal deleted.");
  res.redirect(back);
});

module.exports = router;
