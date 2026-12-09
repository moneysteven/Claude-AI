const express = require("express");
const db = require("../lib/db");
const auth = require("../lib/auth");
const config = require("../lib/config");
const metrics = require("../lib/metrics");
const models = require("../lib/models");
const access = require("../lib/access");
const audit = require("../lib/audit");
const guard = require("../lib/guard");

const router = express.Router();
router.use((req, res, next) => {
  res.locals.nav = "customers";
  next();
});

// A customer this person may not see answers "not found".
function load(req, res, next) {
  const customer = db.customers.get(req.params.id);
  if (!access.customer(req.user, customer)) return next("route");
  req.customer = customer;
  next();
}

router.get("/", (req, res) => {
  const f = {
    q: String(req.query.q || "").trim().slice(0, 100),
    segment: config.SEGMENTS.includes(req.query.segment) ? req.query.segment : "",
    status: metrics.RETENTION_STATUSES.some((s) => s.key === req.query.status) ? req.query.status : "",
    owner: String(req.query.owner || ""),
    interest: config.INTERESTS.includes(req.query.interest) ? req.query.interest : "",
    tag: String(req.query.tag || "").toLowerCase().slice(0, 40),
    sort: ["name", "value", "recent", "newest", "quiet"].includes(req.query.sort) ? req.query.sort : "name",
  };
  const stats = metrics.customerStats();
  const q = f.q.toLowerCase();
  const visible = db.customers.all().filter((c) => access.customer(req.user, c));
  let rows = visible.map((c) => ({ customer: c, stats: stats.get(c.id) }));

  rows = rows.filter(({ customer: c, stats: st }) => {
    if (q && ![c.name, c.contactName, c.email, c.phone, c.city, c.quickbooksName].some((v) => String(v || "").toLowerCase().includes(q))) return false;
    if (f.segment && c.segment !== f.segment) return false;
    if (f.status && st.status !== f.status) return false;
    if (f.interest && !(c.interests || []).includes(f.interest)) return false;
    if (f.tag && !(c.tags || []).includes(f.tag)) return false;
    if (f.owner === "me" && c.ownerId !== req.user.id) return false;
    if (f.owner === "none" && c.ownerId) return false;
    if (f.owner && !["me", "none"].includes(f.owner) && c.ownerId !== f.owner) return false;
    return true;
  });

  const sorters = {
    name: (a, b) => a.customer.name.localeCompare(b.customer.name),
    value: (a, b) => b.stats.revenue + b.stats.wonValue - (a.stats.revenue + a.stats.wonValue),
    recent: (a, b) => (b.stats.lastPurchase || "").localeCompare(a.stats.lastPurchase || ""),
    quiet: (a, b) => (b.stats.daysSince ?? -1) - (a.stats.daysSince ?? -1),
    newest: (a, b) => b.customer.createdAt.localeCompare(a.customer.createdAt),
  };
  rows.sort(sorters[f.sort]);

  const allTags = [...new Set(visible.flatMap((c) => c.tags || []))].sort();
  res.render("customers/index", { title: "Customers", rows, f, users: models.activeUsers(), allTags, total: visible.length, ownOnly: access.restricted(req.user) });
});

router.get("/new", (req, res) => {
  res.render("customers/form", {
    title: "New customer",
    customer: { segment: "Restaurant", interests: [], tags: [], ownerId: req.user.id },
    users: models.activeUsers(),
    error: null,
  });
});

router.post("/", (req, res) => {
  const fields = models.customerFields(req.body);
  if (access.restricted(req.user)) fields.ownerId = req.user.id; // so they can still see it
  const formError = validate(fields);
  if (formError) {
    return res.status(400).render("customers/form", { title: "New customer", customer: fields, users: models.activeUsers(), error: formError });
  }
  const customer = models.createCustomer(fields, req.user);
  req.flash("success", `${customer.name} added.`);
  res.redirect(`/customers/${customer.id}`);
});

function validate(fields, exceptId) {
  if (!fields.name) return "Enter the customer's business or full name.";
  const dupe = models.findCustomerByEmail(fields.email, exceptId);
  if (dupe) return { text: "Another customer already uses that email:", link: `/customers/${dupe.id}`, linkText: dupe.name };
  return null;
}

router.get("/:id", load, (req, res) => {
  const c = req.customer;
  guard.recordView(req, "customer", c);
  const stats = metrics.customerStats().get(c.id);
  const history = models.customerHistory(c.id);

  // Conversations by default; invoices can be mixed in (they also have
  // their own Sales card).
  const withSales = req.query.with === "sales";
  const timeline = [
    ...history.activities.map((a) => ({ kind: "activity", at: a.occurredAt, item: a })),
    ...(withSales ? history.sales.map((s) => ({ kind: "sale", at: `${s.date}T12:00:00.000Z`, item: s })) : []),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const showAll = req.query.history === "all";

  res.render("customers/show", {
    title: c.name,
    customer: c,
    stats,
    deals: history.deals.slice().sort((a, b) => (config.stage(a.stage).open === config.stage(b.stage).open ? b.updatedAt.localeCompare(a.updatedAt) : config.stage(a.stage).open ? -1 : 1)),
    sales: history.sales.slice().sort((a, b) => b.date.localeCompare(a.date)),
    timeline: showAll ? timeline : timeline.slice(0, 40),
    timelineTotal: timeline.length,
    withSales,
    openTasks: history.tasks.filter((t) => !t.done).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    doneTasks: history.tasks.filter((t) => t.done).sort((a, b) => b.completedAt.localeCompare(a.completedAt)).slice(0, 5),
    lead: c.leadId ? db.leads.get(c.leadId) : null,
    users: models.activeUsers(),
  });
});

router.get("/:id/edit", load, (req, res) => {
  res.render("customers/form", { title: `Edit ${req.customer.name}`, customer: req.customer, users: models.activeUsers(), error: null });
});

router.post("/:id", load, (req, res) => {
  const fields = models.customerFields(req.body, req.customer);
  // Only owners and managers move accounts between reps.
  if (!auth.can(req.user, "records.editAll")) fields.ownerId = req.customer.ownerId;
  const formError = validate(fields, req.customer.id);
  if (formError) {
    return res.status(400).render("customers/form", {
      title: `Edit ${req.customer.name}`,
      customer: { ...fields, id: req.customer.id },
      users: models.activeUsers(),
      error: formError,
    });
  }
  models.updateCustomer(req.customer.id, fields, req.user);
  req.flash("success", "Customer details saved.");
  res.redirect(`/customers/${req.customer.id}`);
});

router.post("/:id/delete", load, auth.requirePermission("records.delete"), (req, res) => {
  const result = models.deleteCustomer(req.customer.id);
  if (!result.ok) {
    req.flash("error", result.reason);
    return res.redirect(`/customers/${req.customer.id}`);
  }
  audit.log(req, "record.deleted", { kind: "customer", id: req.customer.id, label: req.customer.name });
  req.flash("success", `${req.customer.name} deleted.`);
  res.redirect("/customers");
});

// Sales logged by hand, for customers whose invoices aren't imported from QuickBooks.
router.post("/:id/sales", load, (req, res) => {
  const fields = models.saleFields(req.body);
  if (!(fields.amount > 0)) {
    req.flash("error", "Enter the sale amount.");
  } else {
    models.createSale(req.customer, fields, req.user);
    req.flash("success", "Sale recorded.");
  }
  res.redirect(`/customers/${req.customer.id}#sales`);
});

router.post("/:id/sales/:saleId/delete", load, (req, res) => {
  const sale = db.sales.get(req.params.saleId);
  if (sale && sale.customerId === req.customer.id && (auth.can(req.user, "records.delete") || sale.createdBy === req.user.id)) {
    db.sales.remove(sale.id);
    req.flash("success", "Sale removed.");
  } else {
    req.flash("error", "You can only remove sales you recorded yourself.");
  }
  res.redirect(`/customers/${req.customer.id}#sales`);
});

module.exports = router;
