// Clock in/out, breaks, hours and timesheets. Signing in (shop email and own password) clocks in.
// Retired: the kiosk's staff numbers and PINs (kioskStaff, setPin, checkPin). Their data stays in
// users.staff_no and users.pin_hash, unused; nothing signs in with them any more.
const { tx, logEvent } = require('./db');
const { hashPassword, verifyPassword } = require('./auth');
const { now, jmDay, jmToday, jmDayStartIso, addDays } = require('./util');

// the name a person chose to be called (their display name), without the "(demo)" mark
const callName = (name) => String(name || '').replace(/\s*\(demo\)\s*$/i, '').trim();
const firstName = (name) => String(name || '').replace(/\s*\(demo\)\s*$/i, '').trim().split(/\s+/)[0] || '';
const initials = (name) => String(name || '').replace(/\s*\(demo\)\s*$/i, '').trim().split(/\s+/).map((w) => w[0] || '').join('').slice(0, 2).toUpperCase();
const DUTIES = require('./roles').STAFF_ROLES; // the staff jobs (lib/roles.js)

// ---- kiosk accounts
const kioskStaff = (db) => db.prepare(`SELECT id, name, role, duty, staff_no FROM users WHERE active = 1 AND staff_no IS NOT NULL AND pin_hash <> '' ORDER BY role = 'owner' DESC, staff_no`).all();
const byStaffNo = (db, no) => db.prepare('SELECT * FROM users WHERE staff_no = ? AND active = 1').get(Number(no));

function setPin(db, userId, pin, staffNo, by = '') {
  pin = String(pin || '');
  if (!/^\d{4}$/.test(pin)) throw new Error('The PIN is 4 numbers.');
  const no = Number(staffNo);
  if (!Number.isInteger(no) || no < 1 || no > 99999) throw new Error('The staff ID is a number, for example 1004.');
  const taken = db.prepare('SELECT id FROM users WHERE staff_no = ? AND id <> ?').get(no, Number(userId));
  if (taken) throw new Error('That staff ID is already used by someone else.');
  db.prepare('UPDATE users SET staff_no = ?, pin_hash = ? WHERE id = ?').run(no, hashPassword(pin), Number(userId));
  logEvent(db, { type: 'user.pin', user: by, detail: `Kiosk ID ${no} and PIN set` });
}

// 5 wrong PINs lock that staff ID for 60 seconds (in memory, per ID)
const tries = new Map();
const LOCK_TRIES = 5, LOCK_MS = 60000;
function lockedFor(no) {
  const t = tries.get(String(no));
  if (!t || t.count < LOCK_TRIES) return 0;
  const left = t.at + LOCK_MS - Date.now();
  if (left <= 0) { tries.delete(String(no)); return 0; }
  return Math.ceil(left / 1000);
}
// -> { user } on success, or { error, wait, left }
function checkPin(db, no, pin) {
  const wait = lockedFor(no);
  if (wait) return { error: 'locked', wait };
  const u = byStaffNo(db, no);
  const ok = u && u.pin_hash && verifyPassword(String(pin || ''), u.pin_hash);
  if (ok) { tries.delete(String(no)); return { user: u }; }
  const t = tries.get(String(no)) || { count: 0, at: 0 };
  t.count += 1;
  t.at = Date.now();
  tries.set(String(no), t);
  if (t.count >= LOCK_TRIES) {
    logEvent(db, { type: 'kiosk.locked', user: u ? u.name : '', detail: `Staff ID ${no}: ${LOCK_TRIES} wrong PINs, locked for 60 seconds` });
    return { error: 'locked', wait: Math.ceil(LOCK_MS / 1000) };
  }
  return { error: 'wrong', left: LOCK_TRIES - t.count };
}

// ---- shifts
const openShift = (db, userId) => db.prepare('SELECT * FROM shifts WHERE user_id = ? AND clock_out IS NULL ORDER BY id DESC LIMIT 1').get(Number(userId));
const openBreak = (db, shiftId) => db.prepare('SELECT * FROM breaks WHERE shift_id = ? AND end_at IS NULL ORDER BY id DESC LIMIT 1').get(Number(shiftId));

function clockIn(db, user) {
  return tx(db, () => {
    const cur = openShift(db, user.id);
    if (cur) return { shift: cur, already: true };
    const r = db.prepare('INSERT INTO shifts (user_id, clock_in) VALUES (?, ?)').run(user.id, now());
    logEvent(db, { type: 'shift.in', user: user.name, userId: user.id });
    return { shift: db.prepare('SELECT * FROM shifts WHERE id = ?').get(r.lastInsertRowid), already: false };
  });
}
// the end of a shift, with an optional note for the next shift or the owner and the cash counted in the drawer
function clockOut(db, user, { note = '', drawerCents = null } = {}) {
  note = String(note || '').replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, 500);
  return tx(db, () => {
    const cur = openShift(db, user.id);
    if (!cur) return null;
    const b = openBreak(db, cur.id);
    const t = now();
    if (b) db.prepare('UPDATE breaks SET end_at = ? WHERE id = ?').run(t, b.id);
    db.prepare('UPDATE shifts SET clock_out = ?, handover_note = ?, drawer_cents = ? WHERE id = ?').run(t, note, drawerCents, cur.id);
    logEvent(db, { type: 'shift.out', user: user.name, userId: user.id, detail: [note && `Note: ${note.slice(0, 120)}`, drawerCents != null && `Drawer counted: ${require('./util').money(drawerCents)}`].filter(Boolean).join(' · ') });
    return db.prepare('SELECT * FROM shifts WHERE id = ?').get(cur.id);
  });
}
function startBreak(db, user) {
  return tx(db, () => {
    const cur = openShift(db, user.id);
    if (!cur) throw new Error('Clock in first.');
    if (openBreak(db, cur.id)) return;
    db.prepare('INSERT INTO breaks (shift_id, start_at) VALUES (?, ?)').run(cur.id, now());
    logEvent(db, { type: 'break.start', user: user.name, userId: user.id });
  });
}
function endBreak(db, user) {
  return tx(db, () => {
    const cur = openShift(db, user.id);
    const b = cur && openBreak(db, cur.id);
    if (!b) return;
    db.prepare('UPDATE breaks SET end_at = ? WHERE id = ?').run(now(), b.id);
    logEvent(db, { type: 'break.end', user: user.name, userId: user.id });
  });
}

// worked milliseconds of one shift inside [from, to), breaks taken off
function workedMs(db, shift, from, to) {
  const end = Date.parse(shift.clock_out || now());
  const a = Math.max(Date.parse(shift.clock_in), from), b = Math.min(end, to);
  if (b <= a) return 0;
  let ms = b - a;
  for (const br of db.prepare('SELECT * FROM breaks WHERE shift_id = ?').all(shift.id)) {
    const s = Math.max(Date.parse(br.start_at), a), e = Math.min(Date.parse(br.end_at || now()), b);
    if (e > s) ms -= e - s;
  }
  return Math.max(0, ms);
}
function hoursOnDay(db, userId, day) {
  const from = Date.parse(jmDayStartIso(day)), to = Date.parse(jmDayStartIso(addDays(day, 1)));
  const shifts = db.prepare('SELECT * FROM shifts WHERE user_id = ? AND clock_in < ? AND (clock_out IS NULL OR clock_out >= ?)').all(Number(userId), new Date(to).toISOString(), new Date(from).toISOString());
  return shifts.reduce((a, s) => a + workedMs(db, s, from, to), 0) / 3600000;
}
// Monday-first week containing `day` (Jamaica days)
function weekDays(day = jmToday()) {
  const dow = (new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7; // 0 = Monday
  const monday = addDays(day, -dow);
  return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(monday, i));
}

function myShift(db, user) {
  const cur = openShift(db, user.id);
  const br = cur && openBreak(db, cur.id);
  const today = jmToday();
  return {
    current: cur || null,
    onBreak: br || null,
    todayHours: hoursOnDay(db, user.id, today),
    week: weekDays(today).map((d) => ({ day: d, hours: hoursOnDay(db, user.id, d), isToday: d === today, future: d > today })),
    recent: db.prepare('SELECT * FROM shifts WHERE user_id = ? ORDER BY id DESC LIMIT 8').all(user.id).map((s) => ({
      ...s,
      breaks: db.prepare('SELECT * FROM breaks WHERE shift_id = ? ORDER BY id').all(s.id),
      hours: workedMs(db, s, 0, Date.now() + 1) / 3600000,
    })),
  };
}

// today so far, for the clock-out sheet: hours worked and breaks taken (Jamaica day)
function todaySoFar(db, user) {
  const cur = openShift(db, user.id);
  const today = jmToday();
  const from = jmDayStartIso(today);
  const brs = db.prepare('SELECT b.* FROM breaks b JOIN shifts s ON s.id = b.shift_id WHERE s.user_id = ? AND b.start_at >= ? ORDER BY b.id').all(Number(user.id), from);
  const breakMs = brs.reduce((a, b) => a + (Date.parse(b.end_at || now()) - Date.parse(b.start_at)), 0);
  return { current: cur || null, workedMs: hoursOnDay(db, user.id, today) * 3600000, breaks: brs.length, breakMs };
}

// the latest notes left at clock-out (for the owner's Team page and the next shift's Home)
const handovers = (db, sinceIso, limit = 10) => db.prepare(`SELECT s.*, u.name FROM shifts s JOIN users u ON u.id = s.user_id
  WHERE s.clock_out IS NOT NULL AND s.clock_out >= ? AND (s.handover_note <> '' OR s.drawer_cents IS NOT NULL) ORDER BY s.clock_out DESC LIMIT ?`).all(sinceIso, limit);

// who is on the clock right now
const onTheClock = (db) => db.prepare(`SELECT s.*, u.name, u.role, u.duty,
    (SELECT COUNT(*) FROM breaks b WHERE b.shift_id = s.id AND b.end_at IS NULL) AS on_break
  FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.clock_out IS NULL ORDER BY s.clock_in`).all();

// timesheet: every staff member with a shift in the week, hours per day
function timesheet(db, weekOf = jmToday()) {
  const days = weekDays(weekOf);
  const from = jmDayStartIso(days[0]), to = jmDayStartIso(addDays(days[6], 1));
  const people = db.prepare(`SELECT DISTINCT u.id, u.name, u.role, u.duty, u.staff_no FROM shifts s JOIN users u ON u.id = s.user_id
    WHERE s.clock_in < ? AND (s.clock_out IS NULL OR s.clock_out >= ?) ORDER BY u.name`).all(to, from);
  const rows = people.map((p) => {
    const hours = days.map((d) => hoursOnDay(db, p.id, d));
    const shifts = db.prepare('SELECT * FROM shifts WHERE user_id = ? AND clock_in < ? AND (clock_out IS NULL OR clock_out >= ?) ORDER BY clock_in').all(p.id, to, from)
      .map((s) => ({ ...s, breaks: db.prepare('SELECT * FROM breaks WHERE shift_id = ? ORDER BY id').all(s.id) }));
    return { ...p, hours, total: hours.reduce((a, h) => a + h, 0), shifts };
  });
  return { days, rows, total: rows.reduce((a, r) => a + r.total, 0) };
}

module.exports = {
  DUTIES, callName, firstName, initials, kioskStaff, byStaffNo, setPin, checkPin, lockedFor,
  openShift, openBreak, clockIn, clockOut, startBreak, endBreak, myShift, todaySoFar, handovers, onTheClock, timesheet, weekDays, hoursOnDay, jmDay,
};
