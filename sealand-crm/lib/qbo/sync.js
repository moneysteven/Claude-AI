// Keeps the CRM and QuickBooks Online in step, so nobody types the same
// thing into both. (QuickBooks Desktop uses the same queue and the same
// record states, but is reached through Web Connector: see lib/qbd/run.js.)
//
// CRM -> QuickBooks (as soon as it happens, through a small retrying queue):
//   - customers added or edited in the CRM become / update QuickBooks customers
//   - a deal marked Won becomes an estimate or invoice (owner's choice)
//   - a sale recorded in the CRM (by hand or by the assistant from a photo)
//     becomes an invoice, with its product lines when it has them
//
// QuickBooks -> CRM (every 15 minutes, and on "Sync now"):
//   - customers, invoices and sales receipts, so purchase history, retention
//     and revenue always match the books; payments show as unpaid balances
//   - the products & services list, for invoice lines
//
// Each record carries its own sync state in `qbo`:
//   { status: queued | synced | failed | approval | skipped, id, type,
//     syncToken, docNumber, attempts, nextAt, error, syncedAt }
// "approval" means the owner chose that this person's documents need an
// owner's or manager's OK before going to QuickBooks.
//
// The CRM never emails invoices to customers: the office reviews and sends
// them from QuickBooks as usual.

const db = require("../db");
const events = require("../events");
const settings = require("../settings");
const time = require("../time");
const models = require("../models");
const client = require("./client");
const desktop = require("../qbd/state");

const TABLES = { customer: db.customers, deal: db.deals, sale: db.sales };
const BACKOFF_MIN = [1, 5, 15, 60, 240];
const PULL_EVERY_MS = 15 * 60 * 1000;

// ---------- which QuickBooks the CRM is linked to ----------

// "online", "desktop" or "" (none). Only one at a time.
function mode() {
  if (client.connected()) return "online";
  if (desktop.enabled()) return "desktop";
  return "";
}

function linked() {
  return Boolean(mode());
}

// ---------- who may send documents straight to QuickBooks ----------

function canSendDirectly(user) {
  if (!user) return true;
  const who = settings.get().qboSendRoles;
  if (who === "owner") return user.role === "admin";
  if (who === "managers") return user.role === "admin" || user.role === "manager";
  return true;
}

// ---------- queue ----------

function setState(kind, id, changes) {
  const row = TABLES[kind].get(id);
  if (!row) return null;
  return TABLES[kind].patch(id, { qbo: { ...(row.qbo || {}), ...changes } });
}

function queue(kind, id) {
  setState(kind, id, { status: "queued", attempts: 0, nextAt: "", error: "" });
  kick();
}

function hold(kind, id) {
  setState(kind, id, { status: "approval", error: "" });
}

events.on("customer.saved", ({ customer }) => {
  if (!linked() || !settings.get().qboPushCustomers) return;
  queue("customer", customer.id);
});

events.on("deal.won", ({ deal, user }) => {
  if (!linked() || settings.get().qboOnWon === "none") return;
  if (deal.qbo && deal.qbo.id) return; // already has its document
  if (!deal.customerId || !(deal.value > 0)) return;
  if (canSendDirectly(user)) queue("deal", deal.id);
  else hold("deal", deal.id);
});

events.on("sale.created", ({ sale, user }) => {
  if (!linked() || !settings.get().qboPushSales || sale.source !== "manual") return;
  if (canSendDirectly(user)) queue("sale", sale.id);
  else hold("sale", sale.id);
});

// ---------- QuickBooks records from CRM records ----------

function clean(value, max) {
  return String(value || "").replace(/[\t\r\n]+/g, " ").trim().slice(0, max);
}

// QuickBooks display names must be unique and can't contain a colon
// (it separates sub-customers).
function displayName(c) {
  return clean(c.quickbooksName || c.name, 500).replace(/:/g, " -");
}

function customerBody(c) {
  const [given, ...rest] = clean(c.contactName, 200).split(/\s+/).filter(Boolean);
  const body = { DisplayName: displayName(c), CompanyName: clean(c.name, 100) };
  if (given) body.GivenName = clean(given, 100);
  if (rest.length) body.FamilyName = clean(rest.join(" "), 100);
  if (c.email) body.PrimaryEmailAddr = { Address: clean(c.email, 100) };
  if (c.phone) body.PrimaryPhone = { FreeFormNumber: clean(c.phone, 30) };
  if (c.altPhone) body.Mobile = { FreeFormNumber: clean(c.altPhone, 30) };
  if (c.address || c.city || c.country) {
    body.BillAddr = {};
    if (c.address) body.BillAddr.Line1 = clean(c.address, 500);
    if (c.city) body.BillAddr.City = clean(c.city, 255);
    if (c.country) body.BillAddr.Country = clean(c.country, 255);
  }
  return body;
}

function items() {
  return (mode() === "desktop" ? desktop.state().items : client.state().items) || [];
}

function defaultItem() {
  const list = items();
  const chosen = settings.get().qboItemId;
  return (
    (chosen && list.find((i) => i.id === chosen)) ||
    list.find((i) => /^(sales|services?)$/i.test(i.name)) ||
    list.find((i) => ["Service", "NonInventory", "Inventory"].includes(i.type)) ||
    null
  );
}

function matchItem(product) {
  const p = String(product || "").trim().toLowerCase();
  if (!p) return null;
  const list = items();
  return list.find((i) => i.name.toLowerCase() === p) || list.find((i) => i.name.toLowerCase().includes(p) || p.includes(i.name.toLowerCase())) || null;
}

function lineBody({ product, description, quantity = 1, unitPrice, amount }) {
  const matched = matchItem(product);
  const item = matched || defaultItem();
  const detail = { Qty: quantity, UnitPrice: unitPrice === undefined ? amount : unitPrice };
  if (item) detail.ItemRef = { value: item.id, name: item.name };
  const text = [matched ? "" : product, description].filter(Boolean).join(" - ");
  return { DetailType: "SalesItemLineDetail", Amount: amount, Description: clean(text, 4000), SalesItemLineDetail: detail };
}

// ---------- sending ----------

async function findQboCustomer(name) {
  const res = await client.query(`select * from Customer where DisplayName = ${client.quote(name)}`);
  return (res.Customer || [])[0] || null;
}

async function pushCustomer(c) {
  const body = customerBody(c);
  if (c.qbo && c.qbo.id) {
    try {
      return await client.create("Customer", { ...body, Id: c.qbo.id, SyncToken: c.qbo.syncToken || "0", sparse: true });
    } catch (err) {
      if (err.code !== "5010") throw err; // 5010: someone changed it in QuickBooks meanwhile
      const fresh = await client.read("Customer", c.qbo.id);
      return client.create("Customer", { ...body, Id: c.qbo.id, SyncToken: fresh.SyncToken, sparse: true });
    }
  }
  // Already in QuickBooks under the same name: link to it rather than make a twin.
  const existing = await findQboCustomer(body.DisplayName);
  if (existing) return existing;
  try {
    return await client.create("Customer", body);
  } catch (err) {
    if (err.code !== "6240") throw err; // 6240: name used by a supplier, employee or inactive customer
    return client.create("Customer", { ...body, DisplayName: `${body.DisplayName} (customer)` });
  }
}

function afterCustomer(c, res) {
  const changes = { qbo: { ...(c.qbo || {}), status: "synced", id: res.Id, syncToken: res.SyncToken, error: "", attempts: 0, nextAt: "", syncedAt: new Date().toISOString() } };
  if (res.DisplayName && res.DisplayName !== c.quickbooksName) changes.quickbooksName = res.DisplayName;
  db.customers.patch(c.id, changes);
}

// Documents need the customer in QuickBooks first.
async function ensureCustomer(customerId) {
  const c = db.customers.get(customerId);
  if (!c) throw new client.QboError("The customer on this record no longer exists in the CRM.");
  if (c.qbo && c.qbo.id) return c.qbo.id;
  const res = await pushCustomer(c);
  afterCustomer(c, res);
  return res.Id;
}

async function pushDeal(d) {
  const type = settings.get().qboOnWon === "invoice" ? "Invoice" : "Estimate";
  const customerRef = await ensureCustomer(d.customerId);
  const rep = models.userName(d.ownerId);
  const description = [d.title, (d.interests || []).join(", ")].filter(Boolean).join(" - ");
  const body = {
    CustomerRef: { value: customerRef },
    TxnDate: d.closedAt ? time.localDate(d.closedAt) : time.today(),
    PrivateNote: clean(`Won in Sealand CRM by ${rep}: ${d.title} (${d.id})`, 4000),
    Line: [lineBody({ description, amount: d.value })],
  };
  const res = await client.create(type, body);
  db.deals.patch(d.id, { qbo: { ...(d.qbo || {}), status: "synced", id: res.Id, type, docNumber: res.DocNumber || "", error: "", attempts: 0, nextAt: "", syncedAt: new Date().toISOString() } });
}

async function pushSale(s) {
  const customerRef = await ensureCustomer(s.customerId);
  const lines = (s.lines || []).length ? s.lines : [{ description: s.memo || "Sale recorded in Sealand CRM", quantity: 1, unitPrice: s.amount, amount: s.amount }];
  const who = models.userName(s.createdBy);
  const body = {
    CustomerRef: { value: customerRef },
    TxnDate: s.date,
    PrivateNote: clean(`Recorded in Sealand CRM by ${who} (${s.id})${s.memo ? `: ${s.memo}` : ""}`, 4000),
    Line: lines.map(lineBody),
  };
  if (s.memo) body.CustomerMemo = { value: clean(s.memo, 1000) };
  if (s.number) body.DocNumber = clean(s.number, 21);
  let res;
  try {
    res = await client.create("Invoice", body);
  } catch (err) {
    // 6140: that invoice number is already used. Let QuickBooks number it and keep ours in the note.
    if (err.code !== "6140" || !body.DocNumber) throw err;
    body.PrivateNote = clean(`${body.PrivateNote} (paper no. ${body.DocNumber})`, 4000);
    delete body.DocNumber;
    res = await client.create("Invoice", body);
  }
  db.sales.patch(s.id, {
    number: s.number || res.DocNumber || "",
    txnType: "Invoice",
    balance: Number(res.Balance ?? s.amount),
    qbo: { ...(s.qbo || {}), status: "synced", id: res.Id, type: "Invoice", docNumber: res.DocNumber || "", error: "", attempts: 0, nextAt: "", syncedAt: new Date().toISOString() },
  });
}

const PUSH = {
  customer: async (c) => afterCustomer(c, await pushCustomer(c)),
  deal: pushDeal,
  sale: pushSale,
};

let running = null;
let kickTimer = null;

function kick() {
  if (kickTimer) return;
  kickTimer = setTimeout(() => {
    kickTimer = null;
    processQueue().catch((err) => console.error("[qbo] queue:", err.message));
  }, 300);
  kickTimer.unref?.();
}

async function processQueue() {
  if (!client.connected()) return { sent: 0 };
  if (running) return running;
  running = (async () => {
    let sent = 0;
    const now = new Date().toISOString();
    // Customers first: documents need them.
    for (const kind of ["customer", "deal", "sale"]) {
      const due = TABLES[kind].all().filter((r) => r.qbo && r.qbo.status === "queued" && (!r.qbo.nextAt || r.qbo.nextAt <= now)).slice(0, 25);
      for (const row of due) {
        const fresh = TABLES[kind].get(row.id);
        if (!fresh || !fresh.qbo || fresh.qbo.status !== "queued") continue;
        try {
          await PUSH[kind](fresh);
          sent++;
        } catch (err) {
          if (err.reconnect) return { sent, stopped: err.message };
          const attempts = ((fresh.qbo && fresh.qbo.attempts) || 0) + 1;
          if (err.retry && attempts <= BACKOFF_MIN.length) {
            setState(kind, row.id, { attempts, error: err.message, nextAt: new Date(Date.now() + BACKOFF_MIN[attempts - 1] * 60000).toISOString() });
          } else {
            setState(kind, row.id, { status: "failed", attempts, error: err.message, nextAt: "" });
          }
        }
      }
    }
    return { sent };
  })().finally(() => {
    running = null;
  });
  return running;
}

// ---------- receiving ----------

function addressOf(a) {
  if (!a) return { address: "", city: "", country: "" };
  return {
    address: [a.Line1, a.Line2, a.Line3].filter(Boolean).join(", ").slice(0, 500),
    city: String(a.City || "").slice(0, 100),
    country: String(a.Country || "").slice(0, 100),
  };
}

function detailsOf(r) {
  return {
    email: models.emailLike(r.PrimaryEmailAddr && r.PrimaryEmailAddr.Address),
    phone: String((r.PrimaryPhone && r.PrimaryPhone.FreeFormNumber) || "").slice(0, 50),
    altPhone: String((r.Mobile && r.Mobile.FreeFormNumber) || "").slice(0, 50),
    ...addressOf(r.BillAddr),
  };
}

function byQboId(table, id, type) {
  return table.find((r) => r.qbo && r.qbo.id === String(id) && (!type || r.qbo.type === type));
}

// Links or creates the CRM customer for one QuickBooks customer.
function takeCustomer(r, result) {
  const id = String(r.Id);
  const name = r.DisplayName || r.FullyQualifiedName || "";
  let c = byQboId(db.customers, id);
  if (!c) {
    c =
      models.findCustomerByName(name) ||
      (r.CompanyName && db.customers.find((x) => !(x.qbo && x.qbo.id) && x.name.toLowerCase() === r.CompanyName.toLowerCase())) ||
      models.findCustomerByEmail(r.PrimaryEmailAddr && r.PrimaryEmailAddr.Address);
    if (c && c.qbo && c.qbo.id && c.qbo.id !== id) c = null; // already linked to another QuickBooks customer
  }
  const details = detailsOf(r);
  if (c) {
    // Fill in what the CRM doesn't have; never overwrite what the team typed.
    const changes = { quickbooksName: name || c.quickbooksName };
    for (const [k, v] of Object.entries(details)) if (v && !c[k]) changes[k] = v;
    const keepQueued = c.qbo && c.qbo.status === "queued";
    changes.qbo = { ...(c.qbo || {}), id, syncToken: r.SyncToken, status: keepQueued ? "queued" : "synced", error: keepQueued ? c.qbo.error : "" };
    db.customers.patch(c.id, changes);
    if (result) result.customersLinked++;
    return db.customers.get(c.id);
  }
  if (r.Active === false || r.Job === true || r.ParentRef) return null;
  const contact = [r.GivenName, r.FamilyName].filter(Boolean).join(" ");
  const created = db.customers.insert({
    name: String(r.CompanyName || name).slice(0, 200),
    contactName: r.CompanyName && contact ? contact.slice(0, 200) : "",
    contactTitle: "",
    ...details,
    segment: "Other",
    interests: [],
    tags: [],
    ownerId: "",
    quickbooksName: name.slice(0, 200),
    notes: "",
    source: "quickbooks",
    createdBy: "",
    qbo: { status: "synced", id, syncToken: r.SyncToken },
  });
  if (result) result.customersCreated++;
  return created;
}

// The CRM customer for a QuickBooks customer id, fetching it if needed.
// Sub-customers ("jobs") count towards their parent.
async function customerFor(qboId, cache, result) {
  const key = String(qboId);
  if (cache.has(key)) return cache.get(key);
  let c = byQboId(db.customers, key);
  if (!c) {
    let r = null;
    try {
      r = await client.read("Customer", key);
    } catch {
      r = null;
    }
    if (r && (r.Job || r.ParentRef) && r.ParentRef) c = await customerFor(r.ParentRef.value, cache, result);
    else if (r) c = takeCustomer({ ...r, Active: true }, result);
  }
  cache.set(key, c || null);
  return c || null;
}

const SALE_TYPES = { Invoice: "Invoice", SalesReceipt: "Sales Receipt" };

// rows are QuickBooks Online shaped (Desktop converts its own first);
// customerOf(id) finds or brings in the CRM customer for a QuickBooks one.
async function takeSales(entity, rows, result, customerOf) {
  for (const r of rows) {
    const id = String(r.Id);
    const existing = byQboId(db.sales, id, entity);
    // QuickBooks keeps a voided invoice at zero with the note "Voided" (Online)
    // or "VOID:" (Desktop); it shouldn't count as a purchase, so treat it like
    // a deleted one.
    const voided = Number(r.TotalAmt) === 0 && /^void/i.test(String(r.PrivateNote || ""));
    if (r.status === "Deleted" || voided) {
      if (existing) {
        db.sales.remove(existing.id);
        result.salesRemoved++;
      }
      continue;
    }
    const customer = r.CustomerRef ? await customerOf(r.CustomerRef.value) : null;
    if (!customer) {
      result.salesSkipped++;
      continue;
    }
    const fields = {
      date: time.isDay(r.TxnDate) ? r.TxnDate : time.today(),
      amount: Number(r.TotalAmt) || 0,
      number: String(r.DocNumber || "").slice(0, 50),
      txnType: SALE_TYPES[entity],
      balance: entity === "Invoice" ? Number(r.Balance) || 0 : 0,
      dueDate: time.isDay(r.DueDate) ? r.DueDate : "",
    };
    if (existing) {
      db.sales.patch(existing.id, { ...fields, customerId: customer.id, qbo: { ...existing.qbo, status: "synced", syncToken: r.SyncToken } });
      result.salesUpdated++;
      continue;
    }
    // Brought in earlier from a CSV export: link it instead of adding it twice.
    const fromCsv = fields.number && db.sales.find((s) => s.source === "quickbooks" && !(s.qbo && s.qbo.id) && s.customerId === customer.id && s.number === fields.number && String(s.txnType || "").toLowerCase() === fields.txnType.toLowerCase());
    if (fromCsv) {
      db.sales.patch(fromCsv.id, { ...fields, qbo: { status: "synced", id, type: entity, syncToken: r.SyncToken } });
      result.salesUpdated++;
      continue;
    }
    db.sales.insert({
      ...fields,
      customerId: customer.id,
      memo: String((r.CustomerMemo && r.CustomerMemo.value) || r.PrivateNote || "").slice(0, 500),
      repId: customer.ownerId || "",
      source: "quickbooks",
      createdBy: "",
      qbo: { status: "synced", id, type: entity, syncToken: r.SyncToken },
    });
    result.salesCreated++;
  }
}

function takeItems(rows, full) {
  const list = full ? [] : items().slice();
  for (const r of rows) {
    const at = list.findIndex((i) => i.id === String(r.Id));
    if (at >= 0) list.splice(at, 1);
    if (r.status === "Deleted" || r.Active === false || r.Type === "Category") continue;
    list.push({ id: String(r.Id), name: String(r.Name || r.FullyQualifiedName || ""), type: r.Type || "", price: Number(r.UnitPrice) || 0 });
  }
  list.sort((a, b) => a.name.localeCompare(b.name));
  return list;
}

let pulling = null;

async function pull({ full = false } = {}) {
  if (!client.connected()) return null;
  if (pulling) return pulling;
  pulling = (async () => {
    const s = client.state();
    const started = new Date(Date.now() - 60 * 1000).toISOString(); // a minute's overlap: nothing slips between pulls
    const incremental = !full && s.lastPullAt && Date.now() - Date.parse(s.lastPullAt) < 29 * 86400000;
    const result = { at: new Date().toISOString(), full: !incremental, customersCreated: 0, customersLinked: 0, salesCreated: 0, salesUpdated: 0, salesRemoved: 0, salesSkipped: 0 };
    try {
      let data;
      if (incremental) {
        data = await client.changes(["Customer", "Invoice", "SalesReceipt", "Item"], s.lastPullAt);
      } else {
        const since = time.addDays(time.today(), -365);
        data = {
          Customer: await client.queryAll("Customer"),
          Invoice: await client.queryAll("Invoice", `TxnDate >= '${since}'`),
          SalesReceipt: await client.queryAll("SalesReceipt", `TxnDate >= '${since}'`),
          Item: await client.queryAll("Item", "Active = true"),
        };
      }
      for (const r of data.Customer || []) if (r.status !== "Deleted") takeCustomer(r, result);
      const cache = new Map();
      const customerOf = (id) => customerFor(id, cache, result);
      await takeSales("Invoice", data.Invoice || [], result, customerOf);
      await takeSales("SalesReceipt", data.SalesReceipt || [], result, customerOf);
      const changes = { lastPullAt: started, lastPull: result, lastError: "" };
      if (data.Item) changes.items = takeItems(data.Item, !incremental);
      if (!s.companyName) changes.companyName = await client.companyName();
      client.save(changes);
      return result;
    } catch (err) {
      client.save({ lastError: err.message, lastErrorAt: new Date().toISOString() });
      if (err.reconnect) warnOwners();
      throw err;
    }
  })().finally(() => {
    pulling = null;
  });
  return pulling;
}

function warnOwners() {
  const s = client.state();
  if (s.reconnectWarnedAt && Date.now() - Date.parse(s.reconnectWarnedAt) < 24 * 3600 * 1000) return;
  client.save({ reconnectWarnedAt: new Date().toISOString() });
  const { notifyOwners } = require("../reminders");
  notifyOwners("QuickBooks needs to be connected again", "The CRM can no longer reach QuickBooks Online, so new customers, won deals and sales are waiting to be sent. An owner can reconnect it under QuickBooks & data in the CRM.", { path: "/data", label: "QuickBooks & data" }).catch(() => {});
}

async function syncNow() {
  const pulled = await pull();
  const pushed = await processQueue();
  return { pulled, pushed };
}

// ---------- owner actions ----------

function retry(kind, id) {
  if (!TABLES[kind] || !TABLES[kind].get(id)) return false;
  queue(kind, id);
  return true;
}

function skip(kind, id) {
  if (!TABLES[kind] || !TABLES[kind].get(id)) return false;
  setState(kind, id, { status: "skipped", error: "", nextAt: "" });
  return true;
}

// Customers already in the CRM that QuickBooks doesn't have yet.
function unsentCustomers() {
  return db.customers.all().filter((c) => !(c.qbo && c.qbo.id) && !(c.qbo && ["queued", "failed"].includes(c.qbo.status)));
}

function sendExistingCustomers() {
  const list = unsentCustomers();
  for (const c of list) setState("customer", c.id, { status: "queued", attempts: 0, nextAt: "", error: "" });
  kick();
  return list.length;
}

function waiting(status) {
  const out = [];
  for (const [kind, table] of Object.entries(TABLES)) {
    for (const r of table.all()) if (r.qbo && r.qbo.status === status) out.push({ kind, record: r });
  }
  return out.sort((a, b) => b.record.updatedAt.localeCompare(a.record.updatedAt));
}

function status() {
  const s = client.state();
  const d = desktop.state();
  return {
    mode: mode(),
    linked: linked(),
    desktop: {
      enabled: Boolean(d.enabled),
      appUrl: d.appUrl || "",
      companyName: d.companyName || "",
      productName: d.productName || "",
      companyFile: d.companyFile || "",
      setUpAt: d.setUpAt || "",
      setUpBy: d.setUpBy || "",
      passwordSetAt: d.passwordSetAt || "",
      lastContactAt: d.lastContactAt || "",
      lastRunAt: d.lastRunAt || "",
      lastRun: d.lastRun || null,
      lastPullAt: d.lastPullAt || "",
      lastError: d.lastError || "",
      lastErrorAt: d.lastErrorAt || "",
      quiet: desktopQuiet(),
    },
    configured: client.configured(),
    connected: client.connected(),
    needsReconnect: Boolean(s.needsReconnect),
    sandbox: client.sandbox(),
    companyName: s.companyName || "",
    lastCompanyName: s.lastCompanyName || "",
    connectedAt: s.connectedAt || "",
    connectedBy: s.connectedBy || "",
    lastPullAt: s.lastPullAt || "",
    lastPull: s.lastPull || null,
    lastError: s.lastError || "",
    lastErrorAt: s.lastErrorAt || "",
    items: s.items || [],
    queued: waiting("queued"),
    failed: waiting("failed"),
    approval: waiting("approval"),
    unsentCustomers: unsentCustomers().length,
  };
}

// Web Connector checks in every 5 minutes while the QuickBooks computer is
// on. Silence for hours during the working day usually means that computer
// is off or Web Connector was closed.
const QUIET_MS = 3 * 3600 * 1000;

function desktopQuiet() {
  const d = desktop.state();
  if (!d.enabled) return false;
  const last = Date.parse(d.lastContactAt || d.setUpAt || 0) || 0;
  return Date.now() - last > QUIET_MS;
}

function checkDesktop() {
  const d = desktop.state();
  if (!d.enabled || !d.lastContactAt || !desktopQuiet()) return;
  const hour = time.localHour();
  if (hour < 8 || hour >= 18) return;
  if (d.quietWarnedAt && Date.now() - Date.parse(d.quietWarnedAt) < 24 * 3600 * 1000) return;
  desktop.save({ quietWarnedAt: new Date().toISOString() });
  const { notifyOwners } = require("../reminders");
  notifyOwners(
    "QuickBooks hasn't updated for a while",
    `QuickBooks Web Connector last checked in with the CRM at ${time.fmtDateTime(d.lastContactAt)}, so new customers, won deals and sales are waiting to go to QuickBooks. Check that the computer with QuickBooks is on and signed in to Windows, and that Web Connector is open with Auto-Run ticked.`,
    { path: "/data", label: "QuickBooks & data" }
  ).catch(() => {});
}

function start() {
  const tick = setInterval(() => {
    checkDesktop();
    if (!client.connected()) return;
    processQueue().catch((err) => console.error("[qbo] queue:", err.message));
    const last = Date.parse(client.state().lastPullAt || 0) || 0;
    if (Date.now() - last > PULL_EVERY_MS) pull().catch((err) => console.error("[qbo] pull:", err.message));
  }, 30 * 1000);
  tick.unref?.();
}

module.exports = {
  start,
  status,
  mode,
  linked,
  items,
  setState,
  TABLES,
  clean,
  takeCustomer,
  takeSales,
  takeItems,
  afterCustomer,
  pull,
  processQueue,
  syncNow,
  retry,
  skip,
  queue,
  sendExistingCustomers,
  canSendDirectly,
  defaultItem,
  matchItem,
  customerBody,
};
