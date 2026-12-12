// Which records a person may see. Owners, Operations and sales managers see everything.
// Sales reps see only their own customers, leads and deals (plus the history
// and follow-ups on them), unless the owner sets Settings → "Sales reps can
// see" to the whole customer database.
//
// Routes use these checks for lists, searches and single pages alike: a
// record someone may not see answers "not found", as if it didn't exist.

const db = require("./db");
const settings = require("./settings");

function restricted(user) {
  return Boolean(user) && user.role === "rep" && settings.get().repAccess !== "all";
}

function customer(user, c) {
  if (!c || !user) return false;
  return !restricted(user) || c.ownerId === user.id;
}

function lead(user, l) {
  if (!l || !user) return false;
  return !restricted(user) || l.ownerId === user.id;
}

function deal(user, d) {
  if (!d || !user) return false;
  if (!restricted(user) || d.ownerId === user.id) return true;
  return customer(user, db.customers.get(d.customerId)) || lead(user, db.leads.get(d.leadId));
}

// A conversation or follow-up is visible with any record it's attached to,
// and always to the person who logged it or is assigned it.
function related(user, item) {
  return (
    customer(user, item.customerId && db.customers.get(item.customerId)) ||
    lead(user, item.leadId && db.leads.get(item.leadId)) ||
    deal(user, item.dealId && db.deals.get(item.dealId))
  );
}

function activity(user, a) {
  if (!a || !user) return false;
  if (!restricted(user) || a.userId === user.id) return true;
  return related(user, a);
}

function task(user, t) {
  if (!t || !user) return false;
  if (!restricted(user) || t.assignedTo === user.id || t.createdBy === user.id) return true;
  return related(user, t);
}

module.exports = { restricted, customer, lead, deal, activity, task };
