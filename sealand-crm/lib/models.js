// The CRM's records and the rules that tie them together: converting a lead,
// moving a deal through the pipeline, completing a repeating follow-up,
// handing an employee's work to someone else.
//
// Activities, follow-ups and deals carry customerId / leadId / dealId links,
// so one log entry shows up on every record it concerns (a call logged on a
// deal also appears in that customer's communication history).

const db = require("./db");
const config = require("./config");
const time = require("./time");
const events = require("./events");

// ---------- form helpers ----------

function str(value, max = 500) {
  if (value === undefined || value === null) return "";
  return String(value).trim().slice(0, max);
}

function list(value) {
  if (value === undefined || value === null || value === "") return [];
  return (Array.isArray(value) ? value : [value]).map((v) => str(v, 100)).filter(Boolean);
}

function tags(value) {
  return [...new Set(String(value || "").split(",").map((t) => t.trim().toLowerCase().slice(0, 40)).filter(Boolean))];
}

function money(value) {
  const n = Number(String(value || "").replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function day(value) {
  return time.isDay(value) ? value : "";
}

function oneOf(value, allowed, fallback) {
  const keys = allowed.map((a) => (typeof a === "string" ? a : a.key));
  return keys.includes(value) ? value : fallback;
}

// A list the owner can edit, plus whatever the record already had: removing
// a choice from Settings must not wipe it from records that use it.
function keep(list, existing) {
  const extra = [].concat(existing || []).filter((v) => v && !list.includes(v));
  return extra.length ? list.concat(extra) : list;
}

function validUserId(id) {
  const u = db.users.get(id);
  return u ? u.id : "";
}

function emailLike(value) {
  const v = str(value, 200).toLowerCase();
  return v && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : "";
}

// ---------- users ----------

function activeUsers() {
  return db.users.all().filter((u) => u.active).slice().sort((a, b) => a.name.localeCompare(b.name));
}

function userName(id) {
  const u = db.users.get(id);
  return u ? u.name : "Unassigned";
}

// ---------- customers ----------

function customerFields(body, existing = {}) {
  return {
    name: str(body.name, 200),
    contactName: str(body.contactName, 200),
    contactTitle: str(body.contactTitle, 100),
    email: emailLike(body.email),
    phone: str(body.phone, 50),
    altPhone: str(body.altPhone, 50),
    address: str(body.address, 500),
    city: str(body.city, 100),
    country: str(body.country, 100),
    segment: oneOf(body.segment, keep(config.SEGMENTS, existing.segment), "Other"),
    interests: list(body.interests).filter((i) => keep(config.INTERESTS, existing.interests).includes(i)),
    tags: tags(body.tags),
    ownerId: validUserId(body.ownerId),
    quickbooksName: str(body.quickbooksName, 200),
    notes: str(body.notes, 4000),
  };
}

function findCustomerByEmail(email, exceptId) {
  const e = String(email || "").trim().toLowerCase();
  if (!e) return null;
  return db.customers.find((c) => c.id !== exceptId && (c.email || "").toLowerCase() === e);
}

function findCustomerByName(name) {
  const n = String(name || "").trim().toLowerCase();
  if (!n) return null;
  return (
    db.customers.find((c) => (c.quickbooksName || "").toLowerCase() === n) ||
    db.customers.find((c) => c.name.toLowerCase() === n)
  );
}

function createCustomer(fields, user, extra = {}) {
  const customer = db.customers.insert({ ...fields, source: "manual", createdBy: user ? user.id : "", ...extra });
  events.emit("customer.saved", { customer, user, created: true });
  return customer;
}

function updateCustomer(id, fields, user) {
  const customer = db.customers.update(id, fields);
  if (customer) events.emit("customer.saved", { customer, user, created: false });
  return customer;
}

function customerHistory(customerId) {
  return {
    deals: db.deals.filter((d) => d.customerId === customerId),
    sales: db.sales.filter((s) => s.customerId === customerId),
    activities: db.activities.filter((a) => a.customerId === customerId),
    tasks: db.tasks.filter((t) => t.customerId === customerId),
  };
}

// Customers with deals or sales on record can't be deleted (that would
// rewrite sales history); everything else about them goes with them.
function deleteCustomer(id) {
  const h = customerHistory(id);
  if (h.deals.length || h.sales.length) {
    return { ok: false, reason: "This customer has deals or sales on record, so they can't be deleted. Reassign or keep them instead." };
  }
  db.activities.removeWhere((a) => a.customerId === id);
  db.tasks.removeWhere((t) => t.customerId === id);
  db.leads.updateWhere((l) => l.customerId === id, { customerId: "" });
  db.customers.remove(id);
  return { ok: true };
}

// ---------- leads ----------

function leadFields(body, existing = {}) {
  return {
    name: str(body.name, 200),
    contactName: str(body.contactName, 200),
    email: emailLike(body.email),
    phone: str(body.phone, 50),
    city: str(body.city, 100),
    segment: oneOf(body.segment, keep(config.SEGMENTS, existing.segment), "Other"),
    interests: list(body.interests).filter((i) => keep(config.INTERESTS, existing.interests).includes(i)),
    source: oneOf(body.source, keep(config.LEAD_SOURCES, existing.source), "Other"),
    estimatedValue: money(body.estimatedValue),
    ownerId: validUserId(body.ownerId),
    notes: str(body.notes, 4000),
  };
}

function setLeadStatus(lead, status, user) {
  const next = oneOf(status, config.LEAD_STATUSES, lead.status);
  if (next === "converted" || next === lead.status) return lead;
  logSystem(user, `Lead status changed: ${config.label(config.LEAD_STATUSES, lead.status)} → ${config.label(config.LEAD_STATUSES, next)}`, { leadId: lead.id });
  return db.leads.update(lead.id, { status: next });
}

// Turns a lead into a customer (or links it to the existing customer with
// the same email), carries its history across, and optionally opens a deal.
function convertLead(lead, user, { dealTitle, dealValue } = {}) {
  let customer = findCustomerByEmail(lead.email);
  if (!customer) {
    customer = db.customers.insert({
      name: lead.name,
      contactName: lead.contactName,
      contactTitle: "",
      email: lead.email,
      phone: lead.phone,
      altPhone: "",
      address: "",
      city: lead.city,
      country: "",
      segment: lead.segment,
      interests: lead.interests || [],
      tags: [],
      ownerId: lead.ownerId || user.id,
      quickbooksName: "",
      notes: lead.notes,
      source: "lead",
      leadId: lead.id,
      createdBy: user.id,
    });
    events.emit("customer.saved", { customer, user, created: true });
  }

  const linkToCustomer = (r) => r.leadId === lead.id && !r.customerId;
  db.activities.updateWhere(linkToCustomer, { customerId: customer.id });
  db.tasks.updateWhere(linkToCustomer, { customerId: customer.id });
  db.deals.updateWhere(linkToCustomer, { customerId: customer.id });

  db.leads.update(lead.id, { status: "converted", customerId: customer.id, convertedAt: new Date().toISOString(), convertedBy: user.id });
  logSystem(user, `Lead converted to customer ${customer.name}`, { leadId: lead.id, customerId: customer.id });

  let deal = null;
  if (str(dealTitle)) {
    deal = createDeal(
      {
        title: str(dealTitle, 200),
        customerId: customer.id,
        leadId: lead.id,
        value: money(dealValue),
        stage: "qualified",
        dealType: config.DEAL_TYPES[0],
        interests: lead.interests || [],
        expectedClose: "",
        ownerId: lead.ownerId || user.id,
        notes: "",
      },
      user
    );
  }
  return { customer, deal };
}

// ---------- deals ----------

function dealFields(body, existing = {}) {
  return {
    title: str(body.title, 200),
    customerId: db.customers.get(body.customerId) ? body.customerId : "",
    leadId: db.leads.get(body.leadId) ? body.leadId : "",
    value: money(body.value),
    dealType: oneOf(body.dealType, keep(config.DEAL_TYPES, existing.dealType), config.DEAL_TYPES[0]),
    interests: list(body.interests).filter((i) => keep(config.INTERESTS, existing.interests).includes(i)),
    expectedClose: day(body.expectedClose),
    ownerId: validUserId(body.ownerId),
    notes: str(body.notes, 4000),
  };
}

function createDeal(fields, user) {
  const stage = oneOf(fields.stage, config.DEAL_STAGES, "new");
  const now = new Date().toISOString();
  const deal = db.deals.insert({
    ...fields,
    stage,
    stageChangedAt: now,
    closedAt: config.stage(stage).open ? "" : now,
    lostReason: "",
    createdBy: user.id,
  });
  logSystem(user, `Deal opened: ${deal.title} (${config.stage(stage).label})`, relationsOf(deal, "deal"));
  return deal;
}

function setDealStage(deal, stageKey, user, { lostReason } = {}) {
  const next = config.stage(oneOf(stageKey, config.DEAL_STAGES, deal.stage));
  if (next.key === deal.stage) {
    if (next.key === "lost" && lostReason !== undefined) {
      return db.deals.update(deal.id, { lostReason: oneOf(lostReason, keep(config.LOST_REASONS, deal.lostReason), "") });
    }
    return deal;
  }
  const now = new Date().toISOString();
  const changes = { stage: next.key, stageChangedAt: now };
  changes.closedAt = next.open ? "" : now;
  changes.lostReason = next.key === "lost" ? oneOf(lostReason, config.LOST_REASONS, "") : "";
  logSystem(user, `Stage changed: ${config.stage(deal.stage).label} → ${next.label}`, relationsOf(deal, "deal"));
  const updated = db.deals.update(deal.id, changes);
  if (next.key === "won") events.emit("deal.won", { deal: updated, user });
  return updated;
}

function deleteDeal(id) {
  db.activities.updateWhere((a) => a.dealId === id, { dealId: "" });
  db.tasks.updateWhere((t) => t.dealId === id, { dealId: "" });
  db.deals.remove(id);
}

// ---------- activities (communication history) ----------

function relationsOf(record, kind) {
  if (!record) return {};
  if (kind === "customer") return { customerId: record.id };
  if (kind === "lead") return { leadId: record.id, customerId: record.customerId || "" };
  if (kind === "deal") return { dealId: record.id, customerId: record.customerId || "", leadId: record.leadId || "" };
  return {};
}

// Works out the full set of links from whichever id the form supplied.
function resolveRelations(body) {
  if (body.dealId && db.deals.get(body.dealId)) return relationsOf(db.deals.get(body.dealId), "deal");
  if (body.leadId && db.leads.get(body.leadId)) return relationsOf(db.leads.get(body.leadId), "lead");
  if (body.customerId && db.customers.get(body.customerId)) return relationsOf(db.customers.get(body.customerId), "customer");
  return {};
}

function logActivity(body, user) {
  const relations = resolveRelations(body);
  const occurredAt = time.fromLocalDateTimeInput(body.occurredAt) || new Date().toISOString();
  return db.activities.insert({
    type: oneOf(body.type, config.ACTIVITY_TYPES, "note"),
    direction: oneOf(body.direction, ["outbound", "inbound", ""], ""),
    summary: str(body.summary, 4000),
    occurredAt,
    userId: user.id,
    system: false,
    customerId: relations.customerId || "",
    leadId: relations.leadId || "",
    dealId: relations.dealId || "",
  });
}

// Automatic entries (stage changes, conversions) so the history shows them.
function logSystem(user, summary, relations) {
  return db.activities.insert({
    type: "system",
    direction: "",
    summary,
    occurredAt: new Date().toISOString(),
    userId: user ? user.id : "",
    system: true,
    customerId: relations.customerId || "",
    leadId: relations.leadId || "",
    dealId: relations.dealId || "",
  });
}

// ---------- follow-up reminders (tasks) ----------

function createTask(body, user) {
  const relations = resolveRelations(body);
  return db.tasks.insert({
    title: str(body.title, 300) || "Follow up",
    notes: str(body.notes, 2000),
    dueDate: day(body.dueDate) || time.today(),
    priority: oneOf(body.priority, ["normal", "high"], "normal"),
    repeat: oneOf(body.repeat, config.TASK_REPEATS, "none"),
    assignedTo: validUserId(body.assignedTo) || user.id,
    customerId: relations.customerId || "",
    leadId: relations.leadId || "",
    dealId: relations.dealId || "",
    done: false,
    completedAt: "",
    completedBy: "",
    createdBy: user.id,
  });
}

// The next occurrence keeps the original rhythm (same weekday, or same day of
// the month) and always lands after today, even if this one was done late.
function nextDueDate(task) {
  const today = time.today();
  if (task.repeat === "monthly") {
    let k = 1;
    let next = time.addMonths(task.dueDate, k);
    while (next <= today) next = time.addMonths(task.dueDate, ++k);
    return next;
  }
  const step = (config.TASK_REPEATS.find((r) => r.key === task.repeat) || {}).days;
  if (!step) return null;
  let next = time.addDays(task.dueDate, step);
  while (next <= today) next = time.addDays(next, step);
  return next;
}

// Completing a repeating follow-up schedules the next one automatically.
function completeTask(task, user) {
  db.tasks.update(task.id, { done: true, completedAt: new Date().toISOString(), completedBy: user.id });
  if (task.repeat && task.repeat !== "none") {
    const due = nextDueDate(task);
    if (due) {
      const { id, createdAt, updatedAt, ...rest } = task;
      return db.tasks.insert({ ...rest, dueDate: due, done: false, completedAt: "", completedBy: "" });
    }
  }
  return null;
}

function reopenTask(task) {
  return db.tasks.update(task.id, { done: false, completedAt: "", completedBy: "" });
}

function snoozeTask(task, days) {
  const from = task.dueDate > time.today() ? task.dueDate : time.today();
  return db.tasks.update(task.id, { dueDate: time.addDays(from, days) });
}

// ---------- sales (invoices from QuickBooks, or logged by hand) ----------

// Optional invoice lines (from the assistant reading an order form, say):
// product, description, quantity and unit price. When lines are given the
// sale amount is their total.
function saleLines(value) {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, 50)
    .map((l) => {
      const quantity = Number(l && l.quantity);
      const unitPrice = money(l && l.unitPrice);
      const qty = Number.isFinite(quantity) && quantity > 0 ? Math.round(quantity * 1000) / 1000 : 1;
      return {
        product: str(l && l.product, 100),
        description: str(l && l.description, 300),
        quantity: qty,
        unitPrice,
        amount: Math.round(qty * unitPrice * 100) / 100,
      };
    })
    .filter((l) => (l.product || l.description) && l.amount > 0);
}

function saleFields(body) {
  const lines = saleLines(body.lines);
  const total = Math.round(lines.reduce((s, l) => s + l.amount, 0) * 100) / 100;
  return {
    date: day(body.date) || time.today(),
    amount: lines.length ? total : money(body.amount),
    number: str(body.number, 50),
    txnType: "Sale",
    memo: str(body.memo, 500),
    lines,
  };
}

function createSale(customer, fields, user, source = "manual") {
  const sale = db.sales.insert({
    ...fields,
    customerId: customer.id,
    repId: customer.ownerId || "",
    source,
    createdBy: user ? user.id : "",
  });
  events.emit("sale.created", { sale, user });
  return sale;
}

// ---------- team changes ----------

// Hands everything open that belongs to one person to another: accounts,
// unconverted leads, open deals and unfinished follow-ups.
function reassignWork(fromId, toId) {
  const counts = {
    customers: db.customers.updateWhere((c) => c.ownerId === fromId, { ownerId: toId }),
    leads: db.leads.updateWhere((l) => l.ownerId === fromId && l.status !== "converted", { ownerId: toId }),
    deals: db.deals.updateWhere((d) => d.ownerId === fromId && config.stage(d.stage).open, { ownerId: toId }),
    tasks: db.tasks.updateWhere((t) => t.assignedTo === fromId && !t.done, { assignedTo: toId }),
  };
  return counts;
}

module.exports = {
  str,
  list,
  money,
  day,
  oneOf,
  emailLike,
  activeUsers,
  userName,
  keep,
  customerFields,
  findCustomerByEmail,
  findCustomerByName,
  createCustomer,
  updateCustomer,
  customerHistory,
  deleteCustomer,
  leadFields,
  setLeadStatus,
  convertLead,
  dealFields,
  createDeal,
  setDealStage,
  deleteDeal,
  relationsOf,
  logActivity,
  logSystem,
  createTask,
  completeTask,
  reopenTask,
  snoozeTask,
  saleFields,
  createSale,
  reassignWork,
};
