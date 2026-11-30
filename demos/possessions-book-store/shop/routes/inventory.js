// Inventory: what's on the shelves, deliveries in, adjustments, damaged and missing stock.
const express = require('express');
const auth = require('../lib/auth');
const roles = require('../lib/roles');
const catalog = require('../lib/catalog');
const orders = require('../lib/orders');
const stock = require('../lib/stock');
const purchasing = require('../lib/purchasing');
const { sortSpec, pageSpec } = require('../lib/list');
const { jmToday, addDays, jmDayStartIso, money, parseMoney } = require('../lib/util');
const covers = require('../lib/covers');
const { flash, asArray, notFound, tabs, wantsJson } = require('./_util');

const router = express.Router();
router.use(auth.requirePerm('inventory', 'stock.edit', 'checkout', 'purchasing'));
const edit = auth.requirePerm('stock.edit');

const invTabs = (req) => tabs(req, roles.can(req.user, 'stock.edit')
  ? [['/staff/stock', 'Count'], ['/staff/inventory', 'All items'], ['/staff/inventory/receive', 'Receive'], ['/staff/inventory/adjust', 'Adjust'], ['/staff/inventory/losses', 'Damaged & missing']]
  : [['/staff/inventory', 'All items']]);

// ---- item search for the checkout, purchase orders and adjustments (JSON)
router.get('/search.json', (req, res) => {
  const { db, cfg } = req.app.locals;
  const rows = stock.search(db, req.query.q, { limit: 12 });
  const held = orders.heldOnShelf(db);
  res.set('Cache-Control', 'no-store').json(rows.map((p) => ({
    id: p.id, name: p.name, level: p.level, category: p.category, isbn: p.isbn, price: p.price_cents, priceText: p.price_cents ? money(p.price_cents, cfg.currency) : 'No price yet',
    qty: p.qty, held: held.get(p.id) || 0, counted: p.counted === 1, cost: p.cost_cents, img: covers.coverSrc(p) || '', color: covers.thumb(p).color, cls: covers.thumb(p).cls,
    exact: !!(stock.codeOf(req.query.q).length >= 6 && (stock.codeOf(p.isbn) === stock.codeOf(req.query.q) || stock.codeOf(p.barcode) === stock.codeOf(req.query.q))),
  })));
});

// ---- the item list
const SORTS = { name: 'p.name COLLATE NOCASE', qty: 'p.qty', category: 'p.category', price: 'p.price_cents', updated: 'p.updated_at' };
router.get('/', (req, res) => {
  if (!roles.can(req.user, 'inventory')) return res.redirect(roles.landing(req.user));
  const { db, cfg } = req.app.locals;
  const q = String(req.query.q || '').trim().slice(0, 60);
  // a scanned code that matches one item goes straight to it
  if (q && stock.codeOf(q).length >= 8) { const hit = stock.findByCode(db, q); if (hit) return res.redirect(`/staff/inventory/item/${encodeURIComponent(hit.id)}`); }
  const show = ['low', 'out', 'uncounted', 'hidden'].includes(req.query.show) ? req.query.show : '';
  const cat = catalog.CATEGORIES.includes(req.query.category) ? req.query.category : '';
  const where = [], args = [];
  if (q) { const ids = stock.search(db, q, { limit: 500 }).map((p) => p.id); where.push(`p.id IN (${ids.map(() => '?').join(',') || "''"})`); args.push(...ids); }
  if (cat) { where.push('p.category = ?'); args.push(cat); }
  if (show === 'low') { where.push('p.counted = 1 AND p.qty > 0 AND p.qty <= COALESCE(p.reorder_point, ?)'); args.push(cfg.lowStockThreshold); }
  if (show === 'out') where.push('p.counted = 1 AND p.qty <= 0');
  if (show === 'uncounted') where.push('p.counted = 0');
  if (show === 'hidden') where.push('p.active = 0');
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const sort = sortSpec(req.query, SORTS, 'name');
  const total = db.prepare(`SELECT COUNT(*) AS n FROM products p ${w}`).get(...args).n;
  const p = pageSpec(req.query, total, 25);
  const sold = stock.soldSince(db, new Date(Date.now() - 30 * 86400000).toISOString());
  const held = orders.heldOnShelf(db);
  const rows = db.prepare(`SELECT p.* FROM products p ${w} ORDER BY ${sort.sql}, p.name LIMIT ? OFFSET ?`).all(...args, p.per, p.offset)
    .map((r) => ({ ...r, sold30: sold.get(r.id) || 0, held: held.get(r.id) || 0, level_: stock.lowLine(r, cfg) }));
  res.render('inventory/index', { title: 'Inventory', tabs: invTabs(req), sum: stock.summary(db, cfg), rows, p, sort, q, show, cat, CATEGORIES: catalog.CATEGORIES });
});

// ---- one item: history, reorder settings
router.get('/item/:id', (req, res) => {
  const { db, cfg } = req.app.locals;
  const item = catalog.getProduct(db, req.params.id);
  if (!item) return notFound(res, 'Item', '/staff/inventory');
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  res.render('inventory/item', {
    title: item.name, item, tabs: invTabs(req),
    held: orders.heldOnShelf(db).get(item.id) || 0,
    sold30: stock.soldSince(db, since).get(item.id) || 0,
    onOrder: stock.onOrder(db).get(item.id) || 0,
    level: stock.lowLine(item, cfg),
    moves: stock.history(db, item.id, 40),
    suppliers: purchasing.listSuppliers(db),
    supplier: item.supplier_id ? purchasing.getSupplier(db, item.supplier_id) : null,
    error: '',
  });
});
router.post('/item/:id/reorder', auth.requirePerm('reorder.edit'), (req, res) => {
  const { db } = req.app.locals;
  try {
    purchasing.setReorder(db, req.params.id, { point: req.body.reorder_point, qty: req.body.reorder_qty, supplierId: req.body.supplier_id }, req.user.name);
    flash(req, 'ok', 'Reordering settings saved.');
  } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, `/staff/inventory/item/${encodeURIComponent(req.params.id)}`);
});

// ---- deliveries in
router.get('/receive', edit, (req, res) => {
  const { db } = req.app.locals;
  const po = req.query.po ? purchasing.getPo(db, req.query.po) : null;
  if (req.query.po && !po) return notFound(res, 'Purchase order', '/staff/inventory/receive');
  const expected = purchasing.listPos(db, { status: 'open', limit: 50 }).rows.filter((r) => ['approved', 'sent', 'partial'].includes(r.status));
  res.render('inventory/receive', { title: 'Receive a delivery', tabs: invTabs(req), po, lines: po ? purchasing.linesOf(db, po.id) : [], expected, suppliers: purchasing.listSuppliers(db), item: req.query.item ? catalog.getProduct(db, req.query.item) : null });
});
router.post('/receive', edit, (req, res) => {
  const { db } = req.app.locals;
  const ids = asArray(req.body.product_id), qtys = asArray(req.body.qty), costs = asArray(req.body.cost), poLines = asArray(req.body.po_line);
  try {
    const lines = ids.map((id, i) => {
      const raw = String(costs[i] || '').trim();
      const cost = raw === '' ? null : parseMoney(raw);
      if (raw !== '' && cost === null) throw new Error('Check the cost prices (for example 1850 or 1850.00).');
      return { productId: id, qty: String(qtys[i] || '').trim() === '' ? 0 : Number(qtys[i]), cost, poLineId: poLines[i] || null };
    });
    const n = stock.receive(db, { lines, poId: req.body.po_id || null, supplierId: req.body.supplier_id || null, note: req.body.note, user: req.user.name });
    flash(req, 'ok', `Delivery saved: ${n} ${n === 1 ? 'unit' : 'units'} added to the shelf count.`);
    const back = req.body.po_id && roles.can(req.user, 'purchasing') ? `/staff/purchasing/${encodeURIComponent(req.body.po_id)}` : roles.homeKind(req.user) === 'stock' ? '/staff/home' : '/staff/inventory/receive';
    return res.redirect(303, back);
  } catch (err) {
    flash(req, 'error', err.message);
    return res.redirect(303, req.body.po_id ? `/staff/inventory/receive?po=${encodeURIComponent(req.body.po_id)}` : '/staff/inventory/receive');
  }
});

// ---- the reorder list: running low, what's on the list, and sending it to the owner
const reorderPerm = auth.requirePerm('reorder.request');
router.get('/reorder', reorderPerm, (req, res) => {
  const { db, cfg } = req.app.locals;
  const home = require('../lib/home');
  res.render('inventory/reorder', {
    title: 'Reorder', low: home.running(db, cfg), list: home.reorderList(db), suppliers: purchasing.listSuppliers(db),
  });
});
router.post('/reorder/add', reorderPerm, (req, res) => {
  const { db } = req.app.locals;
  try {
    const r = purchasing.addToReorder(db, { productId: req.body.product_id, supplierId: req.body.supplier_id, qty: req.body.qty }, req.user.name);
    const msg = r.already ? `${r.name} is already on the reorder list.` : `Added to the reorder list: ${r.qty} × ${r.name}.`;
    if (wantsJson(req)) return res.json({ ok: true, message: msg });
    flash(req, 'ok', msg);
  } catch (err) {
    if (wantsJson(req)) return res.json({ ok: false, error: err.message });
    flash(req, 'error', err.message);
  }
  res.redirect(303, req.body.back === 'home' ? '/staff/home' : '/staff/inventory/reorder');
});
router.post('/reorder/line/:id', reorderPerm, (req, res) => {
  const { db } = req.app.locals;
  try {
    if (req.body.remove === '1') { purchasing.removeFromReorder(db, req.params.id, req.user.name); flash(req, 'ok', 'Taken off the reorder list.'); }
    else { const n = purchasing.setReorderQty(db, req.params.id, req.body.qty, req.user.name); if (wantsJson(req)) return res.json({ ok: true, qty: n }); flash(req, 'ok', 'Saved.'); }
  } catch (err) {
    if (wantsJson(req)) return res.json({ ok: false, error: err.message });
    flash(req, 'error', err.message);
  }
  res.redirect(303, '/staff/inventory/reorder');
});
router.post('/reorder/send', reorderPerm, (req, res) => {
  const { db } = req.app.locals;
  try {
    const n = purchasing.sendReorder(db, req.user);
    flash(req, 'ok', roles.can(req.user, 'purchasing.approve') ? `Approved: ${n === 1 ? 'the order' : n + ' orders'} can go to the supplier.` : `Sent to the owner for approval: ${n === 1 ? '1 order' : n + ' orders'}.`);
  } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, req.body.back === 'home' ? '/staff/home' : '/staff/inventory/reorder');
});

// ---- adjustments
router.get('/adjust', edit, (req, res) => {
  const { db } = req.app.locals;
  const total = stock.recent(db, { kinds: ['adjusted'], limit: 0 }).total;
  const p = pageSpec(req.query, total, 20);
  res.render('inventory/adjust', { title: 'Adjust stock', tabs: invTabs(req), REASONS: stock.REASONS, item: req.query.item ? catalog.getProduct(db, req.query.item) : null, recent: stock.recent(db, { kinds: ['adjusted'], limit: p.per, offset: p.offset }).rows, p });
});
router.post('/adjust', edit, (req, res) => {
  const { db } = req.app.locals;
  try {
    const m = stock.adjust(db, { productId: req.body.product_id, change: req.body.change, reason: req.body.reason, note: req.body.note, user: req.user.name });
    if (wantsJson(req)) return res.json({ ok: true, qty: m.after });
    flash(req, 'ok', `${m.product.name}: ${m.before} → ${m.after} on the shelf.`);
  } catch (err) {
    if (wantsJson(req)) return res.json({ ok: false, error: err.message });
    flash(req, 'error', err.message);
    return res.redirect(303, `/staff/inventory/adjust${req.body.product_id ? `?item=${encodeURIComponent(req.body.product_id)}` : ''}`);
  }
  res.redirect(303, req.body.back === 'item' ? `/staff/inventory/item/${encodeURIComponent(req.body.product_id)}` : '/staff/inventory/adjust');
});

// ---- damaged and missing
router.get('/losses', edit, (req, res) => {
  const { db } = req.app.locals;
  const days = [30, 90, 365].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const sinceIso = jmDayStartIso(addDays(jmToday(), -(days - 1)));
  const rows = stock.recent(db, { kinds: ['adjusted', 'returned-damaged'], reasons: ['damaged', 'missing'], sinceIso, limit: 200 }).rows;
  res.render('inventory/losses', { title: 'Damaged and missing stock', tabs: invTabs(req), days, sum: stock.lossesSince(db, sinceIso), rows });
});

module.exports = router;
