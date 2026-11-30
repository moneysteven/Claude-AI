// People: who works here, the schedule, attendance and time off.
const express = require('express');
const auth = require('../lib/auth');
const roles = require('../lib/roles');
const people = require('../lib/people');
const staff = require('../lib/staff');
const { jmToday, addDays, when } = require('../lib/util');
const { flash, notFound, tabs, sendCsv } = require('./_util');

const router = express.Router();
router.use(auth.requirePerm('people'));
const secTabs = (req) => {
  const pending = req.app.locals.db.prepare("SELECT COUNT(*) AS n FROM leave_requests WHERE status = 'pending'").get().n;
  return tabs(req, [['/staff/people', 'Directory'], ['/staff/people/schedule', 'Schedule'], ['/staff/people/attendance', 'Attendance'], ['/staff/people/leave', 'Time off', pending]]);
};
const weekOf = (q) => (/^\d{4}-\d{2}-\d{2}$/.test(q.week || '') ? q.week : jmToday());

router.get('/', (req, res) => {
  const { db } = req.app.locals;
  const q = String(req.query.q || '').trim().slice(0, 60);
  res.render('people/directory', { title: 'People', tabs: secTabs(req), q, off: req.query.off === '1', rows: people.directory(db, { q, includeOff: req.query.off === '1' }), tasks: people.hrTasks(db), LEAVE_KINDS: people.LEAVE_KINDS, fmtTime: people.fmtTime });
});
router.post('/:uid/contact', auth.requirePerm('people.edit'), (req, res) => {
  const { db } = req.app.locals;
  try { people.updateContact(db, req.params.uid, req.body, req.user.name); flash(req, 'ok', 'Contact details saved.'); } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, '/staff/people');
});

// ---- schedule
router.get('/schedule', (req, res) => {
  const { db } = req.app.locals;
  const w = people.week(db, weekOf(req.query));
  res.render('people/schedule', { title: 'Schedule', tabs: secTabs(req), w, week: w.days[0], prev: addDays(w.days[0], -7), next: addDays(w.days[0], 7), today: jmToday(), canEdit: roles.can(req.user, 'schedule.edit'), fmtTime: people.fmtTime, LEAVE_KINDS: people.LEAVE_KINDS });
});
const slotForm = (req, res, { slot = null, form = {}, error = '' } = {}) => {
  const { db } = req.app.locals;
  res.render('people/slot', { title: slot ? 'Change a shift' : 'Plan a shift', slot, form, error, staffList: db.prepare('SELECT id, name, role, duty FROM users WHERE active = 1 ORDER BY name COLLATE NOCASE').all() });
};
router.get('/schedule/new', auth.requirePerm('schedule.edit'), (req, res) => slotForm(req, res, { form: { user_id: req.query.user || '', day: req.query.day || jmToday(), start_time: '08:30', end_time: '17:00' } }));
router.post('/schedule', auth.requirePerm('schedule.edit'), (req, res) => {
  const { db } = req.app.locals;
  try {
    const d = people.readSlot(req.body);
    people.saveSlot(db, null, d, req.user.name);
    flash(req, 'ok', `Shift planned for ${d.day}.`);
    res.redirect(303, `/staff/people/schedule?week=${d.day}`);
  } catch (err) { slotForm(req, res.status(400), { form: req.body, error: err.message }); }
});
router.post('/schedule/copy', auth.requirePerm('schedule.edit'), (req, res) => {
  const { db } = req.app.locals;
  try { const n = people.copyWeek(db, weekOf(req.body), req.user.name); flash(req, 'ok', `${n} shifts copied from last week. Check them for time off and changes.`); } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, `/staff/people/schedule?week=${weekOf(req.body)}`);
});
router.get('/schedule/:id', auth.requirePerm('schedule.edit'), (req, res) => {
  const { db } = req.app.locals;
  const s = db.prepare('SELECT * FROM schedule WHERE id = ?').get(Number(req.params.id));
  if (!s) return notFound(res, 'Shift', '/staff/people/schedule');
  slotForm(req, res, { slot: s, form: s });
});
router.post('/schedule/:id', auth.requirePerm('schedule.edit'), (req, res) => {
  const { db } = req.app.locals;
  const s = db.prepare('SELECT * FROM schedule WHERE id = ?').get(Number(req.params.id));
  if (!s) return notFound(res, 'Shift', '/staff/people/schedule');
  try {
    if (req.body.remove === '1') { people.deleteSlot(db, s.id, req.user.name); flash(req, 'ok', 'Shift removed.'); return res.redirect(303, `/staff/people/schedule?week=${s.day}`); }
    const d = people.readSlot(req.body);
    people.saveSlot(db, s.id, d, req.user.name);
    flash(req, 'ok', 'Shift saved.');
    res.redirect(303, `/staff/people/schedule?week=${d.day}`);
  } catch (err) { slotForm(req, res.status(400), { slot: s, form: req.body, error: err.message }); }
});

// ---- attendance: planned against clocked, with the timesheet spreadsheet
router.get('/attendance', (req, res) => {
  const { db } = req.app.locals;
  const a = people.attendance(db, weekOf(req.query));
  if (req.query.format === 'csv') {
    const ts = a.ts;
    const h = (x) => x.toFixed(2);
    const rows = [['Staff', 'Staff ID', ...ts.days, 'Total hours'], ...ts.rows.map((r) => [r.name, r.staff_no || '', ...r.hours.map(h), h(r.total)]), [],
      ['Staff', 'Clocked in (Jamaica time)', 'Clocked out (Jamaica time)', 'Breaks'], ...ts.rows.flatMap((r) => r.shifts.map((s) => [r.name, when(s.clock_in), s.clock_out ? when(s.clock_out) : 'On shift', s.breaks.map((b) => `${when(b.start_at)} to ${b.end_at ? when(b.end_at) : 'now'}`).join('; ')]))];
    return sendCsv(res, `possessions-timesheet-${ts.days[0]}.csv`, rows);
  }
  res.render('people/attendance', { title: 'Attendance', tabs: secTabs(req), a, week: a.days[0], prev: addDays(a.days[0], -7), next: addDays(a.days[0], 7), isThisWeek: a.days.includes(jmToday()), fmtTime: people.fmtTime, LEAVE_KINDS: people.LEAVE_KINDS });
});

// ---- time off
router.get('/leave', (req, res) => {
  const { db } = req.app.locals;
  res.render('people/leave', {
    title: 'Time off', tabs: secTabs(req), canDecide: roles.can(req.user, 'leave.approve'),
    pending: people.listLeave(db, { status: 'pending' }), upcoming: people.listLeave(db, { status: 'upcoming' }), past: people.listLeave(db, { limit: 30 }).filter((l) => l.status !== 'pending' && !(l.status === 'approved' && l.to_day >= jmToday())),
    LEAVE_KINDS: people.LEAVE_KINDS, LEAVE_STATUS: people.LEAVE_STATUS, daysOff: people.daysOff,
  });
});
router.post('/leave/:id', auth.requirePerm('leave.approve'), (req, res) => {
  const { db } = req.app.locals;
  try {
    const removed = people.decideLeave(db, req.params.id, req.body.decision === 'approve', req.body.note, req.user.name);
    flash(req, 'ok', req.body.decision === 'approve' ? `Approved.${removed ? ` ${removed} planned ${removed === 1 ? 'shift was' : 'shifts were'} taken off the schedule.` : ''}` : 'Declined. They see your reason on My shift.');
  } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, req.body.back === 'team' ? '/staff/team' : '/staff/people/leave');
});

module.exports = router;
