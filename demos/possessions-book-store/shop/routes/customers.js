// Customer service: customer records and inquiries (questions, complaints, book requests).
const express = require('express');
const auth = require('../lib/auth');
const roles = require('../lib/roles');
const customers = require('../lib/customers');
const cases = require('../lib/cases');
const { sortSpec, pageSpec } = require('../lib/list');
const { flash, notFound } = require('./_util');

// ---- customers
const cust = express.Router();
cust.use(auth.requirePerm('customers'));
const editC = auth.requirePerm('customers.edit');

cust.get('/', (req, res) => {
  const { db } = req.app.locals;
  const q = String(req.query.q || '').trim().slice(0, 60);
  const sort = sortSpec(req.query, customers.SORTS, '-last');
  const total = customers.list(db, { q, sort, limit: 0 }).total;
  const p = pageSpec(req.query, total, 25);
  res.render('customers/index', { title: 'Customers', q, sort, p, rows: customers.list(db, { q, sort, limit: p.per, offset: p.offset }).rows });
});
const custForm = (res, { c = null, form = {}, errors = {} } = {}) => res.render('customers/form', { title: c ? `Edit ${c.name}` : 'New customer', c, form, errors });
cust.get('/new', editC, (req, res) => custForm(res, { form: { name: req.query.name || '', phone: req.query.phone || '' } }));
cust.post('/', editC, (req, res) => {
  const { db } = req.app.locals;
  const { data, errors } = customers.readForm(req.body);
  if (Object.keys(errors).length) return custForm(res.status(400), { form: req.body, errors });
  try {
    const id = customers.create(db, data, req.user.name);
    flash(req, 'ok', `Customer record created for ${data.name}.`);
    res.redirect(303, `/staff/customers/${id}`);
  } catch (err) { custForm(res.status(400), { form: req.body, errors: { phone: err.message } }); }
});
cust.get('/:id', (req, res) => {
  const { db } = req.app.locals;
  const prof = customers.profile(db, req.params.id);
  if (!prof) return notFound(res, 'Customer', '/staff/customers');
  res.render('customers/profile', { title: prof.customer.name, ...prof, KINDS: cases.KINDS, CSTATUS: cases.STATUS });
});
cust.get('/:id/edit', editC, (req, res) => {
  const { db } = req.app.locals;
  const c = customers.get(db, req.params.id);
  if (!c) return notFound(res, 'Customer', '/staff/customers');
  custForm(res, { c, form: { ...c, phone: c.phone ? require('../lib/util').displayPhone(c.phone) : '' } });
});
cust.post('/:id', editC, (req, res) => {
  const { db } = req.app.locals;
  const c = customers.get(db, req.params.id);
  if (!c) return notFound(res, 'Customer', '/staff/customers');
  const { data, errors } = customers.readForm(req.body);
  if (Object.keys(errors).length) return custForm(res.status(400), { c, form: req.body, errors });
  try {
    customers.update(db, c.id, data, req.user.name);
    flash(req, 'ok', 'Saved.');
    res.redirect(303, `/staff/customers/${c.id}`);
  } catch (err) { custForm(res.status(400), { c, form: req.body, errors: { phone: err.message } }); }
});

// ---- inquiries
const inq = express.Router();
inq.use(auth.requirePerm('cases'));
const staffList = (db) => db.prepare("SELECT id, name, role, duty FROM users WHERE active = 1 ORDER BY name COLLATE NOCASE").all().filter((u) => roles.can(u, 'cases'));

inq.get('/', (req, res) => {
  const { db } = req.app.locals;
  const status = ['active', 'open', 'waiting', 'resolved', 'all'].includes(req.query.status) ? req.query.status : 'active';
  const kind = cases.KINDS[req.query.kind] ? req.query.kind : '';
  const mine = req.query.mine === '1';
  const q = String(req.query.q || '').trim().slice(0, 60);
  const opts = { status: status === 'all' ? '' : status, kind, q, mine: mine ? req.user.id : null };
  const total = cases.list(db, { ...opts, limit: 0 }).total;
  const p = pageSpec(req.query, total, 25);
  res.render('customers/inquiries', { title: 'Inquiries', status, kind, mine, q, p, rows: cases.list(db, { ...opts, limit: p.per, offset: p.offset }).rows, KINDS: cases.KINDS, STATUS: cases.STATUS });
});
const caseForm = (req, res, { form = {}, errors = {} } = {}) => {
  const { db } = req.app.locals;
  const c = form.customer_id ? customers.get(db, form.customer_id) : null;
  res.render('customers/inquiry-new', { title: 'New inquiry', form, errors, customer: c, staffList: staffList(db), KINDS: cases.KINDS });
};
inq.get('/new', (req, res) => caseForm(req, res, { form: { customer_id: req.query.customer || '', order: req.query.order || '', kind: req.query.kind || 'inquiry', assigned_to: String(req.user.id) } }));
inq.post('/', (req, res) => {
  const { db } = req.app.locals;
  const { data, errors } = cases.readForm(db, req.body);
  if (Object.keys(errors).length) return caseForm(req, res.status(400), { form: req.body, errors });
  const id = cases.create(db, data, req.user.name);
  flash(req, 'ok', 'Inquiry saved.');
  res.redirect(303, `/staff/inquiries/${id}`);
});
inq.get('/:id', (req, res) => {
  const { db } = req.app.locals;
  const k = cases.get(db, req.params.id);
  if (!k) return notFound(res, 'Inquiry', '/staff/inquiries');
  res.render('customers/inquiry', { title: `${cases.KINDS[k.kind]} ${k.number}`, k, notes: cases.notes(db, k.id), staffList: staffList(db), KINDS: cases.KINDS, STATUS: cases.STATUS });
});
inq.post('/:id/note', (req, res) => {
  const { db } = req.app.locals;
  try { cases.addNote(db, req.params.id, req.body.body, req.user.name); flash(req, 'ok', 'Note added.'); } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, `/staff/inquiries/${encodeURIComponent(req.params.id)}`);
});
inq.post('/:id', (req, res) => {
  const { db } = req.app.locals;
  try {
    cases.update(db, req.params.id, { status: req.body.status, assignedTo: req.body.assigned_to === undefined ? undefined : Number(req.body.assigned_to) || null, resolution: req.body.resolution }, req.user.name);
    flash(req, 'ok', req.body.status === 'resolved' ? 'Marked as resolved.' : 'Saved.');
  } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, `/staff/inquiries/${encodeURIComponent(req.params.id)}`);
});

module.exports = { customers: cust, inquiries: inq };
