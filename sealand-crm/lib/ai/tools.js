// What the assistant can do, as tools Claude can call.
//
// Lookups (search, open a customer, list follow-ups, sales figures) run
// straight away, limited to what the person asking may see: a sales rep's
// assistant can't read another rep's clients any more than the rep can.
//
// Changes (add a customer, log a call, record a sale...) are never saved by
// the assistant. Each one is *prepared* as a card the person checks, can
// correct, and saves with Confirm. On Confirm the same checks run again
// with that person's permissions, and the save goes through the same code
// as the CRM's own forms (so QuickBooks sync and the history work as usual).

const db = require("../db");
const config = require("../config");
const models = require("../models");
const access = require("../access");
const auth = require("../auth");
const metrics = require("../metrics");
const time = require("../time");
const guard = require("../guard");
const settings = require("../settings");
const qboClient = require("../qbo/client");
const qboSync = require("../qbo/sync");

// ---------- small helpers ----------

const S = (description, extra = {}) => ({ type: "string", description, ...extra });
const N = (description) => ({ type: "number", description });
const LIST = (description) => ({ type: "array", items: { type: "string" }, description });

function str(v, max = 500) {
  return models.str(v, max);
}

function canEditAll(user) {
  return auth.can(user, "records.editAll");
}

function userBrief(id) {
  const u = db.users.get(id);
  return u ? `${u.name} (${u.id})` : "nobody";
}

function moneyText(n) {
  return `${config.CURRENCY} $${(Number(n) || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

function digits(s) {
  return String(s || "").replace(/\D/g, "");
}

// The record a conversation, follow-up or deal is attached to, if the person may see it.
function linkTarget(input, user) {
  if (input.deal_id) {
    const d = db.deals.get(input.deal_id);
    return access.deal(user, d) ? { kind: "deal", record: d, body: { dealId: d.id } } : { error: `No deal ${input.deal_id} that you can see.` };
  }
  if (input.lead_id) {
    const l = db.leads.get(input.lead_id);
    return access.lead(user, l) ? { kind: "lead", record: l, body: { leadId: l.id } } : { error: `No lead ${input.lead_id} that you can see.` };
  }
  if (input.customer_id) {
    const c = db.customers.get(input.customer_id);
    return access.customer(user, c) ? { kind: "customer", record: c, body: { customerId: c.id } } : { error: `No customer ${input.customer_id} that you can see.` };
  }
  return null;
}

function linkLabel(t) {
  if (!t) return "";
  return t.kind === "deal" ? `Deal: ${t.record.title}` : `${t.kind === "lead" ? "Lead" : "Customer"}: ${t.record.name}`;
}

function linkUrl(t) {
  return t ? `/${t.kind === "deal" ? "deals" : t.kind === "lead" ? "leads" : "customers"}/${t.record.id}` : "/";
}

function oneOfList(value, list) {
  const v = String(value || "").trim().toLowerCase();
  if (!v) return "";
  return list.find((x) => x.toLowerCase() === v) || list.find((x) => x.toLowerCase().startsWith(v)) || "";
}

function products(value) {
  const list = Array.isArray(value) ? value : value ? [value] : [];
  return [...new Set(list.map((p) => oneOfList(p, config.INTERESTS)).filter(Boolean))];
}

function stageKey(value, allowed = config.DEAL_STAGES) {
  const v = String(value || "").trim().toLowerCase();
  const s = allowed.find((x) => x.key === v || x.label.toLowerCase() === v);
  return s ? s.key : "";
}

function activityType(value) {
  const v = String(value || "").trim().toLowerCase();
  const t = config.ACTIVITY_TYPES.find((x) => x.key === v || x.label.toLowerCase() === v);
  return t ? t.key : "note";
}

function teamMember(id, user) {
  const u = db.users.get(id);
  if (!u || !u.active) return "";
  return canEditAll(user) || u.id === user.id ? u.id : "";
}

function qboNote(kind, user) {
  if (!qboClient.connected()) return "";
  const s = settings.get();
  const wait = !qboSync.canSendDirectly(user);
  if (kind === "customer") return s.qboPushCustomers ? "Also added to QuickBooks." : "";
  if (kind === "sale") return s.qboPushSales ? (wait ? "Becomes a QuickBooks invoice once an owner or manager approves it." : "Also creates an invoice in QuickBooks (not emailed to the customer).") : "";
  if (kind === "won") return s.qboOnWon !== "none" ? `${wait ? "After approval, becomes" : "Also becomes"} a QuickBooks ${s.qboOnWon === "invoice" ? "invoice" : "estimate"}.` : "";
  return "";
}

// Editable fields shown on a confirmation card.
function field(key, label, value, type = "text", extra = {}) {
  return { key, label, value: value === undefined || value === null ? "" : value, type, ...extra };
}

// ---------- lookups ----------

const lookups = {
  search_crm: {
    description:
      "Find customers, leads and deals by name, contact person, phone number, email, city or QuickBooks name. Always search before adding a customer or lead, to avoid duplicates, and to find the id of a record mentioned by name or on a document.",
    input_schema: { type: "object", properties: { query: S("Words or a phone number to look for") }, required: ["query"] },
    run(input, { user }) {
      const q = str(input.query, 100).toLowerCase();
      if (!q) return { error: "Give something to search for." };
      const qd = digits(q);
      const hit = (...vals) => vals.some((v) => String(v || "").toLowerCase().includes(q)) || (qd.length >= 5 && vals.some((v) => digits(v).includes(qd)));
      const customers = db.customers.all().filter((c) => access.customer(user, c) && hit(c.name, c.contactName, c.email, c.phone, c.altPhone, c.city, c.quickbooksName)).slice(0, 8);
      const leads = db.leads.all().filter((l) => access.lead(user, l) && hit(l.name, l.contactName, l.email, l.phone, l.city)).slice(0, 8);
      const deals = db.deals.all().filter((d) => access.deal(user, d) && hit(d.title)).slice(0, 8);
      return {
        customers: customers.map((c) => ({ id: c.id, name: c.name, contact: c.contactName, phone: c.phone, email: c.email, city: c.city, account_rep: models.userName(c.ownerId) })),
        leads: leads.map((l) => ({ id: l.id, name: l.name, contact: l.contactName, phone: l.phone, status: l.status, owner: models.userName(l.ownerId) })),
        deals: deals.map((d) => ({ id: d.id, title: d.title, stage: config.stage(d.stage).label, value: d.value, owner: models.userName(d.ownerId) })),
        note: customers.length + leads.length + deals.length ? undefined : "Nothing found among the records this person can see.",
      };
    },
  },

  get_customer: {
    description: "Everything about one customer: contact details, account rep, retention status, purchases, unpaid invoices, open deals, follow-ups and recent conversations.",
    input_schema: { type: "object", properties: { customer_id: S("Customer id, e.g. CUS-1A2B3C4D") }, required: ["customer_id"] },
    run(input, { user, req }) {
      const c = db.customers.get(input.customer_id);
      if (!access.customer(user, c)) return { error: "No customer with that id that this person can see." };
      guard.recordView(req, "customer", c);
      const st = metrics.customerStats().get(c.id) || {};
      const h = models.customerHistory(c.id);
      const unpaid = h.sales.filter((s) => s.balance > 0);
      return {
        id: c.id,
        link: `/customers/${c.id}`,
        name: c.name,
        contact: c.contactName,
        contact_title: c.contactTitle,
        phone: c.phone,
        other_phone: c.altPhone,
        email: c.email,
        address: [c.address, c.city, c.country].filter(Boolean).join(", "),
        customer_type: c.segment,
        products: c.interests,
        tags: c.tags,
        account_rep: userBrief(c.ownerId),
        in_quickbooks: Boolean((c.qbo && c.qbo.id) || c.quickbooksName),
        notes: c.notes,
        retention_status: metrics.retentionMeta(st.status).label,
        last_purchase: st.lastPurchase || "never",
        days_since_last_purchase: st.daysSince,
        usual_days_between_orders: st.avgInterval,
        due_to_reorder: metrics.isDueToReorder(st),
        purchases: st.purchaseCount,
        revenue_total: st.revenue,
        revenue_last_90_days: st.revenue90,
        unpaid_invoices: unpaid.slice(0, 10).map((s) => ({ number: s.number, date: s.date, amount: s.amount, balance: s.balance, due: s.dueDate })),
        open_deals: h.deals.filter((d) => config.stage(d.stage).open).map((d) => ({ id: d.id, title: d.title, stage: config.stage(d.stage).label, value: d.value, expected_close: d.expectedClose })),
        open_followups: h.tasks.filter((t) => !t.done).map((t) => ({ id: t.id, title: t.title, due: t.dueDate, assigned_to: models.userName(t.assignedTo) })),
        recent_sales: h.sales.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8).map((s) => ({ date: s.date, amount: s.amount, number: s.number, type: s.txnType })),
        recent_conversations: h.activities
          .slice()
          .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
          .slice(0, 10)
          .map((a) => ({ when: time.fmtDateTime(a.occurredAt), type: a.type, by: models.userName(a.userId), summary: a.summary.slice(0, 400) })),
      };
    },
  },

  get_lead: {
    description: "Details of one lead (possible customer), with its conversations and follow-ups.",
    input_schema: { type: "object", properties: { lead_id: S("Lead id, e.g. LEAD-1A2B3C4D") }, required: ["lead_id"] },
    run(input, { user, req }) {
      const l = db.leads.get(input.lead_id);
      if (!access.lead(user, l)) return { error: "No lead with that id that this person can see." };
      guard.recordView(req, "lead", l);
      return {
        id: l.id,
        link: `/leads/${l.id}`,
        name: l.name,
        contact: l.contactName,
        phone: l.phone,
        email: l.email,
        city: l.city,
        customer_type: l.segment,
        products: l.interests,
        source: l.source,
        status: config.label(config.LEAD_STATUSES, l.status),
        estimated_monthly_value: l.estimatedValue,
        owner: userBrief(l.ownerId),
        notes: l.notes,
        converted_to_customer: l.customerId || null,
        conversations: db.activities.filter((a) => a.leadId === l.id).slice(-10).map((a) => ({ when: time.fmtDateTime(a.occurredAt), type: a.type, summary: a.summary.slice(0, 400) })),
        open_followups: db.tasks.filter((t) => t.leadId === l.id && !t.done).map((t) => ({ title: t.title, due: t.dueDate })),
      };
    },
  },

  get_deal: {
    description: "Details of one deal in the sales pipeline.",
    input_schema: { type: "object", properties: { deal_id: S("Deal id, e.g. DEAL-1A2B3C4D") }, required: ["deal_id"] },
    run(input, { user }) {
      const d = db.deals.get(input.deal_id);
      if (!access.deal(user, d)) return { error: "No deal with that id that this person can see." };
      const c = db.customers.get(d.customerId);
      const l = db.leads.get(d.leadId);
      return {
        id: d.id,
        link: `/deals/${d.id}`,
        title: d.title,
        customer: c ? { id: c.id, name: c.name } : null,
        lead: l ? { id: l.id, name: l.name } : null,
        stage: config.stage(d.stage).label,
        value: d.value,
        type: d.dealType,
        products: d.interests,
        expected_close: d.expectedClose,
        owner: userBrief(d.ownerId),
        lost_reason: d.lostReason,
        notes: d.notes,
        in_quickbooks: d.qbo && d.qbo.id ? `${d.qbo.type} ${d.qbo.docNumber || d.qbo.id}` : null,
        history: db.activities.filter((a) => a.dealId === d.id).slice(-10).map((a) => ({ when: time.fmtDateTime(a.occurredAt), summary: a.summary.slice(0, 300) })),
      };
    },
  },

  list_followups: {
    description: "Open follow-up reminders: overdue, due today, or due in the next 7 days. Managers and owners can ask for the whole team's.",
    input_schema: {
      type: "object",
      properties: {
        when: S("Which ones", { enum: ["overdue_and_today", "next_7_days", "all_open"] }),
        whose: S("'me' (default), 'team' (managers and owners only), or a team member's id"),
      },
    },
    run(input, { user }) {
      const ref = time.today();
      const whose = canEditAll(user) ? String(input.whose || "me") : "me";
      const when = input.when || "overdue_and_today";
      const rows = db.tasks
        .all()
        .filter((t) => !t.done && access.task(user, t))
        .filter((t) => (whose === "me" ? t.assignedTo === user.id : whose === "team" ? true : t.assignedTo === whose))
        .filter((t) => (when === "overdue_and_today" ? t.dueDate <= ref : when === "next_7_days" ? t.dueDate <= time.addDays(ref, 7) : true))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 40);
      return {
        today: ref,
        followups: rows.map((t) => {
          const about = t.customerId ? db.customers.get(t.customerId) : t.leadId ? db.leads.get(t.leadId) : null;
          return { id: t.id, title: t.title, due: t.dueDate, overdue: t.dueDate < ref, priority: t.priority, about: about ? `${about.name} (${about.id})` : "", phone: about ? about.phone : "", assigned_to: models.userName(t.assignedTo), notes: t.notes.slice(0, 200) };
        }),
      };
    },
  },

  sales_figures: {
    description: "Sales performance for a period: won deals, invoiced sales, target and progress, open pipeline, conversations logged. Sales reps get their own figures; managers and owners get each rep's.",
    input_schema: {
      type: "object",
      properties: { period: S("Period", { enum: time.PERIODS.filter((p) => p.key !== "custom").map((p) => p.key) }) },
    },
    run(input, { user }) {
      const p = time.PERIODS.some((x) => x.key === input.period && x.key !== "custom") ? input.period : "this-month";
      const range = time.resolvePeriod(p, null, null);
      const team = auth.can(user, "reports.team");
      const report = metrics.salesReport({ from: range.from, to: range.to, repIds: team ? null : [user.id] });
      const row = (r) => ({ name: r.name, target: r.target, achieved: r.achieved, progress: r.attainment === null ? null : `${Math.round(r.attainment * 100)}%`, won_deals: r.wonCount, won_value: r.wonValue, lost_deals: r.lostCount, invoiced_sales: r.salesValue, open_deals: r.openCount, open_value: r.openValue, conversations_logged: r.activities, new_leads: r.leadsNew });
      return { period: `${range.from} to ${range.to}`, targets_measure: config.TARGET_BASIS === "sales" ? "invoiced sales" : "won deals", people: report.rows.map(row), totals: row({ name: "Total", ...report.totals }) };
    },
  },

  customers_to_contact: {
    description: "Customers who need attention: regular buyers who are overdue to reorder, and customers who are At risk (haven't bought for a while). Limited to the person's own accounts unless they're a manager or owner.",
    input_schema: { type: "object", properties: { mine_only: { type: "boolean", description: "Managers and owners: true for only their own accounts (default: the whole team). Sales reps always get their own." } } },
    run(input, { user }) {
      const stats = metrics.customerStats();
      // Sales reps always see their own; managers and owners see the whole team
      // unless they ask for just their own accounts.
      const mineOnly = !canEditAll(user) || input.mine_only === true;
      const list = db.customers.all().filter((c) => access.customer(user, c) && (!mineOnly || c.ownerId === user.id));
      const pick = (test) =>
        list
          .filter((c) => test(stats.get(c.id)))
          .sort((a, b) => stats.get(b.id).revenue - stats.get(a.id).revenue)
          .slice(0, 15)
          .map((c) => {
            const st = stats.get(c.id);
            return { id: c.id, name: c.name, phone: c.phone, last_purchase: st.lastPurchase, days_since: st.daysSince, usual_gap_days: st.avgInterval, revenue_90_days: st.revenue90, account_rep: models.userName(c.ownerId) };
          });
      return { due_to_reorder: pick((st) => metrics.isDueToReorder(st)), at_risk: pick((st) => st && st.status === "at-risk" && !metrics.isDueToReorder(st)) };
    },
  },

  quickbooks_products: {
    description: "The products and services set up in QuickBooks (names and prices), to use as invoice line names when recording a sale.",
    input_schema: { type: "object", properties: {} },
    run() {
      if (!qboClient.connected()) return { connected: false, note: "QuickBooks Online isn't connected, so there's no product list. Lines are kept in the CRM only." };
      return { connected: true, products: (qboClient.state().items || []).slice(0, 200).map((i) => ({ name: i.name, type: i.type, price: i.price })) };
    },
  },
};

// ---------- changes (prepared, then confirmed) ----------

const CUSTOMER_PROPS = {
  name: S("Business name, or the person's full name for an individual"),
  contact_name: S("Main contact person"),
  contact_title: S("Their job title, e.g. Head chef"),
  email: S("Email address"),
  phone: S("Main phone number"),
  other_phone: S("Second phone number"),
  address: S("Street address"),
  city: S("Town or city"),
  country: S("Country"),
  customer_type: S("One of the customer types listed in the system prompt"),
  products: LIST("Products they buy or want, from the product list in the system prompt"),
  notes: S("Anything else useful"),
};

const changes = {
  create_customer: {
    title: "Add customer",
    description: "Prepare a new customer for the person to confirm. Search first: if the business is already a customer, use update_customer instead.",
    input_schema: {
      type: "object",
      properties: { ...CUSTOMER_PROPS, account_rep_id: S("Team member id to look after this account (managers and owners only; default: the person asking)"), allow_same_name: { type: "boolean", description: "True only if the person confirmed it's a different business with the same name as an existing customer" } },
      required: ["name"],
    },
    prepare(input, { user }) {
      const body = {
        name: input.name,
        contactName: input.contact_name,
        contactTitle: input.contact_title,
        email: input.email,
        phone: input.phone,
        altPhone: input.other_phone,
        address: input.address,
        city: input.city,
        country: input.country,
        segment: oneOfList(input.customer_type, config.SEGMENTS) || "Other",
        interests: products(input.products),
        tags: "",
        ownerId: teamMember(input.account_rep_id, user) || user.id,
        quickbooksName: "",
        notes: input.notes,
      };
      const fields = models.customerFields(body);
      if (access.restricted(user)) fields.ownerId = user.id;
      if (!fields.name) return { error: "A customer needs a name." };
      if (str(input.email) && !fields.email) return { error: `"${input.email}" isn't a valid email address; leave it out or correct it.` };
      const sameEmail = models.findCustomerByEmail(fields.email);
      if (sameEmail) return { error: `Customer ${sameEmail.name} (${sameEmail.id}) already uses that email. Update that customer instead.` };
      const sameName = db.customers.find((c) => c.name.toLowerCase() === fields.name.toLowerCase());
      if (sameName && !input.allow_same_name) {
        return { error: `There's already a customer called ${sameName.name}${access.customer(user, sameName) ? ` (${sameName.id})` : " (looked after by another rep)"}. Ask the person whether it's the same business before adding another.` };
      }
      return {
        input: fields,
        fields: [
          field("name", "Business name", fields.name),
          field("contactName", "Contact", fields.contactName),
          field("contactTitle", "Contact's title", fields.contactTitle),
          field("phone", "Phone", fields.phone, "tel"),
          field("altPhone", "Other phone", fields.altPhone, "tel"),
          field("email", "Email", fields.email, "email"),
          field("address", "Address", fields.address),
          field("city", "City", fields.city),
          field("country", "Country", fields.country),
          field("segment", "Customer type", fields.segment, "select", { options: config.SEGMENTS }),
          field("notes", "Notes", fields.notes, "textarea"),
        ],
        facts: [["Products", fields.interests.join(", ") || "—"], ["Looked after by", models.userName(fields.ownerId)]],
        note: qboNote("customer", user),
      };
    },
    edit(input, values) {
      return { ...input, ...pickStrings(values, ["name", "contactName", "contactTitle", "phone", "altPhone", "email", "address", "city", "country", "segment", "notes"]) };
    },
    execute(input, { user }) {
      const fields = models.customerFields({ ...input, tags: "" });
      fields.interests = input.interests;
      if (!fields.name) return { error: "A customer needs a name." };
      const dupe = models.findCustomerByEmail(fields.email);
      if (dupe) return { error: `Customer ${dupe.name} already uses that email.` };
      fields.ownerId = canEditAll(user) && teamMember(input.ownerId, user) ? input.ownerId : user.id;
      const c = models.createCustomer(fields, user, { source: "assistant" });
      return { text: `Added customer ${c.name} (${c.id}).`, link: `/customers/${c.id}`, label: c.name };
    },
  },

  update_customer: {
    title: "Update customer",
    description: "Prepare changes to an existing customer's details. Only include the fields that change.",
    input_schema: {
      type: "object",
      properties: { customer_id: S("The customer's id"), ...Object.fromEntries(Object.entries(CUSTOMER_PROPS).filter(([k]) => k !== "products")), add_products: LIST("Products to add to what they buy") },
      required: ["customer_id"],
    },
    prepare(input, { user }) {
      const c = db.customers.get(input.customer_id);
      if (!access.customer(user, c)) return { error: "No customer with that id that this person can see." };
      const map = { name: "name", contact_name: "contactName", contact_title: "contactTitle", email: "email", phone: "phone", other_phone: "altPhone", address: "address", city: "city", country: "country", notes: "notes" };
      const next = {};
      for (const [k, key] of Object.entries(map)) if (input[k] !== undefined && str(input[k], 4000) !== (c[key] || "")) next[key] = str(input[k], key === "notes" ? 4000 : 500);
      if (input.customer_type) {
        const seg = oneOfList(input.customer_type, config.SEGMENTS);
        if (seg && seg !== c.segment) next.segment = seg;
      }
      const addProducts = products(input.add_products).filter((p) => !(c.interests || []).includes(p));
      if (next.email !== undefined && next.email && !models.emailLike(next.email)) return { error: `"${next.email}" isn't a valid email address.` };
      if (!Object.keys(next).length && !addProducts.length) return { error: "Nothing would change: those details are already on the customer." };
      const labels = { name: "Business name", contactName: "Contact", contactTitle: "Contact's title", email: "Email", phone: "Phone", altPhone: "Other phone", address: "Address", city: "City", country: "Country", notes: "Notes", segment: "Customer type" };
      return {
        input: { customerId: c.id, changes: next, addProducts },
        target: { label: c.name, link: `/customers/${c.id}` },
        fields: Object.entries(next).map(([k, v]) => field(k, `${labels[k]}${c[k] ? ` (was: ${String(c[k]).slice(0, 60)})` : ""}`, v, k === "notes" ? "textarea" : k === "segment" ? "select" : "text", k === "segment" ? { options: config.SEGMENTS } : {})),
        facts: addProducts.length ? [["Add products", addProducts.join(", ")]] : [],
        note: qboNote("customer", user),
      };
    },
    edit(input, values) {
      const changes = { ...input.changes };
      for (const k of Object.keys(changes)) if (typeof values[k] === "string") changes[k] = values[k];
      return { ...input, changes };
    },
    execute(input, { user }) {
      const c = db.customers.get(input.customerId);
      if (!access.customer(user, c) || !auth.canEdit(user, "customer", c)) return { error: "That customer isn't available to you." };
      const body = { ...c, tags: (c.tags || []).join(", "), ...input.changes, interests: [...new Set([...(c.interests || []), ...(input.addProducts || [])])] };
      const fields = models.customerFields(body, c);
      if (!fields.name) return { error: "A customer needs a name." };
      if (!canEditAll(user)) fields.ownerId = c.ownerId;
      const dupe = models.findCustomerByEmail(fields.email, c.id);
      if (dupe) return { error: `Customer ${dupe.name} already uses that email.` };
      models.updateCustomer(c.id, fields, user);
      return { text: `Updated ${fields.name}.`, link: `/customers/${c.id}`, label: fields.name };
    },
  },

  create_lead: {
    title: "Add lead",
    description: "Prepare a new lead (a business that might buy but hasn't yet), e.g. from a business card or an enquiry. Search first to avoid duplicates.",
    input_schema: {
      type: "object",
      properties: {
        name: S("Business name"),
        contact_name: S("Contact person"),
        email: S("Email"),
        phone: S("Phone"),
        city: S("Town or city"),
        customer_type: S("One of the customer types"),
        products: LIST("Products they're interested in"),
        source: S("How the lead came in: one of the lead sources"),
        estimated_monthly_value: N("Rough value per month, in JMD"),
        notes: S("Notes"),
      },
      required: ["name"],
    },
    prepare(input, { user }) {
      const fields = models.leadFields({
        name: input.name,
        contactName: input.contact_name,
        email: input.email,
        phone: input.phone,
        city: input.city,
        segment: oneOfList(input.customer_type, config.SEGMENTS) || "Other",
        interests: products(input.products),
        source: oneOfList(input.source, config.LEAD_SOURCES) || "Other",
        estimatedValue: input.estimated_monthly_value,
        ownerId: user.id,
        notes: input.notes,
      });
      if (!fields.name) return { error: "A lead needs a name." };
      if (str(input.email) && !fields.email) return { error: `"${input.email}" isn't a valid email address.` };
      const same = db.leads.find((l) => l.status !== "converted" && l.name.toLowerCase() === fields.name.toLowerCase());
      if (same) return { error: `There's already a lead called ${same.name}${access.lead(user, same) ? ` (${same.id})` : ""}. Check with the person before adding another.` };
      const customer = db.customers.find((c) => c.name.toLowerCase() === fields.name.toLowerCase());
      if (customer) return { error: `${customer.name} is already a customer. Log a conversation or open a deal for them instead.` };
      return {
        input: fields,
        fields: [
          field("name", "Business name", fields.name),
          field("contactName", "Contact", fields.contactName),
          field("phone", "Phone", fields.phone, "tel"),
          field("email", "Email", fields.email, "email"),
          field("city", "City", fields.city),
          field("segment", "Customer type", fields.segment, "select", { options: config.SEGMENTS }),
          field("source", "Lead source", fields.source, "select", { options: config.LEAD_SOURCES }),
          field("estimatedValue", "Est. monthly value (JMD)", fields.estimatedValue || "", "number"),
          field("notes", "Notes", fields.notes, "textarea"),
        ],
        facts: [["Products", fields.interests.join(", ") || "—"], ["Owner", models.userName(user.id)]],
      };
    },
    edit(input, values) {
      return { ...input, ...pickStrings(values, ["name", "contactName", "phone", "email", "city", "segment", "source", "estimatedValue", "notes"]) };
    },
    execute(input, { user }) {
      const fields = models.leadFields(input, {});
      fields.interests = input.interests;
      fields.ownerId = user.id;
      if (!fields.name) return { error: "A lead needs a name." };
      const lead = db.leads.insert({ ...fields, status: "new", customerId: "", createdBy: user.id });
      models.logSystem(user, "Lead added by the assistant", { leadId: lead.id });
      return { text: `Added lead ${lead.name} (${lead.id}).`, link: `/leads/${lead.id}`, label: lead.name };
    },
  },

  log_conversation: {
    title: "Log a conversation",
    description: "Prepare an entry in the communication history (a call, WhatsApp, email, SMS, meeting, site visit or note) on a customer, lead or deal. Give exactly one of customer_id, lead_id or deal_id.",
    input_schema: {
      type: "object",
      properties: {
        customer_id: S("Customer id"),
        lead_id: S("Lead id"),
        deal_id: S("Deal id"),
        type: S("call, whatsapp, email, sms, meeting, visit or note"),
        direction: S("outbound (we contacted them) or inbound (they contacted us)", { enum: ["outbound", "inbound"] }),
        summary: S("What was said, in a sentence or two"),
        when: S("When it happened, local time 'YYYY-MM-DDTHH:MM'; leave out for now"),
      },
      required: ["summary"],
    },
    prepare(input, { user }) {
      const t = linkTarget(input, user);
      if (!t) return { error: "Say which customer, lead or deal this conversation was with (search for it first)." };
      if (t.error) return { error: t.error };
      const summary = str(input.summary, 4000);
      if (!summary) return { error: "The summary is empty." };
      const when = time.fromLocalDateTimeInput(input.when) ? input.when : "";
      return {
        input: { ...t.body, type: activityType(input.type), direction: ["outbound", "inbound"].includes(input.direction) ? input.direction : "", summary, occurredAt: when },
        target: { label: linkLabel(t), link: linkUrl(t) },
        fields: [
          field("type", "Type", activityType(input.type), "select", { options: config.ACTIVITY_TYPES.map((a) => ({ value: a.key, label: a.label })) }),
          field("summary", "Summary", summary, "textarea"),
          field("occurredAt", "When (blank = now)", when, "datetime-local"),
        ],
      };
    },
    edit(input, values) {
      return { ...input, ...pickStrings(values, ["type", "summary", "occurredAt"]) };
    },
    execute(input, { user }) {
      const t = linkTarget({ customer_id: input.customerId, lead_id: input.leadId, deal_id: input.dealId }, user);
      if (!t || t.error) return { error: "That record isn't available to you." };
      if (!str(input.summary)) return { error: "The summary is empty." };
      const a = models.logActivity({ ...input, type: activityType(input.type) }, user);
      return { text: `Logged on ${linkLabel(t)}.`, link: linkUrl(t), label: a.summary.slice(0, 80) };
    },
  },

  create_followup: {
    title: "Add follow-up reminder",
    description: "Prepare a follow-up reminder, optionally on a customer, lead or deal.",
    input_schema: {
      type: "object",
      properties: {
        title: S("What to do, e.g. 'Call to confirm Friday shrimp order'"),
        due_date: S("Date YYYY-MM-DD"),
        notes: S("Details"),
        priority: S("normal or high", { enum: ["normal", "high"] }),
        repeat: S("Repeat", { enum: config.TASK_REPEATS.map((r) => r.key) }),
        customer_id: S("Customer id"),
        lead_id: S("Lead id"),
        deal_id: S("Deal id"),
        assigned_to: S("Team member id (managers and owners only; default: the person asking)"),
      },
      required: ["title", "due_date"],
    },
    prepare(input, { user }) {
      const t = linkTarget(input, user);
      if (t && t.error) return { error: t.error };
      const title = str(input.title, 300);
      if (!title) return { error: "Give the follow-up a title." };
      if (!time.isDay(input.due_date)) return { error: "Give the due date as YYYY-MM-DD." };
      const assignedTo = teamMember(input.assigned_to, user) || user.id;
      return {
        input: { ...(t ? t.body : {}), title, dueDate: input.due_date, notes: str(input.notes, 2000), priority: input.priority === "high" ? "high" : "normal", repeat: config.TASK_REPEATS.some((r) => r.key === input.repeat) ? input.repeat : "none", assignedTo },
        target: t ? { label: linkLabel(t), link: linkUrl(t) } : null,
        fields: [
          field("title", "Follow-up", title),
          field("dueDate", "Due", input.due_date, "date"),
          field("priority", "Priority", input.priority === "high" ? "high" : "normal", "select", { options: [{ value: "normal", label: "Normal" }, { value: "high", label: "High" }] }),
          field("notes", "Notes", str(input.notes, 2000), "textarea"),
        ],
        facts: [["For", models.userName(assignedTo)], ...(input.repeat && input.repeat !== "none" ? [["Repeats", config.label(config.TASK_REPEATS, input.repeat)]] : [])],
      };
    },
    edit(input, values) {
      return { ...input, ...pickStrings(values, ["title", "dueDate", "priority", "notes"]) };
    },
    execute(input, { user }) {
      const t = linkTarget({ customer_id: input.customerId, lead_id: input.leadId, deal_id: input.dealId }, user);
      if (t && t.error) return { error: "That record isn't available to you." };
      const task = models.createTask({ ...input, assignedTo: teamMember(input.assignedTo, user) || user.id }, user);
      return { text: `Follow-up added for ${time.fmtDate(task.dueDate)}.`, link: t ? linkUrl(t) : "/tasks", label: task.title };
    },
  },

  create_deal: {
    title: "Open a deal",
    description: "Prepare a new deal in the sales pipeline for a customer or lead. Give customer_id or lead_id.",
    input_schema: {
      type: "object",
      properties: {
        title: S("Short name, e.g. 'Weekly shrimp supply'"),
        customer_id: S("Customer id"),
        lead_id: S("Lead id"),
        value: N("Value in JMD"),
        stage: S("Starting stage", { enum: config.OPEN_STAGES.map((s) => s.key) }),
        deal_type: S("One of the deal types"),
        products: LIST("Products in the deal"),
        expected_close: S("Expected close date YYYY-MM-DD"),
        notes: S("Notes"),
      },
      required: ["title"],
    },
    prepare(input, { user }) {
      const t = linkTarget({ customer_id: input.customer_id, lead_id: input.lead_id }, user);
      if (!t) return { error: "A deal must be with a customer or a lead (search for it first)." };
      if (t.error) return { error: t.error };
      const fields = models.dealFields({
        title: input.title,
        customerId: t.kind === "customer" ? t.record.id : t.record.customerId || "",
        leadId: t.kind === "lead" ? t.record.id : "",
        value: input.value,
        dealType: oneOfList(input.deal_type, config.DEAL_TYPES) || config.DEAL_TYPES[0],
        interests: products(input.products),
        expectedClose: input.expected_close,
        ownerId: user.id,
        notes: input.notes,
      });
      if (!fields.title) return { error: "Give the deal a short name." };
      fields.stage = stageKey(input.stage, config.OPEN_STAGES) || "new";
      fields.ownerId = (t.kind === "customer" && canEditAll(user) && t.record.ownerId) || user.id;
      return {
        input: fields,
        target: { label: linkLabel(t), link: linkUrl(t) },
        fields: [
          field("title", "Deal", fields.title),
          field("value", "Value (JMD)", fields.value || "", "number"),
          field("stage", "Stage", fields.stage, "select", { options: config.OPEN_STAGES.map((s) => ({ value: s.key, label: s.label })) }),
          field("expectedClose", "Expected close", fields.expectedClose, "date"),
          field("notes", "Notes", fields.notes, "textarea"),
        ],
        facts: [["Products", fields.interests.join(", ") || "—"], ["Owner", models.userName(fields.ownerId)]],
      };
    },
    edit(input, values) {
      return { ...input, ...pickStrings(values, ["title", "value", "stage", "expectedClose", "notes"]) };
    },
    execute(input, { user }) {
      const t = linkTarget({ customer_id: input.customerId, lead_id: input.leadId }, user);
      if (!t || t.error) return { error: "That customer or lead isn't available to you." };
      const fields = models.dealFields(input, {});
      fields.interests = input.interests;
      fields.stage = stageKey(input.stage, config.OPEN_STAGES) || "new";
      fields.ownerId = canEditAll(user) && db.users.get(input.ownerId) ? input.ownerId : user.id;
      if (!fields.title) return { error: "Give the deal a short name." };
      const deal = models.createDeal(fields, user);
      return { text: `Deal opened: ${deal.title}.`, link: `/deals/${deal.id}`, label: deal.title };
    },
  },

  move_deal: {
    title: "Change deal stage",
    description: "Prepare moving a deal to another pipeline stage, including Won or Lost.",
    input_schema: {
      type: "object",
      properties: { deal_id: S("Deal id"), stage: S("New stage", { enum: config.DEAL_STAGES.map((s) => s.key) }), lost_reason: S("If lost: one of the lost reasons") },
      required: ["deal_id", "stage"],
    },
    prepare(input, { user }) {
      const d = db.deals.get(input.deal_id);
      if (!access.deal(user, d)) return { error: "No deal with that id that this person can see." };
      if (!auth.canEdit(user, "deal", d)) return { error: "Only the deal's owner or a manager can change this deal." };
      const stage = stageKey(input.stage);
      if (!stage) return { error: "Unknown stage." };
      if (stage === d.stage) return { error: `The deal is already at ${config.stage(stage).label}.` };
      const lostReason = stage === "lost" ? oneOfList(input.lost_reason, config.LOST_REASONS) : "";
      return {
        input: { dealId: d.id, stage, lostReason },
        target: { label: `Deal: ${d.title}`, link: `/deals/${d.id}` },
        fields: stage === "lost" ? [field("lostReason", "Why it was lost", lostReason, "select", { options: ["", ...config.LOST_REASONS] })] : [],
        facts: [["From", config.stage(d.stage).label], ["To", config.stage(stage).label], ...(stage === "won" ? [["Value", moneyText(d.value)]] : [])],
        note: stage === "won" && d.customerId && d.value > 0 ? qboNote("won", user) : "",
      };
    },
    edit(input, values) {
      return { ...input, ...pickStrings(values, ["lostReason"]) };
    },
    execute(input, { user }) {
      const d = db.deals.get(input.dealId);
      if (!access.deal(user, d) || !auth.canEdit(user, "deal", d)) return { error: "That deal isn't available to you." };
      const updated = models.setDealStage(d, input.stage, user, { lostReason: input.lostReason });
      return { text: `${updated.title} is now at ${config.stage(updated.stage).label}.`, link: `/deals/${d.id}`, label: updated.title };
    },
  },

  convert_lead: {
    title: "Convert lead to customer",
    description: "Prepare turning a lead into a customer (when they're ready to buy), optionally opening a deal at the same time.",
    input_schema: { type: "object", properties: { lead_id: S("Lead id"), deal_title: S("Optional deal to open"), deal_value: N("Optional deal value in JMD") }, required: ["lead_id"] },
    prepare(input, { user }) {
      const l = db.leads.get(input.lead_id);
      if (!access.lead(user, l)) return { error: "No lead with that id that this person can see." };
      if (!auth.canEdit(user, "lead", l)) return { error: "Only the lead's owner or a manager can convert it." };
      if (l.status === "converted") return { error: "That lead is already a customer." };
      return {
        input: { leadId: l.id, dealTitle: str(input.deal_title, 200), dealValue: models.money(input.deal_value) },
        target: { label: `Lead: ${l.name}`, link: `/leads/${l.id}` },
        fields: [field("dealTitle", "Open a deal (optional)", str(input.deal_title, 200)), field("dealValue", "Deal value (JMD)", models.money(input.deal_value) || "", "number")],
        note: qboNote("customer", user),
      };
    },
    edit(input, values) {
      return { ...input, ...pickStrings(values, ["dealTitle", "dealValue"]) };
    },
    execute(input, { user }) {
      const l = db.leads.get(input.leadId);
      if (!access.lead(user, l) || !auth.canEdit(user, "lead", l) || l.status === "converted") return { error: "That lead can't be converted (already converted, or not yours)." };
      const { customer } = models.convertLead(l, user, { dealTitle: input.dealTitle, dealValue: input.dealValue });
      return { text: `${l.name} is now a customer.`, link: `/customers/${customer.id}`, label: customer.name };
    },
  },

  record_sale: {
    title: "Record a sale",
    description:
      "Prepare a sale (an order delivered or invoiced) for a customer, e.g. from a photo of an order form, delivery slip or invoice. Give the product lines when the paper shows them; the total is worked out from the lines. With QuickBooks Online connected this also creates a QuickBooks invoice, so check the paper isn't already a QuickBooks invoice (if it shows a QuickBooks invoice number that's already in the customer's sales, don't record it again).",
    input_schema: {
      type: "object",
      properties: {
        customer_id: S("Customer id"),
        date: S("Sale date YYYY-MM-DD (default today)"),
        reference_number: S("Order, slip or invoice number on the paper, if any"),
        memo: S("Short note, e.g. 'Delivered to kitchen, signed by chef'"),
        lines: {
          type: "array",
          description: "Product lines",
          items: {
            type: "object",
            properties: { product: S("Product name"), description: S("Details, e.g. size or grade"), quantity: N("Quantity"), unit_price: N("Price per unit in JMD") },
            required: ["unit_price"],
          },
        },
        amount: N("Total in JMD, only when there are no lines"),
      },
      required: ["customer_id"],
    },
    prepare(input, { user }) {
      const c = db.customers.get(input.customer_id);
      if (!access.customer(user, c)) return { error: "No customer with that id that this person can see. Search for them, or add them first." };
      const fields = models.saleFields({
        date: input.date,
        amount: input.amount,
        number: input.reference_number,
        memo: input.memo,
        lines: (input.lines || []).map((l) => ({ product: l.product, description: l.description, quantity: l.quantity, unitPrice: l.unit_price })),
      });
      if (!(fields.amount > 0)) return { error: "The sale needs an amount, or lines with prices." };
      if (fields.date > time.today()) return { error: "The sale date is in the future." };
      const dupe = fields.number && db.sales.find((s) => s.customerId === c.id && s.number && s.number === fields.number);
      if (dupe) return { error: `${c.name} already has a sale numbered ${fields.number} (${dupe.date}, ${moneyText(dupe.amount)}). Don't record it twice.` };
      return {
        input: { customerId: c.id, ...fields },
        target: { label: `Customer: ${c.name}`, link: `/customers/${c.id}` },
        fields: [field("date", "Date", fields.date, "date"), field("number", "Reference no.", fields.number), field("memo", "Note", fields.memo)],
        lines: fields.lines,
        facts: [["Total", moneyText(fields.amount)]],
        note: qboNote("sale", user),
      };
    },
    edit(input, values) {
      return { ...input, ...pickStrings(values, ["date", "number", "memo"]) };
    },
    execute(input, { user }) {
      const c = db.customers.get(input.customerId);
      if (!access.customer(user, c)) return { error: "That customer isn't available to you." };
      const fields = models.saleFields({ ...input, lines: input.lines });
      if (!fields.lines.length) fields.amount = models.money(input.amount);
      if (!(fields.amount > 0)) return { error: "The sale needs an amount." };
      const sale = models.createSale(c, fields, user);
      return { text: `Sale of ${moneyText(sale.amount)} recorded for ${c.name}.`, link: `/customers/${c.id}#sales`, label: `${c.name} ${moneyText(sale.amount)}` };
    },
  },
};

function pickStrings(values, keys) {
  const out = {};
  for (const k of keys) if (values && typeof values[k] === "string") out[k] = values[k];
  return out;
}

// ---------- tool list for Claude ----------

function definitions() {
  const defs = [];
  for (const [name, t] of Object.entries(lookups)) defs.push({ name, description: t.description, input_schema: t.input_schema });
  for (const [name, t] of Object.entries(changes)) {
    defs.push({ name, description: `${t.description} Nothing is saved until the person presses Confirm on the card this creates.`, input_schema: t.input_schema });
  }
  return defs;
}

module.exports = { lookups, changes, definitions };
