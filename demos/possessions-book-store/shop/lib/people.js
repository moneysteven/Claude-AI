// People: the staff directory, the weekly schedule, attendance against it, and time off.
const { tx, logEvent } = require('./db');
const { now, clean, jmToday, jmDayStartIso, addDays, normalizePhone, validEmail, clock } = require('./util');
const staff = require('./staff');
const roles = require('./roles');

const LEAVE_KINDS = { vacation: 'Vacation', sick: 'Sick', personal: 'Personal', other: 'Other' };
const LEAVE_STATUS = { pending: 'Waiting for approval', approved: 'Approved', declined: 'Declined', cancelled: 'Cancelled' };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const fmtTime = (t) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const minutes = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

// ---- directory
function directory(db, { q = '', includeOff = false } = {}) {
  const s = clean(q, 60);
  const rows = db.prepare(`SELECT id, username, name, role, duty, staff_no, phone, email, active, started_on, can_return, pin_hash <> '' AS has_pin FROM users
    WHERE ${includeOff ? '1' : 'active = 1'} ORDER BY active DESC, role = 'owner' DESC, name COLLATE NOCASE`).all();
  const today = jmToday();
  return rows.filter((u) => !s || `${u.name} ${u.phone} ${u.email} ${roles.roleLabel(u)}`.toLowerCase().includes(s.toLowerCase())).map((u) => {
    const shift = staff.openShift(db, u.id);
    const next = db.prepare('SELECT * FROM schedule WHERE user_id = ? AND day >= ? ORDER BY day, start_time LIMIT 1').get(u.id, today);
    const away = db.prepare("SELECT * FROM leave_requests WHERE user_id = ? AND status = 'approved' AND from_day <= ? AND to_day >= ?").get(u.id, today, today);
    return { ...u, roleLabel: roles.roleLabel(u), shift, next, away };
  });
}
function updateContact(db, id, body, by) {
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(id));
  if (!u) throw new Error('That person no longer has an account.');
  const rawPhone = clean(body.phone, 30);
  const phone = rawPhone ? normalizePhone(rawPhone) : '';
  if (rawPhone && !phone) throw new Error('Enter a Jamaican number like 876 555 0123.');
  const email = clean(body.email, 120).toLowerCase();
  if (email && !validEmail(email)) throw new Error('Enter an email address like name@example.com.');
  const started = /^\d{4}-\d{2}-\d{2}$/.test(body.started_on || '') ? body.started_on : '';
  db.prepare('UPDATE users SET phone = ?, email = ?, started_on = ? WHERE id = ?').run(phone || '', email, started, u.id);
  logEvent(db, { type: 'user.contact', user: by, detail: `Contact details for ${u.name}` });
}

// ---- the schedule: shifts planned per person per day
function week(db, weekOf = jmToday()) {
  const days = staff.weekDays(weekOf);
  const people = db.prepare("SELECT id, name, role, duty FROM users WHERE active = 1 ORDER BY role = 'owner' DESC, name COLLATE NOCASE").all();
  const slots = db.prepare('SELECT * FROM schedule WHERE day >= ? AND day <= ? ORDER BY start_time').all(days[0], days[6]);
  const leave = db.prepare("SELECT * FROM leave_requests WHERE status = 'approved' AND from_day <= ? AND to_day >= ?").all(days[6], days[0]);
  return {
    days,
    rows: people.map((p) => ({
      ...p, roleLabel: roles.roleLabel(p),
      cells: days.map((d) => ({
        day: d,
        slots: slots.filter((s) => s.user_id === p.id && s.day === d),
        leave: leave.find((l) => l.user_id === p.id && l.from_day <= d && l.to_day >= d) || null,
      })),
    })),
    hours: slots.reduce((a, s) => a + (minutes(s.end_time) - minutes(s.start_time)) / 60, 0),
  };
}
function readSlot(body) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(body.day || '') ? body.day : '';
  const start = String(body.start_time || ''), end = String(body.end_time || '');
  if (!day) throw new Error('Choose the day.');
  if (!TIME.test(start) || !TIME.test(end)) throw new Error('Enter start and end times, for example 08:30 and 17:00.');
  if (minutes(end) <= minutes(start)) throw new Error('The shift must end after it starts.');
  return { day, start, end, userId: Number(body.user_id), note: clean(body.note, 120) };
}
function saveSlot(db, id, d, by) {
  return tx(db, () => {
    const u = db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').get(d.userId);
    if (!u) throw new Error('Choose who works this shift.');
    const clash = db.prepare('SELECT * FROM schedule WHERE user_id = ? AND day = ? AND id <> ? AND start_time < ? AND end_time > ?').get(u.id, d.day, Number(id) || 0, d.end, d.start);
    if (clash) throw new Error(`${u.name} already has a shift from ${fmtTime(clash.start_time)} to ${fmtTime(clash.end_time)} that day.`);
    const away = db.prepare("SELECT 1 FROM leave_requests WHERE user_id = ? AND status = 'approved' AND from_day <= ? AND to_day >= ?").get(u.id, d.day, d.day);
    if (away) throw new Error(`${u.name} has approved time off that day.`);
    if (id) db.prepare('UPDATE schedule SET user_id = ?, day = ?, start_time = ?, end_time = ?, note = ? WHERE id = ?').run(u.id, d.day, d.start, d.end, d.note, Number(id));
    else db.prepare('INSERT INTO schedule (user_id, day, start_time, end_time, note, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(u.id, d.day, d.start, d.end, d.note, by, now());
    logEvent(db, { type: 'schedule.saved', user: by, detail: `${u.name}: ${d.day} ${fmtTime(d.start)}–${fmtTime(d.end)}` });
  });
}
function deleteSlot(db, id, by) {
  const s = db.prepare('SELECT s.*, u.name FROM schedule s JOIN users u ON u.id = s.user_id WHERE s.id = ?').get(Number(id));
  if (!s) throw new Error('That shift was already removed.');
  db.prepare('DELETE FROM schedule WHERE id = ?').run(s.id);
  logEvent(db, { type: 'schedule.removed', user: by, detail: `${s.name}: ${s.day} ${fmtTime(s.start_time)}–${fmtTime(s.end_time)}` });
}
// copy last week's shifts into this week (only into an empty week)
function copyWeek(db, weekOf, by) {
  const days = staff.weekDays(weekOf);
  return tx(db, () => {
    if (db.prepare('SELECT COUNT(*) AS n FROM schedule WHERE day >= ? AND day <= ?').get(days[0], days[6]).n) throw new Error('This week already has shifts. Copy only into an empty week.');
    const prev = db.prepare('SELECT s.* FROM schedule s JOIN users u ON u.id = s.user_id AND u.active = 1 WHERE day >= ? AND day <= ?').all(addDays(days[0], -7), addDays(days[6], -7));
    if (!prev.length) throw new Error('Last week has no shifts to copy.');
    const ins = db.prepare('INSERT INTO schedule (user_id, day, start_time, end_time, note, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
    let n = 0;
    for (const s of prev) {
      const day = addDays(s.day, 7);
      const away = db.prepare("SELECT 1 FROM leave_requests WHERE user_id = ? AND status = 'approved' AND from_day <= ? AND to_day >= ?").get(s.user_id, day, day);
      if (away) continue;
      ins.run(s.user_id, day, s.start_time, s.end_time, s.note, by, now()); n++;
    }
    logEvent(db, { type: 'schedule.copied', user: by, detail: `${n} shifts copied into the week of ${days[0]}` });
    return n;
  });
}
const mySchedule = (db, userId, fromDay, n = 14) => db.prepare('SELECT * FROM schedule WHERE user_id = ? AND day >= ? AND day < ? ORDER BY day, start_time').all(Number(userId), fromDay, addDays(fromDay, n));

// ---- attendance: what was planned against when people actually clocked in and out
function attendance(db, weekOf = jmToday()) {
  const ts = staff.timesheet(db, weekOf);
  const today = jmToday();
  const w = week(db, weekOf);
  const people = new Map();
  for (const r of w.rows) people.set(r.id, { id: r.id, name: r.name, roleLabel: r.roleLabel, days: [], total: 0, planned: 0 });
  for (const r of ts.rows) if (!people.has(r.id)) people.set(r.id, { id: r.id, name: r.name, roleLabel: roles.roleLabel(r), days: [], total: 0, planned: 0 });
  for (const p of people.values()) {
    const wr = w.rows.find((x) => x.id === p.id);
    const tr = ts.rows.find((x) => x.id === p.id);
    p.days = w.days.map((d, i) => {
      const planned = wr ? wr.cells[i].slots : [];
      const leave = wr ? wr.cells[i].leave : null;
      const shifts = tr ? tr.shifts.filter((s) => s.clock_in < jmDayStartIso(addDays(d, 1)) && (!s.clock_out || s.clock_out >= jmDayStartIso(d))) : [];
      const hours = tr ? tr.hours[i] : 0;
      const first = shifts[0];
      let note = '';
      if (planned.length && first) {
        const inMin = Math.round((Date.parse(first.clock_in) - Date.parse(`${d}T${planned[0].start_time}:00-05:00`)) / 60000);
        if (inMin > 0) note = `In ${inMin} min after the planned start`;
      } else if (planned.length && !shifts.length && !leave && d < today) note = 'Planned, but no clock-in';
      p.planned += planned.reduce((a, s) => a + (minutes(s.end_time) - minutes(s.start_time)) / 60, 0);
      return { day: d, planned, leave, shifts, hours, note, isToday: d === today, future: d > today, inAt: first ? clock(first.clock_in) : '', outAt: shifts.length && shifts[shifts.length - 1].clock_out ? clock(shifts[shifts.length - 1].clock_out) : '' };
    });
    p.total = tr ? tr.total : 0;
  }
  return { days: w.days, people: [...people.values()].filter((p) => p.total > 0 || p.planned > 0), ts };
}

// ---- time off
function requestLeave(db, user, body) {
  const kind = LEAVE_KINDS[body.kind] ? body.kind : '';
  const from = /^\d{4}-\d{2}-\d{2}$/.test(body.from_day || '') ? body.from_day : '';
  const to = /^\d{4}-\d{2}-\d{2}$/.test(body.to_day || '') ? body.to_day : from;
  if (!kind) throw new Error('Choose the kind of time off.');
  if (!from) throw new Error('Choose the first day off.');
  if (to < from) throw new Error('The last day can’t be before the first day.');
  return tx(db, () => {
    const clash = db.prepare("SELECT * FROM leave_requests WHERE user_id = ? AND status IN ('pending','approved') AND from_day <= ? AND to_day >= ?").get(user.id, to, from);
    if (clash) throw new Error(`You already asked for time off from ${clash.from_day} to ${clash.to_day}.`);
    db.prepare("INSERT INTO leave_requests (user_id, kind, from_day, to_day, note, status, created_at) VALUES (?, ?, ?, ?, ?, 'pending', ?)").run(user.id, kind, from, to, clean(body.note, 300), now());
    logEvent(db, { type: 'leave.requested', user: user.name, detail: `${LEAVE_KINDS[kind]}: ${from}${to !== from ? ' to ' + to : ''}` });
  });
}
function decideLeave(db, id, approve, note, by) {
  return tx(db, () => {
    const l = db.prepare('SELECT l.*, u.name FROM leave_requests l JOIN users u ON u.id = l.user_id WHERE l.id = ?').get(Number(id));
    if (!l) throw new Error('That request no longer exists.');
    if (l.status !== 'pending') throw new Error('This request has already been answered.');
    if (!approve && clean(note).length < 3) throw new Error('Write a short reason, so they know why.');
    db.prepare('UPDATE leave_requests SET status = ?, decided_by = ?, decided_at = ?, decision_note = ? WHERE id = ?').run(approve ? 'approved' : 'declined', by, now(), clean(note, 300), l.id);
    let removed = 0;
    if (approve) removed = db.prepare('DELETE FROM schedule WHERE user_id = ? AND day >= ? AND day <= ?').run(l.user_id, l.from_day, l.to_day).changes;
    logEvent(db, { type: approve ? 'leave.approved' : 'leave.declined', user: by, detail: `${l.name}, ${LEAVE_KINDS[l.kind]}: ${l.from_day}${l.to_day !== l.from_day ? ' to ' + l.to_day : ''}${removed ? ` (${removed} planned shifts removed)` : ''}` });
    return removed;
  });
}
function cancelLeave(db, id, user) {
  const l = db.prepare('SELECT * FROM leave_requests WHERE id = ? AND user_id = ?').get(Number(id), user.id);
  if (!l) throw new Error('That request isn’t yours.');
  if (l.status !== 'pending') throw new Error('Only requests still waiting can be withdrawn. Ask the manager to change approved time off.');
  db.prepare("UPDATE leave_requests SET status = 'cancelled' WHERE id = ?").run(l.id);
  logEvent(db, { type: 'leave.cancelled', user: user.name, detail: `${l.from_day} to ${l.to_day}` });
}
function listLeave(db, { status = '', userId = null, limit = 50 } = {}) {
  const where = [], args = [];
  if (status === 'upcoming') { where.push("l.status = 'approved' AND l.to_day >= ?"); args.push(jmToday()); }
  else if (LEAVE_STATUS[status]) { where.push('l.status = ?'); args.push(status); }
  if (userId) { where.push('l.user_id = ?'); args.push(Number(userId)); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  return db.prepare(`SELECT l.*, u.name, u.role, u.duty FROM leave_requests l JOIN users u ON u.id = l.user_id ${w} ORDER BY CASE l.status WHEN 'pending' THEN 0 ELSE 1 END, l.from_day ${status === 'upcoming' || status === 'pending' ? 'ASC' : 'DESC'} LIMIT ?`).all(...args, limit);
}
const daysOff = (l) => Math.round((Date.parse(l.to_day) - Date.parse(l.from_day)) / 86400000) + 1;

// things HR should sort out
function hrTasks(db) {
  const today = jmToday();
  const out = [];
  const pend = db.prepare("SELECT COUNT(*) AS n FROM leave_requests WHERE status = 'pending'").get().n;
  if (pend) out.push({ icon: 'calendar', tone: 'warn', title: `${pend} time-off ${pend === 1 ? 'request' : 'requests'} to answer`, href: '/staff/people/leave?status=pending', action: 'Review' });
  const noPin = db.prepare("SELECT name FROM users WHERE active = 1 AND (staff_no IS NULL OR pin_hash = '')").all();
  if (noPin.length) out.push({ icon: 'key', tone: 'info', title: `${noPin.length} ${noPin.length === 1 ? 'person has' : 'people have'} no clock-in PIN`, meta: noPin.map((u) => u.name).join(', '), href: '/owner/staff', action: 'Set PINs', ownerOnly: true });
  const noContact = db.prepare("SELECT name FROM users WHERE active = 1 AND phone = '' AND role <> 'owner'").all();
  if (noContact.length) out.push({ icon: 'phone', tone: 'info', title: `${noContact.length} ${noContact.length === 1 ? 'person has' : 'people have'} no phone number on file`, meta: noContact.map((u) => u.name).join(', '), href: '/staff/people', action: 'Add' });
  const nextWeek = staff.weekDays(addDays(today, 7));
  const planned = db.prepare('SELECT COUNT(*) AS n FROM schedule WHERE day >= ? AND day <= ?').get(nextWeek[0], nextWeek[6]).n;
  if (!planned) out.push({ icon: 'calendar', tone: 'info', title: 'Next week has no shifts planned yet', href: `/staff/people/schedule?week=${nextWeek[0]}`, action: 'Plan the week' });
  return out;
}

module.exports = { LEAVE_KINDS, LEAVE_STATUS, fmtTime, directory, updateContact, week, readSlot, saveSlot, deleteSlot, copyWeek, mySchedule, attendance, requestLeave, decideLeave, cancelLeave, listLeave, daysOff, hrTasks };
