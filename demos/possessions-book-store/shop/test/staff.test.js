// Shifts, breaks and timesheets, and the retired kiosk PIN code (kept, unused by any screen).
process.env.BCRYPT_ROUNDS = process.env.BCRYPT_ROUNDS || '4';
process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-secret-test-secret-test-secret';
const test = require('node:test');
const assert = require('node:assert/strict');
const { openDb } = require('../lib/db');
const auth = require('../lib/auth');
const staff = require('../lib/staff');

function fresh() {
  const db = openDb(':memory:');
  auth.createUser(db, { username: 'keisha', name: 'Keisha (demo)', role: 'staff', password: 'staff-password-1' });
  const u = auth.findUser(db, 'keisha');
  staff.setPin(db, u.id, '1111', 1001);
  return { db, u: auth.findUser(db, 'keisha') };
}

test('retired kiosk code: PINs are stored hashed and checked on the server', () => {
  const { db, u } = fresh();
  assert.notEqual(u.pin_hash, '1111');
  assert.match(u.pin_hash, /^\$2[aby]\$/, 'bcrypt, like passwords');
  assert.equal(staff.checkPin(db, 1001, '1111').user.id, u.id);
  assert.equal(staff.checkPin(db, 1001, '2222').error, 'wrong');
  assert.throws(() => staff.setPin(db, u.id, '12', 1001), /4 numbers/);
});

test('five wrong PINs lock that staff ID, even for the right PIN', () => {
  const { db } = fresh();
  staff.setPin(db, auth.findUser(db, 'keisha').id, '1111', 1009);
  for (let i = 0; i < 4; i++) assert.equal(staff.checkPin(db, 1009, '0000').error, 'wrong');
  assert.equal(staff.checkPin(db, 1009, '0000').error, 'locked');
  const r = staff.checkPin(db, 1009, '1111');
  assert.equal(r.error, 'locked');
  assert.ok(r.wait > 0 && r.wait <= 60);
});

test('clocking in twice keeps one shift; breaks come off the hours; clock out closes it', () => {
  const { db, u } = fresh();
  const a = staff.clockIn(db, u);
  const b = staff.clockIn(db, u);
  assert.equal(a.already, false);
  assert.equal(b.already, true);
  assert.equal(a.shift.id, b.shift.id);
  // a 4-hour shift today with a 30-minute break
  const now = Date.now();
  db.prepare('UPDATE shifts SET clock_in = ? WHERE id = ?').run(new Date(now - 4 * 3600000).toISOString(), a.shift.id);
  db.prepare('INSERT INTO breaks (shift_id, start_at, end_at) VALUES (?, ?, ?)').run(a.shift.id, new Date(now - 2 * 3600000).toISOString(), new Date(now - 1.5 * 3600000).toISOString());
  const mine = staff.myShift(db, u);
  assert.ok(Math.abs(mine.todayHours - 3.5) < 0.05 || mine.todayHours < 3.5, `worked ${mine.todayHours} h`);
  staff.startBreak(db, u);
  assert.ok(staff.myShift(db, u).onBreak);
  staff.endBreak(db, u);
  assert.equal(staff.myShift(db, u).onBreak, null);
  const out = staff.clockOut(db, u);
  assert.ok(out.clock_out);
  assert.equal(staff.openShift(db, u.id), undefined);
  const ts = staff.timesheet(db);
  assert.equal(ts.rows.length, 1);
  assert.equal(ts.rows[0].name, 'Keisha (demo)');
  assert.ok(ts.total > 0);
});

test('greetings use the first name without "(demo)"', () => {
  assert.equal(staff.firstName('Keisha (demo)'), 'Keisha');
  assert.equal(staff.initials('Tanisha (demo)'), 'T');
  assert.equal(staff.initials('Andre Campbell'), 'AC');
});
