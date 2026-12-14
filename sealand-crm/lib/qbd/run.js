// One Web Connector visit ("run") to QuickBooks Desktop.
//
// Web Connector, on the computer with QuickBooks, calls the CRM every few
// minutes. Each visit the CRM hands it requests one at a time; Web Connector
// passes each to QuickBooks and brings the answer back. A run:
//
//   1. brings in what changed in QuickBooks since last time (customers,
//      products & services, invoices, sales receipts, payments that changed
//      unpaid balances, deleted invoices) - everything on the first run and
//      once a week, so the CRM never drifts;
//   2. sends what's waiting in the CRM's queue: new and edited customers,
//      won deals (as estimates or invoices) and sales recorded in the CRM (as
//      invoices). It uses the same queue and record states as QuickBooks
//      Online (lib/qbo/sync.js), so approvals, "Try again" and "Don't send"
//      work the same.
//
// Nothing is sent twice: a customer is looked up by name before it's added,
// and a document whose answer never came back (Web Connector closed
// mid-run) is looked for in QuickBooks before it's sent again.

const db = require("../db");
const settings = require("../settings");
const time = require("../time");
const models = require("../models");
const sync = require("../qbo/sync");
const desktop = require("./state");
const x = require("./qbxml");

const PAGE = 100; // records per QuickBooks answer
const PUSH_CAP = 60; // records sent per run; the rest go next run
const FULL_EVERY_MS = 7 * 86400000;
const PULL_EVERY_MS = 15 * 60 * 1000;
const HISTORY_DAYS = 365;

const ITEM_TYPES = {
  ItemServiceRet: "Service",
  ItemNonInventoryRet: "NonInventory",
  ItemInventoryRet: "Inventory",
  ItemInventoryAssemblyRet: "InventoryAssembly",
  ItemOtherChargeRet: "OtherCharge",
};

// ---------- QuickBooks Desktop records in QuickBooks Online's shape ----------
// so the CRM's existing matching (lib/qbo/sync.js) can take them as they are.

const lower = (v) => String(v || "").trim().toLowerCase();

function customerShape(r) {
  let given = r.FirstName || "";
  let family = r.LastName || "";
  if (!given && !family && r.Contact) [given, ...family] = String(r.Contact).trim().split(/\s+/);
  if (Array.isArray(family)) family = family.join(" ");
  // QuickBooks puts the company or person's name on the first address line;
  // the CRM keeps just the address.
  const names = new Set([r.Name, r.FullName, r.CompanyName, r.Contact, [r.FirstName, r.LastName].filter(Boolean).join(" ")].filter(Boolean).map(lower));
  const a = r.BillAddress || {};
  const lines = [a.Addr1, a.Addr2, a.Addr3, a.Addr4, a.Addr5].filter((l) => l && !names.has(lower(l)));
  const sublevel = Number(r.Sublevel || 0);
  return {
    Id: String(r.ListID),
    DisplayName: String(r.FullName || r.Name || ""),
    CompanyName: r.CompanyName || "",
    GivenName: given,
    FamilyName: family,
    SyncToken: r.EditSequence,
    Active: String(r.IsActive) !== "false",
    Job: sublevel > 0,
    ParentRef: r.ParentRef && r.ParentRef.ListID ? { value: String(r.ParentRef.ListID) } : undefined,
    PrimaryEmailAddr: r.Email ? { Address: r.Email } : undefined,
    PrimaryPhone: r.Phone ? { FreeFormNumber: r.Phone } : undefined,
    Mobile: r.AltPhone ? { FreeFormNumber: r.AltPhone } : undefined,
    BillAddr: lines.length || a.City || a.Country ? { Line1: lines[0], Line2: lines[1], Line3: lines.slice(2).join(", "), City: a.City, Country: a.Country } : undefined,
  };
}

function money(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function saleShape(entity, r) {
  const total = entity === "SalesReceipt" && r.TotalAmount !== undefined ? money(r.TotalAmount) : money(r.Subtotal) + money(r.SalesTaxTotal);
  return {
    Id: String(r.TxnID),
    TotalAmt: Math.round(total * 100) / 100,
    PrivateNote: r.Memo || "",
    CustomerRef: r.CustomerRef && r.CustomerRef.ListID ? { value: String(r.CustomerRef.ListID) } : null,
    TxnDate: r.TxnDate,
    DocNumber: r.RefNumber || "",
    Balance: money(r.BalanceRemaining),
    DueDate: r.DueDate,
    SyncToken: r.EditSequence,
  };
}

function itemShapes(rets) {
  const out = [];
  for (const [key, list] of Object.entries(rets)) {
    if (!ITEM_TYPES[key]) continue;
    for (const r of list) {
      const sp = r.SalesOrPurchase || {};
      const sap = r.SalesAndPurchase || {};
      out.push({
        Id: String(r.ListID),
        Name: String(r.FullName || r.Name || ""),
        Active: String(r.IsActive) !== "false",
        Type: ITEM_TYPES[key],
        UnitPrice: money(r.SalesPrice ?? sap.SalesPrice ?? sp.Price),
      });
    }
  }
  return out;
}

// ---------- CRM records as QuickBooks Desktop requests ----------

// The customer's name in QuickBooks: unique, at most 41 characters, no colon
// (a colon separates a job from its customer).
function qbName(c) {
  return x.cut(String(c.quickbooksName || c.name || "").replace(/:/g, " -"), 41);
}

// Fit a free-text address onto QuickBooks' 41-character lines.
function addressLines(address, max) {
  const parts = String(address || "").split(/\s*[,\n]\s*/).map((p) => x.cut(p, 200)).filter(Boolean);
  const lines = [];
  for (const p of parts) {
    const last = lines[lines.length - 1];
    if (last !== undefined && `${last}, ${p}`.length <= 41) lines[lines.length - 1] = `${last}, ${p}`;
    else lines.push(p);
  }
  if (lines.length > max) lines.splice(max - 1, lines.length, lines.slice(max - 1).join(", "));
  return lines.map((l) => x.cut(l, 41));
}

function customerFields(c, name) {
  const [given, ...rest] = x.cut(c.contactName, 200).split(" ").filter(Boolean);
  let out = x.el("Name", name, 41) + x.el("CompanyName", c.name, 41);
  if (given) out += x.el("FirstName", given, 25);
  if (rest.length) out += x.el("LastName", rest.join(" "), 25);
  if (c.address || c.city || c.country) {
    const lines = [x.cut(c.name, 41), ...addressLines(c.address, 3)];
    out += `<BillAddress>${lines.map((l, i) => x.el(`Addr${i + 1}`, l, 41)).join("")}${x.el("City", c.city, 31)}${x.el("Country", c.country, 31)}</BillAddress>`;
  }
  out += x.el("Phone", c.phone, 21) + x.el("AltPhone", c.altPhone, 21) + x.el("Email", c.email, 1023) + x.el("Contact", c.contactName, 41);
  return out;
}

function lineFields(tag, { product, description, quantity, unitPrice, amount }) {
  const matched = sync.matchItem(product);
  const item = matched || sync.defaultItem();
  if (!item) return null;
  const text = [matched ? "" : product, description].filter(Boolean).join(" - ");
  const q = Number(quantity);
  const p = Number(unitPrice);
  const a = Number(amount) || 0;
  let figures;
  if (q > 0 && Number.isFinite(p) && unitPrice !== undefined && unitPrice !== "" && Math.abs(q * p - a) < 0.01) {
    figures = `<Quantity>${x.decimal(q)}</Quantity><Rate>${x.decimal(p)}</Rate>`;
  } else if (q > 0 && q !== 1) {
    figures = `<Quantity>${x.decimal(q)}</Quantity><Amount>${x.amount(a)}</Amount>`;
  } else {
    figures = `<Amount>${x.amount(a)}</Amount>`;
  }
  return `<${tag}><ItemRef><ListID>${x.esc(item.id)}</ListID></ItemRef>${x.el("Desc", text, 4095)}${figures}</${tag}>`;
}

// ---------- plain-language messages for QuickBooks' error codes ----------

function explain(rs) {
  const m = rs.message ? ` (QuickBooks: “${rs.message}”)` : "";
  switch (rs.code) {
    case 3100:
      return `That name is already used in QuickBooks by a customer, supplier, employee or other name${m}.`;
    case 3120:
      return `It isn't in QuickBooks any more; it may have been deleted there${m}.`;
    case 3140:
      return `QuickBooks doesn't recognise one of the names or products on it${m}. Check the customer and the products & services in QuickBooks.`;
    case 3070:
      return `Something on it is longer than QuickBooks allows${m}.`;
    case 3200:
      return `Someone changed it in QuickBooks at the same moment${m}. Press Try again.`;
    case 3260:
    case 3261:
      return `The QuickBooks user Web Connector signs in as isn't allowed to do this${m}. In QuickBooks, give that user access to customers and sales.`;
    default:
      return `QuickBooks refused it${m || ` (code ${rs.code})`}.`;
  }
}

// ---------- a run ----------

class Run {
  constructor() {
    const s = desktop.state();
    this.version = String(x.BEST_VERSION.toFixed(1));
    this.tasks = [];
    this.pending = null;
    this.seq = 0;
    this.done = 0;
    this.error = "";
    this.problems = [];
    this.startedAt = new Date().toISOString();
    this.marks = { ...(s.marks || {}) };
    this.jobParents = { ...(s.jobParents || {}) };
    this.failedHere = new Set(); // records that failed during this run
    this.unlinked = new Map(); // QuickBooks customers seen this run that the CRM doesn't have (inactive ones)
    this.cache = new Map();
    this.full = !this.marks.Customer || !this.marks.Invoice || !s.lastFullAt || Date.now() - Date.parse(s.lastFullAt) > FULL_EVERY_MS;
    this.pulled = false;
    this.result = { at: this.startedAt, full: this.full, customersCreated: 0, customersLinked: 0, salesCreated: 0, salesUpdated: 0, salesRemoved: 0, salesSkipped: 0, sent: 0, failed: 0 };
    this.tasks = [...pullTasks(this), planPush()];
  }

  // Called with what Web Connector learned on opening QuickBooks.
  begin({ hcp, companyFile, country, major, minor }) {
    const info = x.hostInfo(hcp);
    this.version = x.pickVersion(info, major, minor);
    const edition = String((info && info.country) || country || "US").toUpperCase();
    const changes = { lastContactAt: new Date().toISOString() };
    if (info && info.companyName) changes.companyName = info.companyName;
    if (info && info.productName) changes.productName = info.productName;
    if (companyFile) changes.companyFile = String(companyFile).slice(0, 500);
    desktop.save(changes);
    if (edition !== "US") {
      this.error = `This connection is made for the US edition of QuickBooks Desktop (the one sold in Jamaica), but this QuickBooks reports the ${edition} edition. Nothing was changed.`;
      return false;
    }
    return true;
  }

  // The next request for Web Connector, or "" when there's nothing left.
  async next() {
    if (!this.pending) await this.prepare();
    if (!this.pending) return "";
    const { req } = this.pending;
    return x.request(this.version, req.name, { requestID: String(this.pending.id), ...(req.attrs || {}) }, req.body);
  }

  // Work through steps that need no request (planning, skipping records that
  // changed meanwhile) until one needs QuickBooks.
  async prepare() {
    this.pending = null;
    let guard = 0;
    while (this.tasks.length && guard++ < 10000) {
      const task = this.tasks[0];
      const step = task.build(this);
      if (step && step.request) {
        this.pending = { task, req: step.request, id: ++this.seq };
        return;
      }
      this.tasks.shift();
      if (step && step.then) this.tasks.unshift(...step.then);
    }
  }

  // QuickBooks' answer to the pending request. Returns how far along the run
  // is (1-99), or 100 when it's finished.
  async receive(xml) {
    const current = this.pending;
    if (!current) return 100;
    const rs = x.response(xml);
    this.tasks.shift();
    this.pending = null;
    const more = (await current.task.take(this, rs)) || [];
    this.tasks.unshift(...more);
    this.done++;
    return this.progress();
  }

  // Web Connector couldn't hand the request to QuickBooks (or QuickBooks
  // couldn't read it). A record being sent is marked failed and the run goes
  // on; a failed lookup stops the run.
  async fail(message) {
    const current = this.pending;
    if (!current) return 100;
    this.tasks.shift();
    this.pending = null;
    if (current.task.record) {
      const { kind, id } = current.task.record;
      markFailed(this, kind, id, `QuickBooks couldn't process it: ${message || "unknown problem"}.`);
      this.done++;
      return this.progress();
    }
    this.error = `QuickBooks couldn't answer the CRM's request: ${message || "unknown problem"}`;
    return -1;
  }

  async progress() {
    await this.prepare();
    if (!this.pending) return 100;
    return Math.max(1, Math.min(99, Math.floor((this.done * 100) / (this.done + this.tasks.length + 1))));
  }

  // Web Connector is closing the session.
  finish() {
    const now = new Date().toISOString();
    const changes = { lastRunAt: now, lastRun: { ...this.result, at: now }, lastContactAt: now };
    if (this.pulled) changes.lastPullAt = this.startedAt;
    if (this.pulled && this.full && !this.problems.length) changes.lastFullAt = this.startedAt;
    if (this.error || this.problems.length) {
      changes.lastError = this.error || this.problems.join(" ");
      changes.lastErrorAt = now;
    } else {
      changes.lastError = "";
    }
    desktop.save(changes);
    const r = this.result;
    if (this.error) return `The CRM stopped: ${this.error}`;
    return `Done. Brought in ${r.salesCreated} new and ${r.salesUpdated} updated invoices/receipts and ${r.customersCreated} new customers; sent ${r.sent} to QuickBooks${r.failed ? `; ${r.failed} couldn't be sent (see the CRM)` : ""}.`;
  }

  saveMarks() {
    desktop.save({ marks: this.marks, jobParents: this.jobParents });
  }

  // The CRM customer for a QuickBooks customer (or job) ListID.
  async customerOf(listId) {
    let id = String(listId);
    for (let i = 0; i < 10 && this.jobParents[id]; i++) id = this.jobParents[id];
    if (this.cache.has(id)) return this.cache.get(id);
    let c = db.customers.find((r) => r.qbo && r.qbo.id === id) || null;
    if (!c && this.unlinked.has(id)) c = sync.takeCustomer({ ...this.unlinked.get(id), Active: true, Job: false, ParentRef: undefined }, this.result);
    this.cache.set(id, c || null);
    return c || null;
  }
}

// ---------- bringing QuickBooks in ----------

// A query, paged with a QuickBooks iterator when it may be long.
function query(spec, iteratorID = "", seen = { max: "", pages: 0 }) {
  return {
    label: spec.label,
    build: () => ({
      request: {
        name: spec.rq,
        attrs: spec.page === false ? {} : iteratorID ? { iterator: "Continue", iteratorID } : { iterator: "Start" },
        body: (spec.page === false ? "" : `<MaxReturned>${PAGE}</MaxReturned>`) + spec.body,
      },
    }),
    async take(run, rs) {
      if (rs.error) {
        if (!spec.quiet) run.problems.push(`Couldn't read ${spec.label} from QuickBooks: ${rs.message || `code ${rs.code}`}.`);
        return [];
      }
      for (const list of Object.values(rs.rets)) {
        for (const r of list) {
          const stamp = r[spec.stamp || "TimeModified"];
          if (stamp && (!seen.max || Date.parse(stamp) > Date.parse(seen.max))) seen.max = String(stamp);
        }
      }
      seen.pages++;
      await spec.onPage(run, rs);
      if (spec.page !== false && rs.remaining > 0 && rs.iteratorID) return [query(spec, rs.iteratorID, seen)];
      if (spec.mark && seen.max) run.marks[spec.mark] = seen.max;
      run.saveMarks();
      return spec.onDone ? (await spec.onDone(run)) || [] : [];
    },
  };
}

const since = (mark) => (mark ? `<FromModifiedDate>${x.esc(mark)}</FromModifiedDate>` : "");
const modifiedRange = (mark) => `<ModifiedDateRangeFilter><FromModifiedDate>${x.esc(mark)}</FromModifiedDate></ModifiedDateRangeFilter>`;
const include = (...names) => names.map((n) => `<IncludeRetElement>${n}</IncludeRetElement>`).join("");

const SALE_FIELDS = ["TxnID", "TimeModified", "EditSequence", "CustomerRef", "TxnDate", "RefNumber", "DueDate", "Subtotal", "SalesTaxTotal", "Memo"];
const INVOICE_FIELDS = include(...SALE_FIELDS, "BalanceRemaining");
const RECEIPT_FIELDS = include(...SALE_FIELDS, "TotalAmount");

function pullTasks(run) {
  const m = run.marks;
  const historyFrom = time.addDays(time.today(), -HISTORY_DAYS);
  const dated = (mark) => (run.full ? `<TxnDateRangeFilter><FromTxnDate>${historyFrom}</FromTxnDate></TxnDateRangeFilter>` : modifiedRange(mark));
  let items = [];
  const tasks = [
    query({
      label: "customers",
      rq: "CustomerQueryRq",
      mark: "Customer",
      body: `<ActiveStatus>All</ActiveStatus>${run.full ? "" : since(m.Customer)}${include("ListID", "TimeModified", "EditSequence", "Name", "FullName", "IsActive", "ParentRef", "Sublevel", "CompanyName", "FirstName", "LastName", "BillAddress", "Phone", "AltPhone", "Email", "Contact")}`,
      onPage(r, rs) {
        for (const ret of rs.rets.CustomerRet || []) {
          const shape = customerShape(ret);
          if (shape.ParentRef) {
            r.jobParents[shape.Id] = shape.ParentRef.value;
            continue;
          }
          delete r.jobParents[shape.Id];
          const c = sync.takeCustomer(shape, r.result);
          if (!c) r.unlinked.set(shape.Id, shape);
        }
      },
    }),
    query({
      label: "products & services",
      rq: "ItemQueryRq",
      mark: "Item",
      body: run.full || !m.Item ? `<ActiveStatus>ActiveOnly</ActiveStatus>` : `<ActiveStatus>All</ActiveStatus>${since(m.Item)}`,
      onPage(r, rs) {
        items = items.concat(itemShapes(rs.rets));
      },
      onDone(r) {
        desktop.save({ items: sync.takeItems(items, r.full || !m.Item) });
      },
    }),
    query({
      label: "invoices",
      rq: "InvoiceQueryRq",
      mark: "Invoice",
      body: `${dated(m.Invoice)}${INVOICE_FIELDS}`,
      async onPage(r, rs) {
        await sync.takeSales("Invoice", (rs.rets.InvoiceRet || []).map((t) => saleShape("Invoice", t)), r.result, (id) => r.customerOf(id));
      },
    }),
    query({
      label: "sales receipts",
      rq: "SalesReceiptQueryRq",
      mark: "SalesReceipt",
      body: `${dated(m.SalesReceipt || m.Invoice)}${RECEIPT_FIELDS}`,
      async onPage(r, rs) {
        await sync.takeSales("SalesReceipt", (rs.rets.SalesReceiptRet || []).map((t) => saleShape("SalesReceipt", t)), r.result, (id) => r.customerOf(id));
      },
    }),
  ];

  // Payments change what's still owed on invoices without (always) touching
  // the invoice, so look at payments that changed and refresh those invoices.
  if (!run.full) {
    const paid = new Set();
    tasks.push(
      query({
        label: "payments",
        rq: "ReceivePaymentQueryRq",
        mark: "ReceivePayment",
        body: `${modifiedRange(m.ReceivePayment || m.Invoice)}<IncludeLineItems>true</IncludeLineItems>${include("TxnID", "TimeModified", "AppliedToTxnRet")}`,
        onPage(r, rs) {
          for (const p of rs.rets.ReceivePaymentRet || []) {
            for (const a of p.AppliedToTxnRet || []) if (a.TxnID && (!a.TxnType || a.TxnType === "Invoice")) paid.add(String(a.TxnID));
          }
        },
        onDone() {
          const ids = [...paid].filter((id) => db.sales.find((s) => s.qbo && s.qbo.id === id));
          const out = [];
          for (let i = 0; i < ids.length; i += PAGE) {
            out.push(
              query({
                label: "paid invoices",
                rq: "InvoiceQueryRq",
                page: false,
                quiet: true, // one may have been deleted since; the deleted check below tidies that
                body: ids.slice(i, i + PAGE).map((id) => `<TxnID>${x.esc(id)}</TxnID>`).join("") + INVOICE_FIELDS,
                async onPage(r, rs) {
                  await sync.takeSales("Invoice", (rs.rets.InvoiceRet || []).map((t) => saleShape("Invoice", t)), r.result, (id) => r.customerOf(id));
                },
              })
            );
          }
          return out;
        },
      })
    );
  }

  tasks.push(
    query({
      label: "deleted invoices",
      rq: "TxnDeletedQueryRq",
      page: false,
      mark: "TxnDeleted",
      stamp: "TimeDeleted",
      body: `<TxnDelType>Invoice</TxnDelType><TxnDelType>SalesReceipt</TxnDelType>${m.TxnDeleted ? `<DeletedDateRangeFilter><FromDeletedDate>${x.esc(m.TxnDeleted)}</FromDeletedDate></DeletedDateRangeFilter>` : ""}`,
      async onPage(r, rs) {
        const gone = rs.rets.TxnDeletedRet || [];
        for (const type of ["Invoice", "SalesReceipt"]) {
          const rows = gone.filter((d) => d.TxnDelType === type).map((d) => ({ Id: String(d.TxnID), status: "Deleted" }));
          if (rows.length) await sync.takeSales(type, rows, r.result, async () => null);
        }
      },
      onDone(r) {
        r.pulled = true;
      },
    })
  );
  return tasks;
}

// ---------- sending the CRM's queue ----------

function markFailed(run, kind, id, error) {
  sync.setState(kind, id, { status: "failed", error, sentAt: "", nextAt: "" });
  run.failedHere.add(`${kind}:${id}`);
  run.result.failed++;
}

function queued(kind) {
  return sync.TABLES[kind]
    .all()
    .filter((r) => r.qbo && r.qbo.status === "queued")
    .sort((a, b) => String(a.updatedAt).localeCompare(String(b.updatedAt)))
    .slice(0, PUSH_CAP);
}

function planPush() {
  return {
    label: "plan",
    build() {
      return { then: [...queued("customer").map((c) => customerTask(c.id)), ...queued("deal").map((d) => documentTask("deal", d.id)), ...queued("sale").map((s) => documentTask("sale", s.id))] };
    },
  };
}

function customerLinked(run, id, ret) {
  const c = db.customers.get(id);
  if (!c) return;
  sync.afterCustomer(c, customerShape(ret));
  run.result.sent++;
}

// A customer: changed in QuickBooks if it's linked; otherwise looked up by
// name (and linked if QuickBooks already has it), or added.
function customerTask(id, { forDocument = false } = {}) {
  return {
    record: { kind: "customer", id },
    build() {
      const c = db.customers.get(id);
      if (!c) return null;
      if (!forDocument && !(c.qbo && c.qbo.status === "queued")) return null;
      if (forDocument && c.qbo && c.qbo.id) return null;
      if (c.qbo && c.qbo.id) return { then: [customerMod(id)] };
      return { then: [customerLookup(id)] };
    },
  };
}

function customerLookup(id) {
  return {
    record: { kind: "customer", id },
    build() {
      const c = db.customers.get(id);
      if (!c) return null;
      return { request: { name: "CustomerQueryRq", body: `<FullName>${x.esc(qbName(c))}</FullName>` } };
    },
    take(run, rs) {
      const found = (rs.rets.CustomerRet || []).find((r) => !r.ParentRef);
      if (found) {
        customerLinked(run, id, found);
        return [];
      }
      // Not there: QuickBooks answers "no match" (1), "not all found" (500)
      // or "can't be found" (3120) depending on version.
      if (rs.error && ![1, 500, 3120].includes(rs.code)) {
        markFailed(run, "customer", id, explain(rs));
        return [];
      }
      return [customerAdd(id)];
    },
  };
}

function customerAdd(id, nameOverride = "") {
  return {
    record: { kind: "customer", id },
    build() {
      const c = db.customers.get(id);
      if (!c) return null;
      return { request: { name: "CustomerAddRq", body: `<CustomerAdd>${customerFields(c, nameOverride || qbName(c))}</CustomerAdd>` } };
    },
    take(run, rs) {
      const ret = (rs.rets.CustomerRet || [])[0];
      if (!rs.error && ret) {
        customerLinked(run, id, ret);
        return [];
      }
      // The name belongs to a supplier, employee or other name: QuickBooks
      // names are shared across all lists.
      if (rs.code === 3100 && !nameOverride) {
        const c = db.customers.get(id);
        if (c) return [customerAdd(id, `${qbName(c).slice(0, 30).trim()} (customer)`)];
      }
      markFailed(run, "customer", id, explain(rs));
      return [];
    },
  };
}

function customerMod(id, retried = false) {
  return {
    record: { kind: "customer", id },
    build() {
      const c = db.customers.get(id);
      if (!c || !(c.qbo && c.qbo.id)) return null;
      return {
        request: {
          name: "CustomerModRq",
          body: `<CustomerMod><ListID>${x.esc(c.qbo.id)}</ListID><EditSequence>${x.esc(c.qbo.syncToken || "")}</EditSequence>${customerFields(c, qbName(c))}</CustomerMod>`,
        },
      };
    },
    take(run, rs) {
      const ret = (rs.rets.CustomerRet || [])[0];
      if (!rs.error && ret) {
        customerLinked(run, id, ret);
        return [];
      }
      if (rs.code === 3200 && !retried) return [customerRefresh(id), customerMod(id, true)];
      if (rs.code === 3120) {
        const c = db.customers.get(id);
        if (c) db.customers.patch(id, { qbo: { ...c.qbo, id: "", syncToken: "" } });
        markFailed(run, "customer", id, `${explain(rs)} Press Try again to add it to QuickBooks again.`);
        return [];
      }
      markFailed(run, "customer", id, explain(rs));
      return [];
    },
  };
}

// Fresh EditSequence after someone changed the customer in QuickBooks.
function customerRefresh(id) {
  return {
    build() {
      const c = db.customers.get(id);
      if (!c || !(c.qbo && c.qbo.id)) return null;
      return { request: { name: "CustomerQueryRq", body: `<ListID>${x.esc(c.qbo.id)}</ListID>${include("ListID", "EditSequence")}` } };
    },
    take(run, rs) {
      const ret = (rs.rets.CustomerRet || [])[0];
      const c = db.customers.get(id);
      if (ret && c) db.customers.patch(id, { qbo: { ...c.qbo, syncToken: ret.EditSequence } });
      return [];
    },
  };
}

// What a won deal or a recorded sale becomes in QuickBooks.
function documentOf(kind, r) {
  if (kind === "sale") {
    const lines = (r.lines || []).length ? r.lines : [{ description: r.memo || "Sale recorded in Sealand CRM", quantity: 1, unitPrice: r.amount, amount: r.amount }];
    const ref = String(r.number || "").trim();
    const fitsRef = ref && ref.length <= 11;
    const who = models.userName(r.createdBy);
    const note = `Recorded in Sealand CRM by ${who} (${r.id})${ref && !fitsRef ? ` (paper no. ${ref})` : ""}${r.memo ? `: ${r.memo}` : ""}`;
    return { type: "Invoice", date: time.isDay(r.date) ? r.date : time.today(), ref: fitsRef ? ref : "", memo: note, lines };
  }
  const type = settings.get().qboOnWon === "invoice" ? "Invoice" : "Estimate";
  const description = [r.title, (r.interests || []).join(", ")].filter(Boolean).join(" - ");
  return {
    type,
    date: r.closedAt ? time.localDate(r.closedAt) : time.today(),
    ref: "",
    memo: `Won in Sealand CRM by ${models.userName(r.ownerId)}: ${r.title} (${r.id})`,
    lines: [{ description, amount: r.value }],
  };
}

function documentTask(kind, id) {
  let customerTried = false;
  let checked = false;
  let doc = null;
  const task = {
    record: { kind, id },
    build(run) {
      const r = sync.TABLES[kind].get(id);
      if (!r || !r.qbo || r.qbo.status !== "queued") return null;
      if (kind === "deal" && r.qbo.id) {
        sync.setState(kind, id, { status: "synced", error: "" });
        return null;
      }
      const c = db.customers.get(r.customerId);
      if (!c) {
        markFailed(run, kind, id, "The customer on this record no longer exists in the CRM.");
        return null;
      }
      if (!(c.qbo && c.qbo.id)) {
        if (customerTried || run.failedHere.has(`customer:${c.id}`)) {
          markFailed(run, kind, id, `Its customer couldn't be added to QuickBooks${c.qbo && c.qbo.error ? `: ${c.qbo.error}` : "."}`);
          return null;
        }
        customerTried = true;
        return { then: [customerTask(c.id, { forDocument: true }), task] };
      }
      doc = documentOf(kind, r);
      // Sent before, but the answer never came back: look before sending again.
      if (r.qbo.sentAt && !checked) {
        checked = true;
        return { then: [documentCheck(kind, id, doc, c.qbo.id), task] };
      }
      const tag = `${doc.type}LineAdd`;
      const lines = doc.lines.map((l) => lineFields(tag, l));
      if (lines.some((l) => !l)) {
        markFailed(run, kind, id, "QuickBooks needs a product or service on every line. Choose a default one under Settings → QuickBooks (it appears once QuickBooks has sent its product list).");
        return null;
      }
      sync.setState(kind, id, { sentAt: new Date().toISOString() });
      const body = `<CustomerRef><ListID>${x.esc(c.qbo.id)}</ListID></CustomerRef><TxnDate>${doc.date}</TxnDate>${x.el("RefNumber", doc.ref, 11)}${x.el("Memo", doc.memo, 4095)}${lines.join("")}`;
      return { request: { name: `${doc.type}AddRq`, body: `<${doc.type}Add>${body}</${doc.type}Add>` } };
    },
    take(run, rs) {
      const ret = (rs.rets[`${doc.type}Ret`] || [])[0];
      if (!rs.error && ret) {
        documentLinked(run, kind, id, doc.type, ret);
        return [];
      }
      markFailed(run, kind, id, explain(rs));
      return [];
    },
  };
  return task;
}

function documentLinked(run, kind, id, type, ret) {
  const r = sync.TABLES[kind].get(id);
  if (!r) return;
  const qbo = { ...(r.qbo || {}), status: "synced", id: String(ret.TxnID), type, docNumber: String(ret.RefNumber || ""), syncToken: ret.EditSequence, error: "", attempts: 0, nextAt: "", sentAt: "", syncedAt: new Date().toISOString() };
  if (kind === "sale") {
    db.sales.patch(id, { number: r.number || String(ret.RefNumber || ""), txnType: "Invoice", balance: ret.BalanceRemaining !== undefined ? money(ret.BalanceRemaining) : r.amount, qbo });
  } else {
    db.deals.patch(id, { qbo });
  }
  run.result.sent++;
}

// Find a document the CRM sent earlier by the record id in its memo.
function documentCheck(kind, id, doc, customerListId) {
  return {
    build() {
      const fields = include("TxnID", "EditSequence", "RefNumber", "Memo", ...(doc.type === "Invoice" ? ["BalanceRemaining"] : []));
      return {
        request: {
          name: `${doc.type}QueryRq`,
          body: `<TxnDateRangeFilter><FromTxnDate>${doc.date}</FromTxnDate><ToTxnDate>${doc.date}</ToTxnDate></TxnDateRangeFilter><EntityFilter><ListID>${x.esc(customerListId)}</ListID></EntityFilter>${fields}`,
        },
      };
    },
    take(run, rs) {
      const mine = (rs.rets[`${doc.type}Ret`] || []).find((t) => String(t.Memo || "").includes(`(${id})`));
      if (mine) documentLinked(run, kind, id, doc.type, mine); // the add after this then has nothing to do
      else sync.setState(kind, id, { sentAt: "" });
      return [];
    },
  };
}

// ---------- is there anything to do? ----------

function hasWork() {
  const s = desktop.state();
  const pullDue = !s.lastPullAt || Date.now() - Date.parse(s.lastPullAt) >= PULL_EVERY_MS - 60 * 1000;
  if (pullDue) return true;
  return ["customer", "deal", "sale"].some((k) => sync.TABLES[k].find((r) => r.qbo && r.qbo.status === "queued"));
}

module.exports = { Run, hasWork, customerShape, saleShape, itemShapes, customerFields, qbName, addressLines, lineFields, explain, PULL_EVERY_MS };
