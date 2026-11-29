// Purchasing: purchase orders and approvals, what to reorder, suppliers.
const express = require('express');
const auth = require('../lib/auth');
const roles = require('../lib/roles');
const purchasing = require('../lib/purchasing');
const catalog = require('../lib/catalog');
const { pageSpec } = require('../lib/list');
const { asArray, flash, notFound, tabs } = require('./_util');

const router = express.Router();
router.use(auth.requirePerm('purchasing'));
const secTabs = (req) => {
  const c = purchasing.counts(req.app.locals.db);
  return tabs(req, [['/staff/purchasing', 'Purchase orders', c.submitted], ['/staff/purchasing/reorder', 'Reorder'], ['/staff/purchasing/suppliers', 'Suppliers']]);
};

// ---- purchase orders
router.get('/', (req, res) => {
  const { db } = req.app.locals;
  const status = ['open', 'submitted', 'draft', 'history', 'all'].includes(req.query.status) ? req.query.status : 'open';
  const q = String(req.query.q || '').trim().slice(0, 60);
  const opts = { status: status === 'all' ? '' : status, q };
  const total = purchasing.listPos(db, { ...opts, limit: 0 }).total;
  const p = pageSpec(req.query, total, 25);
  res.render('purchasing/index', { title: 'Purchasing', tabs: secTabs(req), status, q, p, counts: purchasing.counts(db), rows: purchasing.listPos(db, { ...opts, limit: p.per, offset: p.offset }).rows, STATUS: purchasing.STATUS, BADGE: purchasing.BADGE });
});

const poForm = (req, res, { po = null, form = {}, lines = [], error = '' } = {}) => {
  const { db } = req.app.locals;
  res.render('purchasing/form', { title: po ? `Edit PO ${po.number}` : 'New purchase order', po, form, lines, error, suppliers: purchasing.listSuppliers(db) });
};
router.get('/new', (req, res) => {
  const { db } = req.app.locals;
  const ids = String(req.query.items || '').split(',').filter(Boolean).slice(0, 60);
  const qty = String(req.query.qty || '').split(',');
  const lines = ids.map((id, i) => catalog.getProduct(db, id)).filter(Boolean).map((p, i) => ({ product_id: p.id, name: p.name, level: p.level, qty: Number(qty[i]) || p.reorder_qty || 1, unit_cost_cents: p.cost_cents || 0 }));
  poForm(req, res, { form: { supplier_id: req.query.supplier || '' }, lines });
});
router.post('/', (req, res) => {
  const { db } = req.app.locals;
  let lines = [];
  try {
    lines = purchasing.readLines(db, req.body);
    const id = purchasing.savePo(db, null, { supplierId: req.body.supplier_id, lines, expectedOn: req.body.expected_on, note: req.body.note }, req.user.name);
    if (req.body.then === 'submit') purchasing.transition(db, id, 'submit', req.user);
    flash(req, 'ok', req.body.then === 'submit' ? (roles.can(req.user, 'purchasing.approve') ? 'Purchase order approved. Mark it as ordered once you send it to the supplier.' : 'Sent for approval.') : 'Draft saved.');
    res.redirect(303, `/staff/purchasing/${id}`);
  } catch (err) {
    poForm(req, res.status(400), { form: req.body, lines: lines.length ? lines.map((l) => ({ product_id: l.productId, name: l.name, qty: l.qty, unit_cost_cents: l.cost })) : asArray(req.body.product_id).map((id) => ({ product_id: id, name: (catalog.getProduct(db, id) || {}).name || id, qty: 1, unit_cost_cents: 0 })), error: err.message });
  }
});

// ---- reorder suggestions
router.get('/reorder', (req, res) => {
  const { db, cfg } = req.app.locals;
  const rows = purchasing.reorder(db, cfg);
  res.render('purchasing/reorder', { title: 'Reorder', tabs: secTabs(req), rows, suppliers: purchasing.listSuppliers(db) });
});
router.post('/reorder', (req, res) => {
  const ids = asArray(req.body.pick);
  if (!ids.length) { flash(req, 'error', 'Tick the items to order first.'); return res.redirect(303, '/staff/purchasing/reorder'); }
  const qty = ids.map((id) => req.body[`qty_${id}`] || '');
  res.redirect(303, `/staff/purchasing/new?supplier=${encodeURIComponent(req.body.supplier_id || '')}&items=${ids.map(encodeURIComponent).join(',')}&qty=${qty.join(',')}`);
});

// ---- suppliers
router.get('/suppliers', (req, res) => {
  const { db } = req.app.locals;
  const q = String(req.query.q || '').trim().slice(0, 60);
  res.render('purchasing/suppliers', { title: 'Suppliers', tabs: secTabs(req), q, rows: purchasing.listSuppliers(db, { q, includeArchived: req.query.archived === '1' }), archived: req.query.archived === '1' });
});
const supForm = (res, { s = null, form = {}, errors = {} } = {}) => res.render('purchasing/supplier-form', { title: s ? `Edit ${s.name}` : 'New supplier', s, form, errors });
router.get('/suppliers/new', (req, res) => supForm(res));
router.post('/suppliers', (req, res) => {
  const { db } = req.app.locals;
  const { data, errors } = purchasing.readSupplier(req.body);
  if (Object.keys(errors).length) return supForm(res.status(400), { form: req.body, errors });
  const id = purchasing.saveSupplier(db, null, data, req.user.name);
  flash(req, 'ok', `${data.name} added.`);
  res.redirect(303, `/staff/purchasing/suppliers/${id}`);
});
router.get('/suppliers/:id', (req, res) => {
  const { db } = req.app.locals;
  const s = purchasing.getSupplier(db, req.params.id);
  if (!s) return notFound(res, 'Supplier', '/staff/purchasing/suppliers');
  res.render('purchasing/supplier', {
    title: s.name, s, STATUS: purchasing.STATUS, BADGE: purchasing.BADGE,
    pos: db.prepare(`SELECT p.*, (SELECT COALESCE(SUM(qty * unit_cost_cents), 0) FROM po_lines WHERE po_id = p.id) AS total_cents FROM purchase_orders p WHERE supplier_id = ? ORDER BY id DESC LIMIT 30`).all(s.id),
    items: db.prepare('SELECT * FROM products WHERE supplier_id = ? ORDER BY name LIMIT 100').all(s.id),
    invoices: db.prepare("SELECT * FROM invoices WHERE supplier_id = ? AND status = 'unpaid' ORDER BY due_on").all(s.id),
  });
});
router.get('/suppliers/:id/edit', (req, res) => {
  const { db } = req.app.locals;
  const s = purchasing.getSupplier(db, req.params.id);
  if (!s) return notFound(res, 'Supplier', '/staff/purchasing/suppliers');
  supForm(res, { s, form: s });
});
router.post('/suppliers/:id', (req, res) => {
  const { db } = req.app.locals;
  const s = purchasing.getSupplier(db, req.params.id);
  if (!s) return notFound(res, 'Supplier', '/staff/purchasing/suppliers');
  const { data, errors } = purchasing.readSupplier(req.body);
  if (Object.keys(errors).length) return supForm(res.status(400), { s, form: req.body, errors });
  purchasing.saveSupplier(db, s.id, data, req.user.name);
  flash(req, 'ok', 'Saved.');
  res.redirect(303, `/staff/purchasing/suppliers/${s.id}`);
});
router.post('/suppliers/:id/active', (req, res) => {
  const { db } = req.app.locals;
  try { purchasing.setSupplierActive(db, req.params.id, req.body.active === '1', req.user.name); flash(req, 'ok', req.body.active === '1' ? 'Supplier restored.' : 'Supplier archived. Their purchase orders stay in the history.'); } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, `/staff/purchasing/suppliers/${encodeURIComponent(req.params.id)}`);
});

// ---- one purchase order
router.get('/:id', (req, res) => {
  const { db } = req.app.locals;
  const po = purchasing.getPo(db, req.params.id);
  if (!po) return notFound(res, 'Purchase order', '/staff/purchasing');
  const lines = purchasing.linesOf(db, po.id);
  res.render('purchasing/po', { title: `PO ${po.number}`, po, lines, total: purchasing.totalOf(lines), canApprove: roles.can(req.user, 'purchasing.approve'), canReceive: roles.can(req.user, 'stock.edit'), STATUS: purchasing.STATUS, BADGE: purchasing.BADGE,
    invoices: db.prepare('SELECT * FROM invoices WHERE po_id = ? ORDER BY issued_on').all(po.id) });
});
router.get('/:id/edit', (req, res) => {
  const { db } = req.app.locals;
  const po = purchasing.getPo(db, req.params.id);
  if (!po) return notFound(res, 'Purchase order', '/staff/purchasing');
  if (po.status !== 'draft') { flash(req, 'error', 'Only drafts can be changed. Send it back to draft first.'); return res.redirect(303, `/staff/purchasing/${po.id}`); }
  poForm(req, res, { po, form: { supplier_id: po.supplier_id, expected_on: po.expected_on || '', note: po.note }, lines: purchasing.linesOf(db, po.id) });
});
router.post('/:id', (req, res) => {
  const { db } = req.app.locals;
  const po = purchasing.getPo(db, req.params.id);
  if (!po) return notFound(res, 'Purchase order', '/staff/purchasing');
  let lines = [];
  try {
    lines = purchasing.readLines(db, req.body);
    purchasing.savePo(db, po.id, { supplierId: req.body.supplier_id, lines, expectedOn: req.body.expected_on, note: req.body.note }, req.user.name);
    if (req.body.then === 'submit') purchasing.transition(db, po.id, 'submit', req.user);
    flash(req, 'ok', req.body.then === 'submit' ? 'Sent for approval.' : 'Draft saved.');
    res.redirect(303, `/staff/purchasing/${po.id}`);
  } catch (err) {
    poForm(req, res.status(400), { po, form: req.body, lines: purchasing.linesOf(db, po.id), error: err.message });
  }
});
router.post('/:id/action', (req, res) => {
  const { db } = req.app.locals;
  const msg = { submit: 'Sent for approval.', approve: 'Approved. Purchasing can now send it to the supplier.', decline: 'Sent back to draft with your note.', sent: 'Marked as ordered. It shows under Expected deliveries in Inventory.', redraft: 'Back to draft. Make the changes and send it again.', cancel: 'Purchase order closed.' };
  try {
    const po = purchasing.transition(db, req.params.id, req.body.action, req.user, req.body.note);
    flash(req, 'ok', req.body.action === 'submit' && po.status === 'approved' ? 'Approved. Mark it as ordered once you send it to the supplier.' : msg[req.body.action] || 'Saved.');
  } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, `/staff/purchasing/${encodeURIComponent(req.params.id)}`);
});

module.exports = router;
