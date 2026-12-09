// The bridge to QuickBooks. QuickBooks stays the system of record for
// invoicing, payments, expenses, payroll and tax; the CRM only reads from it:
//
//   - Customer list  -> creates/updates CRM customers (matched by name/email)
//   - Invoice/sales report -> purchase history for retention and revenue
//
// and can hand new CRM customers back as a CSV for QuickBooks' customer
// import. Everything works from files exported in QuickBooks, so there is
// no account linking to set up.
//
// QuickBooks reports come in different shapes (title rows above the column
// headers, "Total" rows, customers as section headings in grouped reports,
// MM/DD or DD/MM dates depending on region); the readers below cope with all
// of those.

const csv = require("./csv");
const db = require("./db");
const models = require("./models");

const CUSTOMER_HEADERS = {
  name: ["customer", "name", "display name", "display name as", "customer name", "customer full name", "full name", "customer display name"],
  company: ["company", "company name"],
  email: ["email", "e-mail", "email address", "main email"],
  phone: ["phone", "phone number", "phone numbers", "main phone", "work phone", "telephone"],
  mobile: ["mobile", "mobile phone", "cell", "cell phone"],
  street: ["billing address", "bill address", "address", "street", "billing street", "billing address line 1", "street address"],
  city: ["city", "billing city", "billing address city", "city/town"],
  country: ["country", "billing country", "billing address country"],
  notes: ["notes", "note"],
};

const SALES_HEADERS = {
  date: ["date", "transaction date", "txn date", "invoice date"],
  customer: ["customer", "name", "customer name", "customer full name", "customer/project", "customer display name"],
  amount: ["amount", "total", "total amount", "sales", "sales amount", "invoice amount"],
  number: ["num", "no.", "no", "number", "invoice no", "invoice no.", "invoice #", "invoice number", "ref no", "ref no.", "doc num", "transaction number"],
  type: ["transaction type", "type", "txn type"],
  memo: ["memo", "memo/description", "description"],
};

function normHeader(h) {
  return String(h || "").toLowerCase().replace(/\s+/g, " ").trim();
}

function mapHeader(row, synonyms) {
  const map = {};
  row.forEach((h, i) => {
    const n = normHeader(h);
    for (const [key, names] of Object.entries(synonyms)) {
      if (map[key] === undefined && names.includes(n)) map[key] = i;
    }
  });
  return map;
}

// Report title rows sit above the real column headers, so look a little way down.
function findHeader(rows, synonyms, isComplete) {
  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    const map = mapHeader(rows[i], synonyms);
    if (isComplete(map)) return { index: i, map };
  }
  return null;
}

function isTotalRow(cells) {
  const first = cells.find((c) => c);
  return Boolean(first) && /^total\b/i.test(first);
}

// QuickBooks' "Phone Numbers" column can hold several labelled numbers in
// one cell ("Phone: 876-555-0100 Mobile: 876-555-0101"). Returns them in
// order, leaving out fax numbers.
function phonesIn(v) {
  const text = String(v || "").trim();
  if (!text) return [];
  const labelled = [...text.matchAll(/(phone|mobile|main|work|other|fax)\s*:\s*(.+?)(?=\s+(?:phone|mobile|main|work|other|fax)\s*:|$)/gi)];
  if (!labelled.length) return [text.slice(0, 50)];
  return labelled.filter((m) => m[1].toLowerCase() !== "fax").map((m) => m[2].trim().slice(0, 50)).filter(Boolean);
}

// ---------- customers ----------

function importCustomers(text, user, { ownerId = "" } = {}) {
  const rows = csv.parse(text);
  const found = findHeader(rows, CUSTOMER_HEADERS, (m) => m.name !== undefined || m.company !== undefined);
  if (!found) {
    return { error: "Couldn't find a customer Name column. In QuickBooks, export the customer list (Customers → Export) and choose the CSV file here." };
  }
  const { index, map } = found;
  const owner = db.users.get(ownerId) ? ownerId : "";
  const result = { created: 0, updated: 0, skipped: 0 };
  const updates = new Map();
  const toCreate = [];
  const seen = new Set();

  for (let i = index + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r.some(Boolean) || isTotalRow(r)) continue;
    const get = (k) => (map[k] !== undefined ? (r[map[k]] || "").trim() : "");
    const qbName = (get("name") || get("company")).slice(0, 200);
    if (!qbName) {
      result.skipped++;
      continue;
    }
    const key = qbName.toLowerCase();
    if (seen.has(key)) {
      result.skipped++;
      continue;
    }
    seen.add(key);

    const email = models.emailLike(get("email"));
    const phones = [...phonesIn(get("phone")), ...phonesIn(get("mobile"))];
    const details = {
      email,
      phone: phones[0] || "",
      altPhone: phones[1] || "",
      address: get("street").slice(0, 500),
      city: get("city").slice(0, 100),
      country: get("country").slice(0, 100),
    };

    const existing =
      db.customers.find((c) => (c.quickbooksName || "").toLowerCase() === key) ||
      (email && models.findCustomerByEmail(email)) ||
      db.customers.find((c) => c.name.toLowerCase() === key);

    if (existing) {
      // Fill in what the CRM doesn't have yet; never overwrite what the team typed.
      const changes = { quickbooksName: qbName };
      for (const [k, v] of Object.entries(details)) if (v && !existing[k]) changes[k] = v;
      updates.set(existing.id, changes);
      result.updated++;
    } else {
      const company = get("company");
      toCreate.push({
        name: (company || qbName).slice(0, 200),
        contactName: company && get("name") && get("name") !== company ? get("name").slice(0, 200) : "",
        contactTitle: "",
        ...details,
        segment: "Other",
        interests: [],
        tags: [],
        ownerId: owner,
        quickbooksName: qbName,
        notes: get("notes").slice(0, 4000),
        source: "quickbooks",
        createdBy: user.id,
      });
      result.created++;
    }
  }

  if (updates.size) db.customers.updateWhere((c) => updates.has(c.id), (c) => updates.get(c.id));
  db.customers.insertMany(toCreate);
  return result;
}

function customersCsvForQuickBooks(customers) {
  const header = ["Name", "Company", "Email", "Phone", "Mobile", "Street", "City", "Country"];
  const rows = customers.map((c) => [c.quickbooksName || c.name, c.name, c.email, c.phone, c.altPhone, c.address, c.city, c.country]);
  return csv.stringify(header, rows);
}

// ---------- sales (invoices / sales receipts) ----------

function buildDay(y, m, d) {
  const yy = Number(y);
  const mm = Number(m);
  const dd = Number(d);
  if (!(yy > 1900 && mm >= 1 && mm <= 12 && dd >= 1)) return "";
  const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  if (dd > last) return "";
  return `${yy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
}

const SLASH_DATE = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/;

function detectDateFormat(cells) {
  let dayFirst = false;
  let monthFirst = false;
  for (const c of cells) {
    const m = SLASH_DATE.exec(c);
    if (!m) continue;
    if (Number(m[1]) > 12) dayFirst = true;
    if (Number(m[2]) > 12) monthFirst = true;
  }
  if (dayFirst && !monthFirst) return "dmy";
  if (monthFirst && !dayFirst) return "mdy";
  return null;
}

function parseDate(value, format) {
  const v = String(value || "").trim();
  if (!v) return "";
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v);
  if (m) return buildDay(m[1], m[2], m[3]);
  m = SLASH_DATE.exec(v);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return format === "dmy" ? buildDay(y, m[2], m[1]) : buildDay(y, m[1], m[2]);
  }
  if (/[a-z]/i.test(v) && /\d{4}/.test(v)) {
    const t = new Date(v);
    if (!Number.isNaN(t.getTime())) return buildDay(t.getFullYear(), t.getMonth() + 1, t.getDate());
  }
  return "";
}

function parseAmount(value) {
  let s = String(value || "").trim();
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[^0-9.\-]/g, "");
  if (!s || s === "-" || s === ".") return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return Math.round((negative ? -n : n) * 100) / 100;
}

const SALE_TYPES = /invoice|sales receipt|cash sale|^sale$/i;

function importSales(text, user, { dateFormat = "auto", createMissing = true } = {}) {
  const rows = csv.parse(text);
  const found = findHeader(rows, SALES_HEADERS, (m) => m.date !== undefined && m.amount !== undefined);
  if (!found) {
    return { error: "Couldn't find Date and Amount columns. In QuickBooks, run the Invoice List or Sales by Customer Detail report, export it to CSV, and choose that file here." };
  }
  const { index, map } = found;
  const body = rows.slice(index + 1);

  let format = dateFormat;
  let formatNote = "";
  if (format !== "dmy" && format !== "mdy") {
    const detected = detectDateFormat(body.map((r) => r[map.date] || ""));
    format = detected || "mdy";
    formatNote = detected ? `Dates read as ${detected === "dmy" ? "DD/MM/YYYY" : "MM/DD/YYYY"}.` : "Dates were ambiguous, so they were read as MM/DD/YYYY. If that's wrong, delete this import and re-import choosing DD/MM/YYYY.";
  }

  const result = { created: 0, duplicates: 0, skipped: 0, otherTypes: {}, customersCreated: 0, unmatched: [], formatNote, problems: [] };

  // Pass 1: read the rows.
  const entries = [];
  let section = "";
  body.forEach((r, i) => {
    const rowNum = index + i + 2;
    const cells = r.filter(Boolean);
    if (!cells.length || isTotalRow(r)) return;
    const get = (k) => (map[k] !== undefined ? (r[map[k]] || "").trim() : "");
    const date = parseDate(get("date"), format);
    if (!date) {
      // Grouped reports put each customer's name on its own row above their invoices.
      if (map.customer === undefined && cells.length === 1) section = cells[0];
      else if (result.problems.length < 8) result.problems.push(`Row ${rowNum}: no readable date, skipped.`);
      if (map.customer !== undefined || cells.length > 1) result.skipped++;
      return;
    }
    const amount = parseAmount(get("amount"));
    if (amount === null) {
      result.skipped++;
      if (result.problems.length < 8) result.problems.push(`Row ${rowNum}: no readable amount, skipped.`);
      return;
    }
    const type = get("type");
    if (type && !SALE_TYPES.test(type)) {
      result.otherTypes[type] = (result.otherTypes[type] || 0) + 1;
      return;
    }
    const name = (map.customer !== undefined ? get("customer") : section).trim();
    if (!name) {
      result.skipped++;
      if (result.problems.length < 8) result.problems.push(`Row ${rowNum}: no customer name, skipped.`);
      return;
    }
    entries.push({ date, amount, number: get("number").slice(0, 50), type: type || "Invoice", name, memo: get("memo").slice(0, 500) });
  });

  // Pass 2: match customers by QuickBooks name (sub-customers "Parent:Job"
  // fall back to the parent), creating any that are missing.
  const customerFor = new Map();
  const missing = [];
  for (const name of new Set(entries.map((e) => e.name))) {
    const c = models.findCustomerByName(name) || (name.includes(":") ? models.findCustomerByName(name.split(":")[0]) : null);
    if (c) customerFor.set(name, c);
    else missing.push(name);
  }
  if (missing.length && createMissing) {
    const created = db.customers.insertMany(
      missing.map((name) => ({
        name: name.slice(0, 200),
        contactName: "",
        contactTitle: "",
        email: "",
        phone: "",
        altPhone: "",
        address: "",
        city: "",
        country: "",
        segment: "Other",
        interests: [],
        tags: [],
        ownerId: "",
        quickbooksName: name.slice(0, 200),
        notes: "",
        source: "quickbooks",
        createdBy: user.id,
      }))
    );
    created.forEach((c, i) => customerFor.set(missing[i], c));
    result.customersCreated = created.length;
  } else {
    result.unmatched = missing.slice(0, 20);
  }

  // Pass 3: build sales. Detail reports list each invoice line separately,
  // so lines sharing an invoice number are added together; invoices already
  // imported earlier are skipped, so re-importing a report is safe.
  const existingKeys = new Set(
    db.sales.all().filter((s) => s.source === "quickbooks").map((s) => saleKey(s.txnType, s.number, s.customerId, s.date, s.amount))
  );
  const batch = new Map();
  const batchId = `IMP-${Date.now()}`;
  for (const e of entries) {
    const customer = customerFor.get(e.name);
    if (!customer) {
      result.skipped++;
      continue;
    }
    const key = saleKey(e.type, e.number, customer.id, e.date, e.amount);
    if (existingKeys.has(key)) {
      result.duplicates++;
      continue;
    }
    if (e.number && batch.has(key)) {
      batch.get(key).amount = Math.round((batch.get(key).amount + e.amount) * 100) / 100;
      continue;
    }
    batch.set(e.number ? key : `${key}|${batch.size}`, {
      customerId: customer.id,
      date: e.date,
      amount: e.amount,
      number: e.number,
      txnType: e.type,
      memo: e.memo,
      repId: customer.ownerId || "",
      source: "quickbooks",
      importBatch: batchId,
      createdBy: user.id,
    });
  }
  const created = db.sales.insertMany([...batch.values()]);
  result.created = created.length;
  result.batchId = created.length ? batchId : "";
  return result;
}

function saleKey(type, number, customerId, date, amount) {
  const t = String(type || "").toLowerCase();
  return number ? `n|${t}|${number}` : `c|${customerId}|${date}|${amount}`;
}

module.exports = { importCustomers, importSales, customersCsvForQuickBooks, parseDate, parseAmount };
