// Products: what's on the shelves, prices and quantities.
const { tx, logEvent } = require('./db');
const { now, clean, slug, parseMoney, money } = require('./util');

const CATEGORIES = ['School Textbooks', 'Workbooks', 'Stationery', 'Gifts'];
const SITE_LEVELS = ['Primary (Grades 1–6)', 'Grades 7–9', 'CSEC (Grades 10–11)', 'All levels'];

const stockStatus = (qty, low) => (qty <= 0 ? 'out' : qty <= low ? 'low' : 'in');

function listProducts(db, { includeInactive = false } = {}) {
  const sql = `SELECT * FROM products ${includeInactive ? '' : 'WHERE active = 1'} ORDER BY sort, category, name`;
  return db.prepare(sql).all();
}
const getProduct = (db, id) => db.prepare('SELECT * FROM products WHERE id = ?').get(String(id));

// The JSON the website's "In Stock" section reads (same shape as src/data/stock.json, plus prices).
function siteStock(db, cfg) {
  const rows = listProducts(db);
  const levels = [...SITE_LEVELS];
  rows.forEach((r) => { if (!levels.includes(r.level)) levels.splice(levels.length - 1, 0, r.level); });
  return {
    shop: true,
    sample: rows.some((r) => r.sample === 1),
    currency: cfg.currency,
    levels,
    items: rows.map((r) => ({
      id: r.id,
      item: r.name,
      category: r.category,
      subject: r.subject || r.category,
      level: r.level,
      status: stockStatus(r.qty, cfg.lowStockThreshold),
      price: r.price_cents,
    })),
  };
}

// Validates a product form. Returns { data } or { errors }.
function readProductForm(body) {
  const errors = [];
  const name = clean(body.name, 80);
  const category = clean(body.category, 40);
  const subject = clean(body.subject, 60);
  const level = clean(body.level, 40) || 'All levels';
  const price = parseMoney(body.price);
  const qty = Number(body.qty);
  if (!name) errors.push('Give the item a name.');
  if (!CATEGORIES.includes(category)) errors.push('Choose a category.');
  if (price === null) errors.push('Enter the price as a number, for example 2500 or 2500.00.');
  if (!Number.isInteger(qty) || qty < 0 || qty > 99999) errors.push('Quantity must be a whole number from 0 to 99999.');
  if (errors.length) return { errors };
  return { data: { name, category, subject, level, price_cents: price, qty, active: body.active === 'on' || body.active === '1' || body.active === true ? 1 : 0 } };
}

function createProduct(db, data, user) {
  return tx(db, () => {
    let id = slug(`${data.name}-${data.level}`) || 'item';
    for (let n = 2; getProduct(db, id); n++) id = `${slug(`${data.name}-${data.level}`)}-${n}`;
    db.prepare(`INSERT INTO products (id, name, category, subject, level, price_cents, qty, active, sample, sort, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, (SELECT COALESCE(MAX(sort), 0) + 1 FROM products), ?)`)
      .run(id, data.name, data.category, data.subject, data.level, data.price_cents, data.qty, data.active, now());
    logEvent(db, { type: 'product.created', user, detail: `${data.name} (${data.level}), ${money(data.price_cents)}, ${data.qty} for sale` });
    return id;
  });
}

function updateProduct(db, id, data, user) {
  return tx(db, () => {
    const before = getProduct(db, id);
    if (!before) throw new Error('Product not found');
    db.prepare(`UPDATE products SET name = ?, category = ?, subject = ?, level = ?, price_cents = ?, qty = ?, active = ?, sample = 0, updated_at = ? WHERE id = ?`)
      .run(data.name, data.category, data.subject, data.level, data.price_cents, data.qty, data.active, now(), id);
    const changes = [];
    for (const k of ['name', 'category', 'subject', 'level', 'price_cents', 'qty', 'active']) {
      if (String(before[k]) === String(data[k])) continue;
      const show = (v) => (k === 'price_cents' ? money(v) : k === 'active' ? (v ? 'on sale' : 'hidden') : v);
      changes.push(`${{ price_cents: 'price', qty: 'for sale', active: 'shown' }[k] || k}: ${show(before[k])} → ${show(data[k])}`);
    }
    if (changes.length) logEvent(db, { type: 'product.updated', user, detail: `${data.name}: ${changes.join('; ')}` });
  });
}

// Staff stock count. Staff count what is physically on the shelf; units held for
// orders that aren't bagged yet are still on the shelf, so they're taken off here.
function setShelfCount(db, id, counted, held, user) {
  if (!Number.isInteger(counted) || counted < 0 || counted > 99999) throw new Error('Enter the count as a whole number from 0 to 99999.');
  return tx(db, () => {
    const p = getProduct(db, id);
    if (!p) throw new Error('Product not found');
    if (counted < held) throw new Error(`You counted ${counted}, but ${held} of these are set aside for paid or pending orders that aren't bagged yet. Bag those orders first, then count again.`);
    const qty = counted - held;
    if (p.qty === qty) return false;
    db.prepare('UPDATE products SET qty = ?, updated_at = ? WHERE id = ?').run(qty, now(), id);
    logEvent(db, { type: 'stock.counted', user, detail: `${p.name} (${p.level}): shelf count ${counted}${held ? `, ${held} held for orders` : ''}; available ${p.qty} → ${qty}` });
    return true;
  });
}

module.exports = { CATEGORIES, SITE_LEVELS, stockStatus, listProducts, getProduct, siteStock, readProductForm, createProduct, updateProduct, setShelfCount };
